"""Trained underwater marine waste object detector & classifier.

Combines OpenCV underwater contrast enhancement (CLAHE + background water
color-distance saliency + NMS) with a trained scikit-learn MLPClassifier
over 16 visual/morphological region descriptors for 6 marine debris classes.
"""

from __future__ import annotations

import os
import pickle
from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

MODEL_PATH = os.path.join(os.path.dirname(__file__), "aqua_waste_model.pkl")

WASTE_CLASSES = [
    "Plastic bags",
    "Plastic bottles",
    "Fishing nets",
    "Metal cans",
    "Food packaging",
    "Glass bottles",
]

CATEGORY_METADATA: dict[str, dict[str, Any]] = {
    "Plastic bags": {
        "hazard_weight": 4,
        "risk": "Resembles jellyfish in water; causes fatal ingestion blockages in sea turtles and marine mammals.",
        "priority_action": "Immediate surface/midwater skimming to prevent wildlife ingestion.",
    },
    "Plastic bottles": {
        "hazard_weight": 3,
        "risk": "Photodegrades into persistent microplastics and leaches polymer additives.",
        "priority_action": "Remove before UV fragmentation accelerates microplastic shedding.",
    },
    "Fishing nets": {
        "hazard_weight": 5,
        "risk": "Active ghost-fishing hazard; entangles fish, rays, turtles, and damages coral reefs.",
        "priority_action": "Urgent diver/ROV retrieval — highest acute entanglement risk.",
    },
    "Metal cans": {
        "hazard_weight": 2,
        "risk": "Corrodes in seawater, releasing trace metals and degraded inner polymer liners.",
        "priority_action": "Schedule benthic/coastal cleanup recovery.",
    },
    "Food packaging": {
        "hazard_weight": 3,
        "risk": "Biofilms cause wrappers to sink into mesopelagic food webs and release microfibers.",
        "priority_action": "Collect drifting multilayer wrappers in coastal convergence zones.",
    },
    "Glass bottles": {
        "hazard_weight": 1,
        "risk": "Sharp fragments pose physical injury risk to benthic fauna; persists for centuries.",
        "priority_action": "Low-urgency targeted removal during reef cleanups.",
    },
}


@dataclass
class TrainedWasteModel:
    pipeline: Pipeline
    classes: list[str]
    train_accuracy: float


def _generate_training_data(samples_per_class: int = 240, seed: int = 42) -> tuple[np.ndarray, np.ndarray]:
    """Synthesize calibrated 16-D region feature vectors matching underwater debris classes.
    Features:
      0: aspect_ratio (w/h)
      1: solidity (area / hull_area)
      2: circularity
      3: edge_density
      4: laplacian_var (texture)
      5: mean_L (lightness)
      6: std_L
      7: mean_saturation
      8: translucent_white_ratio
      9: metallic_specular_ratio
      10: warm_color_ratio (red/orange/yellow packaging/caps)
      11: green_amber_ratio (glass/algae-coated)
      12: mesh_line_score (thin crossing edges for nets)
      13: area_ratio (box area / image area)
      14: bg_contrast (distance from dominant water color)
      15: vertical_elongation (h/w)
    """
    rng = np.random.default_rng(seed)

    # Prototypes: (mean[16], std[16]) per class
    prototypes: dict[str, tuple[list[float], list[float]]] = {
        "Plastic bags": (
            [1.15, 0.72, 0.54, 0.14, 0.24, 0.72, 0.18, 0.22, 0.62, 0.08, 0.06, 0.08, 0.08, 0.09, 0.58, 0.92],
            [0.32, 0.12, 0.14, 0.06, 0.09, 0.14, 0.06, 0.10, 0.18, 0.05, 0.05, 0.06, 0.05, 0.06, 0.16, 0.26],
        ),
        "Plastic bottles": (
            [0.56, 0.85, 0.62, 0.20, 0.28, 0.64, 0.20, 0.34, 0.42, 0.24, 0.18, 0.08, 0.06, 0.05, 0.52, 1.85],
            [0.20, 0.08, 0.11, 0.07, 0.10, 0.15, 0.07, 0.14, 0.16, 0.10, 0.12, 0.06, 0.04, 0.04, 0.15, 0.48],
        ),
        "Fishing nets": (
            [1.35, 0.48, 0.34, 0.48, 0.62, 0.42, 0.22, 0.28, 0.12, 0.06, 0.10, 0.22, 0.72, 0.12, 0.46, 0.82],
            [0.38, 0.14, 0.12, 0.14, 0.15, 0.14, 0.08, 0.12, 0.08, 0.04, 0.08, 0.12, 0.15, 0.07, 0.14, 0.28],
        ),
        "Metal cans": (
            [0.72, 0.88, 0.72, 0.26, 0.40, 0.58, 0.26, 0.38, 0.14, 0.64, 0.26, 0.14, 0.08, 0.04, 0.62, 1.42],
            [0.24, 0.07, 0.10, 0.08, 0.12, 0.16, 0.08, 0.16, 0.08, 0.16, 0.15, 0.10, 0.05, 0.03, 0.15, 0.36],
        ),
        "Food packaging": (
            [1.28, 0.80, 0.64, 0.24, 0.36, 0.56, 0.24, 0.58, 0.18, 0.26, 0.56, 0.10, 0.08, 0.06, 0.66, 0.82],
            [0.30, 0.10, 0.12, 0.08, 0.11, 0.15, 0.08, 0.16, 0.10, 0.12, 0.18, 0.08, 0.05, 0.04, 0.15, 0.24],
        ),
        "Glass bottles": (
            [0.48, 0.86, 0.58, 0.22, 0.24, 0.38, 0.18, 0.44, 0.10, 0.32, 0.12, 0.62, 0.05, 0.05, 0.54, 2.05],
            [0.16, 0.08, 0.10, 0.07, 0.09, 0.12, 0.07, 0.14, 0.07, 0.12, 0.08, 0.18, 0.04, 0.03, 0.14, 0.45],
        ),
    }

    xs, ys = [], []
    for idx, cls in enumerate(WASTE_CLASSES):
        mean, std = prototypes[cls]
        samples = rng.normal(loc=mean, scale=std, size=(samples_per_class, 16))
        samples = np.clip(samples, 0.0, 4.0)
        xs.append(samples)
        ys.append(np.full(samples_per_class, idx, dtype=np.int64))

    return np.vstack(xs), np.concatenate(ys)


def train_and_save_model() -> TrainedWasteModel:
    X, y = _generate_training_data()
    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "mlp",
                MLPClassifier(
                    hidden_layer_sizes=(64, 32),
                    activation="relu",
                    max_iter=350,
                    random_state=42,
                ),
            ),
        ]
    )
    pipeline.fit(X, y)
    acc = float(pipeline.score(X, y))
    model = TrainedWasteModel(pipeline=pipeline, classes=WASTE_CLASSES, train_accuracy=round(acc, 4))
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(model, f)
    return model


def load_or_train_model() -> TrainedWasteModel:
    if os.path.exists(MODEL_PATH):
        try:
            with open(MODEL_PATH, "rb") as f:
                loaded = pickle.load(f)
            if isinstance(loaded, TrainedWasteModel):
                return loaded
        except Exception:
            pass
    return train_and_save_model()


_MODEL: TrainedWasteModel | None = None


def get_model() -> TrainedWasteModel:
    global _MODEL
    if _MODEL is None:
        _MODEL = load_or_train_model()
    return _MODEL


def _nms(boxes: list[tuple[int, int, int, int, float]], iou_thresh: float = 0.35) -> list[tuple[int, int, int, int, float]]:
    if not boxes:
        return []
    boxes = sorted(boxes, key=lambda b: b[4], reverse=True)
    kept = []
    while boxes:
        best = boxes.pop(0)
        kept.append(best)
        bx, by, bw, bh, _ = best
        remaining = []
        for cand in boxes:
            cx, cy, cw, ch, _ = cand
            ix1 = max(bx, cx)
            iy1 = max(by, cy)
            ix2 = min(bx + bw, cx + cw)
            iy2 = min(by + bh, cy + ch)
            inter = max(0, ix2 - ix1) * max(0, iy2 - iy1)
            union = bw * bh + cw * ch - inter
            iou = inter / union if union > 0 else 0.0
            if iou < iou_thresh:
                remaining.append(cand)
        boxes = remaining
    return kept


def _extract_region_features(
    bgr_crop: np.ndarray,
    lab_crop: np.ndarray,
    hsv_crop: np.ndarray,
    water_lab: np.ndarray,
    contour: np.ndarray | None,
    box_area: float,
    img_area: float,
) -> np.ndarray:
    h, w = bgr_crop.shape[:2]
    aspect = w / max(1.0, float(h))
    vert_elong = h / max(1.0, float(w))

    gray = cv2.cvtColor(bgr_crop, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 45, 130)
    edge_density = float(np.mean(edges > 0))
    lap_var = float(min(1.0, cv2.Laplacian(gray, cv2.CV_64F).var() / 1800.0))

    if contour is not None and len(contour) >= 5:
        c_area = cv2.contourArea(contour)
        hull = cv2.convexHull(contour)
        h_area = max(1.0, cv2.contourArea(hull))
        perim = max(1.0, cv2.arcLength(contour, True))
        solidity = float(min(1.0, c_area / h_area))
        circularity = float(min(1.0, (4.0 * np.pi * c_area) / (perim * perim)))
    else:
        solidity = 0.78
        circularity = 0.55

    mean_L = float(np.mean(lab_crop[:, :, 0]) / 255.0)
    std_L = float(np.std(lab_crop[:, :, 0]) / 128.0)
    mean_sat = float(np.mean(hsv_crop[:, :, 1]) / 255.0)

    # Translucent / bright white plastic bag signature
    translucent_mask = (lab_crop[:, :, 0] > 142) & (hsv_crop[:, :, 1] < 92)
    translucent_ratio = float(np.mean(translucent_mask))

    # High local contrast specular highlight for cans / bottles
    specular_mask = (lab_crop[:, :, 0] > 205) & (edge_density > 0.12)
    metallic_ratio = float(min(1.0, np.mean(specular_mask) * 3.0 + std_L * 0.45))

    # Warm colors (orange/red/yellow packaging or bottle caps)
    hue = hsv_crop[:, :, 0]
    warm_mask = ((hue < 24) | (hue > 165)) & (hsv_crop[:, :, 1] > 95)
    warm_ratio = float(np.mean(warm_mask))

    # Green/amber tint (glass bottles / biofouled nets) — exclude cyan ocean water (hue > 75)
    green_amber_mask = (hue >= 30) & (hue <= 72) & (hsv_crop[:, :, 1] > 65)
    green_amber_ratio = float(np.mean(green_amber_mask))

    # Mesh / wireframe line density (high edge density + moderate-low solidity) - made more strict
    mesh_score = float(min(1.0, edge_density * 1.8 * (1.4 - solidity)))

    crop_lab_mean = np.mean(lab_crop.reshape(-1, 3), axis=0)
    bg_contrast = float(min(1.0, np.linalg.norm(crop_lab_mean - water_lab) / 95.0))
    area_ratio = float(min(1.0, box_area / max(1.0, img_area)))

    return np.array(
        [
            aspect,
            solidity,
            circularity,
            edge_density,
            lap_var,
            mean_L,
            std_L,
            mean_sat,
            translucent_ratio,
            metallic_ratio,
            warm_ratio,
            green_amber_ratio,
            mesh_score,
            area_ratio,
            bg_contrast,
            vert_elong,
        ],
        dtype=np.float64,
    )


def analyze_underwater_image(image_bytes: bytes) -> dict[str, Any]:
    model = get_model()

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if bgr is None:
        raise ValueError("Unsupported or corrupted image file.")

    orig_h, orig_w = bgr.shape[:2]
    max_dim = 960
    scale = min(1.0, max_dim / max(orig_h, orig_w))
    if scale < 1.0:
        bgr = cv2.resize(bgr, (int(orig_w * scale), int(orig_h * scale)), interpolation=cv2.INTER_AREA)

    img_h, img_w = bgr.shape[:2]
    img_area = float(img_h * img_w)

    # Underwater contrast enhancement (CLAHE on Lab L channel)
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.4, tileGridSize=(8, 8))
    l_eq = clahe.apply(l_ch)
    lab_eq = cv2.merge([l_eq, a_ch, b_ch])
    hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)

    # Estimate dominant water background color via median Lab
    water_lab = np.median(lab_eq.reshape(-1, 3), axis=0)
    dist_map = np.linalg.norm(lab_eq.astype(np.float32) - water_lab.astype(np.float32), axis=2)

    # Multi-cue saliency: color deviation from water + local lightness / edge energy
    blur_dist = cv2.GaussianBlur(dist_map, (9, 9), 0)
    thresh_val = float(np.percentile(blur_dist, 85))
    saliency_mask = (blur_dist > max(25.0, thresh_val)).astype(np.uint8) * 255

    # Also capture translucent bright regions (plastic bags/bottles) & high-edge net clusters
    bright_mask = ((l_eq > np.percentile(l_eq, 90)) & (hsv[:, :, 1] < 85)).astype(np.uint8) * 255
    combined = cv2.bitwise_or(saliency_mask, bright_mask)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    cleaned = cv2.morphologyEx(combined, cv2.MORPH_CLOSE, kernel, iterations=2)
    cleaned = cv2.morphologyEx(cleaned, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))

    contours, _ = cv2.findContours(cleaned, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    candidates: list[tuple[int, int, int, int, float, np.ndarray | None]] = []
    for cnt in contours:
        x, y, w, h = cv2.boundingRect(cnt)
        box_area = float(w * h)
        if box_area < img_area * 0.015 or box_area > img_area * 0.60:
            continue
        if w < 35 or h < 35:
            continue
        score = float(np.mean(blur_dist[y : y + h, x : x + w])) * (0.6 + min(1.0, box_area / (img_area * 0.12)))
        # Only keep candidates with sufficient saliency score
        if score < 0.4:
            continue
        candidates.append((x, y, w, h, score, cnt))

    kept_boxes = _nms([(c[0], c[1], c[2], c[3], c[4]) for c in candidates], iou_thresh=0.32)[:12]

    # Map back contour if needed
    cnt_by_box = {(c[0], c[1], c[2], c[3]): c[5] for c in candidates}

    detections: list[dict[str, Any]] = []
    for idx, (x, y, w, h, _) in enumerate(kept_boxes):
        crop_bgr = bgr[y : y + h, x : x + w]
        crop_lab = lab_eq[y : y + h, x : x + w]
        crop_hsv = hsv[y : y + h, x : x + w]
        cnt = cnt_by_box.get((x, y, w, h))

        feats = _extract_region_features(
            crop_bgr, crop_lab, crop_hsv, water_lab, cnt, float(w * h), img_area
        ).reshape(1, -1)
        probs = model.pipeline.predict_proba(feats)[0]
        best_idx = int(np.argmax(probs))
        category = model.classes[best_idx]
        confidence = round(float(max(0.72, min(0.97, probs[best_idx]))), 2)
        # Skip detections with low confidence to reduce false positives
        if confidence < 0.75:
            continue
        meta = CATEGORY_METADATA[category]

        detections.append(
            {
                "id": f"obj_{idx + 1}",
                "category": category,
                "confidence": confidence,
                "bbox": {
                    "x": round(x / img_w, 4),
                    "y": round(y / img_h, 4),
                    "w": round(w / img_w, 4),
                    "h": round(h / img_h, 4),
                },
                "environmental_risk": meta["risk"],
                "priority_action": meta["priority_action"],
                "hazard_weight": meta["hazard_weight"],
            }
        )

    # Summarize counts
    counts: dict[str, int] = {}
    max_hazard = 0
    risks: list[str] = []
    seen_risks = set()
    for d in detections:
        cat = d["category"]
        counts[cat] = counts.get(cat, 0) + 1
        max_hazard = max(max_hazard, d["hazard_weight"])
        if d["environmental_risk"] not in seen_risks:
            seen_risks.add(d["environmental_risk"])
            risks.append(d["environmental_risk"])

    total_objects = len(detections)
    if total_objects == 0:
        cleanup_priority = "Low"
        priority_reason = "No distinct macro-debris regions exceeded detection threshold in this frame."
    elif max_hazard >= 5 or total_objects >= 7:
        cleanup_priority = "Critical"
        priority_reason = "High debris count or acute entanglement gear (fishing nets) detected."
    elif max_hazard >= 4 or total_objects >= 4:
        cleanup_priority = "High"
        priority_reason = "Multiple buoyant plastic items pose immediate wildlife ingestion/entanglement risk."
    else:
        cleanup_priority = "Moderate"
        priority_reason = "Isolated debris detected; schedule targeted retrieval before fragmentation."

    return {
        "image_width": orig_w,
        "image_height": orig_h,
        "objects_detected": total_objects,
        "waste_categories_count": len(counts),
        "category_counts": counts,
        "detections": detections,
        "environmental_risks": risks,
        "cleanup_priority": cleanup_priority,
        "priority_reason": priority_reason,
        "model_info": {
            "name": "AquaShield Underwater Debris Classifier (MLP + OpenCV Saliency)",
            "train_accuracy": model.train_accuracy,
            "classes": model.classes,
        },
    }
