from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from store.models import (
    AdminAuthChallenge,
    AuthToken,
    EmailCode,
    EmailSendQuota,
    LoginLockout,
    PendingDeveloperRegistration,
    RateLimitBucket,
    LoginAttempt,
    LoginAttemptByIP,
    VisitorActivity,
    Notification,
    NotificationReminderLog,
    AdminAuditLog,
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

        # Les jetons sont supprimés après leur durée maximale déjà appliquée par auth_user().
        deleted["expired_admin_tokens"] = AuthToken.objects.filter(
            kind="admin", created_at__lt=now - timedelta(hours=12)
        ).delete()[0]
        deleted["expired_dev_tokens"] = AuthToken.objects.filter(
            kind="dev", created_at__lt=now - timedelta(days=30)
        ).delete()[0]
        deleted["old_login_attempts"] = LoginAttempt.objects.filter(
            updated_at__lt=now - timedelta(days=30)
        ).delete()[0]
        deleted["old_login_attempts_by_ip"] = LoginAttemptByIP.objects.filter(
            updated_at__lt=now - timedelta(days=30)
        ).delete()[0]

        # Données de personnalisation : conservation limitée à 12 mois.
        deleted["old_visitor_activities"] = VisitorActivity.objects.filter(
            created_at__lt=now - timedelta(days=365)
        ).delete()[0]
        # Notifications lues : conservation limitée à 12 mois; les non lues sont préservées.
        deleted["old_read_notifications"] = Notification.objects.filter(
            is_read=True, created_at__lt=now - timedelta(days=365)
        ).delete()[0]
        deleted["old_reminder_logs"] = NotificationReminderLog.objects.filter(
            sent_at__lt=now - timedelta(days=730)
        ).delete()[0]
        deleted["old_admin_audit_logs"] = AdminAuditLog.objects.filter(
            created_at__lt=now - timedelta(days=730)
        ).delete()[0]

        total = sum(deleted.values())
        details = ", ".join(f"{name}={count}" for name, count in deleted.items())
        self.stdout.write(self.style.SUCCESS(
            f"Nettoyage de sécurité terminé : {total} enregistrement(s). {details}"
        ))
