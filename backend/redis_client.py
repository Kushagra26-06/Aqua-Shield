"""Redis cache client with transparent in-memory TTL fallback."""

from __future__ import annotations

import json
import os
import time
from dotenv import load_dotenv

load_dotenv()


class MemoryFallbackCache:
    """Thread-safe-enough local fallback when Redis server or package is absent."""

    def __init__(self):
        self._kv: dict[str, tuple[str, float | None]] = {}
        self._sets: dict[str, set[str]] = {}
        self._lists: dict[str, list[str]] = {}

    def ping(self) -> bool:
        return True

    def get(self, key: str):
        item = self._kv.get(key)
        if not item:
            return None
        val, exp = item
        if exp is not None and time.time() > exp:
            self._kv.pop(key, None)
            return None
        return val

    def set(self, key: str, value: str, ex: int | None = None):
        exp = (time.time() + ex) if ex else None
        self._kv[key] = (str(value), exp)
        return True

    def setex(self, key: str, seconds: int, value: str):
        return self.set(key, value, ex=seconds)

    def scan_iter(self, match: str = "*"):
        prefix = match.rstrip("*")
        for k in list(self._kv.keys()):
            if k.startswith(prefix):
                yield k

    def sadd(self, key: str, *values: str):
        bucket = self._sets.setdefault(key, set())
        bucket.update(values)
        return len(values)

    def smembers(self, key: str):
        return set(self._sets.get(key, set()))

    def lpush(self, key: str, *values: str):
        lst = self._lists.setdefault(key, [])
        for v in values:
            lst.insert(0, str(v))
        return len(lst)

    def ltrim(self, key: str, start: int, end: int):
        lst = self._lists.get(key, [])
        self._lists[key] = lst[start : (end + 1 if end >= 0 else None)]
        return True

    def lrange(self, key: str, start: int, end: int):
        lst = self._lists.get(key, [])
        return lst[start : (end + 1 if end >= 0 else None)]


def _build_redis_client():
    # Force in-memory fallback for local development without Redis server
    print("Using in-memory cache fallback (Redis connection skipped).")
    return MemoryFallbackCache(), "memory_fallback"


redis_client, CACHE_BACKEND = _build_redis_client()


def init_redis_data():
    """Initialize cached sensor readings, live detections, and regional scores."""
    redis_client.set("sensor:demo_1:turbidity", "1.4")
    redis_client.set("sensor:demo_1:ph", "8.08")
    redis_client.set("sensor:demo_1:flow_rate", "0.42")
    redis_client.set("sensor:demo_1:temperature", "22.8")
    redis_client.set("sensor:demo_1:location", "32.80,-145.20")

    redis_client.set("pollution:region_1:score", "34.0")
    redis_client.set("pollution:region_2:score", "82.0")
    redis_client.set("pollution:region_3:score", "51.5")
    redis_client.set("pollution:region_4:score", "24.5")

    waste_info = {
        "plastic": {
            "title": "Plastic Waste",
            "description": "Over 8 million tons of plastic enter the ocean every year. Plastic takes 400+ years to decompose, harming marine life through ingestion and entanglement.",
            "harmfulness": "Severe - Causes marine life death, ecosystem disruption",
            "stats": "8M+ tons/year, 400+ years to decompose",
            "color": "cyan",
        },
        "chemical": {
            "title": "Chemical Pollution",
            "description": "Industrial chemicals, pesticides, and heavy metals contaminate ocean waters, causing bioaccumulation in marine food chains and affecting human health.",
            "harmfulness": "Critical - Causes mutations, reproductive failure, cancer",
            "stats": "Thousands of chemicals unregulated in oceans",
            "color": "purple",
        },
        "oil": {
            "title": "Oil Spills",
            "description": "Oil spills coat marine life, destroy habitats, and persist in ecosystems for decades. Even small spills can have devastating local impacts.",
            "harmfulness": "High - Physical coating, toxic, long-term damage",
            "stats": "Major spills: 100+ million gallons lost",
            "color": "amber",
        },
        "microplastic": {
            "title": "Microplastics",
            "description": "Tiny plastic particles (<5mm) are everywhere in the ocean. They're eaten by plankton and accumulate up the food chain, eventually reaching humans.",
            "harmfulness": "Growing - Invisible threat, bioaccumulation",
            "stats": "14M tons on ocean floor, in 90% of sea life",
            "color": "teal",
        },
    }

    for waste_type, info in waste_info.items():
        redis_client.set(f"waste:{waste_type}", json.dumps(info))

    live_detections = [
        {
            "id": "det_01",
            "label": "Surface Plastic Cluster",
            "depth_m": 12,
            "location_id": "pacific_gyre",
            "confidence": 0.91,
            "provenance": "simulated_demo",
        },
        {
            "id": "det_02",
            "label": "Derelict Nylon Netting",
            "depth_m": 1420,
            "location_id": "atlantic_shelf",
            "confidence": 0.84,
            "provenance": "simulated_demo",
        },
    ]
    redis_client.setex("aqua:live_detections", 300, json.dumps(live_detections))
    redis_client.sadd("alerts:active", "demo_alert_1", "demo_alert_2")
    print(f"Cache initialized ({CACHE_BACKEND})")


if __name__ == "__main__":
    init_redis_data()
