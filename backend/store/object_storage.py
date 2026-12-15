"""Stockage des images dans Cloudflare R2 via son API S3-compatible.

Les références sont conservées dans les champs texte existants sous la forme
'r2:<object-key>' afin d'éviter une migration de schéma et de garder les
anciennes données Base64 lisibles pendant la migration progressive.
"""
import base64
import os
import uuid
from functools import lru_cache

from botocore.config import Config


_MARKER = "r2:"
_MIME_EXTENSIONS = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
}


def is_r2_reference(value):
    return isinstance(value, str) and value.startswith(_MARKER)


def is_r2_configured():
    keys = ("R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_ENDPOINT")
    present = [bool(os.environ.get(key, "").strip()) for key in keys]
    if any(present) and not all(present):
        raise RuntimeError("La configuration Cloudflare R2 est incomplète.")
    return all(present)


@lru_cache(maxsize=1)
def _client():
    import boto3

    return boto3.client(
        "s3",
        endpoint_url=os.environ["R2_ENDPOINT"].strip().rstrip("/"),
        aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"].strip(),
        aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"].strip(),
        region_name="auto",
        config=Config(signature_version="s3v4"),
    )


def store_image_data(value, folder):
    """Transfère une data URL vers R2 et retourne sa référence; garde le Base64 en local."""
    if not value:
        return ""
    if is_r2_reference(value):
        return value
    if not is_r2_configured():
        return value
    header, separator, encoded = value.partition(",")
    if not separator or not header.startswith("data:image/"):
        raise ValueError("Format d'image invalide pour le stockage.")
    mime = header[5:].split(";")[0].lower()
    extension = _MIME_EXTENSIONS.get(mime)
    if not extension:
        raise ValueError("Format d'image non pris en charge par R2.")
    try:
        raw = base64.b64decode(encoded, validate=True)
    except Exception as exc:
        raise ValueError("Données d'image invalides.") from exc
    if not raw:
        raise ValueError("Image vide.")
    key = f"{folder.strip('/')}/{uuid.uuid4().hex}.{extension}"
    client = _client()
    bucket = os.environ["R2_BUCKET_NAME"].strip()
    client.put_object(
        Bucket=bucket,
        Key=key,
        Body=raw,
        ContentType=mime,
        CacheControl="public, max-age=31536000, immutable",
    )
    # Vérifie que l'objet est bien présent avant d'enregistrer sa référence en base.
    client.head_object(Bucket=bucket, Key=key)
    return _MARKER + key


def signed_asset_url(value, expires_in=604800):
    """Crée un lien temporaire (maximum S3 SigV4: 7 jours) pour un objet privé."""
    if not is_r2_reference(value):
        return value or ""
    if not is_r2_configured():
        raise RuntimeError("La référence R2 existe mais R2 n'est pas configuré.")
    key = value[len(_MARKER):]
    return _client().generate_presigned_url(
        "get_object",
        Params={"Bucket": os.environ["R2_BUCKET_NAME"].strip(), "Key": key},
        ExpiresIn=min(max(int(expires_in), 60), 604800),
    )


def api_asset_value(value):
    """Valeur compatible avec les clients actuels: Base64 historique ou URL signée."""
    return signed_asset_url(value) if is_r2_reference(value) else (value or "")


def api_asset_url(value, fallback=""):
    """URL directe pour les objets R2; sinon conserve l'ancienne route Django."""
    return signed_asset_url(value) if is_r2_reference(value) else fallback
