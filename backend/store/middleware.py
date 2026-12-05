from django.conf import settings


class CORSMiddleware:
    ALLOWED_HEADERS = "Content-Type, Authorization, X-Comment-Token, X-Visitor-ID, X-Visitor-Token, X-Requested-With, X-Auth-Transport"
    ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS"

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        from django.http import HttpResponse
        origin = request.headers.get("Origin", "").rstrip("/")
        allowed = getattr(settings, "CORS_ALLOWED_ORIGINS", set())
        cookie_authenticated = bool(
            request.COOKIES.get("webstore_admin_auth") or request.COOKIES.get("webstore_dev_auth")
        )
        if cookie_authenticated and request.method not in {"GET", "HEAD", "OPTIONS"}:
            # Les cookies HttpOnly ne sont acceptés pour une mutation que depuis
            # une origine explicitement autorisée et avec l'en-tête non-simple.
            if origin not in allowed or request.headers.get("X-Requested-With") != "XMLHttpRequest":
                return HttpResponse(status=403)
        if request.method == "OPTIONS":
            response = HttpResponse(status=204)
        else:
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
        # Les réponses authentifiées et les flux de récupération ne doivent pas
        # être conservés dans les caches partagés ou du navigateur.
        if request.path.startswith(("/api/admin/", "/api/dev/")) or request.path in {
            "/api/admin/login/", "/api/dev/login/", "/api/dev/password-reset/",
            "/api/dev/password-reset/confirm/",
        }:
            response["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
            response["Pragma"] = "no-cache"
            response["Expires"] = "0"
        return response
