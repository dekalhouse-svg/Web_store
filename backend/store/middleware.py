import hashlib
import ipaddress
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse, JsonResponse
from django.utils import timezone

from .models import RateLimitBucket


class CORSMiddleware:
    ALLOWED_HEADERS = "Content-Type, Authorization, X-Comment-Token, X-Visitor-ID, X-Visitor-Token, X-Requested-With, X-Auth-Transport, X-Privacy-Consent"
    ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS"

    def __init__(self, get_response):
        self.get_response = get_response

    @staticmethod
    def _client_ip(request):
        # CF-Connecting-IP est fourni par l'edge du déploiement Render/Cloudflare.
        candidate = (request.META.get("HTTP_CF_CONNECTING_IP") or request.META.get("REMOTE_ADDR") or "").strip()
        try:
            return ipaddress.ip_address(candidate).compressed
        except ValueError:
            return "unknown"

    @staticmethod
    def _throttled(request, scope, limit, seconds):
        key = hashlib.sha256(f"{scope}:{CORSMiddleware._client_ip(request)}".encode()).hexdigest()
        now = timezone.now()
        try:
            with transaction.atomic():
                bucket, created = RateLimitBucket.objects.get_or_create(
                    key=key, defaults={"window_started_at": now, "count": 1}
                )
                bucket = RateLimitBucket.objects.select_for_update().get(pk=bucket.pk)
                if not created:
                    if bucket.window_started_at <= now - timedelta(seconds=seconds):
                        bucket.window_started_at, bucket.count = now, 1
                    else:
                        bucket.count += 1
                    bucket.save(update_fields=["window_started_at", "count", "updated_at"])
                count = bucket.count
            return count > limit
        except Exception:
            # Ne pas bloquer la consultation publique si la base est momentanément indisponible.
            # Les opérations d'écriture sensibles ont leurs propres limites fail-closed dans views.py.
            return False

    def __call__(self, request):
        origin = request.headers.get("Origin", "").rstrip("/")
        allowed = getattr(settings, "CORS_ALLOWED_ORIGINS", set())
        cookie_authenticated = bool(
            request.COOKIES.get("webstore_admin_auth")
            or request.COOKIES.get("webstore_dev_auth")
            or request.COOKIES.get("ws_visitor")
        )

        if cookie_authenticated and request.method not in {"GET", "HEAD", "OPTIONS"}:
            if origin not in allowed or request.headers.get("X-Requested-With") != "XMLHttpRequest":
                return HttpResponse(status=403)

        if request.method == "OPTIONS":
            response = HttpResponse(status=204)
        else:
            # Limitation globale des API publiques, distincte des espaces authentifiés.
            if request.path.startswith("/api/") and not request.path.startswith(("/api/admin/", "/api/dev/")):
                if self._throttled(request, "public_api", 600, 60):
                    return JsonResponse({"detail": "Trop de requêtes. Réessayez dans une minute."}, status=429)
                if request.path in {"/api/projects/", "/api/recommendations/", "/api/sponsored-campaign/"}:
                    if self._throttled(request, "public_read_heavy", 180, 60):
                        return JsonResponse({"detail": "Trop de consultations. Réessayez dans une minute."}, status=429)
            elif request.path.startswith(("/api/admin/", "/api/dev/")):
                if self._throttled(request, "authenticated_api", 1200, 60):
                    return JsonResponse({"detail": "Trop de requêtes authentifiées. Réessayez dans une minute."}, status=429)
                if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
                    if self._throttled(request, "authenticated_mutations", 180, 60):
                        return JsonResponse({"detail": "Trop d'opérations. Réessayez dans une minute."}, status=429)
            response = self.get_response(request)

        if origin and origin in allowed:
            response["Access-Control-Allow-Origin"] = origin
            response["Access-Control-Allow-Credentials"] = "true"
            response["Vary"] = "Origin"
            response["Access-Control-Allow-Headers"] = self.ALLOWED_HEADERS
            response["Access-Control-Allow-Methods"] = self.ALLOWED_METHODS
            response["Access-Control-Max-Age"] = "86400"
        elif request.method == "OPTIONS":
            return HttpResponse(status=403)

        response["X-Content-Type-Options"] = "nosniff"
        response["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response["X-Frame-Options"] = "DENY"
        response["X-Permitted-Cross-Domain-Policies"] = "none"
        response["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        if request.path.startswith(("/api/admin/", "/api/dev/")) or request.path in {
            "/api/admin/login/", "/api/dev/login/", "/api/dev/password-reset/",
            "/api/dev/password-reset/confirm/",
        }:
            response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response["Pragma"] = "no-cache"
            response["Expires"] = "0"
        return response
