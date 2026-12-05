import re
from django.db import migrations


def normalize_existing_project_urls(apps, schema_editor):
    Project = apps.get_model("store", "Project")
    # %20 is an encoded space. Remove it as well as literal whitespace.
    for project in Project.objects.only("id", "url").iterator(chunk_size=500):
        cleaned = re.sub(r"%20|\s+", "", project.url or "", flags=re.IGNORECASE)
        if cleaned != project.url:
            Project.objects.filter(pk=project.pk).update(url=cleaned)


class Migration(migrations.Migration):
    dependencies = [("store", "0025_admin_audit_log")]

    operations = [
        migrations.RunPython(normalize_existing_project_urls, migrations.RunPython.noop),
    ]
