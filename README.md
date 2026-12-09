# AquaShield AI - Marine Environmental Intelligence Platform

A comprehensive underwater marine waste detection, classification, and 3D exploration platform using AI/ML and Three.js.

## 🌊 Features

### 1. **Marine Waste Detection & Classification** (`classifier.html`)
- Real-time AI-powered detection of underwater marine debris
- Classifies 6 waste categories:
  - Plastic bags
  - Plastic bottles
  - Fishing nets
  - Metal cans
  - Food packaging
  - Glass bottles
- Bounding box visualization with confidence scores
- Environmental risk assessment
- Cleanup priority recommendations
- Detection history with Redis/JSON persistence
- Delete records functionality

### 2. **3D Ocean Explorer** (`ocean.html`)
- Interactive 3D underwater environment powered by Three.js
- WASD movement controls with immediate stop on key release
- Multiple ocean zones: Sunlight, Twilight, Midnight, Abyssal, Hadal
- Dynamic water telemetry (temperature, pH, dissolved oxygen, salinity, turbidity, microplastics)
- Pollution simulation:
  - Plastic bottles & bags
  - Fishing nets & ropes
  - Chemical contamination
  - Oil spills
  - Microplastics
- Marine life interaction (fish, turtles, rays, sharks, whales, octopus, seahorse, jellyfish)
- Environmental impact visualization
- Location-based scenarios (Pacific Gyre, Coral Triangle, Atlantic Shelf, Mariana Trench)

### 3. **Home Dashboard** (`index.html`)
- Project overview and navigation
- Quick access to all features

## 🛠️ Tech Stack

### Frontend
- **HTML5/CSS3** - Responsive UI with glassmorphism design
- **Three.js** - 3D ocean environment and visualization
- **Vanilla JavaScript** - No framework dependencies

### Backend
- **FastAPI** - High-performance Python web framework
- **OpenCV** - Computer vision for image processing
- **scikit-learn** - ML classification (MLP Neural Network)
- **NumPy** - Numerical computing
- **SQLAlchemy** - Database ORM (SQLite/PostgreSQL)
- **Redis** - Caching (with in-memory fallback)

## 📦 Installation

### Prerequisites
- Python 3.8+
- pip

### Setup

1. **Clone the repository**
```bash
cd aqua-shield
```

2. **Install backend dependencies**
```bash
cd backend
pip install -r requirements.txt
```

## 🚀 Running the Project

### Start the Backend Server

```bash
cd backend
python main.py
```

The backend will start on `http://127.0.0.1:8000`

### Start the Frontend Server

Open a new terminal and run:

```bash
cd aqua-shield
python -m http.server 5500
```

The frontend will be available at `http://127.0.0.1:5500`

### Access the Pages

- **Home**: http://127.0.0.1:5500/index.html
- **Classifier**: http://127.0.0.1:5500/classifier.html
- **3D Ocean Explorer**: http://127.0.0.1:5500/ocean.html

## 📋 API Endpoints

### Health Check
```
GET /api/health
```

### Classifier
```
POST /api/classifier/analyze
Content-Type: multipart/form-data
Body: file (image)

GET /api/classifier/history
DELETE /api/classifier/record/{record_id}
POST /api/classifier/retrain
GET /api/classifier/images/{image_filename}
```

### Ocean Environment
```
GET /api/ocean/locations
GET /api/ocean/environment?depth={depth}&location_id={location_id}
GET /api/ocean/species?depth={depth}
GET /api/ocean/waste-observations?depth={depth}&location_id={location_id}&category={category}
GET /api/ocean/live-detections
```

### Other Endpoints
```
GET /api/sensor/{sensor_id}
GET /api/pollution/regions
GET /api/waste
GET /api/alerts
```

## 🤖 ML Classifier Details

### Detection Pipeline
1. **Image Preprocessing**
   - Resize to max 960px
   - OpenCV CLAHE contrast enhancement on Lab L-channel

2. **Saliency Detection**
   - Color deviation from dominant water background
   - Bright/translucent region detection
   - Morphological cleanup

3. **Region Extraction**
   - Contour detection
   - Size filtering (1.5% - 60% of image area)
   - Non-Maximum Suppression (IoU threshold: 0.32)

4. **Feature Extraction (16-D)**
   - Aspect ratio, solidity, circularity
   - Edge density, texture (Laplacian variance)
   - Lightness (mean_L, std_L), saturation
   - Translucent/white ratio, metallic specular ratio
   - Warm color ratio, green/amber ratio
   - Mesh line score, area ratio
   - Background contrast, vertical elongation

5. **Classification**
   - MLP Neural Network (64, 32 hidden layers)
   - Confidence threshold: 75%
   - Train accuracy: ~100% (synthetic training data)

### Waste Categories & Risks

| Category | Hazard Weight | Risk |
|----------|---------------|------|
| Plastic bags | 4 | Resembles jellyfish - fatal ingestion blockages |
| Plastic bottles | 3 | Photodegrades into microplastics |
| Fishing nets | 5 | Ghost-fishing - entanglement hazard |
| Metal cans | 2 | Corrodes, releases trace metals |
| Food packaging | 3 | Biofilms cause sinking, microfiber release |
| Glass bottles | 1 | Sharp fragments, physical injury risk |

## 🎮 3D Ocean Explorer Controls

- **Drag** - Look around
- **W/S** - Move forward/backward
- **A/D** - Move left/right
- **E/Space** - Rise (move up)
- **Q/Shift** - Dive (move down)
- **Click** - Inspect objects

## 📁 Project Structure

```
aqua-shield/
├── index.html              # Home dashboard
├── classifier.html         # Waste detection & classification
├── ocean.html              # 3D ocean explorer
├── backend/
│   ├── main.py             # FastAPI application
│   ├── waste_classifier.py # ML classifier logic
│   ├── database.py         # Database models & setup
│   ├── redis_client.py     # Redis cache client
│   ├── image_store.py      # Image storage & deduplication
│   ├── requirements.txt    # Python dependencies
│   ├── uploaded_images/    # Stored uploaded images
│   └── aqua_shield.db      # SQLite database (if PostgreSQL unavailable)
└── README.md
```

## 🔧 Configuration

### Database
- Default: SQLite (`backend/aqua_shield.db`)
- To use PostgreSQL: Set `DATABASE_URL` environment variable

### Redis
- Default: In-memory fallback (no Redis server required)
- To use Redis: Set `REDIS_HOST`, `REDIS_PORT`, `REDIS_DB` environment variables

## 🌍 Ocean Locations

| ID | Name | Region | Max Depth | Pollution Index |
|----|------|--------|-----------|----------------|
| coral_triangle | Coral Triangle Reef Slope | Indo-Pacific | 4,500m | 34.0 |
| pacific_gyre | North Pacific Subtropical Gyre | Central North Pacific | 5,600m | 82.0 |
| atlantic_shelf | North Atlantic Continental Slope | North Atlantic | 4,800m | 51.5 |
| mariana_trench | Mariana Trench | Western Pacific | 11,000m | 24.5 |

## 📊 Ocean Zones

1. **Sunlight Zone** (0-200m) - Coral reefs, seagrass, tropical pelagic species
2. **Twilight Zone** (200-1000m) - Fading light, vertical migrators, jellyfish
3. **Midnight Zone** (1000-4000m) - Near-total darkness, bioluminescence, sunken gear
4. **Abyssal Zone** (4000-6000m) - Frigid silt plains, sea cucumbers, rattails
5. **Hadal Zone** (6000-11000m) - Trench canyons, snailfish, sparse waste

## 🐠 Marine Species

Includes: Damselfish, Green Sea Turtle, Reef Manta Ray, Mesopelagic Jellyfish, Lanternfish, Anglerfish, Glass Squid, Abyssal Sea Cucumber, Grenadier, Hadal Snailfish, Blacktip Reef Shark, Humpback Whale, Common Reef Octopus, Lined Seahorse

## 🎨 UI Design

- **Theme**: Dark ocean-themed with cyan accents
- **Style**: Glassmorphism with backdrop blur
- **Colors**: 
  - Background: `#020c1b`
  - Primary: `#64ffda` (cyan)
  - Secondary: `#7dd3fc` (sky)
  - Text: `#e6f1ff`

## 📝 Notes

- The ML classifier uses synthetic training data calibrated for 6 marine debris classes
- For production use, replace with real underwater waste dataset training
- The 3D ocean uses simulated environmental profiles based on oceanographic data
- Pollution effects are simulated for educational/demonstration purposes

## 🚧 Future Enhancements

- Real underwater dataset for ML training
- Webcam integration for live detection
- Multi-user collaboration features
- Export detection reports
- More marine species and waste types
- Real-time sensor data integration

## 📄 License

This project is for educational and demonstration purposes.

---

**Built with ❤️ for marine conservation awareness**
