from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.utils import timezone

from store.models import Notification, NotificationReminderLog, Project, PushSubscription
from store.views import _send_web_push


class Command(BaseCommand):
    help = "Envoie les rappels WEB STORE dus aux développeurs (sans doublons)."

    def handle(self, *args, **options):
        now = timezone.now()
        sent = 0
        checked = 0
        users = User.objects.filter(
            is_active=True, developer_profile__status="ACTIF"
        ).exclude(is_staff=True).select_related("developer_profile")

        # Éviter les curseurs serveur : ils peuvent expirer avec les connexions
        # PostgreSQL utilisées par les runners CI et les connexions poolées.
        # Le nombre de comptes développeurs est faible et peut être chargé normalement.
        for user in users:
            checked += 1
            has_published_projects = Project.objects.filter(
                developer=user, status="PUBLIE"
            ).exists()

            # Un brouillon ne remplace pas une publication : relancer tant
            # qu'aucun projet n'est effectivement publié.
            if not has_published_projects:
                age_days = (now - user.date_joined).days
                due = max((d for d in (2, 7, 14) if age_days >= d), default=None)
                if due is not None:
                    anchor = user.date_joined.isoformat()
                    key = f"no_project:{user.pk}:{anchor}:{due}"
                    if self._send_once(user, key, "no_project", due,
                        "Votre premier projet vous attend",
                        "Vous n'avez pas encore de projet publié sur WEB STORE. Même si vous avez un brouillon, pensez à finaliser et publier votre site ou votre PWA.",
                        "/pages/projects.html"):
                        sent += 1

            # L'inactivité est mesurée depuis la dernière connexion connue.
            if user.last_login:
                inactive_days = (now - user.last_login).days
                due = max((d for d in (14, 30) if inactive_days >= d), default=None)
                if due is not None:
                    anchor = user.last_login.isoformat()
                    key = f"inactive:{user.pk}:{anchor}:{due}"
                    if self._send_once(user, key, "inactive", due,
                        "Votre espace WEB STORE vous attend",
                        f"Cela fait environ {due} jours que vous ne vous êtes pas connecté. Revenez suivre vos projets et vos messages.",
                        "/pages/dashboard.html"):
                        sent += 1

        self.stdout.write(self.style.SUCCESS(
            f"Rappels terminés : {sent} notification(s) envoyée(s), {checked} compte(s) vérifié(s)."
        ))

    def _send_once(self, user, key, reminder_type, days, title, body, target_url):
        try:
            with transaction.atomic():
                NotificationReminderLog.objects.create(
                    user=user, reminder_key=key, reminder_type=reminder_type, threshold_days=days
                )
                notification = Notification.objects.create(
                    recipient=user, title=title, body=body, category="activity", target_url=target_url
                )
        except IntegrityError:
            return False

        # Sans clé VAPID, les rappels internes restent disponibles : ne pas
        # interroger inutilement les abonnements push ni tenter un envoi impossible.
        if settings.WEBPUSH_VAPID_PRIVATE_KEY:
            for subscription in PushSubscription.objects.filter(user=user):
                _send_web_push(subscription, notification)
        return True
