"""
Persistent Image Storage Service.
Supports Cloudinary cloud object storage when configured (recommended for cloud PaaS
platforms with ephemeral disks such as Render) and falls back seamlessly to local
filesystem storage (backend/uploads/products/) for local development and tests.
"""
import hashlib
import ipaddress
import mimetypes
import os
import time
from urllib.parse import urlparse
import requests
from flask import current_app
from werkzeug.utils import secure_filename


class StorageService:
    """Handles storing and reading product images across local disk and Cloudinary."""

    ALLOWED_IMAGE_MIMES = {'image/jpeg', 'image/png', 'image/webp'}
    MAX_REMOTE_BYTES = 10 * 1024 * 1024  # 10 MB safety cap when downloading remote images

    @classmethod
    def get_cloudinary_config(cls) -> dict | None:
        """
        Reads Cloudinary credentials from Flask config or environment variables.
        Supports either CLOUDINARY_URL or separate CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET.
        """
        cloudinary_url = (current_app.config.get('CLOUDINARY_URL') or os.getenv('CLOUDINARY_URL') or '').strip()
        if cloudinary_url.startswith('cloudinary://'):
            parsed = urlparse(cloudinary_url)
            if parsed.hostname and parsed.username and parsed.password:
                return {
                    'cloud_name': parsed.hostname,
                    'api_key': parsed.username,
                    'api_secret': parsed.password,
                    'folder': (current_app.config.get('CLOUDINARY_FOLDER') or os.getenv('CLOUDINARY_FOLDER') or 'artisan-marketplace/products').strip('/')
                }

        cloud_name = (current_app.config.get('CLOUDINARY_CLOUD_NAME') or os.getenv('CLOUDINARY_CLOUD_NAME') or '').strip()
        api_key = (current_app.config.get('CLOUDINARY_API_KEY') or os.getenv('CLOUDINARY_API_KEY') or '').strip()
        api_secret = (current_app.config.get('CLOUDINARY_API_SECRET') or os.getenv('CLOUDINARY_API_SECRET') or '').strip()

        if cloud_name and api_key and api_secret:
            return {
                'cloud_name': cloud_name,
                'api_key': api_key,
                'api_secret': api_secret,
                'folder': (current_app.config.get('CLOUDINARY_FOLDER') or os.getenv('CLOUDINARY_FOLDER') or 'artisan-marketplace/products').strip('/')
            }
        return None

    @classmethod
    def is_cloud_configured(cls) -> bool:
        return cls.get_cloudinary_config() is not None

    @classmethod
    def get_upload_folder(cls) -> str:
        """Returns the normalized absolute local upload folder path."""
        folder = current_app.config.get('UPLOAD_FOLDER')
        if not folder:
            folder = os.path.join(current_app.root_path, '..', 'uploads', 'products')
        abs_folder = os.path.abspath(folder)
        os.makedirs(abs_folder, exist_ok=True)
        return abs_folder

    @classmethod
    def resolve_local_path(cls, image_url_or_filename: str) -> str | None:
        """Safely resolves a local upload URL or filename inside UPLOAD_FOLDER."""
        if not image_url_or_filename:
            return None
        clean_part = image_url_or_filename.split('?')[0].strip()
        filename = secure_filename(os.path.basename(clean_part))
        if not filename:
            return None
        upload_folder = cls.get_upload_folder()
        candidate = os.path.abspath(os.path.join(upload_folder, filename))
        if not (candidate == upload_folder or candidate.startswith(upload_folder + os.sep)):
            return None
        return candidate

    @classmethod
    def upload_image_bytes(
        cls,
        image_bytes: bytes,
        filename: str,
        content_type: str = 'image/jpeg'
    ) -> tuple[str | None, str | None]:
        """
        Persists validated image bytes to Cloudinary if configured, else to local disk.
        Returns (image_url, error_message).
        """
        safe_name = secure_filename(filename)
        if not safe_name:
            return None, 'Invalid filename.'

        cfg = cls.get_cloudinary_config()
        if cfg:
            public_id = os.path.splitext(safe_name)[0]
            timestamp = str(int(time.time()))
            params_to_sign = f"folder={cfg['folder']}&public_id={public_id}&timestamp={timestamp}{cfg['api_secret']}"
            signature = hashlib.sha1(params_to_sign.encode('utf-8')).hexdigest()

            upload_endpoint = f"https://api.cloudinary.com/v1_1/{cfg['cloud_name']}/image/upload"
            try:
                resp = requests.post(
                    upload_endpoint,
                    data={
                        'api_key': cfg['api_key'],
                        'timestamp': timestamp,
                        'folder': cfg['folder'],
                        'public_id': public_id,
                        'signature': signature,
                    },
                    files={'file': (safe_name, image_bytes, content_type)},
                    timeout=30,
                )
                if resp.status_code != 200:
                    return None, 'Cloud image storage upload failed. Please try again.'
                payload = resp.json()
                secure_url = payload.get('secure_url')
                if not secure_url:
                    return None, 'Cloud image storage did not return an image URL.'
                return secure_url, None
            except requests.exceptions.Timeout:
                return None, 'Cloud image storage upload timed out. Please try again.'
            except requests.exceptions.RequestException:
                return None, 'Could not connect to cloud image storage service.'

        # Local disk fallback (for local development & test suite)
        dest_path = cls.resolve_local_path(safe_name)
        if not dest_path:
            return None, 'Invalid destination path.'
        try:
            with open(dest_path, 'wb') as f:
                f.write(image_bytes)
            return f"/api/uploads/products/{safe_name}", None
        except OSError:
            return None, 'Failed to store image on server.'

    @classmethod
    def _is_safe_remote_url(cls, url: str) -> bool:
        """Basic SSRF protection: only allow public http(s) URLs, block loopback/private IPs."""
        try:
            parsed = urlparse(url)
            if parsed.scheme not in ('http', 'https') or not parsed.hostname:
                return False
            host = parsed.hostname.lower()
            if host in ('localhost', '127.0.0.1', '::1', '0.0.0.0'):
                return False
            try:
                ip_obj = ipaddress.ip_address(host)
                if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
                    return False
            except ValueError:
                pass
            return True
        except Exception:
            return False

    @classmethod
    def read_image_bytes(cls, image_url: str) -> tuple[bytes | None, str | None, str | None]:
        """
        Loads image bytes and mime type from either local disk (/api/uploads/products/...)
        or an external cloud URL (https://res.cloudinary.com/...).
        Returns (image_bytes, mime_type, error_message).
        """
        if not image_url:
            return None, None, 'No image URL specified.'

        clean_url = image_url.strip()
        if clean_url.startswith('http://') or clean_url.startswith('https://'):
            if not cls._is_safe_remote_url(clean_url):
                return None, None, 'Unsupported or unsafe remote image URL.'
            try:
                resp = requests.get(clean_url, timeout=15)
                if resp.status_code != 200:
                    return None, None, 'Could not retrieve product image from cloud storage.'
                content = resp.content
                if not content or len(content) > cls.MAX_REMOTE_BYTES:
                    return None, None, 'Remote product image size is invalid or exceeds limits.'
                mime_type = (resp.headers.get('Content-Type') or '').split(';')[0].strip().lower()
                if mime_type not in cls.ALLOWED_IMAGE_MIMES:
                    guessed, _ = mimetypes.guess_type(clean_url.split('?')[0])
                    mime_type = guessed if guessed in cls.ALLOWED_IMAGE_MIMES else 'image/jpeg'
                return content, mime_type, None
            except requests.exceptions.RequestException:
                return None, None, 'Failed to download product image from cloud storage.'

        local_path = cls.resolve_local_path(clean_url)
        if not local_path or not os.path.exists(local_path):
            filename = os.path.basename(clean_url)
            return None, None, f"Product image file '{filename}' was not found on the server."

        try:
            with open(local_path, 'rb') as f:
                content = f.read()
            mime_type, _ = mimetypes.guess_type(local_path)
            if mime_type not in cls.ALLOWED_IMAGE_MIMES:
                mime_type = 'image/jpeg'
            return content, mime_type, None
        except OSError:
            return None, None, 'Failed to read product image from server storage.'
