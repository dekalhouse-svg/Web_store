from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("store", "0031_pwa_installation"),
    ]

    operations = [
        migrations.AlterField(
            model_name="pushsubscription",
            name="user",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="webpush_subscriptions", to="auth.user"),
        ),
        migrations.AddField(
            model_name="pushsubscription",
            name="subscriber_id",
            field=models.CharField(blank=True, db_index=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="pushsubscription",
            name="app",
            field=models.CharField(choices=[("user", "Espace utilisateur"), ("dev", "Espace développeur")], db_index=True, default="user", max_length=10),
        ),
    ]
