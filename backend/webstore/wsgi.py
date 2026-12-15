import logging
import os

from django.core.management import call_command
from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "webstore.settings")

logger = logging.getLogger(__name__)
application = get_wsgi_application()

# On Render Free, there is no interactive Shell for one-off management
# commands. Run the idempotent legacy-image migration when the new WSGI
# application starts, after Django has initialized and the deployment has
# stopped serving the previous version.
if os.environ.get("R2_AUTO_MIGRATE_ON_STARTUP", "true").strip().lower() == "true":
    try:
        from store.object_storage import is_r2_configured

        if is_r2_configured():
            call_command("migrate_images_to_r2", verbosity=1)
        else:
            logger.info("Cloudflare R2 is not configured; skipping legacy image migration.")
    except Exception:
        # Never prevent WEB STORE from starting because an optional image
        # migration failed. Failed rows keep their original Base64 value and
        # will be retried on the next deployment/restart.
        logger.exception("Cloudflare R2 image migration did not finish; WEB STORE will continue starting.")
