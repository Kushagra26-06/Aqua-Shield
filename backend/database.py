"""Database models and session setup for AQUA.

Uses PostgreSQL when DATABASE_URL is configured and reachable, with a clean
SQLite fallback for local development when a PostgreSQL server is unavailable.
"""

from __future__ import annotations

import os
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, Integer, String, Text, create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

Base = declarative_base()


class LocationRecord(Base):
    __tablename__ = "locations"

    id = Column(String(64), primary_key=True)
    name = Column(String(120), nullable=False)
    region = Column(String(120), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    max_depth_m = Column(Integer, nullable=False)
    pollution_index = Column(Float, nullable=False)
    description = Column(Text, nullable=False)
    provenance = Column(String(40), nullable=False, default="simulated_demo")


class EnvironmentalObservation(Base):
    __tablename__ = "environmental_observations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    location_id = Column(String(64), nullable=False, index=True)
    depth_m = Column(Integer, nullable=False, index=True)
    temperature_c = Column(Float, nullable=False)
    ph = Column(Float, nullable=False)
    dissolved_oxygen_mg_l = Column(Float, nullable=False)
    salinity_ppt = Column(Float, nullable=False)
    turbidity_ntu = Column(Float, nullable=False)
    microplastics_per_m3 = Column(Float, nullable=True)
    provenance = Column(String(40), nullable=False, default="estimated")
    source_note = Column(String(200), nullable=False)
    recorded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class SpeciesRecord(Base):
    __tablename__ = "species_records"

    id = Column(String(64), primary_key=True)
    common_name = Column(String(120), nullable=False)
    scientific_name = Column(String(120), nullable=False)
    animal_type = Column(String(48), nullable=False)
    zone = Column(String(48), nullable=False)
    min_depth_m = Column(Integer, nullable=False)
    max_depth_m = Column(Integer, nullable=False)
    habitat = Column(String(160), nullable=False)
    description = Column(Text, nullable=False)
    conservation_status = Column(String(80), nullable=False)


class WasteObservation(Base):
    __tablename__ = "waste_observations"

    id = Column(String(64), primary_key=True)
    location_id = Column(String(64), nullable=False, index=True)
    waste_type = Column(String(48), nullable=False)
    category = Column(String(48), nullable=False)
    material_type = Column(String(100), nullable=False)
    observed_depth_m = Column(Integer, nullable=False, index=True)
    observation_location = Column(String(160), nullable=False)
    detection_source = Column(String(120), nullable=False)
    provenance = Column(String(40), nullable=False, default="simulated_demo")
    environmental_impact = Column(Text, nullable=False)
    buoyancy = Column(String(24), nullable=False)  # positive | neutral | negative


def _create_db_engine():
    pg_url = os.getenv("DATABASE_URL")
    if pg_url:
        try:
            engine = create_engine(pg_url, pool_pre_ping=True)
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return engine, "postgresql"
        except Exception as exc:
            print(f"PostgreSQL unavailable ({exc}); falling back to local SQLite.")

    sqlite_path = os.path.join(os.path.dirname(__file__), "aqua_shield.db")
    engine = create_engine(
        f"sqlite:///{sqlite_path}",
        connect_args={"check_same_thread": False},
    )
    return engine, "sqlite"


engine, DB_BACKEND = _create_db_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(LocationRecord).count() == 0:
            db.add_all([
                LocationRecord(
                    id="coral_triangle",
                    name="Coral Triangle Reef Slope",
                    region="Indo-Pacific",
                    latitude=-2.45,
                    longitude=130.82,
                    max_depth_m=4500,
                    pollution_index=34.0,
                    description="Biodiverse shallow coral shelf descending into pelagic waters.",
                    provenance="estimated",
                ),
                LocationRecord(
                    id="pacific_gyre",
                    name="North Pacific Subtropical Gyre",
                    region="Central North Pacific",
                    latitude=32.8,
                    longitude=-145.2,
                    max_depth_m=5600,
                    pollution_index=82.0,
                    description="Open-ocean convergence zone with elevated surface plastics and sinking microfibers.",
                    provenance="estimated",
                ),
                LocationRecord(
                    id="atlantic_shelf",
                    name="North Atlantic Continental Slope",
                    region="North Atlantic",
                    latitude=41.6,
                    longitude=-65.4,
                    max_depth_m=4800,
                    pollution_index=51.5,
                    description="Productive shelf-break corridor affected by commercial fishing gear and shipping.",
                    provenance="estimated",
                ),
                LocationRecord(
                    id="mariana_trench",
                    name="Mariana Trench (Challenger Deep Sector)",
                    region="Western Pacific",
                    latitude=11.37,
                    longitude=142.59,
                    max_depth_m=11000,
                    pollution_index=24.5,
                    description="Steep subduction trench descending to ~11,000m where isolated persistent debris has been documented.",
                    provenance="estimated",
                ),
            ])

        if db.query(SpeciesRecord).count() == 0:
            db.add_all([
                SpeciesRecord(
                    id="sp_chromis",
                    common_name="Blue-Green Reef Damselfish",
                    scientific_name="Chromis viridis",
                    animal_type="fish",
                    zone="Sunlight Zone",
                    min_depth_m=1,
                    max_depth_m=40,
                    habitat="Shallow coral reef lagoons and reef crests",
                    description="Forms synchronized shoals above branching corals, sheltering inside reef crevices when threatened.",
                    conservation_status="Least Concern (IUCN) — vulnerable to reef bleaching",
                ),
                SpeciesRecord(
                    id="sp_turtle",
                    common_name="Green Sea Turtle",
                    scientific_name="Chelonia mydas",
                    animal_type="turtle",
                    zone="Sunlight Zone",
                    min_depth_m=0,
                    max_depth_m=180,
                    habitat="Seagrass meadows and coastal coral reefs",
                    description="Herbivorous marine reptile that grazes seagrass beds and surfaces periodically to breathe; frequently mistakes drifting plastic bags for jellyfish.",
                    conservation_status="Endangered (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_manta",
                    common_name="Reef Manta Ray",
                    scientific_name="Mobula alfredi",
                    animal_type="ray",
                    zone="Sunlight Zone",
                    min_depth_m=0,
                    max_depth_m=430,
                    habitat="Tropical reef passes and productive upwelling zones",
                    description="Filter-feeding pelagic ray that glides effortlessly through plankton-rich currents, risking microplastic ingestion.",
                    conservation_status="Vulnerable (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_jelly",
                    common_name="Twilight Mauve Stinger / Midwater Jelly",
                    scientific_name="Pelagia noctiluca",
                    animal_type="jellyfish",
                    zone="Twilight Zone",
                    min_depth_m=50,
                    max_depth_m=1000,
                    habitat="Mesopelagic and epipelagic open water column",
                    description="Translucent cnidarian capable of faint bioluminescent flashes, migrating vertically each dusk and dawn.",
                    conservation_status="Not Evaluated — population fluctuates with ocean warming",
                ),
                SpeciesRecord(
                    id="sp_lantern",
                    common_name="Mesopelagic Lanternfish",
                    scientific_name="Myctophum punctatum",
                    animal_type="lanternfish",
                    zone="Twilight Zone",
                    min_depth_m=200,
                    max_depth_m=1000,
                    habitat="Mesopelagic deep scattering layer",
                    description="Uses ventral photophores to counter-illuminate against dim downwelling light and escape predators.",
                    conservation_status="Least Concern (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_angler",
                    common_name="Humpback Blackdevil Anglerfish",
                    scientific_name="Melanocetus johnsonii",
                    animal_type="anglerfish",
                    zone="Midnight Zone",
                    min_depth_m=1000,
                    max_depth_m=3800,
                    habitat="Bathypelagic open water",
                    description="Ambush predator hosting symbiotic bioluminescent bacteria inside its dorsal esca lure in near-total darkness.",
                    conservation_status="Least Concern (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_squid",
                    common_name="Deep-Sea Glass Squid",
                    scientific_name="Bathothauma lyromma",
                    animal_type="squid",
                    zone="Midnight Zone",
                    min_depth_m=900,
                    max_depth_m=3500,
                    habitat="Bathypelagic cold waters",
                    description="Nearly transparent body with bioluminescent photophores beneath its stalked eyes to camouflage in dark currents.",
                    conservation_status="Least Concern (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_cucumber",
                    common_name="Abyssal Sea Cucumber",
                    scientific_name="Psychropotes longicauda",
                    animal_type="sea_cucumber",
                    zone="Abyssal Zone",
                    min_depth_m=3800,
                    max_depth_m=5800,
                    habitat="Abyssal plain benthic ooze",
                    description="Deposit feeder crawling slowly across deep-sea sediment, recycling organic detritus — and ingesting settled microplastics.",
                    conservation_status="Least Concern (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_grenadier",
                    common_name="Abyssal Grenadier (Rattail)",
                    scientific_name="Coryphaenoides armatus",
                    animal_type="grenadier",
                    zone="Abyssal Zone",
                    min_depth_m=2800,
                    max_depth_m=5500,
                    habitat="Continental rise and abyssal plains",
                    description="Slow-metabolizing benthic scavenger with enlarged sensory lateral lines adapted to crushing hydrostatic pressure.",
                    conservation_status="Least Concern (IUCN)",
                ),
                SpeciesRecord(
                    id="sp_snailfish",
                    common_name="Mariana Hadal Snailfish",
                    scientific_name="Pseudoliparis swirei",
                    animal_type="snailfish",
                    zone="Hadal Zone",
                    min_depth_m=6100,
                    max_depth_m=8200,
                    habitat="Deep ocean trench slopes and rocky benthic terraces",
                    description="Gelatinous, scale-free fish lacking a swim bladder, thriving under pressures exceeding 800 atmospheres.",
                    conservation_status="Data Deficient (IUCN)",
                ),
            ])

        if db.query(WasteObservation).count() == 0:
            db.add_all([
                WasteObservation(
                    id="waste_pet_bottle",
                    location_id="pacific_gyre",
                    waste_type="bottle",
                    category="plastic",
                    material_type="PET (Polyethylene Terephthalate)",
                    observed_depth_m=18,
                    observation_location="North Pacific Surface Drift (Simulated Survey Node)",
                    detection_source="AQUA Surface Optical Buoy (Simulated)",
                    provenance="simulated_demo",
                    environmental_impact="Fragments via UV photodegradation into microplastics over decades; leaches additives and carries invasive fouling organisms.",
                    buoyancy="positive",
                ),
                WasteObservation(
                    id="waste_ldpe_bag",
                    location_id="coral_triangle",
                    waste_type="bag",
                    category="plastic",
                    material_type="LDPE (Low-Density Polyethylene)",
                    observed_depth_m=42,
                    observation_location="Reef Crest Margin (Simulated Survey Node)",
                    detection_source="AQUA Autonomous AUV Camera (Simulated)",
                    provenance="simulated_demo",
                    environmental_impact="Closely resembles jellyfish underwater, causing fatal intestinal blockages in sea turtles and smothers coral polyps.",
                    buoyancy="neutral",
                ),
                WasteObservation(
                    id="waste_food_pack",
                    location_id="pacific_gyre",
                    waste_type="packaging",
                    category="packaging",
                    material_type="Multilayer Polypropylene / Foil Laminate",
                    observed_depth_m=340,
                    observation_location="Mesopelagic Sinking Plume (Estimated Profile)",
                    detection_source="Deep-Tow Camera Transect (Estimated)",
                    provenance="estimated",
                    environmental_impact="Biofilm colonization increases density, causing surface packaging to sink through the twilight zone and transfer toxins into midwater food webs.",
                    buoyancy="negative",
                ),
                WasteObservation(
                    id="waste_ghost_net",
                    location_id="atlantic_shelf",
                    waste_type="net",
                    category="fishing",
                    material_type="Braided Nylon / Polyamide Monofilament",
                    observed_depth_m=1450,
                    observation_location="Shelf-Break Canyon (Estimated Profile)",
                    detection_source="ROV Acoustic & Optical Survey (Estimated)",
                    provenance="estimated",
                    environmental_impact="Derelict fishing nets continue ghost-fishing fish, sharks, and invertebrates for years while snagging deep-sea coral.",
                    buoyancy="negative",
                ),
                WasteObservation(
                    id="waste_rope",
                    location_id="atlantic_shelf",
                    waste_type="rope",
                    category="fishing",
                    material_type="Polypropylene Twisted Line",
                    observed_depth_m=620,
                    observation_location="Continental Slope Current (Simulated Survey Node)",
                    detection_source="ROV Survey (Simulated)",
                    provenance="simulated_demo",
                    environmental_impact="Sheds synthetic microfibers under abrasion and entangles pelagic marine mammals and diving seabirds near the surface.",
                    buoyancy="neutral",
                ),
                WasteObservation(
                    id="waste_can",
                    location_id="atlantic_shelf",
                    waste_type="can",
                    category="metal_glass",
                    material_type="Coated Aluminum Alloy",
                    observed_depth_m=4350,
                    observation_location="Abyssal Sediment Basin (Estimated Profile)",
                    detection_source="Benthic Lander Imagery (Estimated)",
                    provenance="estimated",
                    environmental_impact="Corrodes slowly in cold low-oxygen abyssal water, releasing trace metals and polymer inner-liner fragments into benthic sediment.",
                    buoyancy="negative",
                ),
                WasteObservation(
                    id="waste_glass",
                    location_id="mariana_trench",
                    waste_type="glass",
                    category="metal_glass",
                    material_type="Soda-Lime Silicate Glass",
                    observed_depth_m=5100,
                    observation_location="Abyssal Plain Transect (Estimated Profile)",
                    detection_source="Deep Submersible Survey (Estimated)",
                    provenance="estimated",
                    environmental_impact="Chemically inert over centuries, though intact vessels alter micro-habitats and persist along deep shipping corridors.",
                    buoyancy="negative",
                ),
                WasteObservation(
                    id="waste_hadal_film",
                    location_id="mariana_trench",
                    waste_type="packaging",
                    category="plastic",
                    material_type="Single-Use Polymer Wrapper (Published Trench Observation Reference)",
                    observed_depth_m=7850,
                    observation_location="Western Pacific Trench Terrace (Literature-Informed Demo)",
                    detection_source="Hadal Trench Lander Reference (Simulated Placement)",
                    provenance="estimated",
                    environmental_impact="Demonstrates that single-use plastics can reach even hadal trenches (>7,000m) via downslope turbidity currents and dense sinking.",
                    buoyancy="negative",
                ),
            ])

        if db.query(EnvironmentalObservation).count() == 0:
            profile_rows = [
                ("coral_triangle", 10, 28.4, 8.12, 6.8, 34.4, 0.8, 12.0, "estimated", "Tropical surface mixed-layer reference profile"),
                ("coral_triangle", 500, 9.2, 7.78, 3.1, 34.6, 0.4, 24.0, "estimated", "Mesopelagic thermocline reference profile"),
                ("pacific_gyre", 15, 22.8, 8.08, 7.1, 35.2, 1.4, 185.0, "estimated", "Subtropical gyre surface convergence reference"),
                ("pacific_gyre", 600, 6.4, 7.68, 2.2, 34.5, 0.9, 64.0, "estimated", "Gyre mesopelagic settling zone reference"),
                ("mariana_trench", 2500, 1.9, 7.66, 3.4, 34.68, 0.3, 9.0, "estimated", "Bathypelagic Western Pacific profile"),
                ("mariana_trench", 9000, 2.2, 7.72, 4.1, 34.70, 0.6, 4.0, "estimated", "Hadal adiabatic warming & bottom current reference"),
            ]
            for loc_id, d, t, ph, do, sal, turb, mp, prov, note in profile_rows:
                db.add(
                    EnvironmentalObservation(
                        location_id=loc_id,
                        depth_m=d,
                        temperature_c=t,
                        ph=ph,
                        dissolved_oxygen_mg_l=do,
                        salinity_ppt=sal,
                        turbidity_ntu=turb,
                        microplastics_per_m3=mp,
                        provenance=prov,
                        source_note=note,
                    )
                )

        db.commit()
    finally:
        db.close()
