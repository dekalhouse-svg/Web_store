from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("auth", "0012_alter_user_first_name_max_length"),
        ("store", "0028_login_attempt_ip_hash"),
    ]

    operations = [
        migrations.CreateModel(
            name="RecommendedProject",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("created_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="configured_project_recommendations", to="auth.user")),
                ("project", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="editorial_recommendation", to="store.project")),
                ("categories", models.ManyToManyField(blank=True, related_name="recommended_projects", to="store.category")),
            ],
            options={"ordering": ["-updated_at"]},
        ),
    ]
