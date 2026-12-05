from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from store.models import (
    AdminAuthChallenge,
    EmailCode,
    EmailSendQuota,
    LoginLockout,
    PendingDeveloperRegistration,
    RateLimitBucket,
)


class Command(BaseCommand):
    help = "Nettoie les compteurs de sécurité et justificatifs temporaires expirés."

    def handle(self, *args, **options):
        now = timezone.now()
        deleted = {}

        deleted["rate_limit_buckets"] = RateLimitBucket.objects.filter(
            window_started_at__lt=now - timedelta(days=2)
        ).delete()[0]
        deleted["login_lockouts"] = LoginLockout.objects.filter(
            updated_at__lt=now - timedelta(days=2)
        ).filter(blocked_until__isnull=True).delete()[0]
        deleted["expired_login_lockouts"] = LoginLockout.objects.filter(
            blocked_until__lte=now
        ).delete()[0]
        deleted["email_quotas"] = EmailSendQuota.objects.filter(
            window_started_at__lt=now - timedelta(days=2)
        ).delete()[0]
        deleted["admin_challenges"] = AdminAuthChallenge.objects.filter(
            expires_at__lte=now
        ).delete()[0]
        deleted["email_codes"] = EmailCode.objects.filter(
            expires_at__lte=now
        ).delete()[0]
        deleted["pending_registrations"] = PendingDeveloperRegistration.objects.filter(
            expires_at__lte=now
        ).delete()[0]

        total = sum(deleted.values())
        details = ", ".join(f"{name}={count}" for name, count in deleted.items())
        self.stdout.write(self.style.SUCCESS(
            f"Nettoyage de sécurité terminé : {total} enregistrement(s). {details}"
        ))
