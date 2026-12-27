# Generated for confirmed WEB STORE PWA installation metrics.
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("store", "0030_rename_store_pend_expire_idx_store_pendi_expires_71f4c0_idx_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="PWAInstallation",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("installation_id", models.CharField(max_length=64)),
                ("app", models.CharField(choices=[("user", "Espace utilisateur"), ("dev", "Espace développeur")], db_index=True, max_length=10)),
                ("installed_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("last_confirmed_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "indexes": [models.Index(fields=["app", "installed_at"], name="ws_pwa_app_installed_idx")],
                "constraints": [models.UniqueConstraint(fields=("installation_id", "app"), name="unique_pwa_installation_app")],
            },
        ),
    ]
