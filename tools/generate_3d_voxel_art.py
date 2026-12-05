#!/usr/bin/env python3
"""
Pixelmon / Blockbench-grade 3D Voxel Art, Box-UV Texture Atlas, 64x64 Anime NPC Skin,
3D Attachable Weapon, and Multi-Bone Animation Generator for Neon Genesis: Third Impact.

Outputs cleanly into BOTH Bedrock Edition (26.60) and Java Edition (26.3 GeckoLib).
"""

import json
import math
import random
import re
import shutil
import zlib
from pathlib import Path
from PIL import Image, ImageDraw

from voxel_engine import (
    VoxelModelBuilder,
    make_player_npc_geo,
    paint_anime_player_skin,
    render_model_preview,
    hex_rgba,
    mul_col,
)

ROOT = Path(__file__).resolve().parent.parent
BRP = ROOT / "bedrock" / "resource_pack"
JRES = ROOT / "java" / "common" / "src" / "main" / "resources" / "assets" / "ngtimpact"


def write_json(path: Path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


def save_entity_asset(name: str, geo: dict, tex: Image.Image,
                      geo_subdir: str = "models/entity", tex_subdir: str = "textures/entity"):
    # Bedrock paths
    b_geo = BRP / geo_subdir / f"{name}.geo.json"
    b_tex = BRP / tex_subdir / f"{name}.png"
    write_json(b_geo, geo)
    b_tex.parent.mkdir(parents=True, exist_ok=True)
    tex.save(b_tex)

    # Java GeckoLib mirror paths
    j_geo_dir = "geo" if geo_subdir == "models/entity" else "geo/item"
    j_tex_dir = "textures/entity" if tex_subdir == "textures/entity" else "textures/item_3d"
    write_json(JRES / j_geo_dir / f"{name}.geo.json", geo)
    j_tex = JRES / j_tex_dir / f"{name}.png"
    j_tex.parent.mkdir(parents=True, exist_ok=True)
    tex.save(j_tex)


# ===========================================================================
# 1. ARTICULATED EVA UNITS (UNITS 00, 01, 02 & MASS-PRODUCTION S2 EVA)
#    Each unit has 38-50 sculpted cubes + unique head + 6-segment 3D Umbilical Cable!
# ===========================================================================

def build_eva_unit(unit_id: str, primary: str, secondary: str, accent: str,
                   trim: str, eye: str, head_style: str, numeral: str,
                   winged: bool = False, replica_spear: bool = False,
                   with_cable: bool = True, scale: float = 1.65):
    """
    STUDIO-GRADE ANIME EVANGELION 3D REMODEL (Gainax / Rebuild of Evangelion Proportions):
    - Heroic wide A-stance legs with sculpted muscular thighs, forward-jutting angular anime knee fins,
      tapered armored calves with ankle spurs, and segmented toe/heel mecha boots!
    - Broad, predatory V-tapered layered pectoral thorax, iconic amber/white collarbone restraint plates,
      narrow beveled 4-plate biomechanical hourglass waist, and armored dorsal Entry Plug spine!
    - Bold sculpted angled shoulder pylons with chamfered knife-bay caps, inner intake grilles & unit numerals!
    - Predatory anime helmets: EVA-01 sleek horned violet helm + glowing slanted golden eyes + clean closed
      neon-green chin guard (NO exposed white teeth/prison bars!); EVA-00 luminous cyclops visor;
      EVA-02 quad-eye crimson aerodynamic helm; MP-EVA eyeless porcelain grinning skull + feathered wings!
    - Wide combat-ready athletic arms with broad shoulder pauldrons, sculpted gauntlets, forearm fins & hands!
    """
    geo_id = f"geometry.ngtimpact.{unit_id}"
    m = VoxelModelBuilder(geo_id, tex_w=512, tex_h=512, vis_w=78, vis_h=82, vis_y=40, voxel_step=0.25, stepped_shading=True)
    s = scale

    # --- 1. SCULPTED ATHLETIC PELVIS & ANGLED HIP SKIRTS ---
    m.bone("root", pivot=(0, 0, 0))
    m.bone("pelvis", "root", pivot=(0, 29.0 * s, 0))
    # Core dark biomechanical pelvic block + layered forward armored waist belt
    m.cube("pelvis", (-5.2 * s, 26.2 * s, -3.2 * s), (10.4 * s, 4.2 * s, 6.4 * s), secondary, "armor", accent=accent, trim=trim)
    # Iconic central tapered Evangelion codpiece & glowing front belt accent
    m.cube("pelvis", (-2.6 * s, 22.8 * s, -4.4 * s), (5.2 * s, 6.6 * s, 2.8 * s), primary, "armor_stripe", accent=accent, trim=trim)
    m.cube("pelvis", (-1.5 * s, 22.2 * s, -4.8 * s), (3.0 * s, 2.8 * s, 1.4 * s), secondary, "armor", accent=accent, trim=trim)
    # Angled left/right pelvic armor hip plates (gives sleek anime silhouette!)
    m.cube("pelvis", (4.2 * s, 24.4 * s, -3.2 * s), (2.2 * s, 5.4 * s, 6.0 * s), primary, "armor", accent=accent, trim=trim,
           rotation=(0, 0, -18), pivot=(4.8 * s, 29.0 * s, 0))
    m.cube("pelvis", (-6.4 * s, 24.4 * s, -3.2 * s), (2.2 * s, 5.4 * s, 6.0 * s), primary, "armor", accent=accent, trim=trim,
           rotation=(0, 0, 18), pivot=(-4.8 * s, 29.0 * s, 0))
    # Rear lower dorsal stabilizer plate
    m.cube("pelvis", (-3.4 * s, 25.0 * s, 2.4 * s), (6.8 * s, 4.6 * s, 2.0 * s), primary, "armor_vent", accent=accent, trim=trim)

    # --- 2. HOURGLASS LAYERED ABDOMEN & BROAD V-SHAPED ANIME THORAX ---
    m.bone("torso", "pelvis", pivot=(0, 30.2 * s, 0), rotation=(6 if head_style != "mp" else 14, 0, 0))
    # 4 tapered layered abdominal restraint armor bands (sleek hourglass waist expanding smoothly into chest!)
    m.cube("torso", (-3.4 * s, 29.8 * s, -2.8 * s), (6.8 * s, 3.0 * s, 5.6 * s), secondary, "flesh_blood" if head_style == "mp" else "ribs", accent=accent, trim=trim)
    m.cube("torso", (-4.1 * s, 32.6 * s, -3.2 * s), (8.2 * s, 3.0 * s, 6.4 * s), primary if head_style != "mp" else "#DDD8D8", "armor", accent=accent, trim=trim)
    m.cube("torso", (-4.8 * s, 35.4 * s, -3.5 * s), (9.6 * s, 3.0 * s, 7.0 * s), secondary, "ribs", accent=accent, trim=trim)
    m.cube("torso", (-5.8 * s, 38.2 * s, -3.9 * s), (11.6 * s, 2.8 * s, 7.8 * s), primary, "armor_stripe", accent=accent, trim=trim)

    # Broad muscular inner upper-chest core housing (heroic V-taper!)
    m.cube("torso", (-7.6 * s, 40.6 * s, -4.4 * s), (15.2 * s, 8.8 * s, 8.8 * s), secondary if head_style != "mp" else "#DDD8D8",
           "flesh_blood" if head_style == "mp" else "armor", accent=accent, trim=trim)
    # Sculpted left/right angled anime pectoral armor plates (forward-swept V-chevron silhouette!)
    m.cube("torso", (0.8 * s, 40.6 * s, -6.8 * s), (7.6 * s, 7.8 * s, 4.0 * s), primary, "flesh_blood" if head_style == "mp" else "armor", accent=accent, trim=trim,
           rotation=(-10, 16, -6), pivot=(0.6 * s, 44.5 * s, -4.4 * s))
    m.cube("torso", (-8.4 * s, 40.6 * s, -6.8 * s), (7.6 * s, 7.8 * s, 4.0 * s), primary, "flesh_blood" if head_style == "mp" else "armor", accent=accent, trim=trim,
           rotation=(-10, -16, 6), pivot=(-0.6 * s, 44.5 * s, -4.4 * s))
    # Central recessed sternum armor plate + subtle glowing anime Core slit (sleek, NOT a huge red button!)
    m.cube("torso", (-4.0 * s, 41.2 * s, -6.4 * s), (8.0 * s, 6.4 * s, 2.4 * s), secondary if head_style != "mp" else "#E6E0DC",
           "ribs" if head_style == "mp" else "armor", accent=accent, trim=trim, front_emblem="chest_v" if head_style != "mp" else None, eye_color=eye)
    m.cube("torso", (-1.1 * s, 43.2 * s, -6.7 * s), (2.2 * s, 2.2 * s, 0.9 * s), "#B00C1E", "core", accent="#FF4055")

    if head_style == "eva01":
        # Iconic EVA-01 broad amber-orange collarbone blocks + twin neon-green lower chest ribs!
        m.cube("torso", (0.8 * s, 47.4 * s, -6.2 * s), (6.6 * s, 2.0 * s, 3.6 * s), "#FF8C18", "armor", accent="#FFD24C", trim="#1A0E2E",
               rotation=(-8, 12, -5), pivot=(0.8 * s, 48.2 * s, -4.5 * s))
        m.cube("torso", (-7.4 * s, 47.4 * s, -6.2 * s), (6.6 * s, 2.0 * s, 3.6 * s), "#FF8C18", "armor", accent="#FFD24C", trim="#1A0E2E",
               rotation=(-8, -12, 5), pivot=(-0.8 * s, 48.2 * s, -4.5 * s))
        m.cube("torso", (-5.4 * s, 39.8 * s, -6.2 * s), (10.8 * s, 1.3 * s, 2.0 * s), accent, "armor", trim=trim)
    elif head_style == "eva00":
        # Iconic EVA-00 broad titanium-white collarbone armor yoke + amber telemetry vents
        m.cube("torso", (0.6 * s, 47.4 * s, -6.2 * s), (6.8 * s, 2.2 * s, 3.8 * s), "#F2F6FC", "armor", accent="#FFAA22", trim="#102848",
               rotation=(-8, 12, -5), pivot=(0.6 * s, 48.2 * s, -4.5 * s))
        m.cube("torso", (-7.4 * s, 47.4 * s, -6.2 * s), (6.8 * s, 2.2 * s, 3.8 * s), "#F2F6FC", "armor", accent="#FFAA22", trim="#102848",
               rotation=(-8, -12, 5), pivot=(-0.6 * s, 48.2 * s, -4.5 * s))
        m.cube("torso", (-5.2 * s, 39.8 * s, -6.2 * s), (10.4 * s, 1.3 * s, 2.0 * s), "#F2F6FC", "armor", trim="#102848")
    elif head_style == "eva02":
        # Iconic EVA-02 white collar yoke + vivid burnt-orange chest trim bars
        m.cube("torso", (0.6 * s, 47.4 * s, -6.2 * s), (6.8 * s, 2.0 * s, 3.6 * s), "#F4F5F8", "armor", accent="#F5681C", trim="#2A080C",
               rotation=(-8, 12, -5), pivot=(0.6 * s, 48.2 * s, -4.5 * s))
        m.cube("torso", (-7.4 * s, 47.4 * s, -6.2 * s), (6.8 * s, 2.0 * s, 3.6 * s), "#F4F5F8", "armor", accent="#F5681C", trim="#2A080C",
               rotation=(-8, -12, 5), pivot=(-0.6 * s, 48.2 * s, -4.5 * s))
        m.cube("torso", (-5.2 * s, 39.8 * s, -6.2 * s), (10.4 * s, 1.3 * s, 2.0 * s), "#F5681C", "armor", trim=trim)
    else:
        for ry in (35.5, 37.8, 40.2):
            m.cube("torso", (-5.2 * s, ry * s, -4.4 * s), (10.4 * s, 1.1 * s, 1.4 * s), "#E8E2DA", "bone")

    # Hunched armored dorsal Entry Plug carapace & sculpted spinal vertebrae
    m.cube("torso", (-4.4 * s, 47.6 * s, -1.2 * s), (8.8 * s, 2.8 * s, 6.2 * s), secondary, "armor_vent", accent=accent, trim=trim,
           rotation=(-10, 0, 0), pivot=(0, 48.6 * s, 2.0 * s))
    m.cube("torso", (-2.2 * s, 49.4 * s, 1.4 * s), (4.4 * s, 2.2 * s, 4.0 * s), "#F0F2F8" if head_style != "mp" else "#DDD8D2", "armor", accent=accent, trim=trim,
           rotation=(-16, 0, 0), pivot=(0, 49.8 * s, 3.0 * s))
    for i, vy in enumerate([46.0, 42.8, 39.6, 36.4, 33.2]):
        m.cube("torso", (-1.5 * s, vy * s, 4.2 * s), (3.0 * s, 2.5 * s, 2.4 * s),
               "#F0F2F6" if head_style == "eva00" else (accent if i == 0 else primary), "armor", trim=trim)

    # --- 3. DISTINCT EVA SHOULDER SILHOUETTES (shared voxel finish, not palette-swapped clones) ---
    # The reference Evas share a build language, but each has its own armor proportions:
    # Unit-01 is broad and swept, Unit-00 is compact/prototype-like, Unit-02 has outward production fins.
    pylon_design = {
        "eva01": {"width": 5.2, "height": 16.8, "depth": 9.2, "base_y": 42.8, "cant": -14},
        "eva00": {"width": 4.0, "height": 13.8, "depth": 8.2, "base_y": 44.0, "cant": -5},
        "eva02": {"width": 4.8, "height": 15.2, "depth": 9.0, "base_y": 43.4, "cant": -20},
        "mp":    {"width": 4.2, "height": 15.6, "depth": 9.2, "base_y": 43.2, "cant": -11},
    }[head_style]
    pw, ph, pd, py, cant = (pylon_design[k] for k in ("width", "height", "depth", "base_y", "cant"))
    for side, sx in (("l", 1), ("r", -1)):
        pname = f"shoulder_pylon_{side}"
        m.bone(pname, "torso", pivot=(sx * 9.8 * s, 47.5 * s, 0), rotation=(6, sx * -6, sx * cant))
        ox = (8.0 if sx > 0 else -8.0 - pw) * s
        # Broad outer shell, inner blade, and cap are separate articulated-looking armor planes.
        m.cube(pname, (ox, py * s, -pd * 0.52 * s), (pw * s, ph * s, pd * s), primary, "armor", accent=accent, trim=trim, side_emblem=numeral, eye_color=eye)
        inner_w = min(3.4, pw - 1.0)
        inner_x = ox + (pw - inner_w) * 0.5 * s
        m.cube(pname, (inner_x, (py + 1.2) * s, -(pd * 0.52 + 1.1) * s),
               (inner_w * s, (ph - 2.0) * s, 2.0 * s), secondary, "armor_vent", accent=accent, trim=trim)
        cap_y = py + ph - 2.6
        m.cube(pname, (ox + (pw - inner_w) * 0.5 * s, cap_y * s, -pd * 0.48 * s),
               (inner_w * s, 2.4 * s, pd * 0.9 * s), primary, "armor_stripe", accent=accent, trim=trim)
        # Dark recessed service-cap distinguishes EVA restraint armor from a plain rectangular shoulder block.
        m.cube(pname, (ox + (pw - 2.2) * 0.5 * s, (py + ph - 0.8) * s, -pd * 0.38 * s),
               (2.2 * s, 1.8 * s, pd * 0.72 * s), secondary, "armor_vent", accent=accent, trim=trim)

    # --- 4. STUDIO ANIME EVANGELION HEADS (SLEEK, PREDATORY, ZERO PRISON BARS!) ---
    m.bone("head_cockpit", "torso", pivot=(0, 50.0 * s, -2.4 * s), rotation=(-5, 0, 0))
    # Sculpted armored neck & throat collar
    m.cube("head_cockpit", (-2.2 * s, 48.8 * s, -3.4 * s), (4.4 * s, 4.6 * s, 5.2 * s), secondary, "ribs", trim=trim)
    if head_style == "eva01":
        # EVA-01: Sleek predatory purple helmet, fierce glowing slanted golden eyes, sharp green brow,
        # swept-back ear stabilizers, curved forward unicorn horn, and clean closed green-trimmed chin guard!
        m.cube("head_cockpit", (-3.2 * s, 52.8 * s, -8.2 * s), (6.4 * s, 5.4 * s, 11.4 * s), primary, "armor", accent=accent, trim=trim, front_emblem="eva01_face", eye_color=eye)
        # Sleek tapered aerodynamic helmet crown ridge
        m.cube("head_cockpit", (-2.4 * s, 57.8 * s, -7.2 * s), (4.8 * s, 2.2 * s, 10.6 * s), primary, "armor", accent=accent, trim=trim)
        # Iconic neon-green forehead visor brow crest
        m.cube("head_cockpit", (-3.4 * s, 56.4 * s, -8.8 * s), (6.8 * s, 1.3 * s, 3.0 * s), accent, "armor", trim=trim)
        # Swept-forward curved tapered EVA-01 unicorn horn (2 sleek stepped segments!)
        m.cube("head_cockpit", (-0.85 * s, 57.8 * s, -8.6 * s), (1.7 * s, 6.6 * s, 2.2 * s), primary, "armor_stripe", accent=accent, trim=trim,
               rotation=(-24, 0, 0), pivot=(0, 57.8 * s, -7.6 * s))
        m.cube("head_cockpit", (-0.5 * s, 63.6 * s, -11.0 * s), (1.0 * s, 4.6 * s, 1.5 * s), accent, "armor", trim=trim,
               rotation=(-32, 0, 0), pivot=(0, 63.6 * s, -10.2 * s))
        # Iconic angular swept-back purple/green cheek & ear fins
        m.cube("head_cockpit", (3.0 * s, 52.8 * s, -5.0 * s), (1.3 * s, 4.6 * s, 8.8 * s), primary, "armor_stripe", accent=accent, trim=trim,
               rotation=(-8, 8, 0), pivot=(3.2 * s, 54.5 * s, -4.0 * s))
        m.cube("head_cockpit", (-4.3 * s, 52.8 * s, -5.0 * s), (1.3 * s, 4.6 * s, 8.8 * s), primary, "armor_stripe", accent=accent, trim=trim,
               rotation=(-8, -8, 0), pivot=(-3.2 * s, 54.5 * s, -4.0 * s))
        # Clean closed armored mechanical chin/jaw guard (NO exposed white teeth on closed face!)
        m.bone("jaw", "head_cockpit", pivot=(0, 52.6 * s, -2.2 * s), rotation=(1, 0, 0))
        m.cube("jaw", (-2.6 * s, 50.4 * s, -8.4 * s), (5.2 * s, 2.3 * s, 7.6 * s), primary, "armor", accent=accent, trim=trim, front_emblem="eva01_jaw")
    elif head_style == "eva00":
        # EVA-00: Sleek cobalt-blue & white rounded prototype helmet with luminous cyclops optical visor!
        m.cube("head_cockpit", (-3.4 * s, 52.4 * s, -7.8 * s), (6.8 * s, 6.0 * s, 10.8 * s), primary, "armor", accent=accent, trim=trim, front_emblem="eva00_face", eye_color=eye)
        m.cube("head_cockpit", (-1.8 * s, 58.0 * s, -6.8 * s), (3.6 * s, 2.4 * s, 9.8 * s), "#F2F6FC", "armor_vent", accent=accent, trim=trim)
        m.cube("head_cockpit", (3.2 * s, 53.0 * s, -4.4 * s), (1.3 * s, 4.2 * s, 6.8 * s), "#F2F6FC", "armor", trim=trim)
        m.cube("head_cockpit", (-4.5 * s, 53.0 * s, -4.4 * s), (1.3 * s, 4.2 * s, 6.8 * s), "#F2F6FC", "armor", trim=trim)
        m.bone("jaw", "head_cockpit", pivot=(0, 52.2 * s, -2.0 * s))
        m.cube("jaw", (-2.5 * s, 50.4 * s, -7.4 * s), (5.0 * s, 2.0 * s, 6.6 * s), "#DDE4EE", "armor", trim=trim)
    elif head_style == "eva02":
        # EVA-02: Sleek crimson aerodynamic helmet with 4 fiercely glowing emerald eyes & white cheek intake vents!
        m.cube("head_cockpit", (-3.3 * s, 52.6 * s, -8.2 * s), (6.6 * s, 5.8 * s, 11.2 * s), primary, "armor", accent=accent, trim=trim, front_emblem="eva02_face", eye_color=eye)
        m.cube("head_cockpit", (-1.8 * s, 58.2 * s, -7.2 * s), (3.6 * s, 2.4 * s, 10.2 * s), secondary, "armor", accent=accent, trim=trim)
        # Production Type-02 twin swept antennae; silhouette cue separate from Unit-01's single horn.
        m.cube("head_cockpit", (1.5 * s, 57.8 * s, -4.4 * s), (1.4 * s, 4.6 * s, 2.0 * s), "#F4F5F8", "armor_stripe", accent="#F5681C", trim=trim,
               rotation=(-26, 0, 16), pivot=(2.2 * s, 58.2 * s, -3.8 * s))
        m.cube("head_cockpit", (-2.9 * s, 57.8 * s, -4.4 * s), (1.4 * s, 4.6 * s, 2.0 * s), "#F4F5F8", "armor_stripe", accent="#F5681C", trim=trim,
               rotation=(-26, 0, -16), pivot=(-2.2 * s, 58.2 * s, -3.8 * s))
        m.cube("head_cockpit", (3.1 * s, 53.0 * s, -5.4 * s), (1.3 * s, 3.8 * s, 8.4 * s), "#F4F5F8", "armor_vent", trim=trim)
        m.cube("head_cockpit", (-4.4 * s, 53.0 * s, -5.4 * s), (1.3 * s, 3.8 * s, 8.4 * s), "#F4F5F8", "armor_vent", trim=trim)
        m.bone("jaw", "head_cockpit", pivot=(0, 52.4 * s, -2.0 * s))
        m.cube("jaw", (-2.5 * s, 50.4 * s, -7.8 * s), (5.0 * s, 2.1 * s, 7.0 * s), "#F4F5F8", "armor", trim=trim)
    else:
        # MP-EVA S2: Sleek eyeless porcelain skull + wide fanged crimson grin
        m.cube("head_cockpit", (-3.1 * s, 53.0 * s, -10.4 * s), (6.2 * s, 5.0 * s, 14.6 * s), "#ECEAE6", "flesh_blood", accent="#9E0814", front_emblem="mp_grin", side_emblem="mp_grin")
        m.cube("head_cockpit", (-2.2 * s, 53.6 * s, -14.0 * s), (4.4 * s, 3.8 * s, 4.4 * s), "#F0EEEA", "bone", front_emblem="mp_grin", side_emblem="mp_grin")
        m.cube("head_cockpit", (-2.1 * s, 57.4 * s, -9.2 * s), (4.2 * s, 2.1 * s, 12.8 * s), "#DFDCD6", "bone")
        m.bone("jaw", "head_cockpit", pivot=(0, 52.5 * s, -2.5 * s), rotation=(22, 0, 0))
        m.cube("jaw", (-2.6 * s, 50.0 * s, -13.0 * s), (5.2 * s, 2.4 * s, 13.4 * s), "#ECEAE6", "flesh_blood", front_emblem="eva_teeth", side_emblem="eva_teeth")

    # --- 5. WIDE HEROIC ATHLETIC ARMS & GAUNTLETS (COMBAT-READY POSE, SEVERABLE IN 3D!) ---
    for side, sx in [("l", 1), ("r", -1)]:
        aname = f"arm_{side}"
        fname = f"forearm_{side}"
        # Wide broad shoulder joint angled cleanly OUTWARD (+Z on +X left arm swings outward away from body!)
        m.bone(aname, "torso", pivot=(sx * 9.8 * s, 45.8 * s, 0), rotation=(-10, 0, sx * 15))
        ux = (8.2 * s) if sx > 0 else (-12.2 * s)
        # Broad sculpted armored deltoid pauldron cap
        m.cube(aname, (ux - 0.3 * s, 43.0 * s, -2.8 * s), (4.6 * s, 4.4 * s, 5.6 * s), primary, "armor", accent=accent, trim=trim)
        # Muscular armored bicep + upper restraint ring
        m.cube(aname, (ux + 0.2 * s, 32.8 * s, -2.2 * s), (3.6 * s, 10.6 * s, 4.4 * s), secondary, "ribs", accent=accent, trim=trim)
        m.cube(aname, (ux + 0.0 * s, 37.6 * s, -2.4 * s), (4.0 * s, 1.8 * s, 4.8 * s), accent, "armor", trim=trim)
        # Angular armored elbow guard
        m.cube(aname, (ux - 0.1 * s, 31.6 * s, -2.1 * s), (4.2 * s, 2.8 * s, 4.6 * s), primary, "armor", trim=trim)
        # Articulated tapered anime forearm gauntlet + dorsal blade fin + combat hand!
        m.bone(fname, aname, pivot=(sx * 10.2 * s, 32.8 * s, 0), rotation=(-26, 0, sx * -7))
        m.cube(fname, (ux - 0.1 * s, 21.2 * s, -2.4 * s), (4.2 * s, 11.8 * s, 4.8 * s), primary, "armor_stripe", accent=accent, trim=trim)
        # Iconic protruding dorsal forearm armor fin blade!
        m.cube(fname, (ux + (3.6 if sx > 0 else -0.6) * s, 22.8 * s, -1.2 * s), (1.2 * s, 9.2 * s, 3.0 * s), accent, "armor", trim=trim)
        # Bright wrist interface cuff ring
        m.cube(fname, (ux - 0.2 * s, 20.2 * s, -2.5 * s), (4.4 * s, 1.6 * s, 5.0 * s), accent, "armor", trim=trim)
        # Sculpted anime mecha hand (armored palm, articulated fingers, thumb)
        m.cube(fname, (ux + 0.3 * s, 16.8 * s, -2.0 * s), (3.4 * s, 3.8 * s, 4.0 * s), secondary, "armor_vent", trim=trim)
        m.cube(fname, (ux + 0.5 * s, 13.6 * s, -1.8 * s), (3.0 * s, 3.4 * s, 3.2 * s), primary, "armor", trim=trim)
        m.cube(fname, (ux + (0.0 if sx > 0 else 2.8) * s, 15.2 * s, -2.8 * s), (1.2 * s, 2.4 * s, 1.4 * s), accent, "armor", trim=trim)
        if replica_spear and side == "r":
            m.bone("replica_spear", fname, pivot=(-10.2 * s, 18.5 * s, -1 * s), rotation=(76, 0, 0))
            m.cube("replica_spear", (-11.4 * s, -12 * s, -2 * s), (1.5 * s, 54 * s, 1.5 * s), "#3A3F4A", "armor", accent="#88101C", trim="#16181F")
            m.cube("replica_spear", (-12.8 * s, 40 * s, -2.2 * s), (4.4 * s, 14 * s, 2.2 * s), "#788090", "armor", accent="#CC1426")
            m.cube("replica_spear", (-12.8 * s, -22 * s, -2.2 * s), (4.4 * s, 12 * s, 2.2 * s), "#788090", "armor", accent="#CC1426")

        # --- PLAYABLE EVA HELD 3D WEAPON BONES (TOGGLED LIVE BY PILOT'S HELD HAND ITEM!) ---
        if with_cable and side == "r":
            hx, hy, hz = -10.2 * s, 15.8 * s, -2.0 * s
            # 1. Progressive Knife (PKN-01C) — sleek dark hilt + glowing orange-edged blade pointing forward
            m.bone("eva_wpn_knife", fname, pivot=(hx, hy, hz), rotation=(18, 0, 0))
            m.cube("eva_wpn_knife", (hx - 0.8 * s, hy - 1.2 * s, hz - 3.0 * s), (1.6 * s, 2.2 * s, 5.2 * s), "#262A34", "armor", trim="#111318")
            m.cube("eva_wpn_knife", (hx - 0.45 * s, hy - 0.8 * s, hz - 13.5 * s), (0.9 * s, 2.2 * s, 10.8 * s), "#C8D0DC", "armor_stripe", accent="#FF7A18", trim="#586070")
            m.cube("eva_wpn_knife", (hx - 0.35 * s, hy - 0.5 * s, hz - 16.5 * s), (0.7 * s, 1.5 * s, 3.2 * s), "#FF8C24", "glow", trim="#C8D0DC")

            # 2. NERV Pallet Rifle — authentic military bullpup EVA assault rifle
            m.bone("eva_wpn_pallet", fname, pivot=(hx, hy, hz), rotation=(18, 0, 0))
            m.cube("eva_wpn_pallet", (hx - 1.2 * s, hy - 1.4 * s, hz - 14.0 * s), (2.4 * s, 3.6 * s, 18.0 * s), "#2B303A", "armor_vent", accent="#464E5C", trim="#14171D")
            m.cube("eva_wpn_pallet", (hx - 0.7 * s, hy - 0.3 * s, hz - 22.0 * s), (1.4 * s, 1.6 * s, 8.5 * s), "#1A1E26", "armor", trim="#0D0F14")
            m.cube("eva_wpn_pallet", (hx - 0.8 * s, hy + 2.2 * s, hz - 10.0 * s), (1.6 * s, 1.4 * s, 7.5 * s), "#3B424F", "armor", accent="#00E5FF", trim="#161920")
            m.cube("eva_wpn_pallet", (hx - 0.9 * s, hy - 4.2 * s, hz - 3.2 * s), (1.8 * s, 3.0 * s, 3.4 * s), "#3D4452", "armor", trim="#1B1F27")

            # 3. Colossal Positron Sniper Rifle (EVA-00 Prone/"Sleeping" Sniper Stance!)
            m.bone("eva_wpn_positron", fname, pivot=(hx, hy, hz), rotation=(18, 0, 0))
            m.cube("eva_wpn_positron", (hx - 1.5 * s, hy - 1.8 * s, hz - 14.0 * s), (3.0 * s, 4.4 * s, 19.0 * s), "#263042", "armor_stripe", accent="#00D8FF", trim="#111622")
            m.cube("eva_wpn_positron", (hx - 0.9 * s, hy - 0.8 * s, hz - 34.0 * s), (1.8 * s, 2.4 * s, 20.5 * s), "#1B2230", "armor_vent", accent="#38E4FF", trim="#0D1119")
            m.cube("eva_wpn_positron", (hx - 1.1 * s, hy + 1.8 * s, hz - 24.0 * s), (2.2 * s, 1.4 * s, 12.0 * s), "#38E4FF", "glow", trim="#142030")
            m.cube("eva_wpn_positron", (hx - 1.3 * s, hy - 2.6 * s, hz - 35.5 * s), (2.6 * s, 4.0 * s, 2.2 * s), "#FFB830", "glow", trim="#263042")

            # 4. Crimson Spear of Longinus — twisted twin-pronged divine lance
            m.bone("eva_wpn_spear", fname, pivot=(hx, hy, hz), rotation=(18, 0, 0))
            m.cube("eva_wpn_spear", (hx - 0.8 * s, hy - 0.8 * s, hz - 20.0 * s), (1.6 * s, 1.6 * s, 40.0 * s), "#9E0D1B", "armor_stripe", accent="#E52034", trim="#4E060D")
            m.cube("eva_wpn_spear", (hx - 2.0 * s, hy - 0.7 * s, hz - 32.0 * s), (1.2 * s, 1.4 * s, 13.0 * s), "#C81428", "glow", trim="#5A0810")
            m.cube("eva_wpn_spear", (hx + 0.8 * s, hy - 0.7 * s, hz - 32.0 * s), (1.2 * s, 1.4 * s, 13.0 * s), "#C81428", "glow", trim="#5A0810")

    # --- 5b. 3D GLOWING OCTAGONAL A.T. FIELD BARRIER (EXPANDS IN FRONT OF EVA WHEN ACTIVE!) ---
    if with_cable:
        m.bone("eva_at_field_shield", "torso", pivot=(0, 36.0 * s, -16.5 * s))
        for seg_idx in range(8):
            ang = seg_idx * 45.0
            m.cube(
                "eva_at_field_shield",
                (-6.2 * s, 48.5 * s, -17.2 * s),
                (12.4 * s, 2.2 * s, 1.4 * s),
                "#FF941A", "glow", accent="#FFD147", trim="#D94E00",
                rotation=(0, 0, ang), pivot=(0, 36.0 * s, -16.5 * s)
            )
        for seg_idx in range(8):
            ang = seg_idx * 45.0 + 22.5
            m.cube(
                "eva_at_field_shield",
                (-3.8 * s, 43.2 * s, -16.6 * s),
                (7.6 * s, 1.4 * s, 1.0 * s),
                "#FFD24C", "glow", accent="#FFF2A6", trim="#FF7A00",
                rotation=(0, 0, ang), pivot=(0, 36.0 * s, -16.5 * s)
            )
        m.cube("eva_at_field_shield", (-2.6 * s, 33.4 * s, -16.3 * s), (5.2 * s, 5.2 * s, 0.8 * s), "#FFF0A0", "glow", accent="#FF9A1F", rotation=(0, 0, 45), pivot=(0, 36.0 * s, -16.5 * s))

    # --- 6. POWERFUL HEROIC A-STANCE ANIME LEGS, KNEE FINS & SEGMENTED MECHA BOOTS (SEVERABLE IN 3D!) ---
    for side, sx in [("l", 1), ("r", -1)]:
        lname = f"leg_{side}"
        sname = f"shin_{side}"
        # Heroic wide athletic A-stance (+Z on +X left leg spreads cleanly outward!)
        m.bone(lname, "pelvis", pivot=(sx * 4.8 * s, 26.8 * s, 0), rotation=(-4, sx * 8, sx * 7))
        lx = (2.5 * s) if sx > 0 else (-7.1 * s)
        # Sculpted broad muscular armored thigh + side armor fin
        m.cube(lname, (lx, 14.0 * s, -2.8 * s), (4.6 * s, 13.4 * s, 5.6 * s), primary, "armor", accent=accent, trim=trim)
        m.cube(lname, (lx + (4.2 if sx > 0 else -0.8) * s, 17.5 * s, -1.8 * s), (1.2 * s, 8.2 * s, 3.8 * s), secondary, "armor_vent", accent=accent, trim=trim)
        m.bone(sname, lname, pivot=(sx * 4.8 * s, 14.0 * s, -0.4 * s), rotation=(5, 0, sx * -4))
        # Iconic protruding tall beveled Evangelion anime knee fin guard!
        m.cube(sname, (lx + 0.4 * s, 11.4 * s, -4.6 * s), (3.8 * s, 5.6 * s, 2.6 * s), primary, "armor_stripe", accent=accent, trim=trim,
               rotation=(-10, 0, 0), pivot=(sx * 4.5 * s, 14.0 * s, -3.4 * s))
        m.cube(sname, (lx + 0.8 * s, 16.4 * s, -4.5 * s), (3.0 * s, 2.2 * s, 1.8 * s), accent, "armor", trim=trim,
               rotation=(-14, 0, 0), pivot=(sx * 4.5 * s, 16.4 * s, -3.4 * s))
        # Sculpted tapered anime shin armor + outer calf thruster fin
        m.cube(sname, (lx + 0.3 * s, 5.4 * s, -2.6 * s), (4.0 * s, 8.8 * s, 5.2 * s), primary, "armor_stripe", accent=accent, trim=trim)
        m.cube(sname, (lx + 0.6 * s, 1.8 * s, -2.2 * s), (3.4 * s, 4.0 * s, 4.4 * s), secondary, "ribs", accent=accent, trim=trim)
        # Wide stable multi-segment Evangelion mecha boot (forefoot toe block + armored heel spur!)
        m.cube(sname, (lx + 0.1 * s, 0, -5.8 * s), (4.4 * s, 2.6 * s, 8.8 * s), secondary, "armor_vent", accent=accent, trim=trim)
        m.cube(sname, (lx + 0.4 * s, 1.4 * s, -6.2 * s), (3.8 * s, 1.6 * s, 3.6 * s), primary, "armor_stripe", accent=accent, trim=trim)
        m.cube(sname, (lx + 0.7 * s, 0, 2.4 * s), (3.2 * s, 2.2 * s, 2.2 * s), primary, "armor", trim=trim)

    # --- 7. SLEEK MATTE-BLACK DORSAL UMBILICAL SOCKET + CONTINUOUS PURE-BLACK POWER CORD (ALL EVAs, ZERO CLIPPING!) ---
    if with_cable:
        # Flush matte-black umbilical receptacle mounted cleanly on mid-back spine
        m.bone("umbilical_socket", "torso", pivot=(0, 39.2 * s, 4.2 * s))
        m.cube("umbilical_socket", (-2.0 * s, 37.0 * s, 3.6 * s), (4.0 * s, 4.4 * s, 2.2 * s), "#0D0E12", "armor", accent="#1A1D24", trim="#06070A")
        # Pure solid matte-black umbilical plug + smooth rear-curving power cord (completely BEHIND EVA +Z, zero leg overlap!)
        # Hidden cleanly in 3D via Render Controller bit 0 when detached!
        m.bone("black_umbilical_cord", "umbilical_socket", pivot=(0, 39.2 * s, 5.8 * s))
        # Industrial black plug collar & horizontal rear strain-relief neck extending cleanly backward (+Z)
        m.cube("black_umbilical_cord", (-1.6 * s, 37.6 * s, 5.4 * s), (3.2 * s, 3.2 * s, 2.4 * s), "#0B0C10", "armor", accent="#16181F", trim="#050508")
        m.cube("black_umbilical_cord", (-1.2 * s, 38.0 * s, 7.4 * s), (2.4 * s, 2.4 * s, 2.4 * s), "#08090C", "armor", accent="#12141A", trim="#040406")
        # Continuous trigonometric catenary chain curving strictly BACKWARD (+Z) from (y=39.2, z=9.2) to ground (y=0.5, z=22.7)
        # Note: negative X-rotation swings downward cubes (-Y) strictly backward (+Z): y' = -L*cos(rx), z' = -L*sin(rx) > 0!
        cy, cz = 39.2, 9.2
        for seg_len, rx_deg in [(13.5, -28.0), (14.2, -18.0), (14.0, -12.0)]:
            m.cube(
                "black_umbilical_cord",
                (-1.05 * s, (cy - seg_len) * s, (cz - 1.05) * s),
                (2.1 * s, (seg_len + 0.9) * s, 2.1 * s),
                "#08090D", "armor", accent="#111319", trim="#040406",
                rotation=(rx_deg, 0, 0), pivot=(0, cy * s, cz * s),
            )
            rad = math.radians(rx_deg)
            cy = cy - seg_len * math.cos(rad)
            cz = cz - seg_len * math.sin(rad)
        # Heavy matte-black ground cable trailing cleanly backward along the floor behind the EVA
        m.cube("black_umbilical_cord", (-1.05 * s, 0.2 * s, (cz - 1.0) * s), (2.1 * s, 2.1 * s, 6.2 * s), "#08090D", "armor", accent="#111319", trim="#040406")

    # RAZOR-FEATHERED ANGEL WINGS FOR MP-EVA S2
    if winged:
        for side, sx in [("l", 1), ("r", -1)]:
            w1 = f"wing_{side}_inner"
            w2 = f"wing_{side}_outer"
            m.bone(w1, "torso", pivot=(sx * 4.5 * s, 45 * s, 4.5 * s), rotation=(14, sx * -18, sx * -20))
            ox1 = (3.5 * s) if sx > 0 else (-22.5 * s)
            m.cube(w1, (ox1, 43.5 * s, 4.2 * s), (19 * s, 3.2 * s, 2.2 * s), "#EAE6E0", "bone", accent="#9E0A18")
            for fi in range(4):
                fx = (4.5 + fi * 4.4) * s if sx > 0 else (-8.0 - fi * 4.4) * s
                fl = (11.5 + fi * 2.2) * s
                m.cube(w1, (fx, 44.0 * s - fl, 4.6 * s), (3.4 * s, fl, 1.3 * s), "#F2F0EC", "wing", accent="#CCC6BE",
                       rotation=(6, 0, sx * (12 + fi * 3)), pivot=(fx + 1.7 * s, 44 * s, 5 * s))
            m.bone(w2, w1, pivot=(sx * 22.5 * s, 45 * s, 4.8 * s), rotation=(0, sx * -14, sx * 12))
            ox2 = (22.0 * s) if sx > 0 else (-46.0 * s)
            m.cube(w2, (ox2, 44.0 * s, 4.6 * s), (24 * s, 2.6 * s, 1.8 * s), "#F4F2EE", "bone")
            for fi in range(5):
                fx = (23.0 + fi * 4.6) * s if sx > 0 else (-26.5 - fi * 4.6) * s
                fl = (19.0 - fi * 2.4) * s
                m.cube(w2, (fx, 44.5 * s - fl, 4.9 * s), (3.2 * s, fl, 1.1 * s), "#FFFFFF", "wing", accent="#D2CEC8",
                       rotation=(4, 0, sx * (22 + fi * 5)), pivot=(fx + 1.6 * s, 44.5 * s, 5 * s))

    return m.to_geo_json(), m.img


# ===========================================================================
# 2. ALL 10 INDIVIDUALLY SCULPTED ANIME VOXEL ANGELS (NO PAC-MAN GHOSTS!)
# ===========================================================================

def build_angel_sachiel():
    """Studio-Anime 3rd Angel Sachiel: Tall hunched obsidian-ribbed titan, soaring angled white bone gill-shoulders,
    curved avian plague-beak skull mask, blazing faceted ruby S2 core, bone-armored arms & radiant crimson light-spears!"""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_sachiel", 256, 256, 64, 72, 36, voxel_step=0.25, stepped_shading=True)
    s = 1.45
    m.bone("root", pivot=(0, 0, 0))
    m.bone("body", "root", pivot=(0, 24 * s, 0), rotation=(10, 0, 0))
    # Gaunt sinewy obsidian waist tapering smoothly up into broad hunched ribcage
    m.cube("body", (-3.4 * s, 21.0 * s, -3.2 * s), (6.8 * s, 9.5 * s, 6.4 * s), "#111218", "ribs", accent="#C4BEB2")
    m.cube("body", (-7.8 * s, 29.5 * s, -5.2 * s), (15.6 * s, 12.2 * s, 10.4 * s), "#14151D", "ribs", accent="#D2CCC0")
    # Angled side gill-vents & curved exposed anime bone ribs wrapping around the core
    for ry, rw in [(24.2, 8.8), (27.2, 11.4), (30.4, 14.4), (33.8, 16.4), (37.2, 17.6)]:
        m.cube("body", (-rw * 0.5 * s, ry * s, -6.0 * s), (rw * s, 1.3 * s, 2.2 * s), "#ECE7DA", "bone", accent="#9A9488")
        m.cube("body", (-rw * 0.52 * s, ry * s, -4.6 * s), (1.8 * s, 1.3 * s, 6.8 * s), "#E2DDD0", "bone")
        m.cube("body", (rw * 0.52 * s - 1.8 * s, ry * s, -4.6 * s), (1.8 * s, 1.3 * s, 6.8 * s), "#E2DDD0", "bone")
    # Towering curved white anime bone shoulder-gills & wide arched clavicle collar!
    m.cube("body", (-11.2 * s, 39.8 * s, -5.0 * s), (22.4 * s, 5.2 * s, 9.8 * s), "#EFEAE0", "bone", accent="#181922")
    m.cube("body", (-8.4 * s, 44.2 * s, -3.6 * s), (16.8 * s, 3.6 * s, 7.6 * s), "#E6E0D2", "bone", accent="#22232D")
    # Tall swept anime bone gill-plates flaring sharply outward & upward!
    for sx in (1, -1):
        px = sx * 10.8 * s
        bx = 7.6 * s if sx > 0 else -14.8 * s
        m.cube("body", (bx, 41.2 * s, -4.8 * s), (7.2 * s, 10.4 * s, 9.2 * s), "#EAE4D6", "bone", accent="#8C1A24",
               rotation=(6, sx * -10, sx * 22), pivot=(px, 43 * s, 0))
        m.cube("body", (bx + (0.8 if sx > 0 else 0.4) * s, 49.5 * s, -3.6 * s), (5.6 * s, 5.4 * s, 7.2 * s), "#DFD8CA", "bone",
               rotation=(10, sx * -12, sx * 28), pivot=(px, 49 * s, 0))
        # Iconic crimson gill-slits tucked inside the shoulder cowl
        m.cube("body", (bx + (1.2 if sx > 0 else 1.0) * s, 42.8 * s, -5.2 * s), (4.8 * s, 4.8 * s, 1.4 * s), "#8E1622", "ribs", accent="#D62436",
               rotation=(6, sx * -10, sx * 22), pivot=(px, 43 * s, 0))
    # Faceted Blazing Crimson S2 Ruby Core recessed cleanly between white ribs
    m.bone("core", "body", pivot=(0, 34.2 * s, -6.8 * s))
    m.cube("core", (-3.2 * s, 31.0 * s, -8.2 * s), (6.4 * s, 6.4 * s, 3.0 * s), "#DD081C", "core", accent="#FF6655")
    m.cube("core", (-2.2 * s, 32.0 * s, -8.8 * s), (4.4 * s, 4.4 * s, 1.4 * s), "#FF263C", "glow", accent="#FFD0C0", rotation=(0, 0, 45), pivot=(0, 34.2 * s, -8.2 * s))
    # Swept dorsal vertebrae bone-fins along hunched back
    for sy in (42, 37.5, 33, 28.5, 24.5):
        m.cube("body", (-1.3 * s, sy * s, 5.0 * s), (2.6 * s, 3.2 * s, 5.4 * s), "#E4DED0", "bone", rotation=(-32, 0, 0), pivot=(0, sy * s, 5.2 * s))

    # Iconic Sculpted Anime Sachiel Avian Plague-Beak Skull Mask (tapered, menacing, zero boxy brick look!)
    m.bone("head", "body", pivot=(0, 42.5 * s, -5.8 * s), rotation=(-8, 0, 0))
    # Upper curved cranial mask with twin sunken hollow eyes
    m.cube("head", (-4.2 * s, 40.5 * s, -11.4 * s), (8.4 * s, 8.8 * s, 5.6 * s), "#F2EDE4", "bone", front_emblem="sachiel_mask")
    # Sloped upper forehead crest tapering smoothly backward
    m.cube("head", (-3.5 * s, 48.6 * s, -10.2 * s), (7.0 * s, 3.0 * s, 6.2 * s), "#E8E2D6", "bone", rotation=(-22, 0, 0), pivot=(0, 48.8 * s, -8.2 * s))
    # Angled side cheek-plates + sharp protruding bird-beak snout
    m.cube("head", (-3.2 * s, 37.4 * s, -11.8 * s), (6.4 * s, 3.6 * s, 4.8 * s), "#E8E2D4", "bone", rotation=(12, 0, 0), pivot=(0, 40.5 * s, -10 * s))
    m.cube("head", (-1.8 * s, 35.0 * s, -12.6 * s), (3.6 * s, 3.6 * s, 4.2 * s), "#DFD9CA", "bone", rotation=(20, 0, 0), pivot=(0, 38.2 * s, -11 * s))

    # Long Predatory Arms flared cleanly OUTWARD (+Z on +X = outward, zero ribcage clip!) + Radiant Bone-Crimson Light-Spears!
    for side, sx in [("l", 1), ("r", -1)]:
        aname = f"arm_{side}"
        fname = f"forearm_{side}"
        m.bone(aname, "body", pivot=(sx * 12.2 * s, 39.2 * s, 0), rotation=(-12, 0, sx * 12))
        ux = (10.6 * s) if sx > 0 else (-14.4 * s)
        m.cube(aname, (ux, 26.2 * s, -2.2 * s), (3.8 * s, 13.4 * s, 4.4 * s), "#14151E", "ribs", accent="#E4DED2")
        # Elbow bone-spur crest
        m.cube(aname, (ux + (2.6 if sx > 0 else -1.2) * s, 25.0 * s, 1.0 * s), (2.4 * s, 3.6 * s, 3.0 * s), "#ECE6D8", "bone", rotation=(22, 0, sx * 16), pivot=(sx * 12.4 * s, 26.2 * s, 1.0 * s))
        m.bone(fname, aname, pivot=(sx * 12.4 * s, 26.2 * s, 0), rotation=(-18, 0, sx * -4))
        m.cube(fname, (ux - (0.2 * s if sx < 0 else 0), 12.8 * s, -2.6 * s), (4.0 * s, 13.6 * s, 5.2 * s), "#191B25", "armor_stripe", accent="#EEEADF")
        # Twin bone wrist-clamps + glowing translucent anime light-lance blade!
        m.cube(fname, (ux + 0.5 * s, 10.6 * s, -3.2 * s), (3.0 * s, 3.2 * s, 6.2 * s), "#EAE4D6", "bone")
        m.cube(fname, (ux + 1.1 * s, -2.2 * s, -1.6 * s), (1.8 * s, 15.2 * s, 2.2 * s), "#FF1644", "plasma", accent="#FFEEF4")

    # Athletic Hunched Predatory Legs in wide combat A-stance
    for side, sx in [("l", 1), ("r", -1)]:
        lname = f"leg_{side}"
        sname = f"shin_{side}"
        m.bone(lname, "root", pivot=(sx * 4.5 * s, 22.0 * s, 0), rotation=(-6, sx * 6, sx * 5))
        lx = (2.1 * s) if sx > 0 else (-6.5 * s)
        m.cube(lname, (lx, 11.0 * s, -2.6 * s), (4.4 * s, 11.8 * s, 5.2 * s), "#13141D", "ribs", accent="#DDD8CA")
        m.bone(sname, lname, pivot=(sx * 4.5 * s, 11.0 * s, 0), rotation=(6, 0, sx * -3))
        m.cube(sname, (lx + 0.3 * s, 2.0 * s, -2.3 * s), (3.8 * s, 9.8 * s, 4.6 * s), "#E4DED0", "bone", accent="#181924")
        m.cube(sname, (lx - 0.3 * s, 0, -5.8 * s), (4.8 * s, 2.6 * s, 8.8 * s), "#14151F", "armor", accent="#DDD6C6")

    return m.to_geo_json(), m.img


def build_angel_shamshel():
    """Studio-Anime 4th Angel Shamshel: Sleek flared rose-crimson squid/mantis torso, layered cephalopod mantle hood
    with eerie glowing eye-spots, segmented tapering vertical tail & 100% SEAMLESSLY CONNECTED undulating plasma whips!"""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_shamshel", 256, 256, 64, 72, 36, voxel_step=0.25, stepped_shading=True)
    s = 1.35
    m.bone("root", pivot=(0, 0, 0))
    m.bone("body", "root", pivot=(0, 30 * s, 0))
    # Sculpted tapered crimson-rose ribbed thorax & flared dorsal mantle crest
    m.cube("body", (-4.8 * s, 28 * s, -4.0 * s), (9.6 * s, 12.5 * s, 8.0 * s), "#6A1E44", "ribs", accent="#E496BC")
    m.cube("body", (-6.8 * s, 39.5 * s, -5.0 * s), (13.6 * s, 9.2 * s, 10.0 * s), "#561436", "flesh_blood", accent="#F0A8CC")
    # Flared side carapace fins sweeping back smoothly like Episode 3!
    for sx in (1, -1):
        fx = 6.2 * s if sx > 0 else -11.4 * s
        m.cube("body", (fx, 39.0 * s, -2.2 * s), (5.2 * s, 10.5 * s, 7.6 * s), "#8E3462", "wing", accent="#F4B8D8",
               rotation=(10, sx * -16, sx * 22), pivot=(sx * 6.8 * s, 43 * s, 0))
    # Recessed glowing crimson S2 core in chest groove
    m.bone("core", "body", pivot=(0, 33 * s, -5.2 * s))
    m.cube("core", (-2.8 * s, 30.2 * s, -6.5 * s), (5.6 * s, 5.6 * s, 2.8 * s), "#F00828", "core", accent="#FF9977")

    # Iconic Flared Cephalopod Mantle Head-Hood with sweeping twin horns & twin eerie luminous eyes
    m.bone("head", "body", pivot=(0, 48.2 * s, -1.5 * s))
    m.cube("head", (-5.6 * s, 48.0 * s, -8.8 * s), (11.2 * s, 7.6 * s, 15.6 * s), "#782850", "flesh_blood", accent="#F0B0D2", front_emblem="shamshel_eyes", eye_color="#FFB2DE")
    m.cube("head", (-3.8 * s, 54.6 * s, -6.0 * s), (7.6 * s, 4.4 * s, 11.4 * s), "#8A3460", "armor", accent="#F6C2DE", rotation=(-14, 0, 0), pivot=(0, 55 * s, -1 * s))
    for sx in (1, -1):
        hx = 5.0 * s if sx > 0 else -8.2 * s
        m.cube("head", (hx, 50.2 * s, -5.8 * s), (3.2 * s, 8.2 * s, 10.6 * s), "#A84E7C", "bone", accent="#FAD2E8",
               rotation=(16, sx * -10, sx * 26), pivot=(sx * 5.6 * s, 51.5 * s, -1 * s))

    # 3-segment smooth tapering vertical hovering tail with ribbed pale underside
    prev = "body"
    ty = 28.2 * s
    for idx, (tw, th) in enumerate([(8.8, 7.4), (6.4, 7.4), (3.8, 8.8)], 1):
        tname = f"tail_{idx}"
        m.bone(tname, prev, pivot=(0, ty, 0))
        m.cube(tname, (-tw * 0.5 * s, ty - th * s, -tw * 0.45 * s), (tw * s, th * s + 0.6 * s, tw * 0.9 * s),
               "#8E3A68" if idx % 2 else "#B25888", "ribs", accent="#F8C8E0")
        ty -= th * s
        prev = tname

    # Twin 5-segment 100% SEAMLESSLY CONNECTED glowing neon-magenta plasma energy whips!
    # Note: In Bedrock right-handed coordinates, rotating a downward cube (-Y) by Z = +ang swings its tip to (+X = sin(ang), -Y = -cos(ang))!
    for side, sx in [("l", 1), ("r", -1)]:
        p = "body"
        wx, wy = sx * 7.8 * s, 42.5 * s
        # Glowing plasma emitter socket on shoulder
        m.cube("body", (wx - 1.6 * s, wy - 1.6 * s, -3.6 * s), (3.2 * s, 3.2 * s, 3.2 * s), "#FF3090", "glow", accent="#FFD8EE")
        for seg in range(1, 6):
            wname = f"whip_{side}_{seg}"
            m.bone(wname, p, pivot=(wx, wy, -2.0 * s))
            seg_l = 7.2 * s
            # Outward flare using exact Bedrock right-handed sign (+Z on +X = outward!)
            ang = sx * (24 - seg * 3)
            thick = max(1.1, 2.3 - seg * 0.22) * s
            m.cube(wname, (wx - thick * 0.5, wy - seg_l - 0.5 * s, -2.0 * s - thick * 0.5),
                   (thick, seg_l + 1.0 * s, thick),
                   "#FF2288", "plasma", accent="#FFC4E4",
                   rotation=(0, 0, ang), pivot=(wx, wy, -2.0 * s))
            rad = math.radians(ang)
            wx += seg_l * math.sin(rad)
            wy -= seg_l * math.cos(rad)
            p = wname

    return m.to_geo_json(), m.img


def build_angel_ramiel():
    """Studio-Anime 5th Angel Ramiel: Razor-precision 24-tier faceted cobalt-sapphire crystalline octahedron
    with shimmering electric-cyan bevel edges, translucent geometric sheen & pulsing internal crimson core!"""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_ramiel", 256, 256, 84, 84, 42, voxel_step=0.25, stepped_shading=True)
    s = 1.25
    m.bone("root", pivot=(0, 36 * s, 0))
    m.bone("octa_body", "root", pivot=(0, 36 * s, 0))

    cy = 36 * s
    # 12 razor-fine upper tiers + 12 symmetric lower tiers (smooth step taper 26.5 -> 1.2, zero blocky pancake look!)
    n_tiers = 12
    total_half_h = 21.6
    step_h = total_half_h / n_tiers
    shades = [
        ("#1476E0", "#9CF6FF"), ("#1168CC", "#84EEFF"), ("#0E5BB8", "#70E4FF"),
        ("#0C4FA4", "#5ED8FF"), ("#0A4492", "#4ECAFF"), ("#093B80", "#42BEFF"),
        ("#083372", "#3AB4FF"), ("#072C64", "#48C4FF"), ("#0B3A7E", "#64DAFF"),
        ("#1252A2", "#88ECFF"), ("#1E74CC", "#B8F8FF"), ("#44B8FF", "#F0FFFF"),
    ]
    for i in range(n_tiers):
        frac = i / float(n_tiers)
        w = max(1.1, 26.8 * (1.0 - frac)) * s
        col, acc = shades[i]
        y_up = cy + i * step_h * s
        y_dn = cy - (i + 1) * step_h * s
        m.cube("octa_body", (-w / 2, y_up, -w / 2), (w, (step_h + 0.08) * s, w), col, "crystal", accent=acc)
        m.cube("octa_body", (-w / 2, y_dn, -w / 2), (w, (step_h + 0.08) * s, w), col, "crystal", accent=acc)

    # Secondary 45-degree specular diamond edge-bevel facets (crisp gleaming anime crystal ridges!)
    m.bone("octa_facets", "octa_body", pivot=(0, cy, 0), rotation=(0, 45, 0))
    for i in range(0, n_tiers, 2):
        frac = i / float(n_tiers)
        w = max(1.4, 21.8 * (1.0 - frac)) * s
        h2 = step_h * 2.02 * s
        y_up = cy + i * step_h * s
        y_dn = cy - (i + 2) * step_h * s
        m.cube("octa_facets", (-w / 2, y_up, -w / 2), (w, h2, w), "#1888F0", "crystal", accent="#C4FCFF")
        m.cube("octa_facets", (-w / 2, y_dn, -w / 2), (w, h2, w), "#1888F0", "crystal", accent="#C4FCFF")

    # Pulsing crimson S2 core visible inside the geometric heart
    m.bone("core", "root", pivot=(0, cy, 0))
    m.cube("core", (-4.8 * s, cy - 4.8 * s, -4.8 * s), (9.6 * s, 9.6 * s, 9.6 * s), "#FF143C", "core", accent="#FFEE88")

    # 4 sleek pointed diamond crystal shards orbiting the equator
    m.bone("orbital_ring", "root", pivot=(0, cy, 0))
    for angle in (0, 90, 180, 270):
        rad = math.radians(angle)
        ox = math.cos(rad) * 20.5 * s
        oz = math.sin(rad) * 20.5 * s
        m.cube("orbital_ring", (ox - 1.5 * s, cy - 3.2 * s, oz - 1.5 * s), (3.0 * s, 6.4 * s, 3.0 * s), "#48E0FF", "crystal", accent="#FFFFFF",
               rotation=(0, angle, 0), pivot=(ox, cy, oz))

    return m.to_geo_json(), m.img


def build_angel_gaghiel():
    """Studio-Anime 6th Angel Gaghiel (Episode 8): Sleek tapered abyssal sea-leviathan with swept bone dorsal spines,
    eerie pale Episode 8 Angel brow-mask, gaping razor-fanged jaws with blazing crimson gullet core & swept manta wings!"""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_gaghiel", 256, 256, 96, 48, 24, voxel_step=0.25, stepped_shading=True)
    s = 1.25
    m.bone("root", pivot=(0, 14 * s, 0))
    m.bone("body", "root", pivot=(0, 14 * s, 0))
    # Tapered hydrodynamic abyssal slate-navy leviathan torso (multi-layer rounded profile, zero boxy brick!)
    m.cube("body", (-8.2 * s, 8.2 * s, -14 * s), (16.4 * s, 11.8 * s, 29 * s), "#14202C", "ribs", accent="#4E6880", trim="#080D14")
    m.cube("body", (-6.2 * s, 19.0 * s, -12.5 * s), (12.4 * s, 3.8 * s, 26 * s), "#1D2E3E", "ribs", accent="#C4C0B6")
    m.cube("body", (-6.6 * s, 6.2 * s, -12 * s), (13.2 * s, 2.6 * s, 25 * s), "#0F1822", "armor", accent="#344B60")
    # Swept razor dorsal bone spines curving cleanly back along the spine
    for dz, dh in [(-10, 7.5), (-3.5, 10.5), (3.0, 9.8), (9.5, 7.6), (14.5, 5.2)]:
        m.cube("body", (-1.1 * s, 21.8 * s, dz * s), (2.2 * s, dh * s, 3.8 * s), "#DCD6C8", "bone", accent="#8C96A2",
               rotation=(-38, 0, 0), pivot=(0, 22 * s, dz * s))
    # Wide swept abyssal manta-style pectoral wings
    for side, sx in [("l", 1), ("r", -1)]:
        fname = f"fin_{side}"
        m.bone(fname, "body", pivot=(sx * 8.2 * s, 11.5 * s, -4 * s))
        ox = 8.2 * s if sx > 0 else -28.2 * s
        m.cube(fname, (ox, 10.2 * s, -10.5 * s), (20.0 * s, 2.0 * s, 12.5 * s), "#1C2B3B", "wing", accent="#7C92A6",
               rotation=(0, sx * -28, sx * -14), pivot=(sx * 8.2 * s, 11.5 * s, -4 * s))
        m.cube(fname, (ox + (4 * s if sx > 0 else 0), 9.4 * s, 1.0 * s), (15.0 * s, 1.4 * s, 6.5 * s), "#131F2C", "wing", accent="#647B90",
               rotation=(0, sx * -34, sx * -16), pivot=(sx * 8.2 * s, 11.5 * s, -4 * s))

    # Tapered Armored Abyssal Upper Skull + Iconic Episode 8 White Angel Brow-Mask + Blazing Crimson Throat Core
    m.bone("head", "body", pivot=(0, 15.5 * s, -14 * s))
    m.cube("head", (-7.8 * s, 14.8 * s, -34.5 * s), (15.6 * s, 7.0 * s, 21.5 * s), "#192634", "armor", accent="#647B92", trim="#090E15")
    m.cube("head", (-5.8 * s, 16.0 * s, -39.5 * s), (11.6 * s, 5.0 * s, 6.0 * s), "#1E2E3E", "armor", accent="#748EA4")
    # Pale bone Episode 8 Angel Face-Mask fused onto its sloped upper brow
    m.cube("head", (-6.0 * s, 21.0 * s, -33.5 * s), (12.0 * s, 3.0 * s, 12.8 * s), "#ECE8DC", "bone", front_emblem="gaghiel_mask", top_emblem="gaghiel_mask")
    # Dark crimson inner gullet + blazing red Angel core deep inside the gaping throat
    m.cube("head", (-5.4 * s, 10.4 * s, -22.5 * s), (10.8 * s, 7.8 * s, 10.2 * s), "#42060E", "flesh_blood")
    m.cube("head", (-3.4 * s, 11.2 * s, -26.0 * s), (6.8 * s, 6.2 * s, 5.8 * s), "#FF1028", "core", accent="#FFAA55")
    # Razor upper fangs lining the gaping jaw
    for fz in (-36, -31, -26, -21):
        m.cube("head", (-7.2 * s, 12.0 * s, fz * s), (1.2 * s, 3.4 * s, 1.4 * s), "#F4F0E4", "bone")
        m.cube("head", (6.0 * s, 12.0 * s, fz * s), (1.2 * s, 3.4 * s, 1.4 * s), "#F4F0E4", "bone")
    m.cube("head", (-5.8 * s, 12.5 * s, -38.8 * s), (11.6 * s, 2.6 * s, 1.6 * s), "#F2EEE2", "bone", front_emblem="eva_teeth")

    # Massive Hinged Lower Jaw Locked Wide Open with Razor Lower Fangs
    m.bone("jaw", "head", pivot=(0, 11.5 * s, -14 * s), rotation=(28, 0, 0))
    m.cube("jaw", (-7.0 * s, 6.8 * s, -35.5 * s), (14.0 * s, 4.4 * s, 22.5 * s), "#121C27", "ribs", accent="#52687E", front_emblem="eva_teeth")
    for fz in (-34.5, -29.5, -24.5, -19.5):
        m.cube("jaw", (-6.7 * s, 10.8 * s, fz * s), (1.1 * s, 3.2 * s, 1.3 * s), "#EFEBE0", "bone")
        m.cube("jaw", (5.6 * s, 10.8 * s, fz * s), (1.1 * s, 3.2 * s, 1.3 * s), "#EFEBE0", "bone")

    # 5-segment sinuous serpentine tail ending in swept crescent shark-leviathan caudal fin
    prev = "body"
    tz = 15 * s
    for idx, (tw, th, tl) in enumerate([(12.5, 9.6, 13), (9.0, 7.8, 13), (6.0, 6.2, 12), (3.6, 4.8, 11), (2.0, 22, 14)], 1):
        tname = f"tail_{idx}"
        m.bone(tname, prev, pivot=(0, 14 * s, tz))
        m.cube(tname, (-tw * 0.5 * s, 14 * s - th * 0.5 * s, tz), (tw * s, th * s, tl * s),
               "#15222E" if idx < 5 else "#26394B", "ribs" if idx < 5 else "wing", accent="#94A4B4")
        if idx < 5:
            m.cube(tname, (-0.9 * s, 14 * s + th * 0.42 * s, tz + 3 * s), (1.8 * s, 4.6 * s, 3.0 * s), "#D0CCC0", "bone",
                   rotation=(-34, 0, 0), pivot=(0, 14 * s + th * 0.42 * s, tz + 3 * s))
        tz += tl * s
        prev = tname

    return m.to_geo_json(), m.img


def build_angel_israfel():
    """Studio-anime Israfel as two readable red/ivory twin forms joined by their paired cores."""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_israfel", 256, 256, 76, 74, 37, voxel_step=0.25, stepped_shading=True)
    s = 1.35
    m.bone("root", pivot=(0, 0, 0))
    m.bone("body", "root", pivot=(0, 28 * s, 0))
    # A narrow energy bridge makes the split-form silhouette intentional instead of one recolored EVA.
    m.cube("body", (-1.6 * s, 31.5 * s, -3.6 * s), (3.2 * s, 5.4 * s, 5.0 * s), "#331B39", "core", accent="#E4D9F2")

    twins = (
        ("alpha", -1, "#A8183A", "#F13B60", "#F2EEF8"),
        ("beta", 1, "#F2EEF8", "#D9D2E4", "#A8183A"),
    )
    for form, sx, armor, accent, contrast in twins:
        cx = sx * 6.5 * s
        body_bone = f"twin_{form}"
        head_bone = f"head_{form}"
        m.bone(body_bone, "body", pivot=(cx, 29 * s, 0))
        # Two separated tapered torsos with opposite color schemes and independent heart-cells.
        m.cube(body_bone, (cx - 4.0 * s, 27 * s, -3.5 * s), (8.0 * s, 12.0 * s, 7.0 * s), armor, "armor_stripe", accent=accent, trim="#281629")
        m.cube(body_bone, (cx - 2.9 * s, 35.0 * s, -4.2 * s), (5.8 * s, 3.4 * s, 1.4 * s), contrast, "armor", accent=accent)
        m.cube(body_bone, (cx - 1.6 * s, 32.0 * s, -4.7 * s), (3.2 * s, 3.2 * s, 1.2 * s), accent, "core", accent="#FFF0C8")
        # Split-mask head, swept crown, and one asymmetrical crest on each twin.
        m.bone(head_bone, body_bone, pivot=(cx, 40 * s, -0.5 * s))
        m.cube(head_bone, (cx - 3.0 * s, 39 * s, -5.0 * s), (6.0 * s, 8.2 * s, 8.0 * s), armor, "bone", front_emblem="israfel_yinyang", accent=accent)
        m.cube(head_bone, (cx - 1.0 * s, 46.4 * s, -4.0 * s), (2.0 * s, 4.6 * s, 4.8 * s), accent, "armor_stripe", rotation=(-20, 0, 0), pivot=(cx, 47 * s, -2.0 * s))
        m.cube(head_bone, (cx + sx * 2.2 * s, 44.6 * s, -3.6 * s), (1.8 * s, 5.2 * s, 2.2 * s), accent, "bone", rotation=(-16, 0, sx * 22), pivot=(cx + sx * 2.8 * s, 45 * s, -2.0 * s))

        # Each form has two articulated arms; outer blade fins are short, bright and easy to read at distance.
        for arm_side in (-1, 1):
            arm_name = f"arm_{form}_{'l' if arm_side < 0 else 'r'}"
            fore_name = f"forearm_{form}_{'l' if arm_side < 0 else 'r'}"
            ax = cx + arm_side * 4.0 * s
            m.bone(arm_name, body_bone, pivot=(ax, 37 * s, 0), rotation=(-8, 0, arm_side * 8))
            m.cube(arm_name, (ax - 1.25 * s, 27 * s, -2.4 * s), (2.5 * s, 11.0 * s, 4.4 * s), armor, "armor", accent=accent)
            m.bone(fore_name, arm_name, pivot=(ax, 27 * s, 0))
            m.cube(fore_name, (ax - 1.0 * s, 14.0 * s, -2.8 * s), (2.0 * s, 13.5 * s, 4.8 * s), contrast, "armor_stripe", accent=accent)
            m.cube(fore_name, (ax - 0.45 * s, 7.0 * s, -4.2 * s), (0.9 * s, 9.0 * s, 1.0 * s), "#FF3C68", "plasma", accent="#FFFFFF",
                   rotation=(-8, 0, arm_side * 5), pivot=(ax, 14 * s, -2.0 * s))

        # Long dancer legs stay separate so the split form can sway without intersecting at the hips.
        leg_name = f"leg_{form}"
        lx = cx - 1.8 * s
        m.bone(leg_name, body_bone, pivot=(cx, 27 * s, 0), rotation=(0, 0, sx * 3))
        m.cube(leg_name, (lx, 2.0 * s, -2.3 * s), (3.6 * s, 24.0 * s, 4.6 * s), armor, "armor_stripe", accent=accent)
        m.cube(leg_name, (lx - 0.2 * s, 0, -4.4 * s), (4.0 * s, 2.6 * s, 7.0 * s), contrast, "armor", accent=accent)

    return m.to_geo_json(), m.img


def build_angel_sandalphon():
    """Sandalphon as a long, low larval magma-leviathan with plated belly, gills and a hinged ember jaw."""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_sandalphon", 256, 256, 80, 44, 22, voxel_step=0.25, stepped_shading=True)
    s = 1.25
    m.bone("root", pivot=(0, 14 * s, 0))
    m.bone("body", "root", pivot=(0, 14 * s, 0))
    # Low hydrodynamic body, dark dorsal shell, and bright segmented magma belly.
    m.cube("body", (-7.6 * s, 8.2 * s, -12 * s), (15.2 * s, 11.4 * s, 24 * s), "#361810", "magma", accent="#FF7E14", trim="#160906")
    m.cube("body", (-5.6 * s, 18.6 * s, -10.5 * s), (11.2 * s, 3.2 * s, 21 * s), "#4C2014", "magma", accent="#FFAA22")
    m.cube("body", (-4.8 * s, 6.2 * s, -9.5 * s), (9.6 * s, 3.0 * s, 19.0 * s), "#A63A10", "magma", accent="#FFC340")
    for dz in (-6.0, 0.0, 6.0):
        m.cube("body", (-4.2 * s, 6.8 * s, dz * s), (8.4 * s, 1.2 * s, 1.8 * s), "#FF9B1A", "plasma", accent="#FFF0A0")
    # A stepped dorsal row breaks the back into the recognizable larval, volcanic profile.
    for dz, dh in [(-9.0, 5.4), (-4.5, 7.2), (0.0, 8.4), (4.5, 7.2), (9.0, 5.4)]:
        m.cube("body", (-1.5 * s, 20.5 * s, dz * s), (3.0 * s, dh * s, 4.4 * s), "#5E2212", "magma", accent="#FFCC33",
               rotation=(-32, 0, 0), pivot=(0, 21 * s, dz * s))
    # Short paired pectoral fins: broad bases with smaller hot-edge tips, hinged for a swim cycle.
    for side, sx in (("l", 1), ("r", -1)):
        fname = f"fin_{side}"
        m.bone(fname, "body", pivot=(sx * 7.6 * s, 12 * s, -3 * s))
        ox = 7.6 * s if sx > 0 else -21.6 * s
        m.cube(fname, (ox, 10.4 * s, -8.5 * s), (14.0 * s, 2.4 * s, 11.0 * s), "#4E1E12", "magma", accent="#FF9922",
               rotation=(0, sx * -20, sx * -12), pivot=(sx * 7.6 * s, 12 * s, -3 * s))
        tip_x = ox + (10.0 if sx > 0 else 0.5) * s
        m.cube(fname, (tip_x, 10.0 * s, -6.0 * s), (3.5 * s, 1.2 * s, 6.0 * s), "#E45714", "magma", accent="#FFD14A",
               rotation=(0, sx * -28, sx * -18), pivot=(sx * 7.6 * s, 12 * s, -3 * s))
    # Tapered, non-humanoid larval skull with ember slit-eyes and a separate hinged jaw.
    m.bone("head", "body", pivot=(0, 14.5 * s, -12 * s))
    m.cube("head", (-6.2 * s, 13.4 * s, -24.5 * s), (12.4 * s, 6.8 * s, 13.2 * s), "#481E12", "magma", accent="#FFBB22", front_emblem="sandalphon_mask")
    m.cube("head", (-4.4 * s, 17.4 * s, -26.0 * s), (8.8 * s, 3.0 * s, 9.0 * s), "#562416", "magma", accent="#FF9922",
           rotation=(-14, 0, 0), pivot=(0, 18 * s, -22 * s))
    for sx in (-1, 1):
        m.cube("head", (sx * 4.3 * s, 12.8 * s, -25.5 * s), (2.0 * s, 3.4 * s, 7.0 * s), "#8E2C12", "magma", accent="#FF8B20",
               rotation=(0, sx * -12, sx * 8), pivot=(sx * 4.4 * s, 14.0 * s, -22 * s))
    m.bone("jaw", "head", pivot=(0, 10.2 * s, -12 * s), rotation=(18, 0, 0))
    m.cube("jaw", (-5.2 * s, 7.8 * s, -24.5 * s), (10.4 * s, 3.8 * s, 13.0 * s), "#2E120C", "magma", accent="#FF6611", front_emblem="eva_teeth")
    # Three linked tail vertebrae and a broad split caudal fluke.
    prev = "body"
    tz = 12 * s
    for idx, (tw, th, tl) in enumerate(((10.5, 8.6, 10.5), (6.6, 6.6, 10.5), (2.6, 15.0, 12.0)), 1):
        tname = f"tail_{idx}"
        m.bone(tname, prev, pivot=(0, 14 * s, tz))
        m.cube(tname, (-tw * 0.5 * s, 14 * s - th * 0.5 * s, tz), (tw * s, th * s, tl * s), "#3E1910", "magma", accent="#FF9428")
        if idx == 3:
            for sx in (-1, 1):
                m.cube(tname, (sx * 1.2 * s, 16.0 * s, tz + tl * 0.68 * s), (4.0 * s, 2.0 * s, 7.5 * s), "#642212", "magma", accent="#FFB42C",
                       rotation=(sx * 12, sx * -18, sx * 14), pivot=(0, 14 * s, tz))
        tz += tl * s
        prev = tname
    return m.to_geo_json(), m.img


def build_angel_matarael():
    """Studio-anime Matarael: a low obsidian spider-dome, white eye-ring, acid tear and eight jointed stilt legs."""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_matarael", 256, 256, 64, 72, 36, voxel_step=0.25, stepped_shading=True)
    s = 1.25
    m.bone("root", pivot=(0, 0, 0))
    m.bone("body", "root", pivot=(0, 32 * s, 0))
    # Multi-tiered beveled obsidian arachnid dome ringed with stark anime staring eyes (zero boxy cube!)
    m.cube("body", (-11.2 * s, 27.0 * s, -11.2 * s), (22.4 * s, 10.2 * s, 22.4 * s), "#14141B", "armor", accent="#F4F8FF",
           front_emblem="matarael_eyes", side_emblem="matarael_eyes")
    m.cube("body", (-9.2 * s, 36.6 * s, -9.2 * s), (18.4 * s, 4.4 * s, 18.4 * s), "#1B1B26", "armor", top_emblem="matarael_eyes")
    m.cube("body", (-6.2 * s, 40.4 * s, -6.2 * s), (12.4 * s, 2.8 * s, 12.4 * s), "#222230", "armor", accent="#D8E0F0")
    m.cube("body", (-9.0 * s, 24.4 * s, -9.0 * s), (18.0 * s, 3.0 * s, 18.0 * s), "#101018", "ribs")
    # Glowing emerald-lime weeping acid central eye underneath
    m.bone("acid_eye", "body", pivot=(0, 25.0 * s, 0))
    m.cube("acid_eye", (-4.6 * s, 22.0 * s, -4.6 * s), (9.2 * s, 4.0 * s, 9.2 * s), "#A2FF24", "core", accent="#FFFFFF")

    # Eight evenly spaced stilt legs, each with a shoulder socket, raised femur, knee and grounded tibia.
    leg_angles = [("fl", 45), ("fr", 135), ("br", 225), ("bl", 315),
                  ("f", 0), ("r", 90), ("b", 180), ("l", 270)]
    for lid, deg in leg_angles:
        rad = math.radians(deg)
        dx, dz = math.cos(rad), math.sin(rad)
        coxa = f"leg_{lid}"
        tibia = f"tibia_{lid}"
        px, py, pz = dx * 10.2 * s, 31.5 * s, dz * 10.2 * s
        m.bone(coxa, "body", pivot=(px, py, pz), rotation=(0, -deg, 0))
        # Armored hip socket
        m.cube(coxa, (px - 2.0 * s, py - 2.0 * s, pz - 2.0 * s), (4.0 * s, 4.0 * s, 4.0 * s), "#242432", "armor", accent="#C4CCDC")
        # Upper femur angled sharply upward (+28 deg in local X -> rises +Y)
        femur_len = 16.0 * s
        ang_f = 28.0
        m.cube(coxa, (px, py - 1.6 * s, pz - 1.6 * s), (femur_len, 3.2 * s, 3.2 * s), "#191924", "armor_stripe", accent="#ECF2FA",
               rotation=(0, 0, ang_f), pivot=(px, py, pz))
        # Exact knee joint coordinates (matches rotated tip of femur!)
        kx = px + femur_len * math.cos(math.radians(ang_f))
        ky = py + femur_len * math.sin(math.radians(ang_f))
        m.bone(tibia, coxa, pivot=(kx, ky, pz))
        # Armored knee cap + slender tapered vertical arachnid spear-leg reaching cleanly to ground!
        m.cube(tibia, (kx - 2.0 * s, ky - 2.0 * s, pz - 2.0 * s), (4.0 * s, 4.0 * s, 4.0 * s), "#282838", "armor", accent="#F0F4FA")
        m.cube(tibia, (kx - 1.4 * s, ky - 22.0 * s, pz - 1.4 * s), (2.8 * s, 22.0 * s, 2.8 * s), "#161622", "ribs", accent="#D0D8E8",
               rotation=(0, 0, -8), pivot=(kx, ky, pz))
        m.cube(tibia, (kx + 2.2 * s, ky - 39.2 * s, pz - 1.0 * s), (2.0 * s, 18.5 * s, 2.0 * s), "#12121B", "armor", accent="#B4C0D4",
               rotation=(0, 0, -4), pivot=(kx + 3.0 * s, ky - 21.5 * s, pz))

    return m.to_geo_json(), m.img


def build_angel_sahaquiel():
    """Studio-Anime 10th Angel Sahaquiel: Colossal sweeping celestial crescent-wing orbital colossus with stepped
    crimson-gold carapace plates, 7 vivid concentric hypnotic eyes & blazing underside plasma core!"""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_sahaquiel", 256, 256, 104, 40, 20, voxel_step=0.25, stepped_shading=True)
    s = 1.05
    m.bone("root", pivot=(0, 34 * s, 0))
    m.bone("center_body", "root", pivot=(0, 34 * s, 0))
    # Layered central glaring celestial eye-dome + blazing underside core
    m.cube("center_body", (-11.5 * s, 28.5 * s, -11.5 * s), (23.0 * s, 11.2 * s, 23.0 * s), "#941A12", "flesh_blood", accent="#F4C424",
           front_emblem="sahaquiel_eye", top_emblem="sahaquiel_eye")
    m.cube("center_body", (-7.5 * s, 39.0 * s, -7.5 * s), (15.0 * s, 3.2 * s, 15.0 * s), "#C82814", "armor", accent="#FFE048", top_emblem="sahaquiel_eye")
    m.bone("core", "center_body", pivot=(0, 28 * s, 0))
    m.cube("core", (-5.6 * s, 22.8 * s, -5.6 * s), (11.2 * s, 6.2 * s, 11.2 * s), "#EA1024", "core", accent="#FFCC44")

    # Sweeping sculpted articulated crescent wings with concentric 3D hypnotic eyes & flared golden wingtips
    for side, sx in [("l", 1), ("r", -1)]:
        w_in = f"wing_{side}_in"
        w_out = f"wing_{side}_out"
        m.bone(w_in, "center_body", pivot=(sx * 11 * s, 34 * s, 0), rotation=(0, sx * 12, sx * -6))
        ox1 = 11 * s if sx > 0 else -33 * s
        m.cube(w_in, (ox1, 29.2 * s, -11 * s), (22 * s, 8.8 * s, 22 * s), "#A42614", "flesh_blood", accent="#F0C024",
               front_emblem="sahaquiel_eye", top_emblem="sahaquiel_eye")
        m.cube(w_in, (ox1 + 5.5 * s, 37.5 * s, -5.5 * s), (11 * s, 3.0 * s, 11 * s), "#E6B824", "core", accent="#28D870", top_emblem="sahaquiel_eye")
        m.bone(w_out, w_in, pivot=(sx * 33 * s, 34 * s, -2 * s), rotation=(0, sx * 24, sx * -14))
        ox2 = 33 * s if sx > 0 else -57 * s
        m.cube(w_out, (ox2, 30.2 * s, -8.5 * s), (24 * s, 6.8 * s, 17 * s), "#78140E", "flesh_blood", accent="#28D870",
               top_emblem="sahaquiel_eye", front_emblem="sahaquiel_eye")
        m.cube(w_out, (ox2 + 7 * s, 36.6 * s, -4.5 * s), (9.5 * s, 2.6 * s, 9.5 * s), "#3CE880", "core", accent="#FFE038", top_emblem="sahaquiel_eye")
        ox3 = 56 * s if sx > 0 else -69 * s
        m.cube(w_out, (ox3, 31.4 * s, -5.2 * s), (13 * s, 4.4 * s, 10.4 * s), "#FFAA24", "armor", accent="#FFE87A")

    return m.to_geo_json(), m.img


def build_angel_bardiel():
    """RAZOR-SHARP 13th Angel / Corrupted EVA-03: Hunched angled V-thorax ruptured open with bloody necrotic ribs,
    twisted broken blade pylons, angular narrow demon skull with unhinged fanged jaw, elongated gaunt clawed arms,
    pointed knee blades, and 6 needle-tapered writhing violet-crimson parasite tendrils!"""
    m = VoxelModelBuilder("geometry.ngtimpact.angel_bardiel_rogue", 512, 512, 72, 80, 40, voxel_step=0.25, stepped_shading=True)
    s = 1.60
    m.bone("root", pivot=(0, 0, 0))
    m.bone("pelvis", "root", pivot=(0, 28 * s, 0))
    m.cube("pelvis", (-3.8 * s, 25.5 * s, -2.8 * s), (7.6 * s, 4.2 * s, 5.6 * s), "#14141C", "corrupt", accent="#AA22FF", trim="#660022")
    m.cube("pelvis", (-2.2 * s, 22.5 * s, -3.7 * s), (4.4 * s, 5.8 * s, 2.2 * s), "#1A1826", "corrupt", accent="#CC22FF", rotation=(-12, 0, 0), pivot=(0, 28 * s, -3 * s))
    m.cube("pelvis", (-5.2 * s, 24.0 * s, -2.5 * s), (1.5 * s, 5.0 * s, 5.0 * s), "#181624", "corrupt", accent="#AA22FF", rotation=(8, 0, 24), pivot=(-4 * s, 28 * s, 0))
    m.cube("pelvis", (3.7 * s, 24.0 * s, -2.5 * s), (1.5 * s, 5.0 * s, 5.0 * s), "#181624", "corrupt", accent="#AA22FF", rotation=(8, 0, -24), pivot=(4 * s, 28 * s, 0))

    # Violently hunched wasp-waist & shattered angled V-pectoral EVA-03 thorax!
    m.bone("torso", "pelvis", pivot=(0, 29.5 * s, 0), rotation=(18, 0, -4))
    m.cube("torso", (-2.5 * s, 29.5 * s, -2.2 * s), (5.0 * s, 4.2 * s, 4.4 * s), "#14101B", "ribs", accent="#8811DD")
    m.cube("torso", (-3.2 * s, 33.4 * s, -2.7 * s), (6.4 * s, 3.6 * s, 5.4 * s), "#1A1224", "flesh_blood", accent="#FF1144", rotation=(5, 0, 0), pivot=(0, 35 * s, 0))
    m.cube("torso", (-4.0 * s, 36.6 * s, -3.2 * s), (8.0 * s, 3.6 * s, 6.4 * s), "#161422", "corrupt", accent="#BB22FF", rotation=(7, 0, 0), pivot=(0, 38 * s, 0))
    # Core thorax + fractured angled left/right pectoral wedges bursting apart around glowing parasite core!
    m.cube("torso", (-5.4 * s, 39.8 * s, -4.0 * s), (10.8 * s, 9.2 * s, 8.2 * s), "#161622", "corrupt", accent="#AA22FF")
    m.cube("torso", (0.4 * s, 40.0 * s, -5.8 * s), (7.6 * s, 8.2 * s, 4.4 * s), "#1A1828", "corrupt", accent="#CC22FF",
           rotation=(-10, 22, -16), pivot=(0, 44 * s, -4 * s))
    m.cube("torso", (-8.0 * s, 40.0 * s, -5.8 * s), (7.6 * s, 8.2 * s, 4.4 * s), "#241022", "flesh_blood", accent="#FF2244",
           rotation=(-14, -22, 18), pivot=(0, 44 * s, -4 * s))
    # Bursting blood-violet Angelic infection core + cracked EVA-03 chest plate
    m.cube("torso", (-2.2 * s, 42.0 * s, -6.4 * s), (4.4 * s, 4.6 * s, 2.0 * s), "#CC1144", "core", accent="#FF44CC")
    for vy in [46.8, 43.0, 39.2, 35.4]:
        m.cube("torso", (-1.0 * s, vy * s, 4.2 * s), (2.0 * s, 2.8 * s, 4.8 * s), "#281434", "corrupt", accent="#FF2288", rotation=(-34, 0, 0), pivot=(0, vy * s, 4.2 * s))

    # ASYMMETRIC SHATTERED BLADE SHOULDER PYLONS (left bent outward sharply, right snapped open with parasite spikes!)
    m.bone("shoulder_pylon_l", "torso", pivot=(8.6 * s, 47.0 * s, 0), rotation=(8, -14, -18))
    m.cube("shoulder_pylon_l", (7.2 * s, 42.8 * s, -4.2 * s), (3.4 * s, 11.2 * s, 8.4 * s), "#181826", "corrupt", accent="#CC22FF")
    m.cube("shoulder_pylon_l", (7.6 * s, 53.5 * s, -3.4 * s), (2.6 * s, 8.6 * s, 6.0 * s), "#221632", "corrupt", accent="#FF22AA", rotation=(-18, 0, -6), pivot=(8.8 * s, 54 * s, 0))
    m.cube("shoulder_pylon_l", (8.0 * s, 61.2 * s, -1.6 * s), (1.8 * s, 6.2 * s, 3.6 * s), "#AA22FF", "plasma", rotation=(-32, 0, -8), pivot=(8.8 * s, 61.5 * s, 0))
    m.bone("shoulder_pylon_r", "torso", pivot=(-8.6 * s, 47.0 * s, 0), rotation=(22, 16, 26))
    m.cube("shoulder_pylon_r", (-10.6 * s, 42.8 * s, -4.2 * s), (3.4 * s, 10.0 * s, 8.4 * s), "#281024", "flesh_blood", accent="#FF1144")
    # Jagged parasite crystal shards erupting out of the shattered right pylon!
    m.cube("shoulder_pylon_r", (-10.0 * s, 51.8 * s, -2.5 * s), (2.0 * s, 7.2 * s, 2.2 * s), "#CC11AA", "crystal", accent="#FF55EE", rotation=(-24, 0, 18), pivot=(-9 * s, 52 * s, 0))

    # RAZOR-ANGULAR CORRUPTED EVA-03 DEMON SKULL & WIDE UNHINGED BLOODY FANGED JAW!
    m.bone("head_cockpit", "torso", pivot=(0, 49.0 * s, -2.4 * s), rotation=(-14, 0, 5))
    m.cube("head_cockpit", (-1.7 * s, 48.0 * s, -3.4 * s), (3.4 * s, 4.8 * s, 4.8 * s), "#14101C", "ribs", accent="#AA22FF")
    m.cube("head_cockpit", (-2.8 * s, 52.0 * s, -8.2 * s), (5.6 * s, 5.4 * s, 11.8 * s), "#12101C", "corrupt", accent="#CC22FF", front_emblem="eva01_face", eye_color="#FF102A")
    m.cube("head_cockpit", (-2.1 * s, 56.8 * s, -7.2 * s), (4.2 * s, 2.2 * s, 10.6 * s), "#1A1426", "corrupt", accent="#FF2288", rotation=(-16, 0, 0), pivot=(0, 57 * s, -3 * s))
    # Swept razor black cheek-crest blades + fractured forehead crest
    m.cube("head_cockpit", (2.6 * s, 52.4 * s, -4.5 * s), (1.0 * s, 4.6 * s, 9.2 * s), "#1A1626", "corrupt", accent="#AA22FF", rotation=(22, 20, -10), pivot=(2.8 * s, 54 * s, -2 * s))
    m.cube("head_cockpit", (-3.6 * s, 52.4 * s, -4.5 * s), (1.0 * s, 4.6 * s, 9.2 * s), "#1A1626", "corrupt", accent="#AA22FF", rotation=(22, -20, 10), pivot=(-2.8 * s, 54 * s, -2 * s))
    m.bone("jaw", "head_cockpit", pivot=(0, 52.0 * s, -2.0 * s), rotation=(32, 0, 0))
    m.cube("jaw", (-2.3 * s, 49.4 * s, -8.6 * s), (4.6 * s, 2.4 * s, 8.0 * s), "#220E1E", "flesh_blood", front_emblem="eva_teeth")

    # ELONGATED RAZOR-GAUNT PARASITE ARMS WITH ELBOW SPURS, FOREARM FINS & HUGE SPLAYED CLAWS!
    for side, sx in [("l", 1), ("r", -1)]:
        aname = f"arm_{side}"
        m.bone(aname, "torso", pivot=(sx * 8.4 * s, 45.2 * s, 0), rotation=(-18, 0, sx * 16))
        ux = (7.2 * s) if sx > 0 else (-10.0 * s)
        # Elongated spindly upper arm
        m.cube(aname, (ux, 31.0 * s, -1.6 * s), (2.8 * s, 14.5 * s, 3.2 * s), "#141220", "corrupt", accent="#9911EE")
        m.cube(aname, (ux + 0.5 * s, 30.2 * s, 1.4 * s), (1.6 * s, 3.8 * s, 2.8 * s), "#BB22FF", "crystal", rotation=(38, 0, 0), pivot=(ux + 1.4 * s, 31 * s, 1.6 * s))
        # Grotesquely stretched razor forearm angling forward
        m.cube(aname, (ux - 0.1 * s, 15.0 * s, -4.8 * s), (3.0 * s, 16.5 * s, 3.6 * s), "#181626", "corrupt", accent="#CC22FF", rotation=(-18, 0, 0), pivot=(ux + 1.4 * s, 31 * s, 0))
        # 4 Huge Needle-Sharp Splayed Demon Claws!
        for ci, cz in enumerate([-6.2, -5.0, -3.8, -2.6]):
            m.cube(aname, (ux + 0.5 * s, 9.2 * s, cz * s), (0.75 * s, 6.2 * s, 0.75 * s), "#E6D8F4", "bone", accent="#FF2255", rotation=(-32 + ci * 4, 0, sx * 8), pivot=(ux + 1.0 * s, 15.0 * s, cz * s))

        # Tapered Predatory Crane Legs with Pointed Knee Blades!
        lname = f"leg_{side}"
        m.bone(lname, "pelvis", pivot=(sx * 3.1 * s, 26.5 * s, 0), rotation=(-8, sx * 6, sx * 6))
        lx = (1.2 * s) if sx > 0 else (-4.7 * s)
        m.cube(lname, (lx, 13.5 * s, -2.2 * s), (3.5 * s, 13.5 * s, 4.4 * s), "#14141E", "corrupt", accent="#8811DD")
        m.cube(lname, (lx + 0.4 * s, 11.2 * s, -4.4 * s), (2.6 * s, 5.2 * s, 2.4 * s), "#AA22FF", "crystal", rotation=(-26, 0, 0), pivot=(lx + 1.7 * s, 13.8 * s, -3 * s))
        m.cube(lname, (lx + 0.25 * s, 2.0 * s, -1.9 * s), (3.0 * s, 11.8 * s, 4.0 * s), "#161422", "corrupt", accent="#CC22FF")
        m.cube(lname, (lx + 0.1 * s, 0, -5.2 * s), (3.3 * s, 2.3 * s, 8.2 * s), "#12101A", "armor_vent", accent="#FF2255")

    # 6 RAZOR-TAPERED WRITHING BLACK-VIOLET PARASITE TENDRILS ERUPTING FROM BACK & SHOULDERS!
    tendril_mounts = [
        ("t1", 5.5, 44.5, 4.8, 32, -36), ("t2", -5.5, 44.5, 4.8, 32, 36),
        ("t3", 7.5, 38.5, 4.8, 16, -62), ("t4", -7.5, 38.5, 4.8, 16, 62),
        ("t5", 2.8, 47.5, 4.0, 48, -18), ("t6", -2.8, 47.5, 4.0, 48, 18),
    ]
    for tid, tx, ty, tz, rx, rz in tendril_mounts:
        b1 = f"tendril_{tid}_a"
        b2 = f"tendril_{tid}_b"
        m.bone(b1, "torso", pivot=(tx * s, ty * s, tz * s), rotation=(rx, 0, rz))
        m.cube(b1, (tx * s - 1.1 * s, ty * s, tz * s - 1.1 * s), (2.2 * s, 11.5 * s, 2.2 * s), "#240C30", "corrupt", accent="#FF33CC")
        m.bone(b2, b1, pivot=(tx * s, (ty + 11.5) * s, tz * s), rotation=(-34, 0, rz * 0.45))
        m.cube(b2, (tx * s - 0.75 * s, (ty + 11.5) * s, tz * s - 0.75 * s), (1.5 * s, 9.5 * s, 1.5 * s), "#551177", "crystal", accent="#FF77EE")
        # Needle whip tip!
        m.cube(b2, (tx * s - 0.4 * s, (ty + 20.8) * s, tz * s - 0.4 * s), (0.8 * s, 6.5 * s, 0.8 * s), "#FF44CC", "plasma", accent="#FFFFFF")

    return m.to_geo_json(), m.img


# ===========================================================================
# 3. UPGRADED 3D SPECIAL ENTITIES (LILITH, ADAM'S EGG, SEELE HELI, DRONE)
# ===========================================================================

def build_lilith():
    """Terminal Dogma Horror: Wax-pale giant nailed to blood-stained crimson cross, 7-eyed SEELE mask,
    clusters of eerie tiny pale humanoid legs dangling from severed lower torso, dripping crimson LCL wound,
    and the double-helical Spear of Longinus PHYSICALLY PIERCING STRAIGHT THROUGH THE CENTER OF HER CHEST!"""
    m = VoxelModelBuilder("geometry.ngtimpact.lilith", 512, 512, 72, 80, 40)
    s = 1.25
    m.bone("root", pivot=(0, 0, 0))
    # Towering dark blood-stained Crimson Crucifixion Cross
    m.bone("cross", "root", pivot=(0, 32 * s, 4 * s))
    m.cube("cross", (-4.5 * s, 0, 2.5 * s), (9 * s, 72 * s, 6 * s), "#5E0910", "armor_stripe", accent="#8C1018", trim="#2A0306")
    m.cube("cross", (-31 * s, 45 * s, 2.5 * s), (62 * s, 8 * s, 6 * s), "#5E0910", "armor_stripe", accent="#8C1018", trim="#2A0306")
    # Pale Waxy Giant Torso streaked with dark LCL blood drips + impalement wound right at chest center (x=0, y=35*s)!
    m.bone("figure", "root", pivot=(0, 36 * s, 0))
    m.cube("figure", (-8.5 * s, 22 * s, -4.2 * s), (17 * s, 27 * s, 7.6 * s), "#EDEAE4", "flesh_blood", accent="#9A0E18")
    # Dark gushing crimson LCL entry wound & blood streaks directly beneath where the Spear pierces her chest!
    m.cube("figure", (-2.6 * s, 32.8 * s, -4.6 * s), (5.2 * s, 4.8 * s, 1.0 * s), "#7A0410", "flesh_blood", accent="#CC0A1A")
    m.cube("figure", (-1.4 * s, 22.4 * s, -4.5 * s), (2.8 * s, 10.6 * s, 0.8 * s), "#8E0814", "flesh_blood", accent="#B80C1C")
    # Iconic Anime Horror: Clusters of eerie tiny pale humanoid legs dangling from Lilith's severed lower torso!
    for lx, ly, lz, rotz in [(-6.5, 11, -3.5, 14), (-3.5, 9, -2.0, 6), (-0.5, 8, -3.8, -4), (2.5, 10, -2.5, -10), (5.5, 12, -3.2, -16), (-2.0, 12, 0.5, 8), (3.5, 11, 0.2, -12)]:
        m.cube("figure", (lx * s, ly * s, lz * s), (2.2 * s, 12 * s, 2.2 * s), "#E8E4DC", "flesh_blood", rotation=(8, 0, rotz), pivot=(lx * s, 22 * s, lz * s))
    # Outstretched nailed arms + blood-stained wrists pinned by thick rusted iron spikes!
    m.cube("figure", (8.5 * s, 44 * s, -2 * s), (21 * s, 4.8 * s, 4.8 * s), "#EAE6DF", "flesh_blood")
    m.cube("figure", (-29.5 * s, 44 * s, -2 * s), (21 * s, 4.8 * s, 4.8 * s), "#EAE6DF", "flesh_blood")
    m.cube("figure", (25 * s, 45 * s, -4 * s), (2.8 * s, 2.8 * s, 9 * s), "#282C34", "armor", accent="#8E0E18")
    m.cube("figure", (-27.8 * s, 45 * s, -4 * s), (2.8 * s, 2.8 * s, 9 * s), "#282C34", "armor", accent="#8E0E18")
    # Iconic 7-eyed SEELE Mask Head tilted lifelessly forward!
    m.bone("head", "figure", pivot=(0, 49 * s, -1.5 * s), rotation=(12, 0, 0))
    m.cube("head", (-6.2 * s, 49 * s, -6.5 * s), (12.4 * s, 14.5 * s, 9 * s), "#E4DFF0", "bone", front_emblem="seele_mask")

    # DOUBLE-HELICAL CRIMSON SPEAR OF LONGINUS PHYSICALLY DRIVEN STRAIGHT *THROUGH* THE CENTER OF LILITH'S CHEST!
    # Z runs from -34*s (forked twin prongs jutting OUT THE FRONT of her chest) -> through torso (z=0) -> to +24*s (shaft exiting OUT THE BACK behind the cross)!
    m.bone("spear_pierce", "figure", pivot=(0, 35.0 * s, 0), rotation=(12, -8, 10))
    # Twisted double-helix crimson shaft skewering all the way through torso & cross!
    for i in range(11):
        z_seg = (20.0 - i * 3.8) * s
        ang = i * 48
        dx = math.cos(math.radians(ang)) * 0.75 * s
        dy = math.sin(math.radians(ang)) * 0.75 * s
        m.cube("spear_pierce", (dx - 0.8 * s, 35.0 * s + dy - 0.8 * s, z_seg - 4.2 * s), (1.6 * s, 1.6 * s, 4.4 * s), "#B80A1E", "crystal", accent="#FF4455")
        m.cube("spear_pierce", (-dx - 0.8 * s, 35.0 * s - dy - 0.8 * s, z_seg - 4.2 * s), (1.6 * s, 1.6 * s, 4.4 * s), "#7E0614", "armor", accent="#E02036")
    # Twin diverging razor prongs jutting dramatically OUT THE FRONT of Lilith's impaled chest!
    m.cube("spear_pierce", (-2.6 * s, 34.2 * s, -32.0 * s), (1.4 * s, 1.5 * s, 12.5 * s), "#CC0C22", "crystal", accent="#FF5568", rotation=(0, 12, 0), pivot=(-1.0 * s, 35.0 * s, -19.5 * s))
    m.cube("spear_pierce", (1.2 * s, 34.2 * s, -32.0 * s), (1.4 * s, 1.5 * s, 12.5 * s), "#CC0C22", "crystal", accent="#FF5568", rotation=(0, -12, 0), pivot=(1.0 * s, 35.0 * s, -19.5 * s))
    m.cube("spear_pierce", (-3.5 * s, 34.4 * s, -39.0 * s), (1.1 * s, 1.2 * s, 7.5 * s), "#E81C34", "crystal", accent="#FF8899")
    m.cube("spear_pierce", (2.4 * s, 34.4 * s, -39.0 * s), (1.1 * s, 1.2 * s, 7.5 * s), "#E81C34", "crystal", accent="#FF8899")
    return m.to_geo_json(), m.img


def build_adam_egg():
    m = VoxelModelBuilder("geometry.ngtimpact.adam_egg", 256, 256, 24, 28, 14)
    s = 1.15
    m.bone("root", pivot=(0, 16 * s, 0))
    m.bone("incubator", "root", pivot=(0, 16 * s, 0))
    # Pedestal & top containment cap
    m.cube("incubator", (-12 * s, 0, -12 * s), (24 * s, 5 * s, 24 * s), "#2B3442", "armor_vent", accent="#00BFFF")
    m.cube("incubator", (-11 * s, 31 * s, -11 * s), (22 * s, 5 * s, 22 * s), "#2B3442", "armor_vent", accent="#FFB300")
    # 4 corner steel containment struts
    for sx in (-10, 8):
        for sz in (-10, 8):
            m.cube("incubator", (sx * s, 5 * s, sz * s), (2.2 * s, 26 * s, 2.2 * s), "#4D5B70", "armor", accent="#00BFFF")
    # Glowing luminous Adam Embryo Egg suspended inside!
    m.bone("adam_egg", "root", pivot=(0, 18 * s, 0))
    m.cube("adam_egg", (-7 * s, 9 * s, -7 * s), (14 * s, 18 * s, 14 * s), "#FF8822", "core", accent="#FFF4CC")
    m.cube("adam_egg", (-5 * s, 7 * s, -5 * s), (10 * s, 22 * s, 10 * s), "#FFB844", "core", accent="#FFFFFF")
    return m.to_geo_json(), m.img


def build_seele_helicopter():
    m = VoxelModelBuilder("geometry.ngtimpact.seele_helicopter", 256, 256, 32, 16, 8)
    s = 1.15
    m.bone("root", pivot=(0, 12 * s, 0))
    m.bone("fuselage", "root", pivot=(0, 12 * s, 0))
    # Matte-black stealth gunship hull + angled glass nose canopy
    m.cube("fuselage", (-10 * s, 7 * s, -18 * s), (20 * s, 13 * s, 34 * s), "#1A1D24", "armor_stripe", accent="#CC1122", trim="#0A0C10")
    m.cube("fuselage", (-8.5 * s, 8 * s, -28 * s), (17 * s, 10 * s, 12 * s), "#1E5B88", "glass", trim="#141820", rotation=(14, 0, 0), pivot=(0, 12 * s, -18 * s))
    # Twin side turbine nacelles + weapon pods
    for sx in (-1, 1):
        ox = 10 * s if sx > 0 else -15 * s
        m.cube("fuselage", (ox, 11 * s, -6 * s), (5 * s, 5 * s, 16 * s), "#2B303C", "armor_vent", accent="#FF2233")
        # Landing skids
        sx_skid = 9 * s if sx > 0 else -11 * s
        m.cube("fuselage", (sx_skid, 1 * s, -16 * s), (2 * s, 2 * s, 32 * s), "#3B4252", "armor")
        m.cube("fuselage", (sx_skid, 3 * s, -9 * s), (2 * s, 5 * s, 2 * s), "#3B4252", "armor")
        m.cube("fuselage", (sx_skid, 3 * s, 7 * s), (2 * s, 5 * s, 2 * s), "#3B4252", "armor")
    # Tail boom + vertical stabilizer
    m.cube("fuselage", (-3 * s, 13 * s, 16 * s), (6 * s, 6 * s, 28 * s), "#171A21", "armor_stripe", accent="#CC1122")
    m.cube("fuselage", (-1.2 * s, 15 * s, 40 * s), (2.4 * s, 12 * s, 7 * s), "#222630", "armor", accent="#FF2233", rotation=(-18, 0, 0), pivot=(0, 17 * s, 42 * s))
    # Rotor mast + Spinning 4-blade Main Rotor
    m.cube("fuselage", (-2 * s, 20 * s, -3 * s), (4 * s, 5 * s, 4 * s), "#3B4252", "armor")
    m.bone("main_rotor", "fuselage", pivot=(0, 25 * s, -1 * s))
    m.cube("main_rotor", (-36 * s, 24.5 * s, -3 * s), (72 * s, 1.2 * s, 4 * s), "#2E3440", "armor", accent="#FF2233")
    m.cube("main_rotor", (-2 * s, 24.5 * s, -37 * s), (4 * s, 1.2 * s, 72 * s), "#2E3440", "armor", accent="#FF2233")
    # Spinning Tail Rotor
    m.bone("tail_rotor", "fuselage", pivot=(3 * s, 20 * s, 43 * s))
    m.cube("tail_rotor", (2.5 * s, 13 * s, 42 * s), (1.2 * s, 14 * s, 2 * s), "#4C566A", "armor", accent="#FF2233")
    return m.to_geo_json(), m.img


def build_training_drone():
    m = VoxelModelBuilder("geometry.ngtimpact.training_drone", 128, 128, 6, 6, 3)
    m.bone("root", pivot=(0, 16, 0))
    m.bone("core", "root", pivot=(0, 16, 0))
    m.cube("core", (-5, 11, -5), (10, 10, 10), "#0A4D8C", "armor", accent="#00D4FF", front_emblem="eva00_face", eye_color="#00FFFF")
    m.bone("gyro_ring", "root", pivot=(0, 16, 0))
    m.cube("gyro_ring", (-10, 14.5, -10), (20, 3, 2), "#00BFFF", "plasma", accent="#FFFFFF")
    m.cube("gyro_ring", (-10, 14.5, 8), (20, 3, 2), "#00BFFF", "plasma", accent="#FFFFFF")
    m.cube("gyro_ring", (-10, 14.5, -8), (2, 3, 16), "#00BFFF", "plasma", accent="#FFFFFF")
    m.cube("gyro_ring", (8, 14.5, -8), (2, 3, 16), "#00BFFF", "plasma", accent="#FFFFFF")
    return m.to_geo_json(), m.img


# ===========================================================================
# 4. 5 FULL 3D PIXELATED ATTACHABLE WEAPONS (HELD IN PLAYER / EVA HANDS!)
# ===========================================================================

def build_3d_weapons():
    weapons = {}

    # 1. Spear of Longinus — iconic blood-crimson twisted double-helix shaft + twin curved fork prongs!
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_spear_of_longinus", 128, 128, 4, 6, 3)
    m.bone("rightitem", pivot=(0, 0, 0))
    for i in range(9):
        ang = i * 40
        dx = math.cos(math.radians(ang)) * 0.75
        dz = math.sin(math.radians(ang)) * 0.75
        m.cube("rightitem", (dx - 0.65, -12 + i * 3.5, dz - 0.65), (1.3, 3.9, 1.3), "#B80B1E", "crystal", accent="#FF4458")
        m.cube("rightitem", (-dx - 0.65, -12 + i * 3.5, -dz - 0.65), (1.3, 3.9, 1.3), "#7E0614", "armor", accent="#E62238")
    # Twin diverging blood-crimson razor prongs!
    m.cube("rightitem", (-2.6, 19, -0.7), (1.4, 14, 1.4), "#C60E22", "crystal", accent="#FF5568", rotation=(0, 0, 10), pivot=(-1, 19, 0))
    m.cube("rightitem", (1.2, 19, -0.7), (1.4, 14, 1.4), "#C60E22", "crystal", accent="#FF5568", rotation=(0, 0, -10), pivot=(1, 19, 0))
    m.cube("rightitem", (-3.1, 32, -0.55), (1.1, 7.5, 1.1), "#DF1A30", "crystal", accent="#FF7788")
    m.cube("rightitem", (2.0, 32, -0.55), (1.1, 7.5, 1.1), "#DF1A30", "crystal", accent="#FF7788")
    weapons["spear_of_longinus"] = (m.to_geo_json(), m.img)

    # 2. Progressive Knife (PKN-01C) — Razor-sharp tactical Eva combat knife: angled ribbed grip, hazard finger-guard,
    #    tapered beveled brushed-titanium spine, serrated back-teeth, needle-sharp spear-point & glowing high-frequency cyan edge!
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_progressive_knife", 128, 128, 3, 3, 1.5)
    m.bone("rightitem", pivot=(0, 0, 0))
    # Pommel + angled tactical ribbed grip
    m.cube("rightitem", (-1.1, -6.2, -1.2), (2.2, 2.0, 2.8), "#181C24", "armor", accent="#FF9900")
    m.cube("rightitem", (-0.95, -4.4, -1.1), (1.9, 6.8, 2.4), "#232834", "armor_vent", accent="#FF9900")
    # Angled tactical finger-guard + NERV oscillator emitter block
    m.cube("rightitem", (-1.45, 2.2, -2.5), (2.9, 1.6, 4.8), "#3D465A", "armor", accent="#FF9900", trim="#12151C")
    m.cube("rightitem", (-0.85, 3.6, -1.4), (1.7, 3.0, 2.8), "#4D5870", "armor_stripe", accent="#00E5FF")
    # Heavy titanium tapered blade spine + serrated sawback notches
    m.cube("rightitem", (-0.55, 6.0, -1.1), (1.1, 11.5, 2.6), "#B6C4D8", "armor_stripe", accent="#7C8EA6")
    for si in range(4):
        m.cube("rightitem", (-0.4, 7.0 + si * 2.4, 1.3), (0.8, 1.2, 0.9), "#8B9AB0", "armor", rotation=(32, 0, 0), pivot=(0, 7.5 + si * 2.4, 1.4))
    # Razor-thin glowing high-frequency oscillating cutting edge!
    m.cube("rightitem", (-0.25, 4.2, -2.05), (0.5, 13.8, 1.05), "#00E5FF", "plasma", accent="#FFFFFF")
    # 3-step seamless razor-sharp tapered tanto / spear-point tip (zero gap!)
    m.cube("rightitem", (-0.44, 17.5, -1.85), (0.88, 2.2, 2.4), "#C8D8EC", "armor", accent="#00F0FF")
    m.cube("rightitem", (-0.34, 19.6, -1.95), (0.68, 2.1, 1.55), "#DFF2FF", "armor", accent="#00F0FF")
    m.cube("rightitem", (-0.22, 21.6, -2.02), (0.44, 2.0, 0.75), "#EEFFFF", "plasma", accent="#FFFFFF")
    weapons["progressive_knife"] = (m.to_geo_json(), m.img)

    # 3. Positron Rifle — colossal blue-white railgun sniper with scope, cooling fins & glowing amber core!
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_positron_rifle", 128, 128, 4, 4, 2)
    m.bone("rightitem", pivot=(0, 0, 0))
    m.cube("rightitem", (-1.8, -1, -4), (3.6, 4.5, 14), "#1E3A5F", "armor_stripe", accent="#00C8FF")
    m.cube("rightitem", (-1.2, 0.5, -24), (2.4, 2.6, 21), "#D8E4F2", "armor_vent", accent="#00BFFF")
    m.cube("rightitem", (-0.8, 3.2, -10), (1.6, 2.0, 8), "#222A38", "armor", accent="#FFAA00")
    m.cube("rightitem", (-2.2, 0.2, -16), (4.4, 3.2, 5), "#FF9900", "core", accent="#FFEE88")
    m.cube("rightitem", (-1.2, -5, 3), (2.4, 4.5, 2.4), "#2B3240", "armor")
    weapons["positron_rifle"] = (m.to_geo_json(), m.img)

    # 4. Pallet Rifle — NERV angular bullpup assault rifle
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_pallet_rifle", 128, 128, 3, 3, 1.5)
    m.bone("rightitem", pivot=(0, 0, 0))
    m.cube("rightitem", (-1.5, -1, -6), (3.0, 4.2, 16), "#2C323E", "armor_vent", accent="#00BFFF")
    m.cube("rightitem", (-1.0, 0.8, -14), (2.0, 1.8, 8.5), "#4A5468", "armor")
    m.cube("rightitem", (-1.0, -5, 4), (2.0, 4.5, 3.0), "#1B2028", "armor", accent="#FFB300")
    m.cube("rightitem", (-0.8, 3.2, -4), (1.6, 1.6, 6), "#1E5B88", "glass")
    weapons["pallet_rifle"] = (m.to_geo_json(), m.img)

    # 5. AT Field Blade — glowing golden-amber hexagonal energy saber
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_at_field_blade", 128, 128, 3, 3, 1.5)
    m.bone("rightitem", pivot=(0, 0, 0))
    m.cube("rightitem", (-1.1, -4, -1.1), (2.2, 7.5, 2.2), "#1D283A", "armor_stripe", accent="#FFD700")
    m.cube("rightitem", (-2.2, 3.2, -2.2), (4.4, 1.8, 4.4), "#FF9900", "crystal", accent="#FFEE88")
    m.cube("rightitem", (-0.7, 5, -1.8), (1.4, 18, 3.6), "#FFB700", "plasma", accent="#FFF4B0")
    weapons["at_field_blade"] = (m.to_geo_json(), m.img)

    # 6. 3D EVA Replacement Arm (matches remodeled EVA arm/forearm/gauntlet/hand seamlessly!)
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_eva_replacement_arm", 128, 128, 3, 3, 1.5)
    m.bone("rightitem", pivot=(0, 0, 0))
    m.cube("rightitem", (-1.8, 9.0, -2.0), (3.6, 3.4, 4.0), "#4D2488", "armor", accent="#48FF28", trim="#14161E")
    m.cube("rightitem", (-1.5, 2.0, -1.7), (3.0, 7.2, 3.4), "#161B2A", "ribs", accent="#48FF28", trim="#0B0E18")
    m.cube("rightitem", (-1.7, -7.2, -1.9), (3.4, 9.4, 3.8), "#4D2488", "armor_stripe", accent="#48FF28", trim="#14161E")
    m.cube("rightitem", (-1.8, -8.2, -2.0), (3.6, 1.2, 4.0), "#48FF28", "armor", trim="#0B0E18")
    m.cube("rightitem", (-1.4, -11.4, -1.6), (2.8, 3.2, 3.2), "#161B2A", "armor_vent", trim="#0B0E18")
    weapons["eva_replacement_arm"] = (m.to_geo_json(), m.img)

    # 7. 3D EVA Replacement Leg (matches remodeled EVA thigh/knee guard/shin/mecha boot seamlessly!)
    m = VoxelModelBuilder("geometry.ngtimpact.weapon_eva_replacement_leg", 128, 128, 3, 3, 1.5)
    m.bone("rightitem", pivot=(0, 0, 0))
    m.cube("rightitem", (-1.8, 4.0, -2.2), (3.6, 8.8, 4.4), "#4D2488", "armor", accent="#48FF28", trim="#14161E")
    m.cube("rightitem", (-1.6, 1.8, -3.4), (3.2, 3.8, 1.8), "#4D2488", "armor_stripe", accent="#48FF28", trim="#14161E")
    m.cube("rightitem", (-1.6, -5.8, -2.0), (3.2, 7.8, 4.0), "#4D2488", "armor_stripe", accent="#48FF28", trim="#14161E")
    m.cube("rightitem", (-1.4, -9.2, -1.7), (2.8, 3.6, 3.4), "#161B2A", "ribs", accent="#48FF28", trim="#0B0E18")
    m.cube("rightitem", (-1.7, -11.4, -4.4), (3.4, 2.2, 6.8), "#161B2A", "armor_vent", accent="#48FF28", trim="#0B0E18")
    weapons["eva_replacement_leg"] = (m.to_geo_json(), m.img)

    return weapons


def generate_battle_wear_textures(base_img: Image.Image, uid: str):
    """Generates 3 progressive visible battle-wear texture variants (dmg1..dmg3) deterministically per EVA."""
    rng = random.Random(zlib.crc32(uid.encode()))
    w, h = base_img.size
    for level in (1, 2, 3):
        worn = base_img.copy()
        draw = ImageDraw.Draw(worn, "RGBA")
        scorch_count = 34 * level
        crack_count = 24 * level
        # Battle scorch & plasma burn patches on painted armor regions
        for _ in range(scorch_count):
            cx = rng.randint(8, w - 9)
            cy = rng.randint(8, h - 9)
            px = worn.getpixel((cx, cy))
            if px[3] < 200:
                continue
            rx = rng.randint(3, 6 + level * 4)
            ry = rng.randint(2, 5 + level * 3)
            alpha = 70 + level * 36
            draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(16, 14, 18, alpha))
            if level >= 2:
                draw.ellipse([cx - max(1, rx // 2), cy - max(1, ry // 2), cx + max(1, rx // 2), cy + max(1, ry // 2)],
                             fill=(38, 22, 18, 95 + level * 25))
        # Sharp armor scratches, structural cracks & critical exposed crimson muscle/sparks
        for _ in range(crack_count):
            x0 = rng.randint(6, w - 7)
            y0 = rng.randint(6, h - 7)
            if worn.getpixel((x0, y0))[3] < 200:
                continue
            pts = [(x0, y0)]
            cx, cy = x0, y0
            for _seg in range(3 + level):
                cx = max(2, min(w - 3, cx + rng.randint(-12, 12)))
                cy = max(2, min(h - 3, cy + rng.randint(-10, 10)))
                pts.append((cx, cy))
            draw.line(pts, fill=(10, 8, 12, 215), width=max(1, level))
            if level >= 2:
                # Bright sheared metal edge beside crack
                pts2 = [(p[0] + 1, p[1] + 1) for p in pts]
                draw.line(pts2, fill=(195, 205, 220, 130), width=1)
            if level == 3:
                # Critical torn armor exposing dark crimson EVA bio-muscle & orange spark glow
                draw.line(pts[:3], fill=(145, 16, 26, 210), width=2)
                ex, ey = pts[-1]
                draw.rectangle([ex - 1, ey - 1, ex + 1, ey + 1], fill=(255, 140, 30, 220))
        worn.save(BRP / f"textures/entity/{uid}_dmg{level}.png")
        worn.save(JRES / f"textures/entity/{uid}_dmg{level}.png")


def _draw_pixel_text(img: Image.Image, x: int, y: int, text: str, color, shadow=(6, 10, 18, 220), scale: int = 1):
    """Crisp 3x5 / 4x5 Minecraft-style bitmap pixel font for NERV HUD micro-labels."""
    FONT = {
        "A": ["010", "101", "111", "101", "101"],
        "B": ["110", "101", "110", "101", "110"],
        "C": ["011", "100", "100", "100", "011"],
        "D": ["110", "101", "101", "101", "110"],
        "E": ["111", "100", "110", "100", "111"],
        "F": ["111", "100", "110", "100", "100"],
        "G": ["011", "100", "101", "101", "011"],
        "H": ["101", "101", "111", "101", "101"],
        "I": ["111", "010", "010", "010", "111"],
        "K": ["101", "101", "110", "101", "101"],
        "L": ["100", "100", "100", "100", "111"],
        "M": ["101", "111", "111", "101", "101"],
        "N": ["110", "101", "101", "101", "101"],
        "O": ["010", "101", "101", "101", "010"],
        "P": ["110", "101", "110", "100", "100"],
        "R": ["110", "101", "110", "101", "101"],
        "S": ["011", "100", "010", "001", "110"],
        "T": ["111", "010", "010", "010", "010"],
        "U": ["101", "101", "101", "101", "111"],
        "V": ["101", "101", "101", "101", "010"],
        "W": ["101", "101", "111", "111", "101"],
        "X": ["101", "101", "010", "101", "101"],
        "Y": ["101", "101", "010", "010", "010"],
        "0": ["111", "101", "101", "101", "111"],
        "1": ["010", "110", "010", "010", "111"],
        "2": ["110", "001", "010", "100", "111"],
        "3": ["110", "001", "010", "001", "110"],
        "4": ["101", "101", "111", "001", "001"],
        "5": ["111", "100", "110", "001", "110"],
        "6": ["011", "100", "111", "101", "111"],
        "7": ["111", "001", "010", "010", "010"],
        "8": ["111", "101", "111", "101", "111"],
        "9": ["111", "101", "111", "001", "110"],
        "-": ["000", "000", "111", "000", "000"],
        ":": ["000", "010", "000", "010", "000"],
        "%": ["101", "001", "010", "100", "101"],
        "!": ["010", "010", "010", "000", "010"],
        ".": ["000", "000", "000", "000", "010"],
        " ": ["00", "00", "00", "00", "00"],
    }
    px = img.load()
    W, H = img.size
    cx = x
    for ch in text.upper():
        glyph = FONT.get(ch, FONT[" "])
        gw = len(glyph[0])
        for ry, row in enumerate(glyph):
            for rx, bit in enumerate(row):
                if bit != "1":
                    continue
                if shadow is not None:
                    for sy in range(scale):
                        for sx in range(scale):
                            tx, ty = cx + rx * scale + sx + scale, y + ry * scale + sy + scale
                            if 0 <= tx < W and 0 <= ty < H:
                                px[tx, ty] = shadow
                for sy in range(scale):
                    for sx in range(scale):
                        tx, ty = cx + rx * scale + sx, y + ry * scale + sy
                        if 0 <= tx < W and 0 <= ty < H:
                            px[tx, ty] = color
        cx += (gw + 1) * scale


def _draw_beveled_nerv_frame(d: ImageDraw.ImageDraw, w: int, h: int, accent, danger: bool = False):
    """Chunky Minecraft-pixel beveled steel NERV chassis with Evangelion MAGI corner accents."""
    # Outer obsidian pixel border
    d.rectangle([0, 0, w - 1, h - 1], fill=(11, 16, 28, 224), outline=(5, 8, 14, 255))
    # Beveled inner metallic rim (Minecraft pixel highlight top/left, shadow bottom/right)
    d.line([(1, 1), (w - 2, 1)], fill=(48, 66, 94, 235))
    d.line([(1, 1), (1, h - 2)], fill=(42, 58, 84, 235))
    d.line([(1, h - 2), (w - 2, h - 2)], fill=(18, 24, 38, 245))
    d.line([(w - 2, 1), (w - 2, h - 2)], fill=(18, 24, 38, 245))
    # Subtle NERV scanline texture inside frame
    for sy in range(3, h - 3, 2):
        d.line([(2, sy), (w - 3, sy)], fill=(15, 23, 38, 95))
    # Evangelion anime diagonal caution chevrons along bottom bevel if danger (never overlaps top text!)
    if danger:
        for sx in range(w - 42, w - 6, 6):
            d.line([(sx, h - 4), (sx + 3, h - 2)], fill=(255, 58, 72, 235), width=2)
    # Glowing NERV corner brackets (top-left & bottom-right)
    d.line([(0, 0), (14, 0)], fill=accent, width=2)
    d.line([(0, 0), (0, 8)], fill=accent, width=2)
    d.line([(w - 15, h - 1), (w - 1, h - 1)], fill=accent, width=2)
    d.line([(w - 1, h - 9), (w - 1, h - 1)], fill=accent, width=2)


def _draw_segmented_pixel_bar(d: ImageDraw.ImageDraw, x0: int, y0: int, seg_count: int, filled: int,
                              seg_w: int, seg_h: int, gap: int, fill_hi, fill_mid, fill_lo,
                              empty_bg=(16, 22, 34, 235)):
    """Draws chunky Minecraft-meets-Evangelion beveled pixel bar segments."""
    total_w = seg_count * seg_w + (seg_count - 1) * gap + 4
    # Recessed pixel trough
    d.rectangle([x0 - 2, y0 - 2, x0 + total_w - 3, y0 + seg_h + 1], fill=(5, 8, 15, 245), outline=(34, 48, 72, 240))
    for i in range(seg_count):
        sx = x0 + i * (seg_w + gap)
        if i < filled:
            d.rectangle([sx, y0, sx + seg_w - 1, y0 + seg_h - 1], fill=fill_mid)
            # Top pixel highlight (Minecraft sheen!)
            d.rectangle([sx, y0, sx + seg_w - 1, y0 + 2], fill=fill_hi)
            # Bottom bevel shadow
            d.rectangle([sx, y0 + seg_h - 3, sx + seg_w - 1, y0 + seg_h - 1], fill=fill_lo)
            # Left crisp highlight pixel
            d.line([(sx, y0), (sx, y0 + seg_h - 2)], fill=fill_hi)
        else:
            d.rectangle([sx, y0, sx + seg_w - 1, y0 + seg_h - 1], fill=empty_bg)
            d.line([(sx, y0), (sx + seg_w - 1, y0)], fill=(10, 14, 24, 240))


def generate_entry_plug_hud_textures():
    """Creates crisp 180/360-degree Entry Plug Glass Visor HUD PNGs + dynamic Minecraft-meets-Evangelion
    pixel-art graphical battle bars (HP, Internal/External Power, Angel Boss, Unit Badge, Cord Status)."""
    ui_dir = BRP / "textures/ui"
    ui_dir.mkdir(parents=True, exist_ok=True)

    # 1. Studio Anime Entry Plug 360° LCL Holographic Cockpit Visor Frame (640x360 RGBA, unobstructed center!)
    w, h = 640, 360
    visor = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(visor, "RGBA")
    # Subtle warm amber-tinted smoked glass peripheral vignette ONLY along outermost borders
    for i in range(20):
        a = int((20 - i) * 3.8)
        d.rectangle([0, i, w - 1, i], fill=(12, 16, 26, a))
        d.rectangle([0, h - 1 - i, w - 1, h - 1 - i], fill=(12, 16, 26, a))
    for i in range(34):
        a = int((34 - i) * 3.2)
        d.rectangle([i, 0, i, h - 1], fill=(14, 18, 30, a))
        d.rectangle([w - 1 - i, 0, w - 1 - i, h - 1], fill=(14, 18, 30, a))
    # Subtle Evangelion MAGI hexagonal honeycomb grid along outer left & right peripheral wings ONLY
    hex_col = (255, 132, 24, 52)
    for gx in (18, 38, w - 38, w - 18):
        for gy in range(66, h - 66, 28):
            pts = []
            for k in range(6):
                ang = math.radians(k * 60)
                pts.append((gx + math.cos(ang) * 11, gy + math.sin(ang) * 11))
            pts.append(pts[0])
            d.line(pts, fill=hex_col, width=1)
    # Curved 360° panoramic Entry Plug inner glass telemetry arcs (iconic orange + cyan Evangelion rings)
    d.arc([-86, 30, 146, h - 30], start=-68, end=68, fill=(255, 142, 26, 175), width=2)
    d.arc([-96, 42, 134, h - 42], start=-60, end=60, fill=(0, 218, 255, 145), width=1)
    d.arc([w - 146, 30, w + 86, h - 30], start=112, end=248, fill=(255, 142, 26, 175), width=2)
    d.arc([w - 134, 42, w + 96, h - 42], start=120, end=240, fill=(0, 218, 255, 145), width=1)
    # Crisp Evangelion Entry Plug corner telemetry brackets + subtle top/bottom horizon rails
    teal = (0, 224, 255, 200)
    amber = (255, 152, 28, 210)
    d.line([(82, 16), (190, 16)], fill=teal, width=2)
    d.line([(w - 190, 16), (w - 82, 16)], fill=teal, width=2)
    d.line([(106, h - 16), (256, h - 16)], fill=amber, width=2)
    d.line([(w - 256, h - 16), (w - 106, h - 16)], fill=amber, width=2)
    for (cx, cy, dx, dy) in [(14, 14, 1, 1), (w - 15, 14, -1, 1), (14, h - 15, 1, -1), (w - 15, h - 15, -1, -1)]:
        d.line([(cx, cy), (cx + dx * 38, cy)], fill=amber, width=2)
        d.line([(cx, cy), (cx, cy + dy * 26)], fill=amber, width=2)
    # Micro NERV MAGI / A10 telemetry labels in outer corners
    _draw_pixel_text(visor, 22, h - 24, "NERV MAGI-01 // LCL SYNC", (255, 176, 62, 195), scale=1)
    _draw_pixel_text(visor, w - 122, h - 24, "A10 NERVE: NORMAL", (0, 224, 255, 195), scale=1)
    for ty in range(74, h - 74, 16):
        tick_len = 10 if (ty // 16) % 2 == 0 else 5
        d.line([(20, ty), (20 + tick_len, ty)], fill=(0, 216, 255, 135), width=1)
        d.line([(w - 20 - tick_len, ty), (w - 20, ty)], fill=(0, 216, 255, 135), width=1)
    visor.save(ui_dir / "eva_visor_frame.png")

    # 2. Precision Evangelion Weapon Target Crosshair (128x128 RGBA) — PRESERVED!
    cw, ch = 128, 128
    ch_img = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    cd = ImageDraw.Draw(ch_img, "RGBA")
    cx, cy = 64, 64
    br = 34
    bl = 12
    c_cyan = (0, 232, 255, 225)
    c_amber = (255, 136, 24, 235)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bx, by = cx + sx * br, cy + sy * br
            cd.line([(bx, by), (bx - sx * bl, by)], fill=c_cyan, width=2)
            cd.line([(bx, by), (bx, by - sy * bl)], fill=c_cyan, width=2)
    pts = []
    for k in range(6):
        ang = math.radians(k * 60 - 30)
        pts.append((cx + math.cos(ang) * 18, cy + math.sin(ang) * 18))
    pts.append(pts[0])
    cd.line(pts, fill=c_amber, width=2)
    cd.line([(cx - 28, cy), (cx - 10, cy)], fill=c_cyan, width=2)
    cd.line([(cx + 10, cy), (cx + 28, cy)], fill=c_cyan, width=2)
    cd.line([(cx, cy - 28), (cx, cy - 10)], fill=c_cyan, width=2)
    cd.line([(cx, cy + 10), (cx, cy + 28)], fill=c_cyan, width=2)
    cd.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(255, 64, 48, 255))
    ch_img.save(ui_dir / "eva_crosshair.png")

    # 2b. Smoked-glass HUD panel background (kept for compatibility)
    pbg = Image.new("RGBA", (64, 64), (8, 16, 28, 165))
    pd = ImageDraw.Draw(pbg, "RGBA")
    pd.rectangle([0, 0, 63, 63], outline=(0, 212, 255, 190), width=1)
    pd.line([(0, 0), (14, 0)], fill=(255, 148, 30, 230), width=2)
    pd.line([(50, 63), (63, 63)], fill=(255, 148, 30, 230), width=2)
    pbg.save(ui_dir / "eva_hud_panel_bg.png")

    # 2c. REAL GRAPHICAL MINECRAFT × EVANGELION ANIME PIXEL-ART BATTLE BARS!
    # A) EVA Unit Emblem Badges (34x34): Unit-00, Unit-01, Unit-02, Berserk
    unit_palettes = {
        "00": ((26, 118, 224, 255), (255, 196, 48, 255), "00"),
        "01": ((118, 48, 206, 255), (78, 255, 88, 255), "01"),
        "02": ((214, 44, 44, 255), (255, 184, 38, 255), "02"),
        "berserk": ((188, 16, 42, 255), (255, 86, 112, 255), "!!"),
    }
    for key, (primary, trim, code) in unit_palettes.items():
        em = Image.new("RGBA", (34, 34), (0, 0, 0, 0))
        ed = ImageDraw.Draw(em, "RGBA")
        _draw_beveled_nerv_frame(ed, 34, 34, trim, danger=(key == "berserk"))
        # Mini stylized Evangelion helmet silhouette pixel block
        ed.rectangle([5, 5, 28, 28], fill=(16, 22, 36, 240), outline=primary)
        ed.rectangle([7, 6, 26, 10], fill=primary)
        ed.line([(16, 3), (17, 3)], fill=trim, width=2)
        ed.rectangle([9, 11, 14, 13], fill=trim)
        ed.rectangle([19, 11, 24, 13], fill=trim)
        _draw_pixel_text(em, 8, 17, code, trim, scale=2)
        em.save(ui_dir / f"eva_unit_{key}.png")

    # B) 11-State REAL Dynamic EVA Hull HP Bar (156x34 — 10 chunky Minecraft-pixel NERV cells!)
    for lvl in range(11):
        bar = Image.new("RGBA", (156, 34), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bar, "RGBA")
        if lvl >= 7:
            accent = (56, 245, 135, 255)
            hi, mid, lo = (145, 255, 185, 255), (42, 224, 108, 255), (16, 132, 62, 255)
            danger = False
        elif lvl >= 4:
            accent = (255, 174, 34, 255)
            hi, mid, lo = (255, 222, 112, 255), (244, 152, 22, 255), (156, 82, 8, 255)
            danger = False
        else:
            accent = (255, 52, 76, 255)
            hi, mid, lo = (255, 132, 148, 255), (235, 34, 62, 255), (138, 12, 32, 255)
            danger = True
        _draw_beveled_nerv_frame(bd, 156, 34, accent, danger=danger)
        # Pixel-art NERV core diamond icon on top-left
        bd.polygon([(8, 6), (11, 9), (8, 12), (5, 9)], fill=accent)
        _draw_pixel_text(bar, 15, 6, "EVA INTEGRITY", (200, 238, 255, 255), scale=1)
        pct_lbl = f"{lvl * 10}%"
        _draw_pixel_text(bar, 156 - len(pct_lbl) * 4 - 8, 6, pct_lbl, accent, scale=1)
        _draw_segmented_pixel_bar(bd, 8, 16, 10, lvl, seg_w=12, seg_h=12, gap=2,
                                  fill_hi=hi, fill_mid=mid, fill_lo=lo)
        bar.save(ui_dir / f"eva_hp_bar_{lvl}.png")

    # C) REAL Dynamic Power / Umbilical Battery Bar (156x34 — Evangelion EXTERNAL / INTERNAL countdown!)
    # C1: Tethered to Pure-Black Cable (EXTERNAL INF)
    pt = Image.new("RGBA", (156, 34), (0, 0, 0, 0))
    ptd = ImageDraw.Draw(pt, "RGBA")
    _draw_beveled_nerv_frame(ptd, 156, 34, (0, 228, 255, 255), danger=False)
    # Pixel-art pure-black umbilical plug icon on top-left
    ptd.rectangle([5, 6, 11, 12], fill=(22, 24, 30, 255), outline=(0, 228, 255, 255))
    ptd.rectangle([7, 8, 9, 10], fill=(72, 255, 148, 255))
    _draw_pixel_text(pt, 15, 6, "EXTERNAL CABLE", (110, 244, 255, 255), scale=1)
    _draw_pixel_text(pt, 126, 6, "INF", (86, 255, 148, 255), scale=1)
    _draw_segmented_pixel_bar(ptd, 8, 16, 10, 10, seg_w=12, seg_h=12, gap=2,
                              fill_hi=(150, 255, 255, 255), fill_mid=(0, 212, 244, 255), fill_lo=(8, 112, 148, 255))
    pt.save(ui_dir / "eva_pwr_tether.png")

    # C2: Internal Battery Draining (10..1 segments -> classic Evangelion Amber -> Red)
    for lvl in range(11):
        pb = Image.new("RGBA", (156, 34), (0, 0, 0, 0))
        pbd = ImageDraw.Draw(pb, "RGBA")
        is_low = lvl <= 3
        accent = (255, 58, 72, 255) if is_low else (255, 166, 28, 255)
        hi = (255, 138, 148, 255) if is_low else (255, 222, 116, 255)
        mid = (232, 34, 58, 255) if is_low else (246, 142, 18, 255)
        lo = (132, 14, 28, 255) if is_low else (148, 72, 6, 255)
        _draw_beveled_nerv_frame(pbd, 156, 34, accent, danger=is_low)
        # Battery cell icon
        pbd.rectangle([5, 7, 11, 12], fill=mid, outline=(235, 240, 250, 230))
        pbd.rectangle([12, 8, 13, 11], fill=(235, 240, 250, 230))
        _draw_pixel_text(pb, 16, 6, "INTERNAL BATT", (255, 224, 150, 255), scale=1)
        secs = lvl * 30
        t_lbl = f"0{secs // 60}:{secs % 60:02d}"
        _draw_pixel_text(pb, 156 - len(t_lbl) * 4 - 8, 6, t_lbl, accent, scale=1)
        _draw_segmented_pixel_bar(pbd, 8, 16, 10, lvl, seg_w=12, seg_h=12, gap=2,
                                  fill_hi=hi, fill_mid=mid, fill_lo=lo)
        pb.save(ui_dir / f"eva_pwr_{lvl}.png")

    # C3: 00:00 Power Shutdown Lockout
    ps = Image.new("RGBA", (156, 34), (0, 0, 0, 0))
    psd = ImageDraw.Draw(ps, "RGBA")
    _draw_beveled_nerv_frame(psd, 156, 34, (255, 36, 62, 255), danger=True)
    _draw_pixel_text(ps, 10, 6, "POWER OUT", (255, 74, 92, 255), scale=1)
    _draw_pixel_text(ps, 118, 6, "00:00", (255, 196, 60, 255), scale=1)
    _draw_segmented_pixel_bar(psd, 8, 16, 10, 0, seg_w=12, seg_h=12, gap=2,
                              fill_hi=(255, 80, 80, 255), fill_mid=(200, 20, 40, 255), fill_lo=(90, 10, 20, 255),
                              empty_bg=(32, 10, 16, 245))
    # Subtle red hazard bars inside empty trough
    for hx in range(14, 146, 18):
        psd.line([(hx, 17), (hx + 6, 26)], fill=(128, 22, 34, 190), width=2)
    ps.save(ui_dir / "eva_pwr_shutdown.png")

    # C4: EVA-01 Berserk Overdrive Bar
    pk = Image.new("RGBA", (156, 34), (0, 0, 0, 0))
    pkd = ImageDraw.Draw(pk, "RGBA")
    _draw_beveled_nerv_frame(pkd, 156, 34, (255, 42, 88, 255), danger=True)
    _draw_pixel_text(pk, 10, 6, "BERSERK MODE", (255, 105, 130, 255), scale=1)
    _draw_pixel_text(pk, 118, 6, "400%", (255, 228, 86, 255), scale=1)
    _draw_segmented_pixel_bar(pkd, 8, 16, 10, 10, seg_w=12, seg_h=12, gap=2,
                              fill_hi=(255, 142, 174, 255), fill_mid=(224, 18, 72, 255), fill_lo=(118, 8, 42, 255))
    pk.save(ui_dir / "eva_pwr_berserk.png")

    # D) REAL Dynamic Angel Boss Bar — Top-Center (184x26, Minecraft Bossbar × NERV Pattern Blue!)
    for lvl in range(11):
        ab = Image.new("RGBA", (184, 26), (0, 0, 0, 0))
        abd = ImageDraw.Draw(ab, "RGBA")
        _draw_beveled_nerv_frame(abd, 184, 26, (255, 58, 84, 255), danger=True)
        # Glowing crimson Angel S2 Core gem on left
        abd.polygon([(11, 5), (16, 13), (11, 21), (6, 13)], fill=(235, 24, 58, 255), outline=(255, 160, 175, 255))
        abd.rectangle([10, 11, 12, 13], fill=(255, 228, 232, 255))
        _draw_pixel_text(ab, 22, 4, "PATTERN BLUE - ANGEL", (255, 120, 142, 255), scale=1)
        _draw_pixel_text(ab, 152, 4, f"{lvl * 10}%", (255, 205, 96, 255), scale=1)
        _draw_segmented_pixel_bar(abd, 22, 12, 10, lvl, seg_w=13, seg_h=9, gap=2,
                                  fill_hi=(255, 138, 152, 255), fill_mid=(232, 26, 62, 255), fill_lo=(128, 10, 32, 255))
        ab.save(ui_dir / f"eva_boss_{lvl}.png")

    # E) Compact Bottom-Right Cord & Limb Pixel Status Badges (118x22)
    cord_specs = [
        ("tether", (0, 228, 255, 255), (72, 255, 148, 255), "CORD LOCKED", False),
        ("batt", (255, 166, 28, 255), (255, 214, 102, 255), "CORD DETACHED", False),
        ("limb", (255, 72, 92, 255), (255, 156, 110, 255), "LIMB SEVERED!", True),
        ("dead", (255, 36, 62, 255), (255, 88, 102, 255), "LOCKED 00:00", True),
    ]
    for ckey, acc, txt_col, label, is_dng in cord_specs:
        cb = Image.new("RGBA", (118, 22), (0, 0, 0, 0))
        cbd = ImageDraw.Draw(cb, "RGBA")
        _draw_beveled_nerv_frame(cbd, 118, 22, acc, danger=is_dng)
        # Tiny pure-black cable plug / alert glyph on left
        cbd.rectangle([6, 6, 14, 15], fill=(20, 22, 28, 255), outline=acc)
        cbd.rectangle([9, 9, 11, 12], fill=txt_col)
        _draw_pixel_text(cb, 20, 8, label, txt_col, scale=1)
        cb.save(ui_dir / f"eva_cord_{ckey}.png")

    # 3. Crisp 32x32 Inventory Icons for Craftable 3D Replacement EVA Arm & Leg (Bedrock + Java)
    brp_items = BRP / "textures/items"
    jres_items = JRES / "textures/item"
    brp_items.mkdir(parents=True, exist_ok=True)
    jres_items.mkdir(parents=True, exist_ok=True)

    arm_ic = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    ad = ImageDraw.Draw(arm_ic, "RGBA")
    ad.rectangle([10, 3, 22, 10], fill=(77, 36, 136, 255), outline=(20, 22, 30, 255))
    ad.rectangle([12, 10, 20, 17], fill=(24, 28, 42, 255), outline=(72, 255, 40, 255))
    ad.rectangle([11, 17, 21, 26], fill=(77, 36, 136, 255), outline=(20, 22, 30, 255))
    ad.rectangle([11, 24, 21, 26], fill=(72, 255, 40, 255))
    ad.rectangle([12, 26, 20, 30], fill=(32, 36, 48, 255), outline=(20, 22, 30, 255))
    arm_ic.save(brp_items / "eva_replacement_arm.png")
    arm_ic.save(jres_items / "eva_replacement_arm.png")

    leg_ic = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    ld = ImageDraw.Draw(leg_ic, "RGBA")
    ld.rectangle([11, 2, 21, 12], fill=(77, 36, 136, 255), outline=(20, 22, 30, 255))
    ld.rectangle([9, 10, 20, 16], fill=(72, 255, 40, 255), outline=(20, 22, 30, 255))
    ld.rectangle([12, 16, 20, 25], fill=(77, 36, 136, 255), outline=(20, 22, 30, 255))
    ld.rectangle([8, 25, 22, 30], fill=(28, 32, 46, 255), outline=(72, 255, 40, 255))
    leg_ic.save(brp_items / "eva_replacement_leg.png")
    leg_ic.save(jres_items / "eva_replacement_leg.png")


def write_bedrock_attachables(weapon_ids):
    att_dir = BRP / "attachables"
    att_dir.mkdir(parents=True, exist_ok=True)
    for wid in weapon_ids:
        write_json(att_dir / f"{wid}.json", {
            "format_version": "1.10.0",
            "minecraft:attachable": {
                "description": {
                    "identifier": f"ngtimpact:{wid}",
                    "materials": {"default": "entity_alphatest"},
                    "textures": {"default": f"textures/entity/weapon_{wid}"},
                    "geometry": {"default": f"geometry.ngtimpact.weapon_{wid}"},
                    "render_controllers": ["controller.render.item_default"]
                }
            }
        })


def write_java_3d_item_models(weapons: dict):
    """Exports native Minecraft Java 3D voxel `models/item/*.json` models (with real 3D elements + display transforms)."""
    # Also add braided 3D umbilical cable segment item model for Java
    all_3d = dict(weapons)
    cm = VoxelModelBuilder("geometry.ngtimpact.item_umbilical_cable_segment", 64, 64, 2, 2, 1)
    cm.bone("rightitem", pivot=(0, 0, 0))
    for i in range(4):
        cm.cube("rightitem", (-2, -8 + i * 4, -2), (4, 4, 4), "#090A0E", "armor",
                accent="#12141C", trim="#050508")
    all_3d["umbilical_cable_segment"] = (cm.to_geo_json(), cm.img)
    (JRES / "textures/entity").mkdir(parents=True, exist_ok=True)
    cm.img.save(JRES / "textures/entity/weapon_umbilical_cable_segment.png")

    item_model_dir = JRES / "models/item"
    item_model_dir.mkdir(parents=True, exist_ok=True)

    for wid, (wgeo, _wtex) in all_3d.items():
        desc = wgeo["minecraft:geometry"][0]["description"]
        tw, th = float(desc["texture_width"]), float(desc["texture_height"])
        cubes = []
        for b in wgeo["minecraft:geometry"][0]["bones"]:
            cubes.extend(b.get("cubes", []))
        # Normalize cube coordinates cleanly into Java's valid [-16..32] element space
        xs, ys, zs = [], [], []
        for c in cubes:
            ox, oy, oz = c["origin"]
            w, h, d = c["size"]
            xs.extend([ox, ox + w])
            ys.extend([oy, oy + h])
            zs.extend([oz, oz + d])
        span = max(max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs), 1.0)
        scale = min(1.0, 26.0 / span)
        mx = (min(xs) + max(xs)) / 2.0
        my = (min(ys) + max(ys)) / 2.0
        mz = (min(zs) + max(zs)) / 2.0

        elements = []
        for c in cubes:
            ox, oy, oz = c["origin"]
            w, h, d = c["size"]
            x0 = round(8.0 + (ox - mx) * scale, 2)
            y0 = round(8.0 + (oy - my) * scale, 2)
            z0 = round(8.0 + (oz - mz) * scale, 2)
            x1 = round(8.0 + (ox + w - mx) * scale, 2)
            y1 = round(8.0 + (oy + h - my) * scale, 2)
            z1 = round(8.0 + (oz + d - mz) * scale, 2)
            u, v = c["uv"]
            uw, uh, ud = max(1, int(abs(w))), max(1, int(abs(h))), max(1, int(abs(d)))
            # Map Bedrock Box-UV pixels into Java 0..16 UV space
            def uv16(px0, py0, pw, ph):
                return [
                    round(px0 * 16.0 / tw, 3),
                    round(py0 * 16.0 / th, 3),
                    round((px0 + pw) * 16.0 / tw, 3),
                    round((py0 + ph) * 16.0 / th, 3),
                ]
            elements.append({
                "from": [x0, y0, z0],
                "to": [x1, y1, z1],
                "faces": {
                    "north": {"uv": uv16(u + ud, v + ud, uw, uh), "texture": "#0"},
                    "south": {"uv": uv16(u + 2 * ud + uw, v + ud, uw, uh), "texture": "#0"},
                    "east":  {"uv": uv16(u, v + ud, ud, uh), "texture": "#0"},
                    "west":  {"uv": uv16(u + ud + uw, v + ud, ud, uh), "texture": "#0"},
                    "up":    {"uv": uv16(u + ud, v, uw, ud), "texture": "#0"},
                    "down":  {"uv": uv16(u + ud + uw, v, uw, ud), "texture": "#0"},
                }
            })

        write_json(item_model_dir / f"{wid}.json", {
            "textures": {
                "0": f"ngtimpact:entity/weapon_{wid}",
                "particle": f"ngtimpact:entity/weapon_{wid}"
            },
            "elements": elements,
            "display": {
                "thirdperson_righthand": {"rotation": [0, 0, 0], "translation": [0, 2, 1], "scale": [1.1, 1.1, 1.1]},
                "thirdperson_lefthand":  {"rotation": [0, 0, 0], "translation": [0, 2, 1], "scale": [1.1, 1.1, 1.1]},
                "firstperson_righthand": {"rotation": [-12, 8, 0], "translation": [1, 2, 0], "scale": [0.9, 0.9, 0.9]},
                "firstperson_lefthand":  {"rotation": [-12, 8, 0], "translation": [1, 2, 0], "scale": [0.9, 0.9, 0.9]},
                "gui": {"rotation": [24, 38, -14], "translation": [0, 0, 0], "scale": [0.72, 0.72, 0.72]},
                "ground": {"translation": [0, 3, 0], "scale": [0.55, 0.55, 0.55]}
            }
        })


# ===========================================================================
# 5. FULL MULTI-BONE MOLANG ANIMATIONS + PER-ENTITY ANIMATION CONTROLLERS
# ===========================================================================

# query.anim_time is measured in seconds. Uniformly retime the legacy sin/cos tracks
# so the fastest bone motion stays below 7.5 rad/s, leaving headroom under the 8 rad/s
# mobile profile cap without changing the tracks' relative timing.
ANIM_SINE_FREQUENCY_CAP = 7.5
ANIM_SINE_FREQUENCY_RE = re.compile(
    r"(math\.(?:sin|cos)\(\s*query\.anim_time\s*\*\s*)(\d+(?:\.\d+)?)(?=\s*(?:[+\-)]))"
)


def _animation_strings(value):
    if isinstance(value, dict):
        for item in value.values():
            yield from _animation_strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _animation_strings(item)
    elif isinstance(value, str):
        yield value


def retime_mobile_animation_tree(value, _scale=None):
    """Uniformly lower legacy high-rate sin/cos motion; preserve keyframes and linear spins."""
    if _scale is None:
        frequencies = [
            float(match.group(2))
            for text in _animation_strings(value)
            for match in ANIM_SINE_FREQUENCY_RE.finditer(text)
        ]
        fastest = max(frequencies, default=0.0)
        _scale = min(1.0, ANIM_SINE_FREQUENCY_CAP / fastest) if fastest > 0 else 1.0

    if isinstance(value, dict):
        return {key: retime_mobile_animation_tree(item, _scale) for key, item in value.items()}
    if isinstance(value, list):
        return [retime_mobile_animation_tree(item, _scale) for item in value]
    if not isinstance(value, str):
        return value

    def lower_frequency(match):
        frequency = float(match.group(2))
        return f"{match.group(1)}{frequency * _scale:.3f}"

    return ANIM_SINE_FREQUENCY_RE.sub(lower_frequency, value)


def build_all_animations():
    animations = {
        "format_version": "1.10.0",
        "animations": {
            # --- EVAs (zero-jitter multi-joint walk, idle, attack, berserk roar, shutdown slump, pure-black cord sway!) ---
            "animation.ngtimpact.eva.idle": {
                "loop": True,
                "bones": {
                    "torso": {"rotation": ["math.sin(query.anim_time * 95) * 1.4", 0, 0]},
                    "head_cockpit": {"rotation": ["math.sin(query.anim_time * 95 - 30) * 1.6", "math.clamp(query.target_y_rotation * 0.35, -35, 35)", 0]},
                    "arm_l": {"rotation": ["math.sin(query.anim_time * 95) * 3.0 - 4", 0, 4]},
                    "forearm_l": {"rotation": ["-14 + math.sin(query.anim_time * 95) * 2.0", 0, 0]},
                    "arm_r": {"rotation": ["-math.sin(query.anim_time * 95) * 3.0 - 4", 0, -4]},
                    "forearm_r": {"rotation": ["-14 - math.sin(query.anim_time * 95) * 2.0", 0, 0]},
                    "black_umbilical_cord": {"rotation": ["math.sin(query.anim_time * 70) * 2.5", 0, "math.cos(query.anim_time * 60) * 2.0"]},
                    "eva_at_field_shield": {"rotation": [0, 0, "query.anim_time * 18"], "scale": ["1.0 + math.sin(query.anim_time * 140) * 0.04", "1.0 + math.sin(query.anim_time * 140) * 0.04", 1.0]}
                }
            },
            "animation.ngtimpact.eva.walk": {
                "loop": True,
                "bones": {
                    "pelvis": {"position": [0, "(1.0 - math.cos(query.modified_distance_moved * 22)) * 0.28 * math.min(1.0, query.modified_move_speed)", 0]},
                    "torso": {"rotation": ["4 * math.min(1.0, query.modified_move_speed) + math.sin(query.modified_distance_moved * 22) * 1.2 * math.min(1.0, query.modified_move_speed)", "math.sin(query.modified_distance_moved * 11) * 4 * math.min(1.0, query.modified_move_speed)", 0]},
                    "leg_l": {"rotation": ["math.sin(query.modified_distance_moved * 11) * 28 * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "shin_l": {"rotation": ["math.max(0, -math.cos(query.modified_distance_moved * 11) * 24) * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "leg_r": {"rotation": ["-math.sin(query.modified_distance_moved * 11) * 28 * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "shin_r": {"rotation": ["math.max(0, math.cos(query.modified_distance_moved * 11) * 24) * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "arm_l": {"rotation": ["-math.sin(query.modified_distance_moved * 11) * 22 * math.min(1.0, query.modified_move_speed)", 0, 6]},
                    "forearm_l": {"rotation": ["-18 - math.max(0, math.sin(query.modified_distance_moved * 11) * 12) * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "arm_r": {"rotation": ["math.sin(query.modified_distance_moved * 11) * 22 * math.min(1.0, query.modified_move_speed)", 0, -6]},
                    "forearm_r": {"rotation": ["-18 - math.max(0, -math.sin(query.modified_distance_moved * 11) * 12) * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "black_umbilical_cord": {"rotation": ["-6 + math.sin(query.modified_distance_moved * 11) * 3 * math.min(1.0, query.modified_move_speed)", 0, "math.cos(query.modified_distance_moved * 11) * 2.5 * math.min(1.0, query.modified_move_speed)"]}
                }
            },
            "animation.ngtimpact.eva.attack": {
                "loop": False,
                "animation_length": 0.55,
                "bones": {
                    "torso": {"rotation": {"0.0": [0, -18, 0], "0.22": [14, 24, 0], "0.55": [0, 0, 0]}},
                    "arm_r": {"rotation": {"0.0": [-95, 10, -15], "0.22": [-18, -22, -8], "0.55": [0, 0, -6]}},
                    "forearm_r": {"rotation": {"0.0": [-45, 0, 0], "0.22": [-8, 0, 0], "0.55": [-18, 0, 0]}}
                }
            },
            "animation.ngtimpact.eva.berserk": {
                "loop": True,
                "bones": {
                    "torso": {"rotation": ["16 + math.sin(query.anim_time * 120) * 2.5", 0, "math.cos(query.anim_time * 95) * 2.0"]},
                    "head_cockpit": {"rotation": ["-18 + math.sin(query.anim_time * 135) * 3.0", "math.cos(query.anim_time * 105) * 4.0", 0]},
                    "jaw": {"rotation": ["28 + (0.5 - 0.5 * math.cos(query.anim_time * 140)) * 18", 0, 0]},
                    "arm_l": {"rotation": ["-38 + math.sin(query.anim_time * 120) * 10", 0, 20]},
                    "arm_r": {"rotation": ["-38 - math.sin(query.anim_time * 120) * 10", 0, -20]}
                }
            },
            "animation.ngtimpact.eva.shutdown": {
                "loop": True,
                "bones": {
                    "pelvis": {"position": [0, -3.2, 0]},
                    "torso": {"rotation": [24, 0, 0]},
                    "head_cockpit": {"rotation": [28, 0, 0]},
                    "arm_l": {"rotation": [12, 0, 4]},
                    "forearm_l": {"rotation": [-4, 0, 0]},
                    "arm_r": {"rotation": [12, 0, -4]},
                    "forearm_r": {"rotation": [-4, 0, 0]}
                }
            },
            # EVA-00 Exclusive Prone / "Sleeping" Positron Sniper Position!
            "animation.ngtimpact.eva.prone_sniper": {
                "loop": True,
                "bones": {
                    "pelvis": {"position": [0, -21.0, 0], "rotation": [78, 0, 0]},
                    "torso": {"rotation": [4, 0, 0]},
                    "head_cockpit": {"rotation": [-68, "math.clamp(query.target_y_rotation * 0.25, -20, 20)", 0]},
                    "leg_l": {"rotation": [6, 0, 6]},
                    "shin_l": {"rotation": [8, 0, 0]},
                    "leg_r": {"rotation": [6, 0, -6]},
                    "shin_r": {"rotation": [8, 0, 0]},
                    "arm_r": {"rotation": [-74, 14, -8]},
                    "forearm_r": {"rotation": [-12, 0, 0]},
                    "arm_l": {"rotation": [-68, -22, 12]},
                    "forearm_l": {"rotation": [-24, 0, 0]}
                }
            },
            "animation.ngtimpact.mp_eva.fly": {
                "loop": True,
                "bones": {
                    "root": {"position": [0, "math.sin(query.anim_time * 140) * 3.5", 0]},
                    "torso": {"rotation": ["16 + math.sin(query.anim_time * 140) * 3", 0, 0]},
                    "jaw": {"rotation": ["10 + math.sin(query.anim_time * 180) * 8", 0, 0]},
                    "wing_l_inner": {"rotation": [0, "math.sin(query.anim_time * 150) * 28 - 10", "math.sin(query.anim_time * 150) * 16"]},
                    "wing_l_outer": {"rotation": [0, "math.sin(query.anim_time * 150 - 50) * 34", "math.sin(query.anim_time * 150 - 50) * 18"]},
                    "wing_r_inner": {"rotation": [0, "-math.sin(query.anim_time * 150) * 28 + 10", "-math.sin(query.anim_time * 150) * 16"]},
                    "wing_r_outer": {"rotation": [0, "-math.sin(query.anim_time * 150 - 50) * 34", "-math.sin(query.anim_time * 150 - 50) * 18"]},
                    "leg_l": {"rotation": [18, 0, 4]},
                    "leg_r": {"rotation": [24, 0, -4]}
                }
            },

            # --- ALL 10 ANGELS (INDIVIDUAL SIGNATURE HEAVYWEIGHT GIANT MOVEMENTS — ZERO JITTER!) ---
            "animation.ngtimpact.sachiel.walk": {
                "loop": True,
                "bones": {
                    "body": {"rotation": ["6 + math.sin(query.anim_time * 110) * 1.8", "math.sin(query.modified_distance_moved * 12) * 5", 0]},
                    "core": {"scale": ["1.0 + math.sin(query.anim_time * 180) * 0.08", "1.0 + math.sin(query.anim_time * 180) * 0.08", 1.0]},
                    "leg_l": {"rotation": ["math.sin(query.modified_distance_moved * 12) * 28", 0, 0]},
                    "shin_l": {"rotation": ["math.max(0, -math.cos(query.modified_distance_moved * 12) * 24)", 0, 0]},
                    "leg_r": {"rotation": ["-math.sin(query.modified_distance_moved * 12) * 28", 0, 0]},
                    "shin_r": {"rotation": ["math.max(0, math.cos(query.modified_distance_moved * 12) * 24)", 0, 0]},
                    "arm_l": {"rotation": ["-math.sin(query.modified_distance_moved * 12) * 22 - 8", 0, 10]},
                    "arm_r": {"rotation": ["math.sin(query.modified_distance_moved * 12) * 22 - 8", 0, -10]}
                }
            },
            "animation.ngtimpact.sachiel.attack": {
                "loop": False,
                "animation_length": 0.6,
                "bones": {
                    "arm_r": {"rotation": {"0.0": [-20, 0, -10], "0.25": [-105, 0, -4], "0.6": [-8, 0, -10]}},
                    "forearm_r": {"rotation": {"0.0": [-30, 0, 0], "0.25": [0, 0, 0], "0.6": [-12, 0, 0]}}
                }
            },
            "animation.ngtimpact.shamshel.hover": {
                "loop": True,
                "bones": {
                    "body": {"position": [0, "math.sin(query.anim_time * 120) * 3.5", 0], "rotation": ["math.sin(query.anim_time * 80) * 5", 0, 0]},
                    "tail_1": {"rotation": ["math.sin(query.anim_time * 160) * 10", 0, 0]},
                    "tail_2": {"rotation": ["math.sin(query.anim_time * 160 - 50) * 14", 0, 0]},
                    "tail_3": {"rotation": ["math.sin(query.anim_time * 160 - 100) * 18", 0, 0]},
                    "whip_l_1": {"rotation": ["math.sin(query.anim_time * 220) * 24", 0, "12 + math.cos(query.anim_time * 180) * 14"]},
                    "whip_l_2": {"rotation": ["math.sin(query.anim_time * 220 - 45) * 28", 0, "math.cos(query.anim_time * 180 - 45) * 16"]},
                    "whip_l_3": {"rotation": ["math.sin(query.anim_time * 220 - 90) * 34", 0, "math.cos(query.anim_time * 180 - 90) * 18"]},
                    "whip_l_4": {"rotation": ["math.sin(query.anim_time * 220 - 135) * 34", 0, "math.cos(query.anim_time * 180 - 135) * 18"]},
                    "whip_l_5": {"rotation": ["math.sin(query.anim_time * 220 - 180) * 38", 0, "math.cos(query.anim_time * 180 - 180) * 20"]},
                    "whip_r_1": {"rotation": ["-math.sin(query.anim_time * 220) * 24", 0, "-12 - math.cos(query.anim_time * 180) * 14"]},
                    "whip_r_2": {"rotation": ["-math.sin(query.anim_time * 220 - 45) * 28", 0, "-math.cos(query.anim_time * 180 - 45) * 16"]},
                    "whip_r_3": {"rotation": ["-math.sin(query.anim_time * 220 - 90) * 34", 0, "-math.cos(query.anim_time * 180 - 90) * 18"]},
                    "whip_r_4": {"rotation": ["-math.sin(query.anim_time * 220 - 135) * 34", 0, "-math.cos(query.anim_time * 180 - 135) * 18"]},
                    "whip_r_5": {"rotation": ["-math.sin(query.anim_time * 220 - 180) * 38", 0, "-math.cos(query.anim_time * 180 - 180) * 20"]}
                }
            },
            "animation.ngtimpact.ramiel.spin": {
                "loop": True,
                "bones": {
                    "root": {"position": [0, "math.sin(query.anim_time * 90) * 4.5", 0]},
                    "octa_body": {"rotation": [0, "query.anim_time * 42", 0]},
                    "octa_facets": {"rotation": [0, "-query.anim_time * 24", 0]},
                    "orbital_ring": {"rotation": ["math.sin(query.anim_time * 60) * 18", "-query.anim_time * 85", "math.cos(query.anim_time * 60) * 18"]},
                    "core": {"scale": ["1.0 + math.sin(query.anim_time * 260) * 0.14", "1.0 + math.sin(query.anim_time * 260) * 0.14", "1.0 + math.sin(query.anim_time * 260) * 0.14"]}
                }
            },
            "animation.ngtimpact.gaghiel.swim": {
                "loop": True,
                "bones": {
                    "body": {"rotation": ["math.sin(query.anim_time * 95) * 3.5", "math.sin(query.anim_time * 120) * 7", 0]},
                    "jaw": {"rotation": ["10 + (0.5 - 0.5 * math.cos(query.anim_time * 120)) * 22", 0, 0]},
                    "fin_l": {"rotation": [0, 0, "math.sin(query.anim_time * 120) * 14"]},
                    "fin_r": {"rotation": [0, 0, "-math.sin(query.anim_time * 120) * 14"]},
                    "tail_1": {"rotation": [0, "math.sin(query.anim_time * 120 - 40) * 12", 0]},
                    "tail_2": {"rotation": [0, "math.sin(query.anim_time * 120 - 80) * 16", 0]},
                    "tail_3": {"rotation": [0, "math.sin(query.anim_time * 120 - 120) * 20", 0]},
                    "tail_4": {"rotation": [0, "math.sin(query.anim_time * 120 - 160) * 24", 0]},
                    "tail_5": {"rotation": [0, "math.sin(query.anim_time * 120 - 200) * 28", 0]}
                }
            },
            "animation.ngtimpact.israfel.dance": {
                "loop": True,
                "bones": {
                    "body": {"position": [0, "(1.0 - math.cos(query.anim_time * 90)) * 0.45", 0], "rotation": [0, "math.sin(query.anim_time * 70) * 3", 0]},
                    "twin_alpha": {"rotation": ["math.sin(query.anim_time * 70) * 2", 0, "math.sin(query.anim_time * 70) * 2"]},
                    "twin_beta": {"rotation": ["-math.sin(query.anim_time * 70) * 2", 0, "-math.sin(query.anim_time * 70) * 2"]},
                    "head_alpha": {"rotation": ["math.sin(query.anim_time * 70 - 18) * 4", "-4", 0]},
                    "head_beta": {"rotation": ["-math.sin(query.anim_time * 70 - 18) * 4", "4", 0]},
                    "arm_alpha_l": {"rotation": ["-18 + math.sin(query.anim_time * 70) * 22", 0, -10]},
                    "arm_alpha_r": {"rotation": ["-18 - math.sin(query.anim_time * 70) * 22", 0, 10]},
                    "arm_beta_l": {"rotation": ["-18 - math.sin(query.anim_time * 70) * 22", 0, -10]},
                    "arm_beta_r": {"rotation": ["-18 + math.sin(query.anim_time * 70) * 22", 0, 10]},
                    "forearm_alpha_l": {"rotation": ["-8 - math.max(0, math.sin(query.anim_time * 70)) * 14", 0, 0]},
                    "forearm_alpha_r": {"rotation": ["-8 - math.max(0, -math.sin(query.anim_time * 70)) * 14", 0, 0]},
                    "forearm_beta_l": {"rotation": ["-8 - math.max(0, -math.sin(query.anim_time * 70)) * 14", 0, 0]},
                    "forearm_beta_r": {"rotation": ["-8 - math.max(0, math.sin(query.anim_time * 70)) * 14", 0, 0]},
                    "leg_alpha": {"rotation": ["math.sin(query.modified_distance_moved * 9) * 12", 0, "math.sin(query.anim_time * 70) * 3"]},
                    "leg_beta": {"rotation": ["-math.sin(query.modified_distance_moved * 9) * 12", 0, "-math.sin(query.anim_time * 70) * 3"]}
                }
            },
            "animation.ngtimpact.sandalphon.swim": {
                "loop": True,
                "bones": {
                    "body": {"rotation": ["math.sin(query.anim_time * 110) * 5", "math.sin(query.anim_time * 140) * 8", 0]},
                    "jaw": {"rotation": ["12 + (0.5 - 0.5 * math.cos(query.anim_time * 140)) * 22", 0, 0]},
                    "fin_l": {"rotation": [0, 0, "math.sin(query.anim_time * 140) * 18"]},
                    "fin_r": {"rotation": [0, 0, "-math.sin(query.anim_time * 140) * 18"]},
                    "tail_1": {"rotation": [0, "math.sin(query.anim_time * 140 - 50) * 18", 0]},
                    "tail_2": {"rotation": [0, "math.sin(query.anim_time * 140 - 100) * 24", 0]},
                    "tail_3": {"rotation": [0, "math.sin(query.anim_time * 140 - 150) * 28", 0]}
                }
            },
            "animation.ngtimpact.matarael.crawl": {
                "loop": True,
                "bones": {
                    "body": {"position": [0, "math.sin(query.anim_time * 85) * 0.6", 0], "rotation": ["math.sin(query.anim_time * 70) * 1.5", 0, 0]},
                    "acid_eye": {"scale": ["1.0 + math.sin(query.anim_time * 110) * 0.07", 1.0, "1.0 + math.sin(query.anim_time * 110) * 0.07"]},
                    "leg_fl": {"rotation": [0, "math.sin(query.modified_distance_moved * 12) * 16", "math.max(0, math.cos(query.modified_distance_moved * 12)) * 10"]},
                    "leg_br": {"rotation": [0, "math.sin(query.modified_distance_moved * 12) * 16", "math.max(0, math.cos(query.modified_distance_moved * 12)) * 10"]},
                    "leg_fr": {"rotation": [0, "-math.sin(query.modified_distance_moved * 12) * 16", "math.max(0, -math.cos(query.modified_distance_moved * 12)) * 10"]},
                    "leg_bl": {"rotation": [0, "-math.sin(query.modified_distance_moved * 12) * 16", "math.max(0, -math.cos(query.modified_distance_moved * 12)) * 10"]},
                    "leg_f": {"rotation": [0, "math.sin(query.modified_distance_moved * 12 + 1.57) * 14", "math.max(0, math.sin(query.modified_distance_moved * 12)) * 9"]},
                    "leg_b": {"rotation": [0, "-math.sin(query.modified_distance_moved * 12 + 1.57) * 14", "math.max(0, -math.sin(query.modified_distance_moved * 12)) * 9"]},
                    "leg_r": {"rotation": [0, "-math.sin(query.modified_distance_moved * 12 + 1.57) * 14", "math.max(0, math.sin(query.modified_distance_moved * 12)) * 9"]},
                    "leg_l": {"rotation": [0, "math.sin(query.modified_distance_moved * 12 + 1.57) * 14", "math.max(0, -math.sin(query.modified_distance_moved * 12)) * 9"]},
                    "tibia_fl": {"rotation": [0, 0, "-math.max(0, math.cos(query.modified_distance_moved * 12)) * 13"]},
                    "tibia_br": {"rotation": [0, 0, "-math.max(0, math.cos(query.modified_distance_moved * 12)) * 13"]},
                    "tibia_fr": {"rotation": [0, 0, "-math.max(0, -math.cos(query.modified_distance_moved * 12)) * 13"]},
                    "tibia_bl": {"rotation": [0, 0, "-math.max(0, -math.cos(query.modified_distance_moved * 12)) * 13"]},
                    "tibia_f": {"rotation": [0, 0, "-math.max(0, math.sin(query.modified_distance_moved * 12)) * 12"]},
                    "tibia_b": {"rotation": [0, 0, "-math.max(0, -math.sin(query.modified_distance_moved * 12)) * 12"]},
                    "tibia_r": {"rotation": [0, 0, "-math.max(0, math.sin(query.modified_distance_moved * 12)) * 12"]},
                    "tibia_l": {"rotation": [0, 0, "-math.max(0, -math.sin(query.modified_distance_moved * 12)) * 12"]}
                }
            },
            "animation.ngtimpact.sahaquiel.glide": {
                "loop": True,
                "bones": {
                    "root": {"position": [0, "math.sin(query.anim_time * 65) * 3.5", 0]},
                    "center_body": {"rotation": ["math.sin(query.anim_time * 50) * 5", 0, "math.cos(query.anim_time * 42) * 6"]},
                    "wing_l_in": {"rotation": [0, 0, "math.sin(query.anim_time * 75) * 9"]},
                    "wing_l_out": {"rotation": [0, 0, "math.sin(query.anim_time * 75 - 45) * 14"]},
                    "wing_r_in": {"rotation": [0, 0, "-math.sin(query.anim_time * 75) * 9"]},
                    "wing_r_out": {"rotation": [0, 0, "-math.sin(query.anim_time * 75 - 45) * 14"]},
                    "core": {"scale": ["1.0 + math.sin(query.anim_time * 180) * 0.12", "1.0 + math.sin(query.anim_time * 180) * 0.12", "1.0 + math.sin(query.anim_time * 180) * 0.12"]}
                }
            },
            "animation.ngtimpact.bardiel.stalk": {
                "loop": True,
                "bones": {
                    "torso": {"rotation": ["14 + math.sin(query.anim_time * 140) * 3.0", 0, "math.sin(query.anim_time * 115) * 4.0"]},
                    "jaw": {"rotation": ["18 + (0.5 - 0.5 * math.cos(query.anim_time * 150)) * 20", 0, 0]},
                    "leg_l": {"rotation": ["math.sin(query.modified_distance_moved * 12) * 32", 0, 0]},
                    "leg_r": {"rotation": ["-math.sin(query.modified_distance_moved * 12) * 32", 0, 0]},
                    "arm_l": {"rotation": ["-34 - math.sin(query.modified_distance_moved * 12) * 26", 0, 14]},
                    "arm_r": {"rotation": ["-34 + math.sin(query.modified_distance_moved * 12) * 26", 0, -14]},
                    "tendril_t1_a": {"rotation": ["math.sin(query.anim_time * 160) * 22", 0, "math.cos(query.anim_time * 140) * 18"]},
                    "tendril_t1_b": {"rotation": ["math.sin(query.anim_time * 160 - 60) * 28", 0, 0]},
                    "tendril_t2_a": {"rotation": ["-math.sin(query.anim_time * 160) * 22", 0, "-math.cos(query.anim_time * 140) * 18"]},
                    "tendril_t2_b": {"rotation": ["-math.sin(query.anim_time * 160 - 60) * 28", 0, 0]},
                    "tendril_t3_a": {"rotation": ["math.cos(query.anim_time * 150) * 22", 0, "math.sin(query.anim_time * 135) * 18"]},
                    "tendril_t4_a": {"rotation": ["-math.cos(query.anim_time * 150) * 22", 0, "-math.sin(query.anim_time * 135) * 18"]},
                    "tendril_t5_a": {"rotation": ["math.sin(query.anim_time * 175) * 20", 0, 0]},
                    "tendril_t6_a": {"rotation": ["-math.sin(query.anim_time * 175) * 20", 0, 0]}
                }
            },

            # --- ANIME PLAYER-STYLE NPC ANIMATIONS (IDLE, WALK, HEAD LOOK-AT-PLAYER!) ---
            "animation.ngtimpact.npc.idle": {
                "loop": True,
                "bones": {
                    "body": {"rotation": ["math.sin(query.anim_time * 95) * 1.2", 0, 0]},
                    "rightArm": {"rotation": ["math.sin(query.anim_time * 95) * 2.5", 0, 3]},
                    "leftArm": {"rotation": ["-math.sin(query.anim_time * 95) * 2.5", 0, -3]}
                }
            },
            "animation.ngtimpact.npc.walk": {
                "loop": True,
                "bones": {
                    "rightLeg": {"rotation": ["math.sin(query.modified_distance_moved * 38.17) * 42 * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "leftLeg": {"rotation": ["-math.sin(query.modified_distance_moved * 38.17) * 42 * math.min(1.0, query.modified_move_speed)", 0, 0]},
                    "rightArm": {"rotation": ["-math.sin(query.modified_distance_moved * 38.17) * 34 * math.min(1.0, query.modified_move_speed)", 0, 2]},
                    "leftArm": {"rotation": ["math.sin(query.modified_distance_moved * 38.17) * 34 * math.min(1.0, query.modified_move_speed)", 0, -2]}
                }
            },
            "animation.ngtimpact.npc.look_at_target": {
                "loop": True,
                "bones": {
                    "head": {"rotation": ["query.target_x_rotation", "query.target_y_rotation", 0]}
                }
            },

            # --- SPECIAL ENTITIES ---
            "animation.ngtimpact.helicopter.rotor": {
                "loop": True,
                "bones": {
                    "fuselage": {"position": [0, "math.sin(query.anim_time * 140) * 1.8", 0], "rotation": ["4 + math.sin(query.anim_time * 90) * 2", 0, "math.cos(query.anim_time * 80) * 3"]},
                    "main_rotor": {"rotation": [0, "query.anim_time * 1260", 0]},
                    "tail_rotor": {"rotation": ["query.anim_time * 1500", 0, 0]}
                }
            },
            "animation.ngtimpact.lilith.breathe": {
                "loop": True,
                "bones": {
                    "figure": {"scale": ["1.0 + math.sin(query.anim_time * 55) * 0.015", 1.0, "1.0 + math.sin(query.anim_time * 55) * 0.015"]},
                    "head": {"rotation": ["4 + math.sin(query.anim_time * 55) * 2.5", 0, 0]}
                }
            },
            "animation.ngtimpact.adam_egg.float": {
                "loop": True,
                "bones": {
                    "adam_egg": {
                        "position": [0, "math.sin(query.anim_time * 110) * 2.2", 0],
                        "rotation": [0, "query.anim_time * 36", 0]
                    }
                }
            },
            "animation.ngtimpact.drone.hover": {
                "loop": True,
                "bones": {
                    "root": {"position": [0, "math.sin(query.anim_time * 160) * 2.5", 0]},
                    "gyro_ring": {"rotation": ["query.anim_time * 90", "query.anim_time * 180", 0]}
                }
            }
        }
    }
    return retime_mobile_animation_tree(animations)


def build_all_animation_controllers():
    return {
        "format_version": "1.10.0",
        "animation_controllers": {
            "controller.animation.ngtimpact.eva": {
                "initial_state": "idle",
                "states": {
                    "idle": {
                        "blend_transition": 0.25,
                        "animations": ["idle"],
                        "transitions": [
                            {"shutdown": "query.skin_id == 2"},
                            {"berserk": "query.skin_id == 1"},
                            {"prone_sniper": "query.skin_id == 3"},
                            {"attack": "variable.attack_time > 0.0"},
                            {"walk": "query.ground_speed > 0.18"}
                        ]
                    },
                    "walk": {
                        "blend_transition": 0.22,
                        "animations": ["walk"],
                        "transitions": [
                            {"shutdown": "query.skin_id == 2"},
                            {"berserk": "query.skin_id == 1"},
                            {"prone_sniper": "query.skin_id == 3"},
                            {"attack": "variable.attack_time > 0.0"},
                            {"idle": "query.ground_speed < 0.08"}
                        ]
                    },
                    "prone_sniper": {
                        "blend_transition": 0.25,
                        "animations": ["prone_sniper"],
                        "transitions": [
                            {"shutdown": "query.skin_id == 2"},
                            {"berserk": "query.skin_id == 1"},
                            {"idle": "query.skin_id != 3"}
                        ]
                    },
                    "attack": {
                        "blend_transition": 0.10,
                        "animations": ["attack"],
                        "transitions": [
                            {"idle": "query.all_animations_finished"}
                        ]
                    },
                    "berserk": {
                        "blend_transition": 0.22,
                        "animations": ["berserk", "walk"],
                        "transitions": [
                            {"idle": "query.skin_id != 1"}
                        ]
                    },
                    "shutdown": {
                        "blend_transition": 0.30,
                        "animations": ["shutdown"],
                        "transitions": [
                            {"berserk": "query.skin_id == 1"},
                            {"idle": "query.skin_id == 0"}
                        ]
                    }
                }
            },
            "controller.animation.ngtimpact.mp_eva": {
                "initial_state": "fly",
                "states": {
                    "fly": {
                        "blend_transition": 0.22,
                        "animations": ["fly"],
                        "transitions": [{"attack": "variable.attack_time > 0.0"}]
                    },
                    "attack": {
                        "blend_transition": 0.12,
                        "animations": ["fly", "attack"],
                        "transitions": [{"fly": "query.all_animations_finished"}]
                    }
                }
            },
            "controller.animation.ngtimpact.angel_melee": {
                "initial_state": "move",
                "states": {
                    "move": {
                        "blend_transition": 0.22,
                        "animations": ["move"],
                        "transitions": [{"attack": "variable.attack_time > 0.0"}]
                    },
                    "attack": {
                        "blend_transition": 0.12,
                        "animations": ["move", "attack"],
                        "transitions": [{"move": "query.all_animations_finished"}]
                    }
                }
            },
            "controller.animation.ngtimpact.angel_loop": {
                "initial_state": "active",
                "states": {
                    "active": {"blend_transition": 0.20, "animations": ["move"]}
                }
            },
            "controller.animation.ngtimpact.npc": {
                "initial_state": "idle",
                "states": {
                    "idle": {
                        "blend_transition": 0.22,
                        "animations": ["idle", "look"],
                        "transitions": [{"walk": "query.ground_speed > 0.10"}]
                    },
                    "walk": {
                        "blend_transition": 0.20,
                        "animations": ["walk", "look"],
                        "transitions": [{"idle": "query.ground_speed < 0.05"}]
                    }
                }
            },
            "controller.animation.ngtimpact.special": {
                "initial_state": "active",
                "states": {
                    "active": {"blend_transition": 0.20, "animations": ["active"]}
                }
            }
        }
    }


# ===========================================================================
# 6. MAIN BUILDER & 3D CONTACT-SHEET PREVIEW GENERATOR
# ===========================================================================

def main():
    previews = []

    # --- 1. ALL 4 ARTICULATED EVAs (Studio Gainax/Rebuild authentic anime palettes + 3D Umbilical Cables & Wings!) ---
    evas_cfg = [
        ("eva_unit_00", "#1A64D8", "#EEF3FA", "#00C8FF", "#0D2446", "#FFAA22", "eva00", "num_00", False, False, True),
        ("eva_unit_01", "#4D2488", "#161B2A", "#48FF28", "#0B0E18", "#FFE94A", "eva01", "num_01", False, False, True),
        ("eva_unit_02", "#CC1A20", "#F06418", "#FFD028", "#240A0E", "#36FF64", "eva02", "num_02", False, False, True),
        ("mp_eva_s2",   "#F4F2EE", "#D8D3CC", "#CC0E1C", "#2A181E", "#FF1828", "mp",    None,     True,  True,  False),
    ]
    for cfg in evas_cfg:
        uid = cfg[0]
        geo, tex = build_eva_unit(*cfg)
        save_entity_asset(uid, geo, tex)
        if uid in ("eva_unit_00", "eva_unit_01", "eva_unit_02"):
            generate_battle_wear_textures(tex, uid)
        previews.append((uid, geo, tex))

    # --- 1B. ENTRY PLUG 180/360-DEGREE GLASS VISOR HUD PNGs ---
    generate_entry_plug_hud_textures()

    # --- 2. ALL 10 INDIVIDUALLY SCULPTED ANGELS ---
    angel_builders = [
        ("angel_sachiel", build_angel_sachiel),
        ("angel_shamshel", build_angel_shamshel),
        ("angel_ramiel", build_angel_ramiel),
        ("angel_gaghiel", build_angel_gaghiel),
        ("angel_israfel", build_angel_israfel),
        ("angel_sandalphon", build_angel_sandalphon),
        ("angel_matarael", build_angel_matarael),
        ("angel_sahaquiel", build_angel_sahaquiel),
        ("angel_bardiel_rogue", build_angel_bardiel),
    ]
    for aid, fn in angel_builders:
        geo, tex = fn()
        save_entity_asset(aid, geo, tex)
        previews.append((aid, geo, tex))

    # Angel #10: MP-EVA S2 Assault Squadron (full winged MP-EVA holding Replica Spear!)
    mp10_geo, mp10_tex = build_eva_unit(
        "angel_mp_eva_s2_assault",
        "#F4F6FA", "#D6DCE6", "#CC1122", "#3A3E4A", "#FF1A2A",
        head_style="mp", numeral=None, winged=True, replica_spear=True, with_cable=False, scale=1.65
    )
    save_entity_asset("angel_mp_eva_s2_assault", mp10_geo, mp10_tex)
    previews.append(("angel_mp_eva_s2_assault", mp10_geo, mp10_tex))

    # --- 3. ALL 6 ANIME-STYLE 64x64 PLAYER-MODEL NPCs ---
    npc_geo = make_player_npc_geo("geometry.ngtimpact.nerv_npc")
    write_json(BRP / "models/entity/nerv_npc.geo.json", npc_geo)
    write_json(JRES / "geo/nerv_npc.geo.json", npc_geo)

    npcs_cfg = [
        # id, skin, hair, eye, shirt, jacket, pants, shoe, accent, long_hair, glasses, lab_coat
        ("npc_misato",  "#F8D9C4", "#3B2868", "#5A3878", "#20222E", "#C82230", "#1E2232", "#1A1822", "#F0C84B", True,  False, False),
        ("npc_ritsuko", "#F9DEC8", "#E6C868", "#4A5A50", "#1E222C", "#F2F4F8", "#2A303E", "#1C1E24", "#00A896", False, False, True),
        ("npc_kaworu",  "#F7E2D4", "#B8C4D4", "#D82238", "#F4F6FA", "#E4E8F0", "#38404E", "#1F222A", "#222632", False, False, False),
        ("npc_maya",    "#F8D9C4", "#6B442A", "#4A3222", "#E8E2D4", "#5A6B52", "#343E32", "#242220", "#E8B838", False, False, False),
        ("npc_makoto",  "#F4D2BA", "#4A3020", "#2A3444", "#EAE4D6", "#5E6D54", "#323B30", "#202022", "#1E78D8", False, True,  False),
        ("npc_shigeru", "#F0CCB2", "#222A44", "#2E3854", "#222634", "#4E5B4C", "#2B322C", "#1C1E22", "#00BFFF", True,  False, False),
        # Iconic Main Anime Cast (Commander Gendo Ikari, Rei Ayanami, Asuka Langley Soryu!)
        ("npc_gendo",   "#EAC6AC", "#2A1F1C", "#3A2A20", "#1C2434", "#182030", "#151B28", "#121216", "#F29C28", False, True,  False),
        ("npc_rei",     "#FCEAE2", "#9CC8F8", "#DC2238", "#F4F7FC", "#E6ECF8", "#F0F4FA", "#1C2434", "#00C8FF", False, False, False),
        ("npc_asuka",   "#FCE0CE", "#D85820", "#2A78D8", "#D21E28", "#C41824", "#B81420", "#281014", "#44E858", True,  False, False),
    ]
    for nid, *skin_args in npcs_cfg:
        skin = paint_anime_player_skin(*skin_args)
        (BRP / "textures/entity").mkdir(parents=True, exist_ok=True)
        (JRES / "textures/entity").mkdir(parents=True, exist_ok=True)
        skin.save(BRP / f"textures/entity/{nid}.png")
        skin.save(JRES / f"textures/entity/{nid}.png")
        previews.append((nid, npc_geo, skin))

    # --- 3b. WEARABLE 3D PLUGSUITS FOR ALL 3 CHILDREN (SHINJI 01 / REI 00 / ASUKA 02) + SDAT + GENDO LETTER ---
    armor_dir = BRP / "textures/models/armor"
    armor_dir.mkdir(parents=True, exist_ok=True)
    for suit_file, base_col, navy_col, accent_col, glow_col in [
        ("plugsuit_shinji_1.png", (240, 245, 255, 255), (26, 42, 92, 255),  (26, 118, 224, 255), (255, 140, 28, 255)),
        ("plugsuit_rei_1.png",    (246, 250, 255, 255), (28, 34, 46, 255),  (212, 232, 252, 255),(0, 212, 255, 255)),
        ("plugsuit_asuka_1.png",  (214, 28, 38, 255),   (140, 14, 24, 255), (242, 118, 28, 255), (62, 238, 96, 255)),
        ("plugsuit_eva01_1.png",  (76, 36, 138, 255),   (20, 18, 34, 255),  (68, 255, 48, 255),  (255, 146, 28, 255)),
    ]:
        arm = Image.new("RGBA", (64, 32), (0, 0, 0, 0))
        ad = ImageDraw.Draw(arm, "RGBA")
        # Chestplate torso region (x=16..40, y=16..32) + arms (x=40..56, y=16..32)
        ad.rectangle([16, 16, 39, 31], fill=base_col)
        ad.rectangle([20, 20, 27, 31], fill=navy_col)  # Front chest panel
        ad.rectangle([21, 21, 26, 24], fill=accent_col)
        ad.rectangle([22, 22, 25, 23], fill=glow_col)  # Iconic chest sync monitor
        ad.rectangle([20, 29, 27, 31], fill=accent_col)  # Waist harness belt
        ad.rectangle([32, 20, 39, 31], fill=navy_col)  # Back dorsal spine panel
        ad.line([(35, 20), (35, 31)], fill=glow_col, width=2)
        ad.rectangle([40, 16, 55, 31], fill=navy_col)  # Sleeves
        ad.rectangle([40, 20, 55, 23], fill=base_col)  # Shoulder caps
        ad.rectangle([40, 29, 55, 30], fill=glow_col)  # Wrist gauges
        arm.save(armor_dir / suit_file)

    att_dir = BRP / "attachables"
    att_dir.mkdir(parents=True, exist_ok=True)
    for item_id, tex_stem in [
        ("plugsuit_standard", "plugsuit_shinji_1"),
        ("plugsuit_rei", "plugsuit_rei_1"),
        ("plugsuit_asuka", "plugsuit_asuka_1"),
        ("plugsuit_eva01", "plugsuit_eva01_1"),
    ]:
        write_json(att_dir / f"{item_id}.json", {
            "format_version": "1.10.0",
            "minecraft:attachable": {
                "description": {
                    "identifier": f"ngtimpact:{item_id}",
                    "materials": {"default": "armor", "enchanted": "armor_enchanted"},
                    "textures": {
                        "default": f"textures/models/armor/{tex_stem}",
                        "enchanted": "textures/misc/enchanted_item_glint"
                    },
                    "geometry": {"default": "geometry.humanoid.armor.chestplate"},
                    "scripts": {"parent_setup": "variable.chest_layer_visible = 0.0;"},
                    "render_controllers": ["controller.render.armor"]
                }
            }
        })

    # Crisp 32x32 Anime Pixel-Art Icons for Shinji's SDAT Player, Gendo's Letter & ALL 3 Children's Plugsuits!
    for icon_root in (BRP / "textures/items", JRES / "textures/item"):
        icon_root.mkdir(parents=True, exist_ok=True)
        # 1. Shinji's SDAT Cassette Player (Track 25/26)
        sd = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        sdd = ImageDraw.Draw(sd, "RGBA")
        # Orange retro headphones cord arc
        sdd.arc([4, 2, 24, 18], start=180, end=350, fill=(240, 130, 30, 255), width=2)
        sdd.rectangle([3, 8, 6, 13], fill=(40, 44, 52, 255), outline=(240, 130, 30, 255))
        # Metallic Sony SDAT body
        sdd.rectangle([7, 10, 25, 29], fill=(54, 62, 74, 255), outline=(18, 22, 30, 255))
        sdd.rectangle([9, 12, 23, 18], fill=(22, 46, 54, 255), outline=(140, 156, 174, 255))  # LCD window
        _draw_pixel_text(sd, 11, 13, "25", (88, 248, 200, 255), scale=1)
        sdd.rectangle([9, 20, 23, 27], fill=(168, 178, 192, 255), outline=(32, 38, 46, 255))  # Cassette door
        sdd.rectangle([12, 22, 15, 25], fill=(28, 32, 40, 255))
        sdd.rectangle([17, 22, 20, 25], fill=(28, 32, 40, 255))
        sd.save(icon_root / "sdat_player.png")

        # 2. Gendo's Summons Letter ("COME" with Crimson NERV Seal)
        gl = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        gld = ImageDraw.Draw(gl, "RGBA")
        gld.rectangle([3, 7, 28, 25], fill=(242, 232, 206, 255), outline=(112, 92, 68, 255))
        gld.line([(4, 8), (16, 17), (27, 8)], fill=(156, 132, 98, 255), width=2)
        gld.ellipse([12, 13, 20, 21], fill=(186, 18, 34, 255), outline=(92, 8, 18, 255))  # Crimson NERV wax seal
        gld.point((15, 16), fill=(255, 190, 120, 255))
        gl.save(icon_root / "gendo_letter.png")

        # 3. All 3 Children's Plugsuit Icons (Shinji 01 / Rei 00 / Asuka 02)
        for p_fname, body_c, sleeve_c, chest_c, gauge_c in [
            ("plugsuit_standard.png", (238, 244, 255, 255), (28, 46, 102, 255),  (26, 118, 224, 255), (255, 140, 28, 255)),
            ("plugsuit_rei.png",      (246, 250, 255, 255), (34, 40, 54, 255),   (206, 228, 248, 255),(0, 212, 255, 255)),
            ("plugsuit_asuka.png",    (216, 28, 40, 255),   (150, 16, 26, 255),  (242, 118, 28, 255), (62, 238, 96, 255)),
        ]:
            ps_ic = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
            psd = ImageDraw.Draw(ps_ic, "RGBA")
            psd.rectangle([9, 4, 22, 28], fill=body_c, outline=(22, 28, 44, 255))
            psd.rectangle([4, 6, 9, 20], fill=sleeve_c, outline=(18, 22, 36, 255))
            psd.rectangle([22, 6, 27, 20], fill=sleeve_c, outline=(18, 22, 36, 255))
            psd.rectangle([11, 8, 20, 15], fill=chest_c)
            psd.rectangle([13, 10, 18, 12], fill=gauge_c)
            psd.rectangle([4, 17, 9, 19], fill=gauge_c)
            psd.rectangle([22, 17, 27, 19], fill=gauge_c)
            ps_ic.save(icon_root / p_fname)

    # --- 4. UPGRADED 3D SPECIAL ENTITIES ---
    for sid, fn in [
        ("lilith", build_lilith),
        ("adam_egg", build_adam_egg),
        ("seele_helicopter", build_seele_helicopter),
        ("training_drone", build_training_drone),
    ]:
        geo, tex = fn()
        save_entity_asset(sid, geo, tex)
        previews.append((sid, geo, tex))

    # --- 5. 5 FULL 3D PIXELATED ATTACHABLE WEAPONS (Bedrock + Native Java 3D Item Models!) ---
    weapons = build_3d_weapons()
    for wid, (wgeo, wtex) in weapons.items():
        save_entity_asset(f"weapon_{wid}", wgeo, wtex)
        previews.append((f"weapon_{wid}", wgeo, wtex))
    write_bedrock_attachables(list(weapons.keys()))
    write_java_3d_item_models(weapons)

    # --- 6. FULL MULTI-STATE ANIMATIONS & ANIMATION CONTROLLERS ---
    anims = build_all_animations()
    write_json(BRP / "animations/ngtimpact.animation.json", anims)
    write_json(JRES / "animations/ngtimpact.animation.json", anims)

    ctrls = build_all_animation_controllers()
    write_json(BRP / "animation_controllers/ngtimpact.animation_controllers.json", ctrls)

    # --- 7. RENDER 3D ISOMETRIC QA CONTACT SHEETS TO /tmp/ (OUTSIDE REPO) ---
    cols = 4
    tile = 220
    sheets = [
        ("/tmp/preview_evas_specials.png", previews[:4] + previews[20:24]),
        ("/tmp/preview_angels.png", previews[4:14]),
        ("/tmp/preview_npcs_weapons.png", previews[14:20] + previews[24:]),
    ]
    for out_path, items in sheets:
        rows = math.ceil(len(items) / cols)
        sheet = Image.new("RGBA", (cols * tile, rows * tile), (10, 14, 24, 255))
        for idx, (lbl, g, t) in enumerate(items):
            r, c = divmod(idx, cols)
            yaw = -34.0 if not lbl.startswith("npc_") else -22.0
            pitch = 16.0 if not lbl.startswith("sahaquiel") else 32.0
            card = render_model_preview(g, t, size=(tile, tile), yaw_deg=yaw, pitch_deg=pitch, label=lbl)
            sheet.paste(card, (c * tile, r * tile))
        sheet.save(out_path)

    print(f"Generated {len(previews)} sculpted 3D voxel models + Box-UV textures + 64x64 anime NPC skins + 5 3D attachable weapons + {len(anims['animations'])} animations!")


if __name__ == "__main__":
    main()
