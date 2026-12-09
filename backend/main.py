"""FastAPI backend for AQUA marine environmental intelligence platform."""

from __future__ import annotations

import json
import os
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from database import (
    DB_BACKEND,
    EnvironmentalObservation,
    LocationRecord,
    SessionLocal,
    SpeciesRecord,
    WasteObservation,
    init_db,
)
from image_store import UPLOAD_DIR, image_store
from redis_client import CACHE_BACKEND, init_redis_data, redis_client
from waste_classifier import analyze_underwater_image, get_model, train_and_save_model


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        init_db()
    except Exception as exc:
        print(f"DB init warning: {exc}")
    try:
        init_redis_data()
    except Exception as exc:
        print(f"Cache init warning: {exc}")
    try:
        get_model()
    except Exception as exc:
        print(f"Classifier model init warning: {exc}")
    yield


app = FastAPI(title="AQUA — Marine Environmental Intelligence API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _zone_for_depth(depth_m: int) -> str:
    if depth_m < 200:
        return "Sunlight Zone"
    if depth_m < 1000:
        return "Twilight Zone"
    if depth_m < 4000:
        return "Midnight Zone"
    if depth_m < 6000:
        return "Abyssal Zone"
    return "Hadal Zone"


def _compute_ocean_profile(depth_m: int, location_id: str) -> dict:
    """Physically plausible oceanographic depth curve (temperature thermocline,
    oxygen minimum zone around 500-1000m, salinity, pH, turbidity).
    Clearly marked as estimated/simulated unless backed by a direct sensor match."""
    d = max(0, min(11000, depth_m))
    # Surface warmth differs by latitude/location
    surface_temp = {
        "coral_triangle": 28.5,
        "pacific_gyre": 22.8,
        "atlantic_shelf": 16.4,
        "mariana_trench": 27.6,
    }.get(location_id, 24.0)

    # Thermocline curve: rapid drop through 0-1000m, near-freezing ~1.5-2.4C deep, slight adiabatic warming >6000m
    if d <= 200:
        temp = surface_temp - (d / 200.0) * (surface_temp * 0.25)
    elif d <= 1000:
        t200 = surface_temp * 0.75
        temp = t200 - ((d - 200) / 800.0) * (t200 - 4.2)
    elif d <= 6000:
        temp = 4.2 - ((d - 1000) / 5000.0) * 2.7
    else:
        temp = 1.5 + ((d - 6000) / 5000.0) * 1.0  # adiabatic pressure warming in trench

    # Dissolved oxygen: surface high, Oxygen Minimum Zone around 600-900m, moderate in deep ventilated bottom water
    if d <= 750:
        do = 7.4 - (d / 750.0) * 5.2
    elif d <= 3000:
        do = 2.2 + ((d - 750) / 2250.0) * 2.1
    else:
        do = 4.3 - ((d - 3000) / 8000.0) * 0.3

    # pH drops slightly in OMZ then stabilizes
    ph = 8.12 - min(0.46, (d / 1200.0) * 0.42) + (0.05 if d > 3500 else 0.0)
    salinity = 34.4 + (0.8 if location_id == "pacific_gyre" and d < 200 else 0.0) + min(0.35, (d / 4000.0) * 0.35)

    pollution_mult = {
        "pacific_gyre": 1.75,
        "atlantic_shelf": 1.15,
        "coral_triangle": 0.75,
        "mariana_trench": 0.55,
    }.get(location_id, 1.0)

    turbidity = (1.1 if d < 200 else 0.45 if d < 4000 else 0.85) * pollution_mult
    microplastics = (
        max(2.0, (120.0 * (0.25 + 0.75 * max(0.0, 1.0 - d / 1400.0))) * pollution_mult)
    )

    return {
        "depth_m": d,
        "zone": _zone_for_depth(d),
        "temperature_c": round(temp, 1),
        "ph": round(ph, 2),
        "dissolved_oxygen_mg_l": round(do, 1),
        "salinity_ppt": round(salinity, 2),
        "turbidity_ntu": round(turbidity, 2),
        "microplastics_per_m3": round(microplastics, 1),
        "provenance": "simulated_demo",
        "provenance_label": "Simulated Depth Model (Demo Profile)",
    }


@app.get("/")
async def root():
    return {"message": "AQUA — Marine Environmental Intelligence API"}


@app.get("/api/health")
async def health_check():
    cache_ok = False
    try:
        cache_ok = bool(redis_client.ping())
    except Exception:
        cache_ok = False
    return {
        "status": "healthy" if cache_ok else "degraded",
        "database_backend": DB_BACKEND,
        "cache_backend": CACHE_BACKEND,
        "cache_connected": cache_ok,
    }


@app.get("/api/ocean/locations")
async def list_locations(db: Session = Depends(get_db)):
    rows = db.query(LocationRecord).all()
    return {
        "locations": [
            {
                "id": r.id,
                "name": r.name,
                "region": r.region,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "max_depth_m": r.max_depth_m,
                "pollution_index": r.pollution_index,
                "description": r.description,
                "provenance": r.provenance,
            }
            for r in rows
        ]
    }


@app.get("/api/ocean/environment")
async def get_ocean_environment(
    depth: int = Query(0, ge=0, le=11000),
    location_id: str = Query("pacific_gyre"),
    db: Session = Depends(get_db),
):
    bucket = (depth // 25) * 25
    cache_key = f"aqua:env:{location_id}:{bucket}"
    cached = redis_client.get(cache_key)
    if cached:
        payload = json.loads(cached)
        payload["cache_hit"] = True
        return payload

    profile = _compute_ocean_profile(depth, location_id)

    # Check if an observational anchor exists near this depth in PostgreSQL/SQLite
    nearest = (
        db.query(EnvironmentalObservation)
        .filter(EnvironmentalObservation.location_id == location_id)
        .all()
    )
    closest = min(nearest, key=lambda r: abs(r.depth_m - depth), default=None)
    if closest and abs(closest.depth_m - depth) <= 60:
        profile.update({
            "temperature_c": closest.temperature_c,
            "ph": closest.ph,
            "dissolved_oxygen_mg_l": closest.dissolved_oxygen_mg_l,
            "salinity_ppt": closest.salinity_ppt,
            "turbidity_ntu": closest.turbidity_ntu,
            "microplastics_per_m3": closest.microplastics_per_m3,
            "provenance": closest.provenance,
            "provenance_label": f"Reference Observation ({closest.source_note})",
        })

    redis_client.setex(cache_key, 45, json.dumps(profile))
    profile["cache_hit"] = False
    return profile


@app.get("/api/ocean/species")
async def get_species_by_depth(
    depth: int | None = Query(None, ge=0, le=11000),
    db: Session = Depends(get_db),
):
    query = db.query(SpeciesRecord)
    if depth is not None:
        query = query.filter(
            SpeciesRecord.min_depth_m <= depth + 150,
            SpeciesRecord.max_depth_m >= max(0, depth - 150),
        )
    rows = query.all()
    return {
        "species": [
            {
                "id": r.id,
                "common_name": r.common_name,
                "scientific_name": r.scientific_name,
                "animal_type": r.animal_type,
                "zone": r.zone,
                "min_depth_m": r.min_depth_m,
                "max_depth_m": r.max_depth_m,
                "habitat": r.habitat,
                "description": r.description,
                "conservation_status": r.conservation_status,
            }
            for r in rows
        ]
    }


@app.get("/api/ocean/waste-observations")
async def get_waste_observations(
    depth: int | None = Query(None, ge=0, le=11000),
    location_id: str | None = Query(None),
    category: str = Query("all"),
    db: Session = Depends(get_db),
):
    query = db.query(WasteObservation)
    if location_id and location_id != "all":
        query = query.filter(WasteObservation.location_id == location_id)
    if category != "all":
        query = query.filter(WasteObservation.category == category)
    rows = query.all()
    if depth is not None:
        rows = sorted(rows, key=lambda r: abs(r.observed_depth_m - depth))
    return {
        "observations": [
            {
                "id": r.id,
                "location_id": r.location_id,
                "waste_type": r.waste_type,
                "category": r.category,
                "material_type": r.material_type,
                "observed_depth_m": r.observed_depth_m,
                "observation_location": r.observation_location,
                "detection_source": r.detection_source,
                "provenance": r.provenance,
                "environmental_impact": r.environmental_impact,
                "buoyancy": r.buoyancy,
            }
            for r in rows
        ]
    }


@app.get("/api/ocean/live-detections")
async def get_live_detections():
    raw = redis_client.get("aqua:live_detections")
    detections = json.loads(raw) if raw else []
    return {"detections": detections, "cache_backend": CACHE_BACKEND}


@app.post("/api/classifier/analyze")
async def analyze_waste_image(file: UploadFile = File(...)):
    """Run trained underwater waste detection & store deduplicated image + results in Redis."""
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")

    image_hash = image_store.compute_hash(content)
    existing = image_store.get_by_hash(image_hash)
    if existing:
        return {
            **existing["report"],
            "record_id": existing["record_id"],
            "filename": existing["filename"],
            "image_url": existing["image_url"],
            "image_hash": image_hash,
            "timestamp": existing["timestamp"],
            "storage_backend": image_store.backend_name,
            "deduplicated": True,
        }

    try:
        report = analyze_underwater_image(content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    record_id = f"det_{uuid.uuid4().hex[:10]}"
    filename = file.filename or "uploaded_image.jpg"
    entry = image_store.save_entry(
        image_hash=image_hash,
        content=content,
        filename=filename,
        report=report,
        record_id=record_id,
    )

    redis_summary = {
        "record_id": record_id,
        "image_hash": image_hash,
        "filename": filename,
        "image_url": entry["image_url"],
        "timestamp": entry["timestamp"],
        "objects_detected": report["objects_detected"],
        "waste_categories_count": report["waste_categories_count"],
        "category_counts": report["category_counts"],
        "cleanup_priority": report["cleanup_priority"],
        "top_confidence": entry["top_confidence"],
    }
    redis_client.set(f"aqua:classifier:record:{record_id}", json.dumps({**redis_summary, **report}), ex=86400)
    redis_client.lpush("aqua:classifier:detections", json.dumps(redis_summary))
    redis_client.ltrim("aqua:classifier:detections", 0, 29)

    return {
        **report,
        "record_id": record_id,
        "filename": filename,
        "image_url": entry["image_url"],
        "image_hash": image_hash,
        "timestamp": entry["timestamp"],
        "storage_backend": image_store.backend_name,
        "deduplicated": False,
    }


@app.get("/api/classifier/history")
async def get_classifier_history():
    """Retrieve stored deduplicated image entries & detection records."""
    records = image_store.list_entries(limit=30)
    return {"records": records, "storage_backend": image_store.backend_name}


@app.delete("/api/classifier/record/{record_id}")
async def delete_classifier_record(record_id: str):
    """Delete a stored detection record by record_id."""
    success = image_store.delete_by_record_id(record_id)
    if not success:
        raise HTTPException(status_code=404, detail="Record not found.")
    return {"status": "deleted", "record_id": record_id}


@app.get("/api/classifier/images/{image_filename}")
async def get_stored_image(image_filename: str):
    """Serve a stored uploaded underwater image safely."""
    safe_name = os.path.basename(image_filename)
    full_path = os.path.join(UPLOAD_DIR, safe_name)
    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail="Stored image not found.")
    return FileResponse(full_path)


@app.post("/api/classifier/retrain")
async def retrain_classifier():
    """Retrain the underwater debris classifier model."""
    model = train_and_save_model()
    return {
        "status": "trained",
        "train_accuracy": model.train_accuracy,
        "classes": model.classes,
    }


@app.get("/api/sensor/{sensor_id}")
async def get_sensor_data(sensor_id: str):
    data = {
        "turbidity": redis_client.get(f"sensor:{sensor_id}:turbidity"),
        "ph": redis_client.get(f"sensor:{sensor_id}:ph"),
        "flow_rate": redis_client.get(f"sensor:{sensor_id}:flow_rate"),
        "temperature": redis_client.get(f"sensor:{sensor_id}:temperature"),
        "location": redis_client.get(f"sensor:{sensor_id}:location"),
    }
    return {"sensor_id": sensor_id, "data": data}


@app.get("/api/pollution/regions")
async def get_pollution_regions():
    regions = {}
    for key in redis_client.scan_iter("pollution:region_*:score"):
        region_id = key.split(":")[1]
        score = redis_client.get(key)
        if score is not None:
            regions[region_id] = float(score)
    return {"regions": regions}


@app.get("/api/waste")
async def get_waste_info():
    waste_data = {}
    for key in redis_client.scan_iter("waste:*"):
        waste_type = key.split(":")[1]
        data = redis_client.get(key)
        waste_data[waste_type] = json.loads(data) if data else None
    return {"waste": waste_data}


@app.get("/api/alerts")
async def get_alerts():
    alerts = redis_client.smembers("alerts:active")
    return {"active_alerts": list(alerts)}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
