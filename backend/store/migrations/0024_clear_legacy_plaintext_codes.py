from django.db import migrations


def clear_legacy_plaintext_codes(apps, schema_editor):
    DeveloperProfile = apps.get_model("store", "DeveloperProfile")
    DeveloperProfile.objects.exclude(verification_code="").update(verification_code="")
    DeveloperProfile.objects.exclude(reset_code="").update(reset_code="")
    DeveloperProfile.objects.filter(code_created_at__isnull=False).update(code_created_at=None)


class Migration(migrations.Migration):
    dependencies = [("store", "0023_login_lockouts_email_quotas")]

    operations = [
        migrations.RunPython(clear_legacy_plaintext_codes, migrations.RunPython.noop),
    ]
