from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("store", "0022_allow_duplicate_developer_usernames")]

    operations = [
        migrations.CreateModel(
            name="LoginLockout",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("scope", models.CharField(choices=[("email", "E-mail"), ("ip", "Adresse IP")], max_length=12)),
                ("key_hash", models.CharField(max_length=64)),
                ("failed_attempts", models.PositiveSmallIntegerField(default=0)),
                ("blocked_until", models.DateTimeField(blank=True, null=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "constraints": [models.UniqueConstraint(fields=("scope", "key_hash"), name="store_login_lockout_scope_key")],
            },
        ),
        migrations.CreateModel(
            name="EmailSendQuota",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("key_hash", models.CharField(max_length=64, unique=True)),
                ("window_started_at", models.DateTimeField(db_index=True)),
                ("count", models.PositiveSmallIntegerField(default=0)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
        ),
    ]
