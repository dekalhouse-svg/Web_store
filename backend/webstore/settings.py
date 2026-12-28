import os
from pathlib import Path
import dj_database_url
BASE_DIR = Path(__file__).resolve().parent.parent
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"
# Une icône de 5 Mo encodée en Base64 dépasse 6,6 Mo dans le JSON.
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
WS_AUTH_COOKIE_SAMESITE = os.environ.get("WS_AUTH_COOKIE_SAMESITE", "None").strip().capitalize()
if WS_AUTH_COOKIE_SAMESITE not in {"Lax", "Strict", "None"}:
    WS_AUTH_COOKIE_SAMESITE = "None"
WS_VISITOR_COOKIE_SAMESITE = os.environ.get("WS_VISITOR_COOKIE_SAMESITE", "None").strip().capitalize()
if WS_VISITOR_COOKIE_SAMESITE not in {"Lax", "Strict", "None"}:
    WS_VISITOR_COOKIE_SAMESITE = "None"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "").strip()
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = "local-development-only-insecure-key-change-before-deploying"
    else:
        raise RuntimeError("DJANGO_SECRET_KEY doit être configurée en production.")
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if h.strip()]
if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
    if not DEBUG:
        raise RuntimeError("DJANGO_ALLOWED_HOSTS doit contenir des hôtes explicites en production.")

CORS_ALLOWED_ORIGINS = {
    origin.strip().rstrip("/")
    for origin in os.environ.get("CORS_ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
}
# Origines officielles des espaces WEB STORE.
# Les origines Render historiques restent compatibles avec les déploiements existants.
CORS_ALLOWED_ORIGINS.update({
    "https://web-store.site",
    "https://www.web-store.site",
    "https://dev.web-store.site",
    "https://web-store-74me.onrender.com",
    "https://web-store-dev.onrender.com",
    "https://store-by-dekal.onrender.com",
})
if DEBUG:
    CORS_ALLOWED_ORIGINS.update({
        "http://localhost:5500", "http://127.0.0.1:5500",
        "http://localhost:5501", "http://127.0.0.1:5501",
        "http://localhost:8000", "http://127.0.0.1:8000",
    })

INSTALLED_APPS = [
    "django.contrib.auth", "django.contrib.contenttypes", "django.contrib.sessions",
    "django.contrib.messages", "django.contrib.staticfiles",
    "store",
]
MIDDLEWARE = [
    # CORS doit envelopper les autres middlewares pour ajouter les en-têtes
    # même lorsque Django transforme une exception en réponse HTTP 500.
    "store.middleware.CORSMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
]
ROOT_URLCONF = "webstore.urls"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [],
    "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]
WSGI_APPLICATION = "webstore.wsgi.application"

DATABASE_URL = os.environ.get("DATABASE_URL")

if DATABASE_URL:
    DATABASES = {
        "default": dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=600,
            ssl_require=not DEBUG,
        )
    }
elif DEBUG:
    # En local, DB_PATH est désormais réellement utilisé; SQLite évite
    # d'exiger un serveur PostgreSQL avant le premier test.
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": os.environ.get("DB_PATH", str(BASE_DIR / "db.sqlite3")),
        }
    }
else:
    raise RuntimeError("DATABASE_URL doit être configurée en production.")
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
LANGUAGE_CODE = "fr-fr"
TIME_ZONE = os.environ.get("DJANGO_TIME_ZONE", "Africa/Lubumbashi")
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
PASSWORD_RESET_TIMEOUT = 3600
# E-mails transactionnels : Brevo est le fournisseur par défaut.
# L'expéditeur et la clé se changent dans les variables Render, sans code.
EMAIL_PROVIDER = os.environ.get("EMAIL_PROVIDER", "brevo").strip().lower()
BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "").strip()
EMAIL_FROM_NAME = os.environ.get("EMAIL_FROM_NAME", "WEB STORE").strip()
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "no-reply@webstore.local").strip()
REQUIRE_EMAIL_VERIFICATION = os.environ.get("REQUIRE_EMAIL_VERIFICATION", "true").lower() == "true"

def _env_int(name, default, minimum=1, maximum=86400):
    try:
        value = int(os.environ.get(name, str(default)))
    except (TypeError, ValueError):
        value = default
    return max(minimum, min(value, maximum))

EMAIL_VERIFICATION_CODE_TTL_MINUTES = _env_int("EMAIL_VERIFICATION_CODE_TTL_MINUTES", 10, 1, 1440)
EMAIL_PASSWORD_RESET_CODE_TTL_MINUTES = _env_int("EMAIL_PASSWORD_RESET_CODE_TTL_MINUTES", 10, 1, 1440)
EMAIL_CODE_MAX_ATTEMPTS = _env_int("EMAIL_CODE_MAX_ATTEMPTS", 5, 1, 20)
EMAIL_RESEND_COOLDOWN_SECONDS = _env_int("EMAIL_RESEND_COOLDOWN_SECONDS", 60, 1, 3600)

# SMTP facultatif : EMAIL_PROVIDER=smtp pour utiliser cette configuration.
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
if os.environ.get("EMAIL_HOST"):
    EMAIL_HOST = os.environ.get("EMAIL_HOST")
    EMAIL_PORT = _env_int("EMAIL_PORT", 587, 1, 65535)
    EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
    EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
    EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "true").lower() == "true"
    EMAIL_USE_SSL = os.environ.get("EMAIL_USE_SSL", "false").lower() == "true"
    if EMAIL_PROVIDER == "smtp":
        EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"

# Web Push (facultatif tant que les clés VAPID ne sont pas configurées).
WEBPUSH_VAPID_PUBLIC_KEY = os.environ.get("WEBPUSH_VAPID_PUBLIC_KEY", "").strip()
WEBPUSH_VAPID_PRIVATE_KEY = os.environ.get("WEBPUSH_VAPID_PRIVATE_KEY", "").strip()
WEBPUSH_VAPID_SUBJECT = os.environ.get("WEBPUSH_VAPID_SUBJECT", "mailto:dekalhouse@gmail.com").strip()

# En-têtes de sécurité HTTP (API servie par Django).
SECURE_CONTENT_TYPE_NOSNIFF = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = os.environ.get("SECURE_SSL_REDIRECT", "true").lower() == "true"
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True

# Google Identity Services (client ID public, vérification du jeton côté serveur).
GOOGLE_OAUTH_CLIENT_ID = os.environ.get("GOOGLE_OAUTH_CLIENT_ID", "").strip()

# Cache Redis (facultatif en local; activé en production via REDIS_URL).
REDIS_URL = os.environ.get("REDIS_URL", "").strip()
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": REDIS_URL,
            "OPTIONS": {"db": 0},
            "TIMEOUT": 60,
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "web-store-local-cache",
            "TIMEOUT": 60,
        }
    }
