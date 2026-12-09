"""Dedicated Redis image database store with SHA-256 deduplication.

Stores uploaded underwater images on disk (`backend/uploaded_images/`) and
persists their detection entries in a dedicated Redis DB (`REDIS_IMAGE_DB=1`)
with an automatic file-backed persistent JSON mirror (`backend/redis_images_store.json`)
so uploaded images and results survive restarts even without a local Redis server.
"""

from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
from typing import Any

from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.dirname(__file__)
UPLOAD_DIR = os.path.join(BASE_DIR, "uploaded_images")
STORE_FILE = os.path.join(BASE_DIR, "redis_images_store.json")


class PersistentImageStore:
    """Persistent Redis-compatible store for deduplicated image entries."""

    def __init__(self) -> None:
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        self._redis = None
        self.backend_name = "persistent_json_store"

        # Skip Redis connection for local development
        self._redis = None

        self._state = self._load_file()

    def _load_file(self) -> dict[str, Any]:
        if os.path.exists(STORE_FILE):
            try:
                with open(STORE_FILE, "r", encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict) and "by_hash" in data and "order" in data:
                    return data
            except Exception:
                pass
        return {"by_hash": {}, "order": []}

    def _save_file(self) -> None:
        with open(STORE_FILE, "w", encoding="utf-8") as f:
            json.dump(self._state, f, indent=2)

    @staticmethod
    def compute_hash(content: bytes) -> str:
        return hashlib.sha256(content).hexdigest()

    @staticmethod
    def _safe_ext(filename: str | None) -> str:
        if filename and "." in filename:
            ext = filename.rsplit(".", 1)[-1].lower()
            if ext in {"jpg", "jpeg", "png", "webp", "bmp"}:
                return ext
        return "png"

    def get_by_hash(self, image_hash: str) -> dict[str, Any] | None:
        if self._redis is not None:
            raw = self._redis.get(f"aqua:img:hash:{image_hash}")
            if raw:
                return json.loads(raw)
        return self._state["by_hash"].get(image_hash)

    def save_entry(
        self,
        image_hash: str,
        content: bytes,
        filename: str,
        report: dict[str, Any],
        record_id: str,
    ) -> dict[str, Any]:
        ext = self._safe_ext(filename)
        stored_filename = f"{image_hash[:20]}.{ext}"
        stored_path = os.path.join(UPLOAD_DIR, stored_filename)
        if not os.path.exists(stored_path):
            with open(stored_path, "wb") as f:
                f.write(content)

        entry = {
            "record_id": record_id,
            "image_hash": image_hash,
            "filename": filename,
            "stored_filename": stored_filename,
            "image_url": f"/api/classifier/images/{stored_filename}",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "objects_detected": report["objects_detected"],
            "waste_categories_count": report["waste_categories_count"],
            "category_counts": report["category_counts"],
            "cleanup_priority": report["cleanup_priority"],
            "top_confidence": max((d["confidence"] for d in report["detections"]), default=0.0),
            "report": report,
        }

        if self._redis is not None:
            self._redis.set(f"aqua:img:hash:{image_hash}", json.dumps(entry))
            self._redis.lpush("aqua:img:entries", image_hash)
            self._redis.ltrim("aqua:img:entries", 0, 99)

        self._state["by_hash"][image_hash] = entry
        if image_hash not in self._state["order"]:
            self._state["order"].insert(0, image_hash)
        self._state["order"] = self._state["order"][:100]
        self._save_file()
        return entry

    def list_entries(self, limit: int = 30) -> list[dict[str, Any]]:
        if self._redis is not None:
            hashes = self._redis.lrange("aqua:img:entries", 0, limit - 1)
            out: list[dict[str, Any]] = []
            for h in hashes:
                item = self.get_by_hash(h)
                if item:
                    out.append(item)
            if out:
                return out

        return [
            self._state["by_hash"][h]
            for h in self._state["order"][:limit]
            if h in self._state["by_hash"]
        ]

    def delete_by_record_id(self, record_id: str) -> bool:
        """Delete a record by its record_id."""
        # Find the hash for this record_id
        hash_to_delete = None
        for h, entry in self._state["by_hash"].items():
            if entry.get("record_id") == record_id:
                hash_to_delete = h
                break

        if not hash_to_delete:
            return False

        # Delete from Redis if available
        if self._redis is not None:
            self._redis.delete(f"aqua:img:hash:{hash_to_delete}")
            self._redis.lrem("aqua:img:entries", 0, hash_to_delete)

        # Delete from file
        entry = self._state["by_hash"].get(hash_to_delete)
        if entry:
            stored_filename = entry.get("stored_filename")
            if stored_filename:
                stored_path = os.path.join(UPLOAD_DIR, stored_filename)
                if os.path.exists(stored_path):
                    try:
                        os.remove(stored_path)
                    except Exception:
                        pass

        # Remove from state
        del self._state["by_hash"][hash_to_delete]
        if hash_to_delete in self._state["order"]:
            self._state["order"].remove(hash_to_delete)
        self._save_file()
        return True


image_store = PersistentImageStore()
