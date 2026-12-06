from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):
    dependencies = [("store", "0026_normalize_existing_project_urls")]
    operations = [
        migrations.AddField(model_name="visitor", name="visit_count", field=models.PositiveIntegerField(default=1)),
        migrations.CreateModel(name="UserLoginEvent", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("kind", models.CharField(db_index=True, max_length=20)),
            ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
            ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="login_events", to="auth.user")),
        ], options={"ordering": ["-created_at"]}),
        migrations.AddIndex(model_name="userloginevent", index=models.Index(fields=["user", "created_at"], name="ws_login_user_created_idx")),
        migrations.CreateModel(name="VisitorVisit", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
            ("visitor", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="visits", to="store.visitor")),
        ], options={"ordering": ["-created_at"]}),
        migrations.AddIndex(model_name="visitorvisit", index=models.Index(fields=["visitor", "created_at"], name="ws_visit_visitor_created_idx")),
    ]
