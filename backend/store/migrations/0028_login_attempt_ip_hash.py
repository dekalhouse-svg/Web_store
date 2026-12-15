from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("store", "0027_user_login_events_and_visitor_counts")]

    operations = [
        migrations.AddField(
            model_name="loginattempt",
            name="ip_hash",
            field=models.CharField(default="legacy", db_index=True, max_length=64),
        ),
        migrations.RemoveConstraint(
            model_name="loginattempt",
            name="unique_login_attempt_email_kind",
        ),
        migrations.AddConstraint(
            model_name="loginattempt",
            constraint=models.UniqueConstraint(
                fields=("email", "kind", "ip_hash"),
                name="unique_login_attempt_email_kind_ip",
            ),
        ),
    ]
