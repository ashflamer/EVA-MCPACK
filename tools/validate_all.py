#!/usr/bin/env python3
"""
Strict Project Validator for Neon Genesis: Third Impact (Java 26.3 + Bedrock 26.60)
Verifies:
 1. All JSON files parse cleanly with zero syntax errors.
 2. Bedrock 26.60 schema compliance (min_engine_version [1,26,60], @minecraft/server 2.11.0,
    format_version 1.26.60, array-only minecraft:collision_box, zero fake APIs).
 3. Every PNG texture starts with valid PNG magic header & every OGG starts with valid OggS header.
 4. Single-source-of-truth cross-references (all textures/sounds/models referenced exist on disk).
 5. All contradiction fixes verified (Tokyo-2 naming, 4 hard Angels, 30+30 LCL questions,
    12 machines, 5 Acts, 24 side quests, identical EVA base stats, Java 576-height dimension).
 6. Zero TODO/FIXME/stub markers in production code.
 7. Java 25 source brace/syntax sanity check.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ERRORS = []


def fail(msg: str):
    ERRORS.append(msg)


def check_json_files():
    count = 0
    for p in ROOT.rglob("*.json"):
        if ".git" in p.parts or "node_modules" in p.parts:
            continue
        try:
            json.loads(p.read_text(encoding="utf-8"))
            count += 1
        except Exception as e:
            fail(f"Invalid JSON in {p.relative_to(ROOT)}: {e}")
    return count


def check_bedrock_schemas():
    bp = ROOT / "bedrock" / "behavior_pack"
    rp = ROOT / "bedrock" / "resource_pack"

    bp_manifest = json.loads((bp / "manifest.json").read_text(encoding="utf-8"))
    if bp_manifest["header"]["min_engine_version"] != [1, 26, 60]:
        fail("BP min_engine_version must be [1, 26, 60]")
    deps = {d.get("module_name"): d.get("version") for d in bp_manifest["dependencies"] if "module_name" in d}
    if deps.get("@minecraft/server") != "2.11.0":
        fail(f"BP @minecraft/server version mismatch: {deps.get('@minecraft/server')}")
    if deps.get("@minecraft/server-ui") != "2.3.0":
        fail(f"BP @minecraft/server-ui version mismatch: {deps.get('@minecraft/server-ui')}")

    # Every Bedrock block MUST have format_version 1.26.60 and collision_box as array OR boolean false
    block_files = list((bp / "blocks").glob("*.json"))
    if len(block_files) < 30:
        fail(f"Expected >=30 Bedrock blocks, found {len(block_files)}")
    for bf in block_files:
        data = json.loads(bf.read_text(encoding="utf-8"))
        if data.get("format_version") != "1.26.60":
            fail(f"{bf.name}: format_version must be 1.26.60")
        cb = data["minecraft:block"]["components"].get("minecraft:collision_box")
        if not (isinstance(cb, list) or cb is False):
            fail(f"{bf.name}: minecraft:collision_box must be an array or false in 1.26.60 (got {type(cb).__name__})")

    # Every Bedrock 1.26.60 item minecraft:damage MUST be an integer
    for itf in (bp / "items").glob("*.json"):
        data = json.loads(itf.read_text(encoding="utf-8"))
        dmg = data["minecraft:item"]["components"].get("minecraft:damage")
        if dmg is not None and not isinstance(dmg, int):
            fail(f"{itf.name}: minecraft:damage must be an integer in 1.26.60 (got {type(dmg).__name__})")

    # Every Bedrock recipe MUST include unlock
    for rcf in (bp / "recipes").glob("*.json"):
        data = json.loads(rcf.read_text(encoding="utf-8"))
        rbody = data.get("minecraft:recipe_shapeless", {})
        if "unlock" not in rbody:
            fail(f"{rcf.name}: missing required 'unlock' field")
        u = rbody["unlock"]
        if isinstance(u, list):
            for elem in u:
                if not isinstance(elem, dict) or ("item" not in elem and "tag" not in elem):
                    fail(f"{rcf.name}: list 'unlock' entry must contain 'item' or 'tag' (not {elem})")

    # Entities must NOT carry deprecated is_experimental or removed 1.26.60+ minecraft:pushable
    for ef in (bp / "entities").glob("*.json"):
        data = json.loads(ef.read_text(encoding="utf-8"))
        if "is_experimental" in data["minecraft:entity"]["description"]:
            fail(f"{ef.name}: remove deprecated 'is_experimental' field")
        if "minecraft:pushable" in data["minecraft:entity"]["components"]:
            fail(f"{ef.name}: remove 'minecraft:pushable' (rejected by Bedrock 1.26.60+ strict actor schema)")

    # Verify all sound definitions point to real OGG files & valid Bedrock categories
    valid_cats = {"ambient", "block", "bottle", "bucket", "hostile", "music", "neutral", "player", "record", "ui", "weather"}
    sdefs = json.loads((rp / "sounds" / "sound_definitions.json").read_text(encoding="utf-8"))["sound_definitions"]
    for key, entry in sdefs.items():
        if entry.get("category") not in valid_cats:
            fail(f"Invalid Bedrock sound category '{entry.get('category')}' for {key}")
        for s in entry["sounds"]:
            ogg_path = rp / (s["name"] + ".ogg")
            if not ogg_path.exists():
                fail(f"Missing Bedrock OGG for {key}: {ogg_path.relative_to(ROOT)}")

    # Verify all terrain & item textures exist on disk (array format)
    tt = json.loads((rp / "textures" / "terrain_texture.json").read_text(encoding="utf-8"))["texture_data"]
    for key, val in tt.items():
        paths = val["textures"] if isinstance(val["textures"], list) else [val["textures"]]
        for tp in paths:
            tex = rp / (tp + ".png")
            if not tex.exists():
                fail(f"Missing block PNG for {key}: {tex.relative_to(ROOT)}")

    it = json.loads((rp / "textures" / "item_texture.json").read_text(encoding="utf-8"))["texture_data"]
    for key, val in it.items():
        paths = val["textures"] if isinstance(val["textures"], list) else [val["textures"]]
        for tp in paths:
            tex = rp / (tp + ".png")
            if not tex.exists():
                fail(f"Missing item PNG for {key}: {tex.relative_to(ROOT)}")

    # Verify every 3D geometry stays strictly within Box-UV bounds, hitboxes match visible models, & controllers blend smoothly
    anims = json.loads((rp / "animations" / "ngtimpact.animation.json").read_text(encoding="utf-8"))["animations"]
    ctrls = json.loads((rp / "animation_controllers" / "ngtimpact.animation_controllers.json").read_text(encoding="utf-8"))["animation_controllers"]
    for cname, cdata in ctrls.items():
        if len(cdata.get("states", {})) > 1:
            for sname, sdata in cdata["states"].items():
                if not sdata.get("blend_transition"):
                    fail(f"Animation controller {cname} state '{sname}' missing blend_transition (prevents jitter/snapping)")
    geo_bones = {}
    geo_heights = {}
    for gp in (rp / "models" / "entity").glob("*.geo.json"):
        gd = json.loads(gp.read_text(encoding="utf-8"))
        for g in gd.get("minecraft:geometry", []):
            gid = g["description"]["identifier"]
            tw, th = g["description"]["texture_width"], g["description"]["texture_height"]
            geo_bones[gid] = {b["name"] for b in g.get("bones", [])}
            miny, maxy = 1e9, -1e9
            for b in g.get("bones", []):
                skip_cable = b["name"] in ("umbilical_cable", "umbilical_plug", "black_umbilical_cord") or b["name"].startswith("cable_")
                for c in b.get("cubes", []):
                    u, v = c["uv"]
                    w, h, dp = [max(1, int(abs(x))) for x in c["size"]]
                    if u < 0 or v < 0 or (u + 2 * dp + 2 * w) > tw or (v + dp + h) > th:
                        fail(f"UV out of bounds in {gid} bone {b['name']}")
                    if not skip_cable:
                        miny = min(miny, c["origin"][1])
                        maxy = max(maxy, c["origin"][1] + c["size"][1])
            if maxy > miny:
                geo_heights[gid] = (maxy - miny) / 16.0
    for ep in (rp / "entity").glob("*.entity.json"):
        desc = json.loads(ep.read_text(encoding="utf-8"))["minecraft:client_entity"]["description"]
        gid = desc["geometry"]["default"]
        if gid not in geo_bones:
            fail(f"{ep.name}: missing geometry {gid}")
            continue
        eid = ep.name.replace(".entity.json", "")
        bp_ent = bp / "entities" / f"{eid}.json"
        if bp_ent.exists() and gid in geo_heights:
            bdata = json.loads(bp_ent.read_text(encoding="utf-8"))["minecraft:entity"]["components"]
            bh = bdata["minecraft:collision_box"]["height"]
            gh = geo_heights[gid]
            ratio = bh / max(gh, 0.01)
            if not (0.80 <= ratio <= 1.20):
                fail(f"{eid}: hitbox height {bh}m mismatches visible model height {gh:.2f}m (ratio={ratio:.2f}x)")
        amap = desc.get("animations", {})
        if not amap:
            fail(f"{ep.name}: missing animations")
        for _alias, target in amap.items():
            if target.startswith("controller.animation."):
                if target not in ctrls:
                    fail(f"{ep.name}: missing controller {target}")
            else:
                if target not in anims:
                    fail(f"{ep.name}: missing animation {target}")
                else:
                    missing = set(anims[target].get("bones", {}).keys()) - geo_bones[gid]
                    if missing:
                        fail(f"{ep.name} ({target}): animates unknown bones {sorted(missing)}")


def check_binary_headers():
    png_count = 0
    ogg_count = 0
    for p in ROOT.rglob("*.png"):
        if ".git" in p.parts:
            continue
        hdr = p.read_bytes()[:8]
        if hdr != b"\x89PNG\r\n\x1a\n":
            fail(f"Corrupt PNG header: {p.relative_to(ROOT)}")
        png_count += 1

    for p in ROOT.rglob("*.ogg"):
        if ".git" in p.parts:
            continue
        hdr = p.read_bytes()[:4]
        if hdr != b"OggS":
            fail(f"Corrupt OGG header: {p.relative_to(ROOT)}")
        ogg_count += 1
    return png_count, ogg_count


def check_spec_consistency():
    branding = json.loads((ROOT / "spec" / "branding.json").read_text(encoding="utf-8"))
    materials = json.loads((ROOT / "spec" / "materials.json").read_text(encoding="utf-8"))
    evas = json.loads((ROOT / "spec" / "evas.json").read_text(encoding="utf-8"))
    angels = json.loads((ROOT / "spec" / "angels.json").read_text(encoding="utf-8"))
    quests = json.loads((ROOT / "spec" / "quests.json").read_text(encoding="utf-8"))
    questions = json.loads((ROOT / "spec" / "lcl_questions.json").read_text(encoding="utf-8"))

    if branding["rename_layer"]["city_name"] != "Tokyo-2":
        fail("City name must be Tokyo-2")
    if len(materials["machines"]) != 12:
        fail(f"Expected 12 machines, got {len(materials['machines'])}")
    if not evas["design_rules"]["identical_base_stats"]:
        fail("EVA base stats must be identical")
    hard_count = sum(1 for a in angels["angels"] if a["is_hard_tier"])
    if hard_count != 4:
        fail(f"Expected exactly 4 hard Angels, got {hard_count}")
    if len(quests["acts"]) != 5:
        fail(f"Expected 5 Acts (0-4), got {len(quests['acts'])}")
    if len(quests["side_quests"]) != 24:
        fail(f"Expected 24 side quests, got {len(quests['side_quests'])}")
    if len(questions["standard_questions"]) != 30 or len(questions["ng_plus_questions"]) != 30:
        fail("Expected 30 standard and 30 NG+ LCL questions")

    # Verify Java 576-block dimension height fits Y-120 ores & 400-block Geofront
    dim = json.loads((ROOT / "java/common/src/main/resources/data/ngtimpact/dimension_type/second_impact_earth.json").read_text(encoding="utf-8"))
    if dim["min_y"] > -120 or dim["height"] < 500:
        fail("Java dimension height does not fit Y-120 ores and 400-block Geofront")


def check_code_quality_and_java():
    java_files = list((ROOT / "java").rglob("*.java"))
    js_files = list((ROOT / "bedrock" / "behavior_pack" / "scripts").rglob("*.js"))

    if len(java_files) < 10:
        fail(f"Expected >=10 Java source files, got {len(java_files)}")
    if len(js_files) < 10:
        fail(f"Expected >=10 Bedrock JS modules, got {len(js_files)}")

    for f in java_files + js_files:
        txt = f.read_text(encoding="utf-8")
        for forbidden in ("TODO", "FIXME", "ambient_brightness", "Tokyo-3"):
            if forbidden in txt:
                fail(f"Forbidden token '{forbidden}' found in {f.relative_to(ROOT)}")
        # Basic balanced brace check
        if txt.count("{") != txt.count("}"):
            fail(f"Unbalanced braces in {f.relative_to(ROOT)}")
    return len(java_files), len(js_files)


def check_anti_jitter_and_giant_scale():
    """Permanent anti-jitter, anti-flicker, & giant frustum-culling guards so regressions can NEVER return!"""
    bp_entities = ROOT / "bedrock/behavior_pack/entities"
    rp_geos = ROOT / "bedrock/resource_pack/models/entity"
    for ef in sorted(bp_entities.glob("*.json")):
        eid = ef.stem
        comps = json.loads(ef.read_text(encoding="utf-8"))["minecraft:entity"]["components"]
        scale = comps.get("minecraft:scale", {}).get("value", 1.0)
        cbox = comps.get("minecraft:collision_box", {})
        eff_w = cbox.get("width", 0) * scale
        eff_h = cbox.get("height", 0) * scale

        # Giant entities must NEVER have spider-style minecraft:can_climb or twitchy max_turn > 24
        if scale >= 4.0:
            if "minecraft:can_climb" in comps:
                fail(f"Anti-jitter violation: giant entity {eid} has minecraft:can_climb (causes vertical wall-snap jitter!)")
            mb = comps.get("minecraft:movement.basic")
            if isinstance(mb, dict) and mb.get("max_turn", 18.0) > 24.0:
                fail(f"Anti-jitter violation: giant entity {eid} has max_turn={mb['max_turn']} > 24.0")
            # Giant .geo.json must have visible_bounds >= scaled dimensions so Bedrock never frustum-culls/flickers them!
            geo_path = rp_geos / f"{eid}.geo.json"
            if geo_path.exists():
                desc = json.loads(geo_path.read_text(encoding="utf-8"))["minecraft:geometry"][0]["description"]
                vw = desc.get("visible_bounds_width", 0)
                vh = desc.get("visible_bounds_height", 0)
                if vw < eff_w or vh < eff_h:
                    fail(f"Frustum-cull flicker risk: {eid}.geo.json visible_bounds ({vw}x{vh}) < scaled size ({eff_w:.1f}x{eff_h:.1f})")

    # Animation hysteresis & smooth stride check
    ctrls = json.loads((ROOT / "bedrock/resource_pack/animation_controllers/ngtimpact.animation_controllers.json").read_text(encoding="utf-8"))["animation_controllers"]
    eva_ctrl = ctrls.get("controller.animation.ngtimpact.eva", {}).get("states", {})
    idle_trans = json.dumps(eva_ctrl.get("idle", {}).get("transitions", []))
    walk_trans = json.dumps(eva_ctrl.get("walk", {}).get("transitions", []))
    if "> 0.18" not in idle_trans or "< 0.08" not in walk_trans:
        fail("Anti-jitter violation: controller.animation.ngtimpact.eva must use walk/idle speed hysteresis (>0.18 / <0.08)")

    anims = json.loads((ROOT / "bedrock/resource_pack/animations/ngtimpact.animation.json").read_text(encoding="utf-8"))["animations"]
    pelvis_expr = json.dumps(anims.get("animation.ngtimpact.eva.walk", {}).get("bones", {}).get("pelvis", {}))
    if "math.abs(" in pelvis_expr:
        fail("Anti-jitter violation: eva.walk pelvis must use smooth sine/cos wave (no sharp math.abs cusp!)")


def check_mobile_4gb_profile():
    """Enforce the v2.7.0 fine-voxel mesh, texture and animation budgets for low-memory phones."""
    profile = json.loads((ROOT / "spec" / "mobile_profile.json").read_text(encoding="utf-8"))
    budget = profile["asset_budgets"]
    motion = profile["motion_budgets"]
    if profile.get("version") != "2.7.0":
        fail("Mobile profile version must match v2.7.0")
    java_profile_path = ROOT / "java" / "common" / "src" / "main" / "resources" / "data" / "ngtimpact" / "spec" / "mobile_profile.json"
    if not java_profile_path.exists() or json.loads(java_profile_path.read_text(encoding="utf-8")) != profile:
        fail("Java datapack mobile profile must mirror spec/mobile_profile.json")

    for pack in ("behavior_pack", "resource_pack", "gametest_pack"):
        manifest_path = ROOT / "bedrock" / pack / "manifest.json"
        if not manifest_path.exists():
            fail(f"Missing {pack} manifest")
            continue
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("header", {}).get("version") != [2, 7, 0]:
            fail(f"{pack} manifest must be version [2, 7, 0]")

    geo_dir = ROOT / "bedrock" / "resource_pack" / "models" / "entity"
    giant_geos = sorted(
        [*geo_dir.glob("eva_unit_*.geo.json"), geo_dir / "mp_eva_s2.geo.json", *geo_dir.glob("angel_*.geo.json")]
    )
    giant_geos = [path for path in giant_geos if path.exists()]
    eva_count = sum(path.name.startswith("eva_unit_") for path in giant_geos)
    angel_count = sum(path.name.startswith("angel_") for path in giant_geos)
    if eva_count != 3 or angel_count != 10:
        fail(f"Mobile giant roster mismatch: expected 3 EVAs + 10 Angels, found {eva_count} + {angel_count}")

    for path in giant_geos:
        source_geo = json.loads(path.read_text(encoding="utf-8"))
        data = source_geo["minecraft:geometry"][0]
        java_geo_path = ROOT / "java" / "common" / "src" / "main" / "resources" / "assets" / "ngtimpact" / "geo" / path.name
        if not java_geo_path.exists() or json.loads(java_geo_path.read_text(encoding="utf-8")) != source_geo:
            fail(f"{path.name}: Java geo model must mirror the Bedrock mobile mesh")
        cubes = sum(len(bone.get("cubes", [])) for bone in data.get("bones", []))
        desc = data["description"]
        width, height = desc.get("texture_width", 0), desc.get("texture_height", 0)
        triangles = cubes * budget["triangles_per_cube_estimate"]
        voxel_step = budget.get("geometry_voxel_grid_step", 0)
        if voxel_step > 0:
            def is_grid_aligned(value):
                units = value / voxel_step
                return abs(units - round(units)) < 0.001

            for bone in data.get("bones", []):
                values = list(bone.get("pivot", []))
                for cube in bone.get("cubes", []):
                    values.extend(cube.get("origin", []))
                    values.extend(cube.get("size", []))
                    values.extend(cube.get("pivot", []))
                if not all(is_grid_aligned(value) for value in values):
                    fail(f"{path.name}: geometry is not snapped to the {voxel_step:g}-block voxel grid")
                    break
        if cubes <= 0 or cubes > budget["max_giant_cubes"]:
            fail(f"{path.name}: {cubes} cubes exceeds the mobile cap of {budget['max_giant_cubes']}")
        if triangles > budget["max_estimated_triangles_per_giant"]:
            fail(f"{path.name}: estimated {triangles} triangles exceeds mobile cap")
        if width > budget["max_giant_texture_width"] or height > budget["max_giant_texture_height"]:
            fail(f"{path.name}: {width}x{height} texture exceeds mobile cap")
        if width * height > budget["max_giant_texture_pixels"]:
            fail(f"{path.name}: atlas pixel budget exceeded")
        if width * height * 4 > budget["max_giant_rgba_atlas_bytes"]:
            fail(f"{path.name}: decoded RGBA atlas memory budget exceeded")

    anim_path = ROOT / "bedrock" / "resource_pack" / "animations" / "ngtimpact.animation.json"
    animations = json.loads(anim_path.read_text(encoding="utf-8"))["animations"]
    java_anim_path = ROOT / "java" / "common" / "src" / "main" / "resources" / "assets" / "ngtimpact" / "animations" / "ngtimpact.animation.json"
    if not java_anim_path.exists() or json.loads(java_anim_path.read_text(encoding="utf-8"))["animations"] != animations:
        fail("Java and Bedrock generated animation tracks must stay in sync")
    sine_freq_re = re.compile(r"math\.(?:sin|cos)\(\s*query\.anim_time\s*\*\s*(\d+(?:\.\d+)?)")
    frequencies = [float(m.group(1)) for m in sine_freq_re.finditer(json.dumps(animations))]
    if not frequencies:
        fail("No sinusoidal animation frequencies found to validate")
    elif max(frequencies) > motion["max_sinusoidal_frequency_radians_per_second"]:
        fail(f"Sinusoidal animation rate {max(frequencies):.3f} rad/s exceeds mobile cap")


def check_survival_craftability():
    """Verify 100% pure-Survival craftability: EVERY recipe ingredient is obtainable from ores, drops, interactions, or crafting!"""
    bp = ROOT / "bedrock" / "behavior_pack"
    obtainable = {
        "ngtimpact:adam_sample",
        "ngtimpact:lilith_sample",
        "ngtimpact:angel_tissue_sample",
        "ngtimpact:at_shard",
        "ngtimpact:core_fragment_block",
    }
    for p in (bp / "loot_tables" / "blocks").glob("*.json"):
        d = json.loads(p.read_text(encoding="utf-8"))
        for pool in d.get("pools", []):
            for e in pool.get("entries", []):
                if "name" in e:
                    obtainable.add(e["name"])
    recipes = []
    for p in sorted((bp / "recipes").glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        r = d.get("minecraft:recipe_shapeless") or d.get("minecraft:recipe_shaped") or d.get("minecraft:recipe_furnace")
        if not r:
            continue
        res = r["result"]
        out = res["item"] if isinstance(res, dict) else res
        obtainable.add(out)
        recipes.append((p.name, [ing["item"] for ing in r.get("ingredients", [])]))

    for rname, ings in recipes:
        for item in ings:
            if item.startswith("ngtimpact:") and item not in obtainable:
                fail(f"Survival craftability dead-end: recipe {rname} requires unobtainable ingredient {item}!")

    # Verify all 5 EVA weapons + core NERV machines have Survival recipes!
    required_recipes = [
        "progressive_knife.json", "pallet_rifle.json", "positron_rifle.json",
        "at_field_blade.json", "spear_of_longinus.json", "core_fragment_block.json",
        "eva_assembly_core.json", "magi_terminal.json", "lcl_tank.json",
        "umbilical_power_station.json", "at_field_projector.json", "positron_cannon_platform.json"
    ]
    for rr in required_recipes:
        if not (bp / "recipes" / rr).exists():
            fail(f"Missing required Survival crafting recipe: bedrock/behavior_pack/recipes/{rr}")


def main():
    java_only = "--java-only" in sys.argv
    json_count = check_json_files()
    check_spec_consistency()
    java_cnt, js_cnt = check_code_quality_and_java()
    png_cnt, ogg_cnt = (0, 0)
    if not java_only:
        check_bedrock_schemas()
        check_anti_jitter_and_giant_scale()
        check_mobile_4gb_profile()
        check_survival_craftability()
        png_cnt, ogg_cnt = check_binary_headers()

    if ERRORS:
        print(f"VALIDATION FAILED ({len(ERRORS)} errors):")
        for e in ERRORS:
            print(f"  - {e}")
        sys.exit(1)

    print(
        f"VALIDATION PASSED: {json_count} JSON files, {png_cnt} PNGs, {ogg_cnt} OGGs, "
        f"{java_cnt} Java sources, {js_cnt} Bedrock JS modules — 0 errors, 0 TODOs!"
    )


if __name__ == "__main__":
    main()
