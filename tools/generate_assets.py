#!/usr/bin/env python3
"""
Procedural Asset Generator for Neon Genesis: Third Impact (v2.7.0)
Generates 100% original textures (PNG), shared Bedrock/GeckoLib 3D models (.geo.json),
Molang animations (.animation.json), and OGG Vorbis music/SFX/pre-baked variants
from the single source of truth in spec/.
"""

import json
import math
import os
import random
import shutil
from pathlib import Path

import numpy as np
import soundfile as sf
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SPEC_DIR = ROOT / "spec"
BEDROCK_RP = ROOT / "bedrock" / "resource_pack"
BEDROCK_BP = ROOT / "bedrock" / "behavior_pack"
JAVA_ASSETS = ROOT / "java" / "common" / "src" / "main" / "resources" / "assets" / "ngtimpact"


def load_spec(name: str):
    with open(SPEC_DIR / name, "r", encoding="utf-8") as f:
        return json.load(f)


def hex_to_rgba(h: str, alpha: int = 255):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


def shade(rgba, factor: float):
    r, g, b, a = rgba
    return (
        max(0, min(255, int(r * factor))),
        max(0, min(255, int(g * factor))),
        max(0, min(255, int(b * factor))),
        a,
    )


def ensure_dir(p: Path):
    p.mkdir(parents=True, exist_ok=True)


# ---------------------------------------------------------------------------
# 1. PROCEDURAL TEXTURES (16x16 blocks/items, 64x64 entities, 128x128 UI/icon)
# ---------------------------------------------------------------------------

def make_block_texture(path: Path, primary: str, accent: str, style: str = "panel", seed: int = 0):
    rng = random.Random(seed)
    img = Image.new("RGBA", (16, 16), hex_to_rgba(primary))
    px = img.load()
    c_main = hex_to_rgba(primary)
    c_acc = hex_to_rgba(accent)

    for y in range(16):
        for x in range(16):
            jitter = rng.uniform(0.9, 1.1)
            px[x, y] = shade(c_main, jitter)

    if style == "ore":
        for _ in range(14):
            x, y = rng.randint(2, 13), rng.randint(2, 13)
            px[x, y] = c_acc
            if rng.random() > 0.45 and x + 1 < 15:
                px[x + 1, y] = shade(c_acc, 0.85)
    elif style == "machine":
        for i in range(16):
            px[i, 0] = px[i, 15] = px[0, i] = px[15, i] = shade(c_main, 0.55)
        for y in range(4, 12):
            for x in range(3, 13):
                px[x, y] = shade(c_acc, 0.35 if (x + y) % 2 == 0 else 0.95)
        px[5, 6] = px[6, 6] = px[9, 6] = px[10, 6] = (240, 240, 240, 255)
    elif style == "fluid":
        img = Image.new("RGBA", (16, 16), hex_to_rgba(primary, 195))
        px = img.load()
        for y in range(16):
            for x in range(16):
                wave = 0.85 + 0.15 * math.sin((x + y) * 0.6)
                px[x, y] = shade(hex_to_rgba(primary, 190), wave)
    else:  # panel / structural
        for i in range(16):
            px[i, 0] = px[0, i] = shade(c_main, 1.2)
            px[i, 15] = px[15, i] = shade(c_main, 0.65)
        for x in range(2, 14):
            px[x, 7] = shade(c_acc, 0.9)
        px[2, 2] = px[13, 2] = px[2, 13] = px[13, 13] = c_acc

    ensure_dir(path.parent)
    img.save(path)


def make_item_texture(path: Path, color: str, shape: str = "module", seed: int = 0):
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    c = hex_to_rgba(color)
    c_hi = shade(c, 1.25)
    c_lo = shade(c, 0.6)

    if shape == "blade":
        draw.line([(3, 13), (13, 3)], fill=c_hi, width=2)
        draw.line([(4, 13), (13, 4)], fill=c, width=1)
        draw.rectangle([2, 11, 5, 14], fill=(40, 46, 56, 255))
    elif shape == "rifle":
        draw.rectangle([2, 6, 14, 9], fill=c)
        draw.rectangle([3, 9, 6, 13], fill=c_lo)
        draw.line([(5, 5), (13, 5)], fill=c_hi, width=1)
    elif shape == "spear":
        draw.line([(2, 14), (11, 5)], fill=c, width=2)
        draw.line([(10, 4), (14, 1)], fill=c_hi, width=1)
        draw.line([(12, 6), (15, 2)], fill=c_hi, width=1)
    elif shape == "vial":
        draw.rectangle([5, 3, 10, 13], fill=c, outline=(220, 240, 255, 255))
        draw.rectangle([6, 1, 9, 3], fill=(150, 170, 190, 255))
    elif shape == "card":
        draw.rectangle([2, 4, 13, 12], fill=c, outline=(240, 240, 240, 255))
        draw.rectangle([4, 6, 11, 8], fill=c_hi)
        draw.rectangle([4, 10, 8, 11], fill=(255, 215, 0, 255))
    elif shape == "suit":
        draw.rectangle([5, 2, 10, 13], fill=c, outline=c_hi)
        draw.rectangle([3, 4, 5, 10], fill=c_lo)
        draw.rectangle([10, 4, 12, 10], fill=c_lo)
        draw.point([(7, 5), (8, 5)], fill=(255, 215, 0, 255))
    else:
        draw.polygon([(8, 2), (14, 8), (8, 14), (2, 8)], fill=c, outline=c_hi)
        draw.rectangle([6, 6, 9, 9], fill=c_lo)

    ensure_dir(path.parent)
    img.save(path)


def make_entity_texture(path: Path, primary: str, secondary: str, accent: str, core: str = "#FF1A1A"):
    img = Image.new("RGBA", (64, 64), hex_to_rgba(primary))
    draw = ImageDraw.Draw(img)
    c1 = hex_to_rgba(primary)
    c2 = hex_to_rgba(secondary)
    c3 = hex_to_rgba(accent)
    cc = hex_to_rgba(core)

    # Armor plates & tactical stripes
    draw.rectangle([0, 0, 63, 20], fill=c1)
    draw.rectangle([0, 21, 63, 42], fill=shade(c1, 0.85))
    draw.rectangle([0, 43, 63, 63], fill=c2)
    for x in range(0, 64, 8):
        draw.line([(x, 0), (x, 63)], fill=shade(c1, 0.55), width=1)
    draw.rectangle([8, 8, 22, 14], fill=c3)
    draw.rectangle([40, 8, 54, 14], fill=c3)
    # Glowing core / eyes region
    draw.ellipse([24, 24, 40, 40], fill=cc, outline=(255, 215, 0, 255))
    draw.rectangle([4, 48, 60, 52], fill=c3)

    ensure_dir(path.parent)
    img.save(path)


def make_pack_icon(path: Path):
    img = Image.new("RGBA", (128, 128), (10, 10, 14, 255))
    draw = ImageDraw.Draw(img)
    # Crimson-Blue gradient horizon + AT Field amber hexagon
    for y in range(128):
        if y < 64:
            r = int(139 * (1 - y / 64) + 10 * (y / 64))
            g = int(12 * (1 - y / 64) + 77 * (y / 64))
            b = int(20 * (1 - y / 64) + 140 * (y / 64))
        else:
            r, g, b = 10, 18, 32
        draw.line([(0, y), (127, y)], fill=(r, g, b, 255))
    cx, cy, rad = 64, 64, 42
    pts = [(cx + rad * math.cos(math.radians(60 * i - 30)), cy + rad * math.sin(math.radians(60 * i - 30))) for i in range(6)]
    draw.polygon(pts, outline=(255, 215, 0, 255), fill=(10, 77, 140, 140))
    rad2 = 24
    pts2 = [(cx + rad2 * math.cos(math.radians(60 * i - 30)), cy + rad2 * math.sin(math.radians(60 * i - 30))) for i in range(6)]
    draw.polygon(pts2, outline=(0, 191, 255, 255), fill=(139, 0, 0, 210))
    draw.ellipse([54, 54, 74, 74], fill=(255, 26, 26, 255), outline=(240, 240, 240, 255))
    ensure_dir(path.parent)
    img.save(path)


def make_trauma_overlay(path: Path, tier: int):
    img = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    rng = random.Random(1000 + tier * 77)
    cracks = tier * 4
    for _ in range(cracks):
        edge = rng.choice(["tl", "tr", "bl", "br"])
        x = 0 if "l" in edge else 127
        y = 0 if "t" in edge else 127
        for _step in range(tier + 2):
            nx = max(0, min(127, x + rng.randint(-26, 26)))
            ny = max(0, min(127, y + rng.randint(-26, 26)))
            draw.line([(x, y), (nx, ny)], fill=(240, 240, 255, 110 + tier * 25), width=1)
            x, y = nx, ny
    ensure_dir(path.parent)
    img.save(path)


def make_cockpit_frame(path: Path, primary: str, accent: str):
    img = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    c1 = hex_to_rgba(primary, 185)
    c2 = hex_to_rgba(accent, 230)
    draw.rectangle([0, 0, 127, 10], fill=c1)
    draw.rectangle([0, 117, 127, 127], fill=c1)
    draw.rectangle([0, 0, 8, 127], fill=c1)
    draw.rectangle([119, 0, 127, 127], fill=c1)
    draw.rectangle([9, 11, 118, 116], outline=c2, width=1)
    # Tactical targeting brackets
    for x0, y0, dx, dy in [(16, 18, 10, 10), (111, 18, -10, 10), (16, 109, 10, -10), (111, 109, -10, -10)]:
        draw.line([(x0, y0), (x0 + dx, y0)], fill=c2, width=2)
        draw.line([(x0, y0), (x0, y0 + dy)], fill=c2, width=2)
    ensure_dir(path.parent)
    img.save(path)


# ---------------------------------------------------------------------------
# 2. SHARED BEDROCK / GECKOLIB 3D MODELS (.geo.json) & ANIMATIONS
# ---------------------------------------------------------------------------

def make_eva_geo(identifier: str, scale_factor: float = 1.0, winged: bool = False):
    s = scale_factor
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {"name": "pelvis", "parent": "root", "pivot": [0, 24 * s, 0], "cubes": [{"origin": [-6 * s, 20 * s, -4 * s], "size": [12 * s, 7 * s, 8 * s], "uv": [0, 18]}]},
        {"name": "torso", "parent": "pelvis", "pivot": [0, 27 * s, 0], "cubes": [
            {"origin": [-8 * s, 27 * s, -5 * s], "size": [16 * s, 18 * s, 10 * s], "uv": [0, 0]},
            {"origin": [-4 * s, 32 * s, -6 * s], "size": [8 * s, 8 * s, 2 * s], "uv": [24, 24]}
        ]},
        {"name": "shoulder_pylon_l", "parent": "torso", "pivot": [10 * s, 44 * s, 0], "cubes": [{"origin": [8 * s, 40 * s, -4 * s], "size": [4 * s, 14 * s, 8 * s], "uv": [40, 0]}]},
        {"name": "shoulder_pylon_r", "parent": "torso", "pivot": [-10 * s, 44 * s, 0], "cubes": [{"origin": [-12 * s, 40 * s, -4 * s], "size": [4 * s, 14 * s, 8 * s], "uv": [40, 0]}]},
        {"name": "head_cockpit", "parent": "torso", "pivot": [0, 45 * s, 0], "cubes": [{"origin": [-4.5 * s, 45 * s, -5.5 * s], "size": [9 * s, 10 * s, 11 * s], "uv": [0, 34]}]},
        {"name": "jaw", "parent": "head_cockpit", "pivot": [0, 46 * s, -2 * s], "cubes": [{"origin": [-3.5 * s, 44 * s, -5.5 * s], "size": [7 * s, 3 * s, 7 * s], "uv": [36, 36]}]},
        {"name": "arm_l", "parent": "torso", "pivot": [11 * s, 42 * s, 0], "cubes": [{"origin": [9 * s, 20 * s, -3 * s], "size": [5 * s, 22 * s, 6 * s], "uv": [42, 22]}]},
        {"name": "arm_r", "parent": "torso", "pivot": [-11 * s, 42 * s, 0], "cubes": [{"origin": [-14 * s, 20 * s, -3 * s], "size": [5 * s, 22 * s, 6 * s], "uv": [42, 22]}]},
        {"name": "leg_l", "parent": "pelvis", "pivot": [4 * s, 20 * s, 0], "cubes": [{"origin": [1.5 * s, 0, -3.5 * s], "size": [5 * s, 20 * s, 7 * s], "uv": [18, 42]}]},
        {"name": "leg_r", "parent": "pelvis", "pivot": [-4 * s, 20 * s, 0], "cubes": [{"origin": [-6.5 * s, 0, -3.5 * s], "size": [5 * s, 20 * s, 7 * s], "uv": [18, 42]}]},
        {"name": "umbilical_socket", "parent": "torso", "pivot": [0, 38 * s, 6 * s], "cubes": [{"origin": [-2.5 * s, 35 * s, 5 * s], "size": [5 * s, 6 * s, 3 * s], "uv": [0, 52]}]}
    ]
    if winged:
        bones.extend([
            {"name": "wing_l", "parent": "torso", "pivot": [6 * s, 40 * s, 5 * s], "cubes": [{"origin": [6 * s, 34 * s, 5 * s], "size": [26 * s, 10 * s, 2 * s], "uv": [0, 48]}]},
            {"name": "wing_r", "parent": "torso", "pivot": [-6 * s, 40 * s, 5 * s], "cubes": [{"origin": [-32 * s, 34 * s, 5 * s], "size": [26 * s, 10 * s, 2 * s], "uv": [0, 48]}]}
        ])
    return {
        "format_version": "1.12.0",
        "minecraft:geometry": [
            {
                "description": {
                    "identifier": identifier,
                    "texture_width": 64,
                    "texture_height": 64,
                    "visible_bounds_width": 16,
                    "visible_bounds_height": 18,
                    "visible_bounds_offset": [0, 9, 0]
                },
                "bones": bones
            }
        ]
    }


def make_angel_geo(angel_id: str, identifier: str):
    if angel_id == "ramiel":
        bones = [
            {"name": "root", "pivot": [0, 32, 0]},
            {"name": "octahedron_upper", "parent": "root", "pivot": [0, 32, 0], "rotation": [45, 45, 0], "cubes": [{"origin": [-16, 16, -16], "size": [32, 32, 32], "uv": [0, 0]}]},
            {"name": "core", "parent": "root", "pivot": [0, 32, 0], "cubes": [{"origin": [-6, 26, -6], "size": [12, 12, 12], "uv": [24, 24]}]}
        ]
    elif angel_id == "gaghiel":
        bones = [
            {"name": "root", "pivot": [0, 12, 0]},
            {"name": "body", "parent": "root", "pivot": [0, 12, 0], "cubes": [{"origin": [-10, 6, -26], "size": [20, 14, 52], "uv": [0, 0]}]},
            {"name": "jaw", "parent": "body", "pivot": [0, 10, -26], "cubes": [{"origin": [-9, 4, -40], "size": [18, 6, 16], "uv": [0, 26]}]},
            {"name": "tail", "parent": "body", "pivot": [0, 12, 26], "cubes": [{"origin": [-4, 8, 26], "size": [8, 12, 24], "uv": [24, 32]}]}
        ]
    elif angel_id == "matarael":
        bones = [
            {"name": "root", "pivot": [0, 24, 0]},
            {"name": "body", "parent": "root", "pivot": [0, 24, 0], "cubes": [{"origin": [-12, 20, -12], "size": [24, 14, 24], "uv": [0, 0]}]},
            {"name": "leg_fl", "parent": "body", "pivot": [10, 22, -10], "cubes": [{"origin": [10, 0, -12], "size": [4, 24, 4], "uv": [40, 20]}]},
            {"name": "leg_fr", "parent": "body", "pivot": [-10, 22, -10], "cubes": [{"origin": [-14, 0, -12], "size": [4, 24, 4], "uv": [40, 20]}]},
            {"name": "leg_bl", "parent": "body", "pivot": [10, 22, 10], "cubes": [{"origin": [10, 0, 8], "size": [4, 24, 4], "uv": [40, 20]}]},
            {"name": "leg_br", "parent": "body", "pivot": [-10, 22, 10], "cubes": [{"origin": [-14, 0, 8], "size": [4, 24, 4], "uv": [40, 20]}]}
        ]
    elif angel_id == "sahaquiel":
        bones = [
            {"name": "root", "pivot": [0, 36, 0]},
            {"name": "orbital_disc", "parent": "root", "pivot": [0, 36, 0], "cubes": [
                {"origin": [-36, 30, -18], "size": [72, 12, 36], "uv": [0, 0]},
                {"origin": [-12, 24, -12], "size": [24, 12, 24], "uv": [20, 24]}
            ]}
        ]
    elif angel_id == "shamshel":
        bones = [
            {"name": "root", "pivot": [0, 22, 0]},
            {"name": "torso", "parent": "root", "pivot": [0, 22, 0], "cubes": [{"origin": [-7, 10, -7], "size": [14, 34, 14], "uv": [0, 0]}]},
            {"name": "whip_l", "parent": "torso", "pivot": [7, 26, 0], "cubes": [{"origin": [7, 24, -18], "size": [3, 3, 22], "uv": [24, 40]}]},
            {"name": "whip_r", "parent": "torso", "pivot": [-7, 26, 0], "cubes": [{"origin": [-10, 24, -18], "size": [3, 3, 22], "uv": [24, 40]}]}
        ]
    elif angel_id == "sandalphon":
        bones = [
            {"name": "root", "pivot": [0, 14, 0]},
            {"name": "larva_body", "parent": "root", "pivot": [0, 14, 0], "cubes": [{"origin": [-9, 4, -14], "size": [18, 16, 28], "uv": [0, 0]}]},
            {"name": "crest", "parent": "larva_body", "pivot": [0, 20, 0], "cubes": [{"origin": [-3, 20, -10], "size": [6, 8, 20], "uv": [18, 34]}]}
        ]
    elif angel_id == "mp_eva_s2_assault":
        return make_eva_geo(identifier, scale_factor=1.6, winged=True)
    else:
        return make_eva_geo(identifier, scale_factor=1.55, winged=False)

    return {
        "format_version": "1.12.0",
        "minecraft:geometry": [
            {
                "description": {
                    "identifier": identifier,
                    "texture_width": 64,
                    "texture_height": 64,
                    "visible_bounds_width": 18,
                    "visible_bounds_height": 18,
                    "visible_bounds_offset": [0, 8, 0]
                },
                "bones": bones
            }
        ]
    }


def make_simple_entity_geo(identifier: str, kind: str):
    if kind == "helicopter":
        bones = [
            {"name": "root", "pivot": [0, 12, 0]},
            {"name": "fuselage", "parent": "root", "pivot": [0, 12, 0], "cubes": [
                {"origin": [-12, 6, -24], "size": [24, 16, 44], "uv": [0, 0]},
                {"origin": [-4, 12, 20], "size": [8, 8, 28], "uv": [0, 24]}
            ]},
            {"name": "main_rotor", "parent": "fuselage", "pivot": [0, 24, 0], "cubes": [
                {"origin": [-36, 24, -2], "size": [72, 2, 4], "uv": [0, 48]},
                {"origin": [-2, 24, -36], "size": [4, 2, 72], "uv": [0, 48]}
            ]}
        ]
    elif kind == "lilith":
        bones = [
            {"name": "root", "pivot": [0, 0, 0]},
            {"name": "cross", "parent": "root", "pivot": [0, 32, 0], "cubes": [
                {"origin": [-4, 0, 4], "size": [8, 72, 6], "uv": [0, 0]},
                {"origin": [-32, 48, 4], "size": [64, 8, 6], "uv": [0, 20]}
            ]},
            {"name": "figure", "parent": "root", "pivot": [0, 36, 0], "cubes": [
                {"origin": [-8, 18, -4], "size": [16, 36, 8], "uv": [0, 34]},
                {"origin": [-6, 54, -5], "size": [12, 12, 10], "uv": [24, 34]}
            ]}
        ]
    elif kind == "egg":
        bones = [
            {"name": "root", "pivot": [0, 16, 0]},
            {"name": "adam_egg", "parent": "root", "pivot": [0, 16, 0], "cubes": [
                {"origin": [-10, 4, -10], "size": [20, 28, 20], "uv": [0, 0]},
                {"origin": [-7, 0, -7], "size": [14, 36, 14], "uv": [18, 22]}
            ]}
        ]
    else:  # humanoid NPC or drone
        bones = [
            {"name": "root", "pivot": [0, 0, 0]},
            {"name": "body", "parent": "root", "pivot": [0, 12, 0], "cubes": [{"origin": [-4, 12, -2], "size": [8, 12, 4], "uv": [16, 16]}]},
            {"name": "head", "parent": "body", "pivot": [0, 24, 0], "cubes": [{"origin": [-4, 24, -4], "size": [8, 8, 8], "uv": [0, 0]}]},
            {"name": "arm_l", "parent": "body", "pivot": [5, 22, 0], "cubes": [{"origin": [4, 12, -2], "size": [4, 12, 4], "uv": [40, 16]}]},
            {"name": "arm_r", "parent": "body", "pivot": [-5, 22, 0], "cubes": [{"origin": [-8, 12, -2], "size": [4, 12, 4], "uv": [40, 16]}]},
            {"name": "leg_l", "parent": "root", "pivot": [2, 12, 0], "cubes": [{"origin": [0, 0, -2], "size": [4, 12, 4], "uv": [0, 16]}]},
            {"name": "leg_r", "parent": "root", "pivot": [-2, 12, 0], "cubes": [{"origin": [-4, 0, -2], "size": [4, 12, 4], "uv": [0, 16]}]}
        ]
    return {
        "format_version": "1.12.0",
        "minecraft:geometry": [{
            "description": {
                "identifier": identifier,
                "texture_width": 64,
                "texture_height": 64,
                "visible_bounds_width": 8,
                "visible_bounds_height": 8,
                "visible_bounds_offset": [0, 4, 0]
            },
            "bones": bones
        }]
    }


def make_shared_animations():
    return {
        "format_version": "1.10.0",
        "animations": {
            "animation.ngtimpact.eva.idle": {
                "loop": True,
                "bones": {
                    "torso": {"rotation": ["math.sin(query.anim_time * 90) * 1.5", 0, 0]},
                    "arm_l": {"rotation": ["math.sin(query.anim_time * 90) * 3", 0, 4]},
                    "arm_r": {"rotation": ["-math.sin(query.anim_time * 90) * 3", 0, -4]}
                }
            },
            "animation.ngtimpact.eva.walk": {
                "loop": True,
                "bones": {
                    "leg_l": {"rotation": ["math.sin(query.modified_distance_moved * 38.17) * 32", 0, 0]},
                    "leg_r": {"rotation": ["-math.sin(query.modified_distance_moved * 38.17) * 32", 0, 0]},
                    "arm_l": {"rotation": ["-math.sin(query.modified_distance_moved * 38.17) * 24", 0, 5]},
                    "arm_r": {"rotation": ["math.sin(query.modified_distance_moved * 38.17) * 24", 0, -5]}
                }
            },
            "animation.ngtimpact.eva.berserk": {
                "loop": True,
                "bones": {
                    "torso": {"rotation": [22, 0, "math.sin(query.anim_time * 360) * 4"]},
                    "jaw": {"rotation": [38, 0, 0]},
                    "arm_l": {"rotation": [-55, 0, 18]},
                    "arm_r": {"rotation": [-55, 0, -18]}
                }
            },
            "animation.ngtimpact.eva.ascend_suspended": {
                "loop": True,
                "bones": {
                    "root": {"position": [0, "math.sin(query.anim_time * 60) * 4 + 12", 0]},
                    "arm_l": {"rotation": [0, 0, 75]},
                    "arm_r": {"rotation": [0, 0, -75]},
                    "head_cockpit": {"rotation": [-20, 0, 0]}
                }
            },
            "animation.ngtimpact.angel.hover": {
                "loop": True,
                "bones": {
                    "root": {"position": [0, "math.sin(query.anim_time * 75) * 3", 0]},
                    "octahedron_upper": {"rotation": [0, "query.anim_time * 40", 0]}
                }
            },
            "animation.ngtimpact.helicopter.rotor": {
                "loop": True,
                "bones": {
                    "main_rotor": {"rotation": [0, "query.anim_time * 720", 0]}
                }
            }
        }
    }


# ---------------------------------------------------------------------------
# 3. ORIGINAL PROCEDURAL OGG VORBIS AUDIO (16 BGM + 30+ SFX + BAKED VARIANTS)
# ---------------------------------------------------------------------------

SR = 16000  # 16 kHz mono OGG Vorbis: crisp, tiny footprint, ideal for Aternos & low-end devices!


def save_ogg(path: Path, samples: np.ndarray):
    ensure_dir(path.parent)
    peak = float(np.max(np.abs(samples))) if len(samples) else 1.0
    if peak > 0.92:
        samples = samples * (0.88 / peak)
    sf.write(str(path), samples.astype(np.float32), SR, format="OGG", subtype="VORBIS")


def apply_lowpass(samples: np.ndarray, window: int = 9) -> np.ndarray:
    kernel = np.ones(window, dtype=np.float32) / float(window)
    return np.convolve(samples, kernel, mode="same")


def apply_radio_crackle(samples: np.ndarray, seed: int = 42) -> np.ndarray:
    rng = np.random.default_rng(seed)
    # Band-limited telephone/radio + bitcrush + start/end static pop
    lp = apply_lowpass(samples, 5)
    hp = lp - apply_lowpass(lp, 29)
    crushed = np.round(hp * 12.0) / 12.0
    noise = rng.normal(0.0, 0.035, len(crushed))
    out = crushed * 1.4 + noise
    pop = int(SR * 0.08)
    if len(out) > pop * 2:
        out[:pop] += rng.normal(0.0, 0.22, pop)
        out[-pop:] += rng.normal(0.0, 0.22, pop)
    return out


def synth_bgm(chord_freqs, tempo_sec: float, duration_sec: float, mood: str = "ambient", seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * duration_sec)
    t = np.linspace(0, duration_sec, n, endpoint=False)
    out = np.zeros(n, dtype=np.float32)

    seg_len = int(SR * tempo_sec)
    for idx, freqs in enumerate(chord_freqs):
        start = (idx * seg_len) % n
        end = min(n, start + seg_len)
        lt = np.linspace(0, (end - start) / SR, end - start, endpoint=False)
        env = np.sin(np.pi * np.clip(lt / max(0.01, (end - start) / SR), 0, 1)) ** 0.7
        chord = np.zeros(end - start, dtype=np.float32)
        for f in freqs:
            chord += 0.28 * np.sin(2 * np.pi * f * lt)
            if mood in ("combat", "tension", "seele", "berserk"):
                chord += 0.14 * np.sign(np.sin(2 * np.pi * f * lt))  # gritty brass/saw edge
            else:
                chord += 0.10 * np.sin(2 * np.pi * (f * 2.0) * lt) * np.exp(-lt * 1.8)
        out[start:end] += chord * env

    if mood == "heartbeat":
        for beat in np.arange(0.2, duration_sec, 0.95):
            for offset, amp in [(0.0, 0.75), (0.18, 0.48)]:
                b0 = int((beat + offset) * SR)
                blen = int(0.14 * SR)
                if b0 + blen < n:
                    bt = np.linspace(0, 0.14, blen)
                    out[b0:b0 + blen] += amp * np.sin(2 * np.pi * (52 - 18 * bt / 0.14) * bt) * np.exp(-bt * 18)
    elif mood == "berserk":
        out += 0.18 * rng.normal(0, 1, n) * (0.5 + 0.5 * np.sin(2 * np.pi * 3.5 * t))
    elif mood == "combat":
        # Driving orchestral percussion pulse
        for step in np.arange(0, duration_sec, 0.35):
            b0 = int(step * SR)
            blen = int(0.09 * SR)
            if b0 + blen < n:
                bt = np.linspace(0, 0.09, blen)
                out[b0:b0 + blen] += 0.45 * np.sin(2 * np.pi * 75 * np.exp(-bt * 15) * bt) * np.exp(-bt * 24)

    # Gentle fade in/out for seamless looping
    fade = min(int(SR * 0.4), n // 4)
    out[:fade] *= np.linspace(0, 1, fade)
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def synth_sfx(kind: str, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    if kind == "footstep":
        t = np.linspace(0, 0.55, int(SR * 0.55))
        return (0.8 * np.sin(2 * np.pi * (65 * np.exp(-t * 5)) * t) + 0.3 * rng.normal(0, 1, len(t))) * np.exp(-t * 6)
    if kind == "at_field":
        t = np.linspace(0, 1.2, int(SR * 1.2))
        return (0.45 * np.sin(2 * np.pi * 220 * t) + 0.35 * np.sin(2 * np.pi * 330 * t) + 0.2 * np.sin(2 * np.pi * 660 * t)) * np.sin(np.pi * t / 1.2)
    if kind == "klaxon":
        t = np.linspace(0, 1.4, int(SR * 1.4))
        freq = 540 + 210 * np.sin(2 * np.pi * 2.2 * t)
        return 0.5 * np.sign(np.sin(2 * np.pi * np.cumsum(freq) / SR)) * np.sin(np.pi * t / 1.4)
    if kind == "knife":
        t = np.linspace(0, 0.45, int(SR * 0.45))
        return (0.4 * np.sin(2 * np.pi * (900 + 1800 * t) * t) + 0.35 * rng.normal(0, 1, len(t))) * np.exp(-t * 7)
    if kind == "positron":
        t = np.linspace(0, 1.6, int(SR * 1.6))
        charge = np.sin(2 * np.pi * (180 + 1400 * (t ** 2)) * t) * (t < 0.9)
        blast = (0.7 * np.sin(2 * np.pi * 95 * t) + 0.5 * rng.normal(0, 1, len(t))) * np.exp(-np.maximum(0, t - 0.9) * 5) * (t >= 0.9)
        return 0.5 * charge + blast
    if kind == "core_shatter":
        t = np.linspace(0, 1.3, int(SR * 1.3))
        glass = sum(0.18 * np.sin(2 * np.pi * rng.uniform(1200, 3800) * t) for _ in range(6))
        boom = 0.65 * np.sin(2 * np.pi * 58 * t)
        return (glass + boom) * np.exp(-t * 3.2)
    if kind == "roar":
        t = np.linspace(0, 1.8, int(SR * 1.8))
        mod = 120 + 60 * np.sin(2 * np.pi * 11 * t)
        return (0.55 * np.sign(np.sin(2 * np.pi * np.cumsum(mod) / SR)) + 0.35 * rng.normal(0, 1, len(t))) * np.sin(np.pi * t / 1.8)
    if kind == "cable_snap":
        t = np.linspace(0, 0.5, int(SR * 0.5))
        return (0.6 * rng.normal(0, 1, len(t)) + 0.5 * np.sin(2 * np.pi * 420 * np.exp(-t * 10) * t)) * np.exp(-t * 9)
    if kind == "heartbeat_slow":
        return synth_bgm([[55]], 1.4, 2.8, mood="heartbeat", seed=seed)
    if kind == "heartbeat_fast":
        t = np.linspace(0, 2.0, int(SR * 2.0))
        out = np.zeros_like(t)
        for beat in np.arange(0.1, 2.0, 0.52):
            b0 = int(beat * SR)
            bl = int(0.11 * SR)
            if b0 + bl < len(out):
                bt = np.linspace(0, 0.11, bl)
                out[b0:b0 + bl] += 0.8 * np.sin(2 * np.pi * 62 * bt) * np.exp(-bt * 20)
        return out
    if kind == "magi_chime":
        t = np.linspace(0, 0.9, int(SR * 0.9))
        return (0.4 * np.sin(2 * np.pi * 523.25 * t) * (t < 0.3) + 0.4 * np.sin(2 * np.pi * 659.25 * t) * ((t >= 0.25) & (t < 0.6)) + 0.45 * np.sin(2 * np.pi * 783.99 * t) * (t >= 0.5)) * np.exp(-t * 1.5)
    if kind == "voice_cue":
        t = np.linspace(0, 0.85, int(SR * 0.85))
        base = 170 + (seed % 7) * 38
        return (0.42 * np.sin(2 * np.pi * base * t) + 0.24 * np.sin(2 * np.pi * base * 1.5 * t)) * np.sin(np.pi * t / 0.85)
    if kind == "angel_ambient":
        t = np.linspace(0, 2.2, int(SR * 2.2))
        base = 75 + (seed % 10) * 19
        return (0.4 * np.sin(2 * np.pi * base * t) + 0.25 * np.sin(2 * np.pi * (base * 1.414) * t) + 0.15 * np.sin(2 * np.pi * (base * 2.5) * t)) * np.sin(np.pi * t / 2.2)
    # Default mechanical / sci-fi pulse
    t = np.linspace(0, 0.7, int(SR * 0.7))
    return (0.45 * np.sin(2 * np.pi * (240 + (seed % 5) * 70) * t) + 0.2 * rng.normal(0, 1, len(t))) * np.exp(-t * 4)


def copy_to_java(src: Path, rel_subpath: str):
    dst = JAVA_ASSETS / rel_subpath
    ensure_dir(dst.parent)
    shutil.copy2(src, dst)


def main():
    materials = load_spec("materials.json")
    evas = load_spec("evas.json")
    angels = load_spec("angels.json")
    voices = load_spec("npcs_voices.json")

    print("[1/4] Generating PNG textures (shared Bedrock + Java)...")
    # Pack icons
    icon_rp = BEDROCK_RP / "pack_icon.png"
    make_pack_icon(icon_rp)
    ensure_dir(BEDROCK_BP)
    shutil.copy2(icon_rp, BEDROCK_BP / "pack_icon.png")
    copy_to_java(icon_rp, "icon.png")

    # Block textures
    for idx, ore in enumerate(materials["ores"]):
        p = BEDROCK_RP / "textures" / "blocks" / f"{ore['id']}.png"
        make_block_texture(p, ore["color_primary"], ore["color_accent"], style="ore", seed=idx + 10)
        copy_to_java(p, f"textures/block/{ore['id']}.png")

    for idx, m in enumerate(materials["machines"]):
        p = BEDROCK_RP / "textures" / "blocks" / f"{m['id']}.png"
        make_block_texture(p, m["color"], m["accent"], style="machine", seed=idx + 100)
        copy_to_java(p, f"textures/block/{m['id']}.png")

    for idx, b in enumerate(materials["structural_blocks"]):
        p = BEDROCK_RP / "textures" / "blocks" / f"{b['id']}.png"
        style = "fluid" if b.get("passable") else "panel"
        make_block_texture(p, b["color"], b["accent"], style=style, seed=idx + 200)
        copy_to_java(p, f"textures/block/{b['id']}.png")

    # Item textures
    for idx, it in enumerate(materials["unique_story_items"]):
        shape = "vial" if "vial" in it["id"] or "sample" in it["id"] else ("card" if "keycard" in it["id"] or "guide" in it["id"] or "document" in it["id"] else "module")
        p = BEDROCK_RP / "textures" / "items" / f"{it['id']}.png"
        make_item_texture(p, it["color"], shape=shape, seed=idx + 300)
        copy_to_java(p, f"textures/item/{it['id']}.png")

    for idx, it in enumerate(materials["crafted_materials"]):
        shape = "suit" if "plugsuit" in it["id"] else "module"
        p = BEDROCK_RP / "textures" / "items" / f"{it['id']}.png"
        make_item_texture(p, it["color"], shape=shape, seed=idx + 400)
        copy_to_java(p, f"textures/item/{it['id']}.png")

    for idx, w in enumerate(materials["weapons"]):
        shape = "spear" if "spear" in w["id"] else ("rifle" if "rifle" in w["id"] else "blade")
        p = BEDROCK_RP / "textures" / "items" / f"{w['id']}.png"
        make_item_texture(p, w["color"], shape=shape, seed=idx + 500)
        copy_to_java(p, f"textures/item/{w['id']}.png")

    # Bedrock EVA Hotbar Control Skill Items (no fake touch/controller remaps)
    control_items = [
        ("eva_ctrl_at_field", "#FFD700"),
        ("eva_ctrl_primary_strike", "#FF1A1A"),
        ("eva_ctrl_grapple", "#FF7518"),
        ("eva_ctrl_weapon_cycle", "#1E90FF"),
        ("eva_ctrl_positron_aim", "#00BFFF"),
        ("eva_ctrl_cable_toggle", "#2E8B57"),
        ("eva_ctrl_radio_panel", "#0A4D8C"),
        ("eva_ctrl_eject", "#8B0000"),
    ]
    for idx, (cid, col) in enumerate(control_items):
        p = BEDROCK_RP / "textures" / "items" / f"{cid}.png"
        make_item_texture(p, col, shape="card", seed=idx + 600)
        copy_to_java(p, f"textures/item/{cid}.png")

    # Entity textures
    for u in evas["units"]:
        p = BEDROCK_RP / "textures" / "entity" / f"{u['id']}.png"
        make_entity_texture(p, u["primary_color"], u["secondary_color"], u["accent_color"], "#FFD700")
        copy_to_java(p, f"textures/entity/{u['id']}.png")
    mp = evas["mp_eva_enemy_unit"]
    p_mp = BEDROCK_RP / "textures" / "entity" / "mp_eva_s2.png"
    make_entity_texture(p_mp, mp["primary_color"], mp["secondary_color"], mp["accent_color"], "#FF1A1A")
    copy_to_java(p_mp, "textures/entity/mp_eva_s2.png")

    for a in angels["angels"]:
        p = BEDROCK_RP / "textures" / "entity" / f"angel_{a['id']}.png"
        make_entity_texture(p, a["color_primary"], a["color_accent"], "#1E90FF", a["core_color"])
        copy_to_java(p, f"textures/entity/angel_{a['id']}.png")

    special_entities = [
        ("npc_misato", "#0A4D8C", "#FF1A1A", "#F0F0F0"),
        ("npc_ritsuko", "#F0F0F0", "#00BFFF", "#FFD700"),
        ("npc_makoto", "#2E4053", "#1E90FF", "#F0F0F0"),
        ("npc_maya", "#2E4053", "#87CEFA", "#F0F0F0"),
        ("npc_shigeru", "#283747", "#708090", "#F0F0F0"),
        ("npc_kaworu", "#E6E6FA", "#1C2438", "#FF1A1A"),
        ("seele_helicopter", "#0A0A0A", "#1C1C1C", "#8B0000"),
        ("lilith", "#F0F0F0", "#8B0000", "#FF7518"),
        ("adam_egg", "#FFF2B2", "#0A4D8C", "#00BFFF"),
        ("training_drone", "#1E90FF", "#3A3D42", "#FFD700"),
    ]
    for eid, c1, c2, c3 in special_entities:
        p = BEDROCK_RP / "textures" / "entity" / f"{eid}.png"
        make_entity_texture(p, c1, c2, c3, "#00BFFF")
        copy_to_java(p, f"textures/entity/{eid}.png")

    # UI overlays: Trauma tiers 1..5 & per-EVA cockpit panels
    for tier in range(1, 6):
        p = BEDROCK_RP / "textures" / "ui" / f"trauma_tier_{tier}.png"
        make_trauma_overlay(p, tier)
        copy_to_java(p, f"textures/gui/trauma_tier_{tier}.png")

    for u in evas["units"]:
        cp = u["cockpit_panel"]
        p = BEDROCK_RP / "textures" / "ui" / f"cockpit_{u['id']}.png"
        make_cockpit_frame(p, cp["primary_hex"], cp["accent_hex"])
        copy_to_java(p, f"textures/gui/cockpit_{u['id']}.png")

    # Custom particle atlas texture (avoids vanilla texture dependency warning in MCTools)
    part_tex = BEDROCK_RP / "textures" / "particles" / "ngtimpact_particle.png"
    make_item_texture(part_tex, "#FFD700", shape="module", seed=777)
    copy_to_java(part_tex, "textures/particle/ngtimpact_particle.png")

    print("[2/4] Generating shared Bedrock & GeckoLib .geo.json models and animations...")
    geo_dir = BEDROCK_RP / "models" / "entity"
    ensure_dir(geo_dir)

    for u in evas["units"]:
        geo = make_eva_geo(f"geometry.ngtimpact.{u['id']}", scale_factor=1.6, winged=False)
        p = geo_dir / f"{u['id']}.geo.json"
        p.write_text(json.dumps(geo, indent=2), encoding="utf-8")
        copy_to_java(p, f"geo/{u['id']}.geo.json")

    p_mp_geo = geo_dir / "mp_eva_s2.geo.json"
    p_mp_geo.write_text(json.dumps(make_eva_geo("geometry.ngtimpact.mp_eva_s2", scale_factor=1.6, winged=True), indent=2), encoding="utf-8")
    copy_to_java(p_mp_geo, "geo/mp_eva_s2.geo.json")

    for a in angels["angels"]:
        geo = make_angel_geo(a["id"], f"geometry.ngtimpact.angel_{a['id']}")
        p = geo_dir / f"angel_{a['id']}.geo.json"
        p.write_text(json.dumps(geo, indent=2), encoding="utf-8")
        copy_to_java(p, f"geo/angel_{a['id']}.geo.json")

    for name, kind in [("nerv_npc", "humanoid"), ("seele_helicopter", "helicopter"), ("lilith", "lilith"), ("adam_egg", "egg"), ("training_drone", "humanoid")]:
        p = geo_dir / f"{name}.geo.json"
        p.write_text(json.dumps(make_simple_entity_geo(f"geometry.ngtimpact.{name}", kind), indent=2), encoding="utf-8")
        copy_to_java(p, f"geo/{name}.geo.json")

    anim_path = BEDROCK_RP / "animations" / "ngtimpact.animation.json"
    ensure_dir(anim_path.parent)
    anim_path.write_text(json.dumps(make_shared_animations(), indent=2), encoding="utf-8")
    copy_to_java(anim_path, "animations/ngtimpact.animation.json")

    print("[3/4] Synthesizing 16 original BGM tracks + 30+ SFX + pre-baked radio/trauma/sync OGG variants...")
    bgm_specs = [
        ("bgm_01_wasteland", [[220, 261.6, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6]], 2.2, 6.6, "ambient"),
        ("bgm_02_geofront", [[110, 164.8, 220], [123.5, 185.0, 246.9], [110, 164.8, 220]], 2.0, 6.0, "ambient"),
        ("bgm_03_angel_approach", [[146.8, 220, 277.2], [155.6, 233.1, 293.7], [164.8, 246.9, 311.1]], 1.4, 5.6, "tension"),
        ("bgm_04_combat", [[130.8, 196.0, 261.6], [138.6, 207.7, 277.2], [146.8, 220.0, 293.7], [130.8, 185.0, 261.6]], 1.2, 6.0, "combat"),
        ("bgm_05_boarding", [[196, 246.9, 293.7], [220, 277.2, 329.6], [261.6, 329.6, 392.0]], 1.6, 5.0, "tension"),
        ("bgm_06_berserk", [[92.5, 130.8, 185.0], [98.0, 138.6, 196.0], [87.3, 123.5, 174.6]], 1.2, 4.8, "berserk"),
        ("bgm_07_kaworu", [[261.6, 329.6, 392.0], [220, 261.6, 329.6], [196, 246.9, 293.7]], 2.2, 6.6, "ambient"),
        ("bgm_08_lcl_void", [[65.4, 98.0], [61.7, 92.5]], 2.8, 5.6, "heartbeat"),
        ("bgm_09_questions", [[293.7], [261.6], [220.0], [246.9]], 1.5, 6.0, "ambient"),
        ("bgm_10_breaking_free", [[220, 277.2, 329.6], [246.9, 311.1, 370.0], [293.7, 370.0, 440.0]], 1.8, 5.4, "ambient"),
        ("bgm_11_credits", [[261.6, 329.6, 392.0], [293.7, 370.0, 440.0], [329.6, 415.3, 493.9], [261.6, 329.6, 523.2]], 1.8, 7.2, "ambient"),
        ("bgm_12_hospital", [[246.9, 293.7], [220.0, 261.6], [196.0, 246.9]], 2.0, 6.0, "ambient"),
        ("bgm_13_instrumentality", [[174.6, 220.0, 261.6, 349.2], [196.0, 246.9, 293.7, 392.0]], 2.6, 5.2, "ambient"),
        ("bgm_15_kaworu_social", [[261.6, 329.6], [246.9, 311.1], [220.0, 261.6]], 2.0, 6.0, "ambient"),
        ("bgm_16_seele", [[82.4, 116.5, 164.8], [77.8, 110.0, 155.6]], 2.2, 4.4, "seele"),
    ]

    credits_samples = None
    for idx, (name, chords, tempo, dur, mood) in enumerate(bgm_specs):
        samples = synth_bgm(chords, tempo, dur, mood=mood, seed=idx + 1)
        if name == "bgm_11_credits":
            credits_samples = samples.copy()
        p = BEDROCK_RP / "sounds" / "music" / f"{name}.ogg"
        save_ogg(p, samples)
        copy_to_java(p, f"sounds/music/{name}.ogg")

    # BGM-14: Reversed BGM-11 for Third Impact End
    rev_samples = credits_samples[::-1].copy()
    p_rev = BEDROCK_RP / "sounds" / "music" / "bgm_14_third_impact_rev.ogg"
    save_ogg(p_rev, rev_samples)
    copy_to_java(p_rev, "sounds/music/bgm_14_third_impact_rev.ogg")

    # SFX library (30+ unique + 10 Angel ambients + pre-baked sync hums + radio + trauma variants)
    sfx_list = [
        ("eva_footstep", "footstep", 1),
        ("at_field_deploy", "at_field", 2),
        ("alert_klaxon", "klaxon", 3),
        ("prog_knife_extend", "knife", 4),
        ("positron_fire", "positron", 5),
        ("entry_plug_hatch", "default", 6),
        ("lcl_flow", "default", 7),
        ("core_shatter", "core_shatter", 8),
        ("seele_transmission", "roar", 9),
        ("berserk_roar", "roar", 10),
        ("spear_deploy", "positron", 11),
        ("city_collapse", "footstep", 12),
        ("cable_snap", "cable_snap", 13),
        ("radio_crackle", "cable_snap", 14),
        ("sync_sacrifice_tear", "core_shatter", 15),
        ("hospital_monitor", "magi_chime", 16),
        ("magi_consensus", "magi_chime", 17),
        ("helicopter_rotor", "footstep", 18),
        ("heartbeat_slow", "heartbeat_slow", 19),
        ("heartbeat_fast", "heartbeat_fast", 20),
        ("cutscene_sting", "at_field", 21),
    ]
    for name, kind, seed in sfx_list:
        s = synth_sfx(kind, seed=seed)
        p = BEDROCK_RP / "sounds" / "sfx" / f"{name}.ogg"
        save_ogg(p, s)
        copy_to_java(p, f"sounds/sfx/{name}.ogg")

    # 10 unique Angel approach ambients
    for idx, a in enumerate(angels["angels"]):
        s = synth_sfx("angel_ambient", seed=idx + 1)
        p = BEDROCK_RP / "sounds" / "sfx" / f"angel_ambient_{a['id']}.ogg"
        save_ogg(p, s)
        copy_to_java(p, f"sounds/sfx/angel_ambient_{a['id']}.ogg")

    # Pre-baked Sync-Rate Reactive EVA Hum tiers (0..4) + Trauma-muffled variant (Bedrock & Low-end parity!)
    for tier, base_hz in enumerate([58.0, 82.0, 110.0, 148.0, 196.0]):
        t = np.linspace(0, 2.5, int(SR * 2.5))
        hum = 0.45 * np.sin(2 * np.pi * base_hz * t) + 0.2 * np.sin(2 * np.pi * (base_hz * 1.5) * t)
        if tier >= 3:
            # Organic breathing harmonic layered under mechanical hum
            hum += 0.25 * np.sin(2 * np.pi * (base_hz * 0.5) * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.8 * t))
        p = BEDROCK_RP / "sounds" / "sfx" / f"eva_hum_tier{tier}.ogg"
        save_ogg(p, hum)
        copy_to_java(p, f"sounds/sfx/eva_hum_tier{tier}.ogg")
        if tier == 2:
            muffled = apply_lowpass(hum, 19) * 0.72
            pm = BEDROCK_RP / "sounds" / "sfx" / "eva_hum_trauma_muffled.ogg"
            save_ogg(pm, muffled)
            copy_to_java(pm, "sounds/sfx/eva_hum_trauma_muffled.ogg")

    # Pre-baked Radio-Crackle & Clean Voice Cues for every character in the Voice Bible
    for idx, ch in enumerate(voices["characters"]):
        raw = synth_sfx("voice_cue", seed=idx + 30)
        p_clean = BEDROCK_RP / "sounds" / "voice" / f"voice_{ch['id']}.ogg"
        save_ogg(p_clean, raw)
        copy_to_java(p_clean, f"sounds/voice/voice_{ch['id']}.ogg")

        radio = apply_radio_crackle(raw, seed=idx + 99)
        p_rad = BEDROCK_RP / "sounds" / "voice" / f"radio_{ch['id']}.ogg"
        save_ogg(p_rad, radio)
        copy_to_java(p_rad, f"sounds/voice/radio_{ch['id']}.ogg")

    for idx, sysv in enumerate(voices["system_and_entity_voices"]):
        raw = synth_sfx("voice_cue", seed=idx + 70)
        p_v = BEDROCK_RP / "sounds" / "voice" / f"voice_{sysv['id']}.ogg"
        save_ogg(p_v, raw)
        copy_to_java(p_v, f"sounds/voice/voice_{sysv['id']}.ogg")

    print("[4/4] Asset generation complete!")


if __name__ == "__main__":
    main()
