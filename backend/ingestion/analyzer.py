"""
Gemini 2.5 Flash vision + text analyzer.
Fetches the post image, base64-encodes it, and asks Gemini to return structured JSON.
"""
import os
import json
import base64
import logging
import uuid
from typing import Dict, Any, Optional
import httpx

from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

logger = logging.getLogger(__name__)

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")
GEMINI_MODEL = "gemini-2.5-flash"

SYSTEM_PROMPT = (
    "You analyze Instagram posts (image + caption) for a cultural-discovery platform "
    "focused on venues, food, events, hotels, stays, and experiences. "
    "Return ONLY a compact JSON object, no markdown, no prose. Schema:\n"
    "{\n"
    '  "category": one of ["food","cafe","hotel","stay","event","venue","travel","art","fashion","lifestyle","other"],\n'
    '  "content_type": one of ["promotion","storytelling","offer","info","review","announcement","other"],\n'
    '  "vibe": one of ["luxury","budget","aesthetic","cozy","chic","vibrant","minimal","rustic","party","family","romantic","casual","other"],\n'
    '  "scene": short phrase of the primary scene/setting,\n'
    '  "objects": [up to 8 concrete objects visible],\n'
    '  "tags": [up to 10 lowercase keywords useful for search — include location words, cuisine, style, mood],\n'
    '  "summary": one 1-2 sentence human summary combining image and caption\n'
    "}"
)


async def _download_image_b64(url: str, max_bytes: int = 6_000_000) -> Optional[tuple[str, str]]:
    """Download the image and return (base64, mime). Returns None on failure."""
    try:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
            r = await client.get(url)
            r.raise_for_status()
            data = r.content
            if len(data) > max_bytes:
                data = data[:max_bytes]  # safety trim
            mime = r.headers.get("content-type", "image/jpeg").split(";")[0].strip()
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                mime = "image/jpeg"
            return base64.b64encode(data).decode("utf-8"), mime
    except Exception as e:
        logger.warning(f"Image download failed for {url}: {e}")
        return None


async def download_image(url: str, max_bytes: int = 6_000_000) -> Optional[tuple[bytes, str]]:
    """Download image and return (raw_bytes, mime). Used for re-hosting to object storage."""
    try:
        async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as client:
            r = await client.get(url)
            r.raise_for_status()
            data = r.content
            if len(data) > max_bytes:
                data = data[:max_bytes]
            mime = r.headers.get("content-type", "image/jpeg").split(";")[0].strip()
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                mime = "image/jpeg"
            return data, mime
    except Exception as e:
        logger.warning(f"Image download failed for {url}: {e}")
        return None


def _safe_json_parse(text: str) -> Dict[str, Any]:
    """Pull the first JSON object out of the model response."""
    if not text:
        return {}
    t = text.strip()
    # strip markdown fences
    if t.startswith("```"):
        t = t.strip("`")
        if t.lower().startswith("json"):
            t = t[4:]
    # find first { and last }
    start = t.find("{")
    end = t.rfind("}")
    if start == -1 or end == -1:
        return {}
    try:
        return json.loads(t[start : end + 1])
    except json.JSONDecodeError:
        return {}


async def analyze_post(image_url: str, caption: str, image_bytes: bytes | None = None, image_mime: str = "image/jpeg") -> Dict[str, Any]:
    """
    Analyze one Instagram post. Returns structured dict matching the schema in SYSTEM_PROMPT.
    If `image_bytes` is provided, skips the download (caller already has the bytes).
    Falls back to a minimal dict if anything fails — never raises.
    """
    if not EMERGENT_LLM_KEY:
        logger.error("EMERGENT_LLM_KEY missing")
        return {}

    fallback = {
        "category": "other",
        "content_type": "other",
        "vibe": "other",
        "scene": "",
        "objects": [],
        "tags": [],
        "summary": (caption or "")[:240],
    }

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"ig-analyze-{uuid.uuid4()}",
            system_message=SYSTEM_PROMPT,
        ).with_model("gemini", GEMINI_MODEL)

        text_prompt = (
            f"Caption:\n{caption or '(no caption)'}\n\n"
            "Analyze the image and caption together and return the JSON object."
        )

        file_contents = []
        if image_bytes:
            b64 = base64.b64encode(image_bytes).decode("utf-8")
            file_contents.append(ImageContent(image_base64=b64))
        elif image_url:
            img = await _download_image_b64(image_url)
            if img:
                b64, _mime = img
                file_contents.append(ImageContent(image_base64=b64))

        msg = UserMessage(text=text_prompt, file_contents=file_contents or None)
        resp = await chat.send_message(msg)
        parsed = _safe_json_parse(resp if isinstance(resp, str) else str(resp))
        if not parsed:
            logger.warning("Gemini response not parseable; using fallback")
            return fallback
        # merge with fallback to ensure all keys exist
        return {**fallback, **parsed}
    except Exception as e:
        logger.exception(f"analyze_post failed: {e}")
        return fallback
