from django.core.management.base import BaseCommand, CommandError

from store.models import DeveloperProfile, Project, SponsoredCampaign
from store.object_storage import is_r2_configured, is_r2_reference, store_image_data


class Command(BaseCommand):
    help = "Copie progressivement les images Base64 existantes vers Cloudflare R2."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Compte les images sans les transférer.")
        parser.add_argument("--limit", type=int, default=0, help="Nombre maximum d'images à traiter (0 = sans limite).")

    def handle(self, *args, **options):
        try:
            configured = is_r2_configured()
        except RuntimeError as exc:
            raise CommandError(str(exc)) from exc
        if not configured:
            raise CommandError("R2 n'est pas configuré. Vérifiez les quatre variables R2 sur Render.")

        limit = max(0, options["limit"])
        dry_run = options["dry_run"]
        targets = [
            ("icônes de projets", Project, "icon_data", "project-icons"),
            ("avatars développeurs", DeveloperProfile, "avatar_data", "developer-avatars"),
            ("images de campagnes", SponsoredCampaign, "image_data", "campaign-images"),
        ]
        total = copied = skipped = failed = 0

        for label, model, field, folder in targets:
            self.stdout.write(f"\n{label.capitalize()} :")
            qs = model.objects.exclude(**{field: ""}).only("id", field).order_by("id")
            for obj in qs.iterator(chunk_size=100):
                value = getattr(obj, field)
                if is_r2_reference(value) or not value:
                    skipped += 1
                    continue
                if not value.startswith("data:image/"):
                    self.stderr.write(self.style.WARNING(f"  {model.__name__} #{obj.pk}: format ignoré"))
                    skipped += 1
                    continue
                if limit and total >= limit:
                    self.stdout.write("Limite atteinte.")
                    break
                total += 1
                if dry_run:
                    self.stdout.write(f"  À transférer : {model.__name__} #{obj.pk}")
                    continue
                try:
                    reference = store_image_data(value, folder)
                    setattr(obj, field, reference)
                    obj.save(update_fields=[field])
                    copied += 1
                    self.stdout.write(self.style.SUCCESS(f"  Copié : {model.__name__} #{obj.pk}"))
                except Exception as exc:
                    failed += 1
                    self.stderr.write(self.style.ERROR(f"  Échec {model.__name__} #{obj.pk}: {exc}"))
            if limit and total >= limit:
                break

        self.stdout.write(
            f"\nBilan — détectées : {total}, copiées : {copied}, ignorées : {skipped}, échecs : {failed}."
        )
        if dry_run:
            self.stdout.write("Simulation uniquement : aucune donnée n'a été modifiée.")
        if failed:
            raise CommandError("Certains transferts ont échoué. Les données Base64 d'origine ont été conservées pour ces éléments.")
