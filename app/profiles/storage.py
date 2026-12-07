"""Photo files"""
"""files are saved on the server's disk in the media/ folder and served at /media"""

from pathlib import Path
from uuid import UUID, uuid4
MEDIA_DIR = Path(__file__).resolve().parents[2] / "media"
MEDIA_DIR.mkdir(exist_ok=True)
MAX_BYTES = 5 * 1024 * 1024        # 5 MB per photo


def image_type(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None

def save(user_id: UUID, data: bytes, extension: str) -> str:
    key = f"{user_id}/{uuid4().hex}.{extension}"
    path = MEDIA_DIR / key
    path.parent.mkdir(exist_ok=True)
    path.write_bytes(data)
    return key

def delete(keys: list[str]) -> None:
    for key in keys:
        (MEDIA_DIR / key).unlink(missing_ok=True)
