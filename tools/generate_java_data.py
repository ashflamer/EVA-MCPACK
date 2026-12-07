#!/usr/bin/env python3
"""
Java 26.3 Common Datapack + Asset Metadata Generator from spec/
Generates:
 - Custom dimensions:
   * ngtimpact:second_impact_earth (576 blocks tall: min_y=-192, height=576 -> fits Y-120 ores AND 400-block Geofront!)
   * ngtimpact:lcl_realm (pitch-black void dimension)
 - All 5 custom Post-2nd-Impact biomes (Scorched Wasteland, Dead Sea Shore, Obsidian Ridge, Toxic Flats, Tokyo-2 Plateau)
 - Blockstates, Block/Item Models, Recipes, Loot Tables, Sound registry (sounds.json), en_us.json lang
 - Embedded unified spec/ copy under data/ngtimpact/spec/ for runtime SpecLoader
"""

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPEC_DIR = ROOT / "spec"
RES = ROOT / "java" / "common" / "src" / "main" / "resources"
ASSETS = RES / "assets" / "ngtimpact"
DATA = RES / "data" / "ngtimpact"


def load_spec(name: str):
    return json.loads((SPEC_DIR / name).read_text(encoding="utf-8"))


def write_json(path: Path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


def main():
    branding = load_spec("branding.json")
    materials = load_spec("materials.json")
    evas = load_spec("evas.json")
    angels = load_spec("angels.json")
    ns = branding["namespace"]

    # Copy spec files into Java resources so SpecLoader reads the exact single source of truth
    spec_out = DATA / "spec"
    spec_out.mkdir(parents=True, exist_ok=True)
    for sf in SPEC_DIR.glob("*.json"):
        shutil.copy2(sf, spec_out / sf.name)

    # 1. Custom Dimension Types & Dimensions (Java 26.3: 576-block height -192..384!)
    write_json(DATA / "dimension_type" / "second_impact_earth.json", {
        "ultrawarm": False,
        "natural": False,
        "piglin_safe": False,
        "respawn_anchor_works": False,
        "bed_works": True,
        "has_raids": False,
        "has_skylight": True,
        "has_ceiling": False,
        "coordinate_scale": 1.0,
        "ambient_light": 0.45,
        "fixed_time": 12800,
        "logical_height": 576,
        "infiniburn": "#minecraft:infiniburn_overworld",
        "effects": "minecraft:overworld",
        "min_y": -192,
        "height": 576,
        "monster_spawn_light_level": 0,
        "monster_spawn_block_light_limit": 0
    })

    write_json(DATA / "dimension_type" / "lcl_realm.json", {
        "ultrawarm": False,
        "natural": False,
        "piglin_safe": False,
        "respawn_anchor_works": False,
        "bed_works": False,
        "has_raids": False,
        "has_skylight": False,
        "has_ceiling": False,
        "coordinate_scale": 1.0,
        "ambient_light": 0.0,
        "fixed_time": 18000,
        "logical_height": 256,
        "infiniburn": "#minecraft:infiniburn_end",
        "effects": "minecraft:the_end",
        "min_y": 0,
        "height": 256,
        "monster_spawn_light_level": 0,
        "monster_spawn_block_light_limit": 0
    })

    # 2. All 5 Custom Biomes + LCL Void (zero vanilla hostile/passive mob spawns!)
    # Step index 6 in vanilla Minecraft biome generation = UNDERGROUND_ORES
    ore_placed_ids = [f"{ns}:{o['id']}" for o in materials["ores"]]
    biomes = [
        ("scorched_wasteland", 0x8B1A1A, 0x6E2B1E, 0x8B0000, 0xA6422A),
        ("dead_sea_shore", 0x7A1C24, 0x5E1919, 0x8B0000, 0x006994),
        ("obsidian_ridge", 0x3A1424, 0x22101A, 0x6E1818, 0x1E2028),
        ("toxic_flats", 0x4A4E54, 0x3D4248, 0x525860, 0x4E565E),
        ("tokyo2_plateau", 0x0A4D8C, 0x5A2028, 0x006994, 0x1E90FF),
        ("lcl_void", 0x000000, 0x000000, 0x000000, 0x000000)
    ]
    for b_id, sky, fog, water, water_fog in biomes:
        biome_features = [[], [], [], [], [], [], ore_placed_ids] if b_id != "lcl_void" else []
        write_json(DATA / "worldgen" / "biome" / f"{b_id}.json", {
            "has_precipitation": False,
            "temperature": 0.9,
            "downfall": 0.0,
            "effects": {
                "sky_color": sky,
                "fog_color": fog,
                "water_color": water,
                "water_fog_color": water_fog
            },
            "spawners": {
                "monster": [],
                "creature": [],
                "ambient": [],
                "water_creature": [],
                "underground_water_creature": [],
                "water_ambient": [],
                "misc": []
            },
            "spawn_costs": {},
            "carvers": {},
            "features": biome_features
        })

    # 2b. Java Worldgen Configured & Placed Features for ALL 7 Ores (full 576-block -192..384 depth!)
    for ore in materials["ores"]:
        oid = ore["id"]
        write_json(DATA / "worldgen" / "configured_feature" / f"{oid}.json", {
            "type": "minecraft:ore",
            "config": {
                "size": int(ore.get("vein_size", 6)),
                "discard_chance_on_air_exposure": 0.0,
                "targets": [
                    {
                        "target": {"predicate_type": "minecraft:tag_match", "tag": "minecraft:stone_ore_replaceables"},
                        "state": {"Name": f"{ns}:{oid}"}
                    },
                    {
                        "target": {"predicate_type": "minecraft:tag_match", "tag": "minecraft:deepslate_ore_replaceables"},
                        "state": {"Name": f"{ns}:{oid}"}
                    }
                ]
            }
        })
        write_json(DATA / "worldgen" / "placed_feature" / f"{oid}.json", {
            "feature": f"{ns}:{oid}",
            "placement": [
                {"type": "minecraft:count", "count": int(ore.get("veins_per_chunk", 6))},
                {"type": "minecraft:in_square"},
                {
                    "type": "minecraft:height_range",
                    "height": {
                        "type": "minecraft:uniform",
                        "min_inclusive": {"absolute": int(ore["min_y"])},
                        "max_inclusive": {"absolute": int(ore["max_y"])}
                    }
                },
                {"type": "minecraft:biome"}
            ]
        })

    # 3. Blockstates, Models, Lang, Sounds, Recipes
    lang = {
        "itemGroup.ngtimpact.main": branding["rename_layer"]["display_name"],
        "key.category.ngtimpact": "Neon Genesis: Third Impact",
        "key.ngtimpact.at_field": "Deploy A.T. Field",
        "key.ngtimpact.weapon_switch": "Switch EVA Weapon",
        "key.ngtimpact.positron_aim": "Positron Rifle Aim",
        "key.ngtimpact.cable_toggle": "Umbilical Cable Toggle",
        "key.ngtimpact.special_move": "EVA Speciality Ability",
        "key.ngtimpact.camera_toggle": "Toggle 1st/3rd Person Cockpit",
        "key.ngtimpact.radio_chat": "Open Pilot Radio Channel",
        "key.ngtimpact.emergency_eject": "Emergency Entry Plug Eject"
    }

    all_blocks = (
        [(o["id"], o["name"]) for o in materials["ores"]]
        + [(m["id"], m["name"]) for m in materials["machines"]]
        + [(b["id"], b["name"]) for b in materials["structural_blocks"]]
    )
    for bid, bname in all_blocks:
        lang[f"block.{ns}.{bid}"] = bname
        write_json(ASSETS / "blockstates" / f"{bid}.json", {
            "variants": {"": {"model": f"{ns}:block/{bid}"}}
        })
        write_json(ASSETS / "models" / "block" / f"{bid}.json", {
            "parent": "minecraft:block/cube_all",
            "textures": {"all": f"{ns}:block/{bid}"}
        })
        write_json(ASSETS / "models" / "item" / f"{bid}.json", {
            "parent": f"{ns}:block/{bid}"
        })

    all_items = (
        [(i["id"], i["name"]) for i in materials["unique_story_items"]]
        + [(i["id"], i["name"]) for i in materials["crafted_materials"]]
        + [(w["id"], w["name"]) for w in materials["weapons"]]
    )
    # Preserve hand-authored voxel item models as well as the generated weapon models.
    # Replacement limbs are repair parts with dedicated 3D meshes, not flat icon sprites.
    voxel_3d_items = {
        "spear_of_longinus", "progressive_knife", "positron_rifle", "pallet_rifle",
        "at_field_blade", "umbilical_cable_segment", "eva_replacement_arm", "eva_replacement_leg",
    }
    for iid, iname in all_items:
        lang[f"item.{ns}.{iid}"] = iname
        if iid in voxel_3d_items and (ASSETS / "models" / "item" / f"{iid}.json").exists():
            continue
        write_json(ASSETS / "models" / "item" / f"{iid}.json", {
            "parent": "minecraft:item/generated",
            "textures": {"layer0": f"{ns}:item/{iid}"}
        })

    for u in evas["units"]:
        lang[f"entity.{ns}.{u['id']}"] = u["designation"]
    lang[f"entity.{ns}.mp_eva_s2"] = "Mass-Production S2-Engine EVA"
    for a in angels["angels"]:
        lang[f"entity.{ns}.angel_{a['id']}"] = f"{a['name']} ({a['designation']})"
    for nid, nname in [
        ("npc_misato", "Misato Katsuragi"), ("npc_ritsuko", "Ritsuko Akagi"),
        ("npc_kaworu", "Kaworu Nagisa"), ("npc_maya", "Maya Ibuki"),
        ("npc_makoto", "Makoto Hyuga"), ("npc_shigeru", "Shigeru Aoba"),
        ("npc_gendo", "Commander Gendo Ikari"), ("npc_rei", "Rei Ayanami"),
        ("npc_asuka", "Asuka Langley Soryu"),
        ("lilith", "Lilith (Terminal Dogma)"), ("adam_egg", "Adam's Egg (Antarctica)"),
        ("seele_helicopter", "SEELE Recon Helicopter"), ("training_drone", "NERV Sync Training Drone")
    ]:
        lang[f"entity.{ns}.{nid}"] = nname

    write_json(ASSETS / "lang" / "en_us.json", lang)

    # Java sounds.json
    sounds_json = {}
    for folder in ("music", "sfx", "voice"):
        sdir = ASSETS / "sounds" / folder
        if sdir.exists():
            for ogg in sorted(sdir.glob("*.ogg")):
                key = f"{folder}.{ogg.stem}"
                sounds_json[key] = {
                    "subtitle": f"subtitles.{ns}.{ogg.stem}",
                    "sounds": [{"name": f"{ns}:{folder}/{ogg.stem}", "stream": folder == "music"}]
                }
                lang[f"subtitles.{ns}.{ogg.stem}"] = ogg.stem.replace("_", " ").title()
    write_json(ASSETS / "sounds.json", sounds_json)
    write_json(ASSETS / "lang" / "en_us.json", lang)

    # Java 26.3 Datapack Recipes (balanced — full Survival craftability parity with Bedrock!)
    extra_java_recipes = [
        ("empty_sample_vial", {"bakelite_plate": 2, "crystallized_lcl": 1}, 2),
        ("empty_sample_vial_glass", {"minecraft:glass": 3}, 2),
        ("at_field_blade", {"at_field_emitter": 2, "nervsteel_ingot": 3, "at_shard": 2}, 1),
        ("eva_assembly_core", {"nervsteel_ingot": 6, "at_field_emitter": 1, "magi_circuit_fragment": 2}, 1),
        ("magi_terminal", {"magi_circuit_fragment": 4, "nervsteel_ingot": 4}, 1),
        ("lcl_tank", {"crystallized_lcl": 4, "bakelite_composite": 3}, 1),
        ("umbilical_power_station", {"nervsteel_ingot": 4, "crystallized_lcl": 3, "magi_circuit_fragment": 1}, 1),
        ("at_field_projector", {"at_field_emitter": 2, "nervsteel_ingot": 4}, 1),
    ]
    for it in materials["crafted_materials"] + materials["weapons"]:
        if "recipe" not in it:
            continue
        ings = []
        for k, qty in it["recipe"].items():
            for _ in range(min(qty, 9 - len(ings))):
                ings.append(f"{ns}:{k}")
        write_json(DATA / "recipe" / f"{it['id']}.json", {
            "type": "minecraft:crafting_shapeless",
            "ingredients": ings,
            "result": {"id": f"{ns}:{it['id']}", "count": it.get("output_count", 1)}
        })
    for out_id, rec_map, out_cnt in extra_java_recipes:
        ings = []
        for k, qty in rec_map.items():
            ref = k if ":" in k else f"{ns}:{k}"
            for _ in range(min(qty, 9 - len(ings))):
                ings.append(ref)
        target_item = "empty_sample_vial" if out_id == "empty_sample_vial_glass" else out_id
        write_json(DATA / "recipe" / f"{out_id}.json", {
            "type": "minecraft:crafting_shapeless",
            "ingredients": ings,
            "result": {"id": f"{ns}:{target_item}", "count": out_cnt}
        })

    # City block tag (used by DestructionQueue)
    city_blocks = [f"{ns}:{b['id']}" for b in materials["structural_blocks"] if b.get("city_block")]
    write_json(DATA / "tags" / "block" / "tokyo2_city_blocks.json", {
        "replace": False,
        "values": city_blocks + ["minecraft:concrete", "minecraft:stone_bricks", "minecraft:iron_block"]
    })

    # Java Block Loot Tables for ALL 33 blocks (7 ores drop materials; machines & structural blocks drop self)
    ore_map = {o["id"]: o for o in materials["ores"]}
    for bid, _bname in all_blocks:
        if bid in ore_map:
            o = ore_map[bid]
            dmin = int(o.get("drop_min", 1))
            dmax = int(o.get("drop_max", 2))
            entry = {"type": "minecraft:item", "name": f"{ns}:{o['drop']}"}
            if dmin != 1 or dmax != 1:
                entry["functions"] = [{
                    "function": "minecraft:set_count",
                    "count": {"type": "minecraft:uniform", "min": dmin, "max": dmax}
                }]
            write_json(DATA / "loot_table" / "blocks" / f"{bid}.json", {
                "type": "minecraft:block",
                "pools": [{"rolls": 1, "entries": [entry], "conditions": [{"condition": "minecraft:survives_explosion"}]}]
            })
        else:
            write_json(DATA / "loot_table" / "blocks" / f"{bid}.json", {
                "type": "minecraft:block",
                "pools": [{"rolls": 1, "entries": [{"type": "minecraft:item", "name": f"{ns}:{bid}"}], "conditions": [{"condition": "minecraft:survives_explosion"}]}]
            })

    # Java Vanilla Pickaxe Mining & Tool Tier Tags (Stone / Iron / Diamond Pickaxe progression)
    mc_tags = RES / "data" / "minecraft" / "tags" / "block"
    pickaxe_all = [f"{ns}:{bid}" for bid, _ in all_blocks if bid not in ("lcl_pool_block", "geofront_grass", "scorched_earth", "toxic_flat_clay")]
    needs_stone = [f"{ns}:{o['id']}" for o in materials["ores"] if o.get("pickaxe_tier") == "stone"]
    needs_iron = [f"{ns}:{o['id']}" for o in materials["ores"] if o.get("pickaxe_tier") == "iron"] + [f"{ns}:{m['id']}" for m in materials["machines"]]
    needs_diamond = [f"{ns}:{o['id']}" for o in materials["ores"] if o.get("pickaxe_tier") == "diamond"]
    write_json(mc_tags / "mineable" / "pickaxe.json", {"replace": False, "values": pickaxe_all})
    write_json(mc_tags / "needs_stone_tool.json", {"replace": False, "values": needs_stone})
    write_json(mc_tags / "needs_iron_tool.json", {"replace": False, "values": needs_iron})
    write_json(mc_tags / "needs_diamond_tool.json", {"replace": False, "values": needs_diamond})

    print(f"Generated Java 26.3 datapack & assets: {len(all_blocks)} blocks (+loot/tags), {len(materials['ores'])} ore features, {len(all_items)} items, {len(sounds_json)} sounds, 2 custom dimensions (576-block height).")


if __name__ == "__main__":
    main()
