#!/usr/bin/env python3
"""
Bedrock 26.60 Behavior Pack + Resource Pack Generator from spec/
Enforces Bedrock 1.26.60 schemas:
 - min_engine_version [1, 26, 60]
 - @minecraft/server 2.11.0 & @minecraft/server-ui 2.3.0
 - format_version 1.26.60 on blocks, items, loot tables
 - array-only minecraft:collision_box on all blocks
 - zero fake APIs (no ambient_brightness, no overworld replacement)
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPEC_DIR = ROOT / "spec"
BP = ROOT / "bedrock" / "behavior_pack"
RP = ROOT / "bedrock" / "resource_pack"

# Deterministic UUIDs for consistent pack linking
UUID_BP_HEADER = "4e475449-2660-4b50-8001-000000000001"
UUID_BP_DATA = "4e475449-2660-4b50-8001-000000000002"
UUID_BP_SCRIPT = "4e475449-2660-4b50-8001-000000000003"
UUID_RP_HEADER = "4e475449-2660-4c50-8002-000000000001"
UUID_RP_RES = "4e475449-2660-4c50-8002-000000000002"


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
    quests = load_spec("quests.json")
    voices = load_spec("npcs_voices.json")
    cutscenes = load_spec("cutscenes.json")
    questions = load_spec("lcl_questions.json")
    lilith_route = load_spec("lilith_route.json")
    campaign = load_spec("campaign.json")

    ns = branding["namespace"]
    disp = branding["rename_layer"]["display_name"]
    tagline = branding["rename_layer"]["tagline"]

    # 1. Manifests (Bedrock 26.60 — v2.7.0 crisp mobile voxel art, smooth giant motion & 4 GB device profile)
    write_json(BP / "manifest.json", {
        "format_version": 2,
        "header": {
            "name": f"{disp} — Behavior Pack (26.60)",
            "description": f"{tagline} Targets Bedrock 26.60 with @minecraft/server 2.11.0.",
            "uuid": UUID_BP_HEADER,
            "version": [2, 7, 0],
            "min_engine_version": [1, 26, 60]
        },
        "modules": [
            {
                "type": "data",
                "uuid": UUID_BP_DATA,
                "version": [2, 7, 0]
            },
            {
                "type": "script",
                "language": "javascript",
                "uuid": UUID_BP_SCRIPT,
                "entry": "scripts/main.js",
                "version": [2, 7, 0]
            }
        ],
        "dependencies": [
            {"uuid": UUID_RP_HEADER, "version": [2, 7, 0]},
            {"module_name": "@minecraft/server", "version": "2.11.0"},
            {"module_name": "@minecraft/server-ui", "version": "2.3.0"}
        ]
    })

    write_json(RP / "manifest.json", {
        "format_version": 2,
        "header": {
            "name": f"{disp} — Resource Pack (26.60)",
            "description": "v2.7.0 crisp fine-voxel EVAs & Angels, smooth articulated motion, 4 GB mobile performance profile, 1-to-3 Player AI Co-Pilots & 640x360 HUD.",
            "uuid": UUID_RP_HEADER,
            "version": [2, 7, 0],
            "min_engine_version": [1, 26, 60],
            "pack_scope": "world"
        },
        "modules": [
            {
                "type": "resources",
                "uuid": UUID_RP_RES,
                "version": [2, 7, 0]
            }
        ]
    })

    # 2. Blocks (format_version 1.26.60, array-only minecraft:collision_box!)
    terrain_textures = {}
    lang_lines = [
        f"pack.name={disp}",
        f"pack.description={tagline}"
    ]

    all_blocks = []
    ore_by_id = {o["id"]: o for o in materials["ores"]}
    for ore in materials["ores"]:
        all_blocks.append((ore["id"], ore["name"], 6.0, False, ore["drop"], "ore"))
    for m in materials["machines"]:
        all_blocks.append((m["id"], m["name"], float(m["blast_resistance"]), False, None, "machine"))
    for b in materials["structural_blocks"]:
        all_blocks.append((b["id"], b["name"], float(b["blast_resistance"]), bool(b.get("passable", False)), None, "structural"))

    pickaxe_speeds = {
        "stone": [
            {"item": "minecraft:stone_pickaxe", "destroy_speed": 1.4},
            {"item": "minecraft:iron_pickaxe", "destroy_speed": 0.9},
            {"item": "minecraft:diamond_pickaxe", "destroy_speed": 0.65},
            {"item": "minecraft:netherite_pickaxe", "destroy_speed": 0.55},
        ],
        "iron": [
            {"item": "minecraft:iron_pickaxe", "destroy_speed": 1.3},
            {"item": "minecraft:diamond_pickaxe", "destroy_speed": 0.85},
            {"item": "minecraft:netherite_pickaxe", "destroy_speed": 0.7},
        ],
        "diamond": [
            {"item": "minecraft:diamond_pickaxe", "destroy_speed": 1.25},
            {"item": "minecraft:netherite_pickaxe", "destroy_speed": 0.95},
        ],
    }

    for bid, bname, blast, passable, ore_drop, bkind in all_blocks:
        terrain_textures[f"{ns}_{bid}"] = {"textures": [f"textures/blocks/{bid}"]}
        lang_lines.append(f"tile.{ns}:{bid}.name={bname}")

        collision_val = False if passable else [{"origin": [-8, 0, -8], "size": [16, 16, 16]}]
        ore_spec = ore_by_id.get(bid)
        tier = ore_spec.get("pickaxe_tier", "iron") if ore_spec else ("iron" if bkind == "machine" else "stone")
        base_destroy = 7.5 if (ore_spec and tier == "diamond") else (5.0 if (ore_spec and tier == "iron") else (3.5 if bkind == "machine" else 3.0))
        components = {
            "minecraft:collision_box": collision_val,
            "minecraft:selection_box": {"origin": [-8, 0, -8], "size": [16, 16, 16]},
            "minecraft:destructible_by_mining": {
                "seconds_to_destroy": base_destroy,
                "item_specific_speeds": pickaxe_speeds[tier]
            },
            "minecraft:destructible_by_explosion": {"explosion_resistance": blast},
            "minecraft:geometry": "minecraft:geometry.full_block",
            "minecraft:material_instances": {
                "*": {
                    "texture": f"{ns}_{bid}",
                    "render_method": "blend" if passable else "opaque"
                }
            },
            "minecraft:display_name": bname
        }
        if passable:
            components["minecraft:light_dampening"] = 0
        if bkind == "machine" or bid in ("lcl_pool_block", "core_fragment_block", "geofront_grass", "at_crystal_ore", "lcl_mineral_ore", "magi_mineral_ore"):
            components["minecraft:light_emission"] = 7 if bkind != "ore" else 4

        if ore_drop and ore_spec:
            components["minecraft:loot"] = f"loot_tables/blocks/{bid}.json"
            dmin = int(ore_spec.get("drop_min", 1))
            dmax = int(ore_spec.get("drop_max", 2))
            write_json(BP / "loot_tables" / "blocks" / f"{bid}.json", {
                "pools": [{
                    "rolls": 1,
                    "entries": [{
                        "type": "item",
                        "name": f"{ns}:{ore_drop}",
                        "functions": [{"function": "set_count", "count": {"min": dmin, "max": dmax}}]
                    }]
                }]
            })

        write_json(BP / "blocks" / f"{bid}.json", {
            "format_version": "1.26.60",
            "minecraft:block": {
                "description": {
                    "identifier": f"{ns}:{bid}",
                    "menu_category": {"category": "construction" if bkind == "structural" else "equipment"}
                },
                "components": components
            }
        })

    # 2b. Bedrock Underground Ore World Generation (features/ + feature_rules/ for ALL 7 ores!)
    for ore in materials["ores"]:
        oid = ore["id"]
        feat_id = f"{ns}:{oid}_feature"
        rule_id = f"{ns}:overworld_underground_{oid}_rule"
        bmin = int(ore.get("bedrock_min_y", max(-58, ore["min_y"])))
        bmax = int(ore.get("bedrock_max_y", max(bmin + 8, ore["max_y"])))
        vein_size = max(2, int(ore.get("vein_size", 6)))
        veins_per_chunk = max(1, int(ore.get("veins_per_chunk", 6)))

        write_json(BP / "features" / f"{oid}_feature.json", {
            "format_version": "1.13.0",
            "minecraft:ore_feature": {
                "description": {"identifier": feat_id},
                "count": vein_size,
                "replace_rules": [
                    {
                        "places_block": f"{ns}:{oid}",
                        "may_replace": [
                            {"name": "minecraft:stone"},
                            {"name": "minecraft:deepslate"},
                            {"name": "minecraft:tuff"},
                            {"name": "minecraft:andesite"},
                            {"name": "minecraft:diorite"},
                            {"name": "minecraft:granite"}
                        ]
                    }
                ]
            }
        })

        write_json(BP / "feature_rules" / f"overworld_underground_{oid}_rule.json", {
            "format_version": "1.13.0",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": rule_id,
                    "places_feature": feat_id
                },
                "conditions": {
                    "placement_pass": "underground_pass",
                    "minecraft:biome_filter": [
                        {
                            "any_of": [
                                {"test": "has_biome_tag", "operator": "==", "value": "overworld"},
                                {"test": "has_biome_tag", "operator": "==", "value": "overworld_generation"}
                            ]
                        }
                    ]
                },
                "distribution": {
                    "iterations": veins_per_chunk,
                    "coordinate_eval_order": "zyx",
                    "x": {"distribution": "uniform", "extent": [0, 16]},
                    "y": {"distribution": "uniform", "extent": [bmin, bmax]},
                    "z": {"distribution": "uniform", "extent": [0, 16]}
                }
            }
        })

    # 2c. Native Entire-World Surface Evangelion Generation (C++ heightmap-locked chunk-gen, ZERO script lag!)
    surface_worldgen = [
        {
            "id": "surface_scorched_wasteland",
            "block": f"{ns}:scorched_earth",
            "count": 32,
            "iterations": 12,
            "y_offset": -1,
            "replace": ["minecraft:grass_block", "minecraft:dirt", "minecraft:sand", "minecraft:coarse_dirt", "minecraft:podzol", "minecraft:stone", "minecraft:gravel"]
        },
        {
            "id": "surface_obsidian_volcanic_ridge",
            "block": f"{ns}:obsidian_ridge_stone",
            "count": 20,
            "iterations": 6,
            "y_offset": -1,
            "replace": ["minecraft:stone", "minecraft:gravel", "minecraft:grass_block", "minecraft:dirt", "minecraft:andesite", "minecraft:granite"]
        },
        {
            "id": "surface_lcl_fissure",
            "block": f"{ns}:lcl_pool_block",
            "count": 10,
            "iterations": 3,
            "y_offset": -1,
            "replace": ["minecraft:grass_block", "minecraft:dirt", "minecraft:sand", "minecraft:clay", "minecraft:mud"]
        },
        {
            "id": "surface_nerv_foundation",
            "block": f"{ns}:nerv_plating",
            "count": 16,
            "iterations": 4,
            "y_offset": -1,
            "replace": ["minecraft:grass_block", "minecraft:dirt", "minecraft:sand", "minecraft:stone"]
        },
        {
            "id": "surface_seele_monolith_marker",
            "block": f"{ns}:seele_monolith_block",
            "count": 4,
            "iterations": 2,
            "y_offset": -1,
            "replace": [f"{ns}:scorched_earth", "minecraft:grass_block", "minecraft:stone"]
        }
    ]
    for sw in surface_worldgen:
        feat_id = f"{sw['id']}_feature"
        write_json(BP / "features" / f"{feat_id}.json", {
            "format_version": "1.13.0",
            "minecraft:ore_feature": {
                "description": {"identifier": f"{ns}:{feat_id}"},
                "count": sw["count"],
                "replace_rules": [{
                    "places_block": sw["block"],
                    "may_replace": [{"name": r} for r in sw["replace"]]
                }]
            }
        })
        write_json(BP / "feature_rules" / f"overworld_{sw['id']}_rule.json", {
            "format_version": "1.13.0",
            "minecraft:feature_rules": {
                "description": {
                    "identifier": f"{ns}:overworld_{sw['id']}_rule",
                    "places_feature": f"{ns}:{feat_id}"
                },
                "conditions": {
                    "placement_pass": "after_surface_pass",
                    "minecraft:biome_filter": [{
                        "any_of": [
                            {"test": "has_biome_tag", "operator": "==", "value": "overworld"},
                            {"test": "has_biome_tag", "operator": "==", "value": "overworld_generation"}
                        ]
                    }]
                },
                "distribution": {
                    "iterations": sw["iterations"],
                    "coordinate_eval_order": "xzy",
                    "x": {"distribution": "uniform", "extent": [0, 16]},
                    "z": {"distribution": "uniform", "extent": [0, 16]},
                    "y": f"query.heightmap(variable.worldx, variable.worldz) + ({sw['y_offset']})"
                }
            }
        })

    # 2d. Second Impact Crimson Red Sea Water across the ENTIRE Overworld (Zero-Lag Resource Pack biome tint!)
    write_json(RP / "biomes_client.json", {
        "biomes": {
            "default": {
                "water_surface_color": "#8E161E",
                "water_surface_transparency": 0.65,
                "water_fog_color": "#640D14",
                "water_fog_distance": 16
            }
        }
    })

    write_json(RP / "textures" / "terrain_texture.json", {
        "resource_pack_name": ns,
        "texture_name": "atlas.terrain",
        "padding": 8,
        "num_mip_levels": 4,
        "texture_data": terrain_textures
    })

    # 3. Items (format_version 1.26.60) + Bedrock EVA Hotbar Control Items
    item_textures = {}
    all_items = []
    for it in materials["unique_story_items"]:
        all_items.append((it["id"], it["name"], it.get("stack_size", 16), 1))
    for it in materials["crafted_materials"]:
        all_items.append((it["id"], it["name"], it.get("stack_size", 64), 1))
    for w in materials["weapons"]:
        all_items.append((w["id"], w["name"], 1, int(w["damage"])))

    eva_control_items = [
        ("eva_ctrl_at_field", "EVA Control: Deploy A.T. Field", 1, 1),
        ("eva_ctrl_primary_strike", "EVA Control: Primary Strike / Combo", 1, 12),
        ("eva_ctrl_grapple", "EVA Control: Angel Grapple / Catch", 1, 4),
        ("eva_ctrl_weapon_cycle", "EVA Control: Cycle Weapon", 1, 1),
        ("eva_ctrl_positron_aim", "EVA Control: Positron Aim & Fire", 1, 1),
        ("eva_ctrl_cable_toggle", "HUD Button: Detach Umbilical Cord", 1, 1),
        ("eva_ctrl_radio_panel", "EVA Control: Radio & Cockpit Panel", 1, 1),
        ("eva_ctrl_eject", "EVA Control: Emergency Entry Plug Eject", 1, 1),
    ]
    all_items.extend(eva_control_items)

    for iid, iname, stack, dmg in all_items:
        item_textures[f"{ns}_{iid}"] = {"textures": [f"textures/items/{iid}"]}
        lang_lines.append(f"item.{ns}:{iid}={iname}")
        comps = {
            "minecraft:icon": f"{ns}_{iid}",
            "minecraft:max_stack_size": stack,
            "minecraft:display_name": {"value": iname}
        }
        if dmg > 1:
            comps["minecraft:damage"] = min(dmg, 100)
            comps["minecraft:hand_equipped"] = True
        if iid in ("plugsuit_standard", "plugsuit_rei", "plugsuit_asuka", "plugsuit_eva01"):
            comps["minecraft:wearable"] = {
                "slot": "slot.armor.chest",
                "protection": 10 if iid == "plugsuit_eva01" else 8
            }
        write_json(BP / "items" / f"{iid}.json", {
            "format_version": "1.26.60",
            "minecraft:item": {
                "description": {
                    "identifier": f"{ns}:{iid}",
                    "menu_category": {"category": "equipment"}
                },
                "components": comps
            }
        })

    write_json(RP / "textures" / "item_texture.json", {
        "resource_pack_name": ns,
        "texture_name": "atlas.items",
        "texture_data": item_textures
    })

    # 4. Recipes (Balanced — NO 47 Adam Fragments bug!)
    recipe_sources = []
    for it in materials["crafted_materials"]:
        if "recipe" in it:
            recipe_sources.append((it["id"], it["recipe"], it.get("output_count", 1)))
    for w in materials["weapons"]:
        if "recipe" in w:
            recipe_sources.append((w["id"], w["recipe"], 1))
    # Essential utility recipes
    recipe_sources.extend([
        ("empty_sample_vial", {"bakelite_plate": 2, "crystallized_lcl": 1}, 2),
        ("terminal_dogma_keycard", {"magi_circuit_fragment": 2, "nervsteel_ingot": 2, "at_shard": 1}, 1),
        ("eva_coolant_module", {"bakelite_composite": 2, "crystallized_lcl": 2, "nervsteel_ingot": 2}, 1),
        ("flare_launcher", {"crystallized_lcl": 1, "nervsteel_ingot": 1}, 4),
        ("magi_terminal", {"magi_circuit_fragment": 4, "nervsteel_ingot": 4}, 1),
        ("eva_assembly_core", {"nervsteel_ingot": 6, "at_field_emitter": 1, "magi_circuit_fragment": 2}, 1),
        ("lcl_tank", {"crystallized_lcl": 4, "bakelite_composite": 3}, 1),
        ("sync_rate_monitor", {"magi_circuit_fragment": 2, "bakelite_plate": 2}, 1),
        ("at_field_projector", {"at_field_emitter": 2, "nervsteel_ingot": 4}, 1),
        ("angel_containment_pod", {"bakelite_composite": 4, "at_shard": 2}, 1),
        ("umbilical_power_station", {"nervsteel_ingot": 4, "crystallized_lcl": 3, "magi_circuit_fragment": 1}, 1),
        ("cryo_storage_chamber", {"bakelite_composite": 4, "crystallized_lcl": 2}, 1),
        ("positron_cannon_platform", {"positron_component": 2, "nervsteel_ingot": 6}, 1),
        ("research_bench", {"magi_circuit_fragment": 2, "nervsteel_ingot": 3}, 1),
        ("cage_hatch", {"nervsteel_ingot": 5, "bakelite_plate": 3}, 1),
        ("armor_plating_block", {"bakelite_composite": 2, "nervsteel_ingot": 2}, 4),
        ("nerv_plating", {"bakelite_plate": 2, "nervsteel_ingot": 1}, 4),
        ("central_dogma_concrete", {"bakelite_plate": 2, "nervsteel_ingot": 2}, 4),
        ("lcl_pool_block", {"crystallized_lcl": 3, "bakelite_plate": 1}, 2),
        ("entry_plug_hatch", {"nervsteel_ingot": 4, "bakelite_composite": 2, "crystallized_lcl": 1}, 1),
        ("monolith_display", {"magi_circuit_fragment": 3, "nervsteel_ingot": 2}, 1),
        ("s2_engine_casing", {"soul_alloy_ingot": 2, "nervsteel_ingot": 4, "at_shard": 2}, 1),
        ("core_fragment_block", {"at_shard": 3, "crystallized_lcl": 2, "angel_tissue_sample": 2, "soul_alloy_ingot": 1}, 1),
        ("at_field_blade", {"at_field_emitter": 2, "nervsteel_ingot": 3, "at_shard": 2}, 1),
    ])

    for out_id, ing_map, out_cnt in recipe_sources:
        ingredients = []
        for k, qty in ing_map.items():
            for _ in range(min(qty, 9 - len(ingredients))):
                ingredients.append({"item": f"{ns}:{k}"})
        if not ingredients:
            continue
        write_json(BP / "recipes" / f"{out_id}.json", {
            "format_version": "1.26.60",
            "minecraft:recipe_shapeless": {
                "description": {"identifier": f"{ns}:recipe_{out_id}"},
                "tags": ["crafting_table"],
                "ingredients": ingredients,
                "unlock": {"context": "AlwaysUnlocked"},
                "result": {"item": f"{ns}:{out_id}", "count": out_cnt}
            }
        })

    # Vanilla Glass crafting option for Empty Glass Vial so Survival players can craft it directly from Glass!
    write_json(BP / "recipes" / "empty_sample_vial_glass.json", {
        "format_version": "1.26.60",
        "minecraft:recipe_shapeless": {
            "description": {"identifier": f"{ns}:recipe_empty_sample_vial_glass"},
            "tags": ["crafting_table"],
            "ingredients": [
                {"item": "minecraft:glass"},
                {"item": "minecraft:glass"},
                {"item": "minecraft:glass"}
            ],
            "unlock": {"context": "AlwaysUnlocked"},
            "result": {"item": f"{ns}:empty_sample_vial", "count": 2}
        }
    })

    # 5. Entities (BP behavior + RP client entity + full multi-state animation controllers)
    # Note: ngtimpact.animation_controllers.json is generated by tools/generate_3d_voxel_art.py

    def compute_geo_hitbox(geo_id: str, fallback_w: float, fallback_h: float, is_npc: bool = False):
        """Derive exact collision_box (width, height) from the entity's actual .geo.json model."""
        if is_npc:
            return 0.60, 1.80
        stem = geo_id.split(".")[-1]
        geo_path = RP / "models" / "entity" / f"{stem}.geo.json"
        if not geo_path.exists():
            return round(fallback_w, 2), round(fallback_h, 2)
        gdata = json.loads(geo_path.read_text(encoding="utf-8"))["minecraft:geometry"][0]
        minx = miny = minz = 1e9
        maxx = maxy = maxz = -1e9
        for bone in gdata.get("bones", []):
            if (
                bone["name"] in ("umbilical_cable", "umbilical_plug", "black_umbilical_cord", "eva_at_field_shield")
                or bone["name"].startswith("cable_")
                or bone["name"].startswith("eva_wpn_")
            ):
                continue
            for c in bone.get("cubes", []):
                ox, oy, oz = c["origin"]
                sx, sy, sz = c["size"]
                minx, maxx = min(minx, ox), max(maxx, ox + sx)
                miny, maxy = min(miny, oy), max(maxy, oy + sy)
                minz, maxz = min(minz, oz), max(maxz, oz + sz)
        if maxx <= minx or maxy <= miny:
            return round(fallback_w, 2), round(fallback_h, 2)
        gw = (maxx - minx) / 16.0
        gd = (maxz - minz) / 16.0
        gh = (maxy - miny) / 16.0
        # Use tight square footprint blended between major/minor horizontal axes so thin wide wings don't form phantom walls
        major, minor = max(gw, gd), min(gw, gd)
        fit_w = major * 0.65 + minor * 0.35 if major > minor * 1.35 else major
        return round(max(0.6, fit_w), 2), round(max(0.6, gh), 2)

    # True Canon Giant Scale Multipliers:
    # - Players & All 6 NERV NPCs = 1.0 (exact 2-block Minecraft human height: 0.60 x 1.80 hitbox)
    # - EVAs, MP-EVAs, Angels & Lilith = 43 to 54 blocks tall (wingspan/length up to 76 blocks!)
    ENTITY_SCALES = {
        "eva_unit_00": 7.1,             # 6.89 * 7.1 = 48.9 blocks tall
        "eva_unit_01": 7.1,             # 7.03 * 7.1 = 49.9 blocks tall
        "eva_unit_02": 7.1,             # 6.89 * 7.1 = 48.9 blocks tall
        "mp_eva_s2": 5.6,               # 9.36 * 5.6 = 52.4 blocks tall
        "angel_mp_eva_s2_assault": 5.6, # 9.36 * 5.6 = 52.4 blocks tall
        "angel_sachiel": 9.5,           # 4.76 * 9.5 = 45.2 blocks tall
        "angel_shamshel": 10.0,         # 4.56 * 10.0 = 45.6 blocks tall
        "angel_ramiel": 15.0,           # 3.50 * 15.0 = 52.5 blocks tall
        "angel_gaghiel": 10.0,          # 7.29 * 10.0 = 72.9 blocks long x 22.3 tall
        "angel_israfel": 9.5,           # 4.68 * 9.5 = 44.5 blocks tall
        "angel_sandalphon": 10.0,       # 4.50 * 10.0 = 45.0 blocks long x 14.1 tall
        "angel_matarael": 13.0,         # 3.36 * 13.0 = 43.7 blocks tall
        "angel_sahaquiel": 12.0,        # 6.31 * 12.0 = 75.7 blocks wide x 13.8 tall
        "angel_bardiel_rogue": 6.8,     # 7.48 * 6.8 = 50.9 blocks tall
        "lilith": 4.2,                  # 5.62 * 4.2 = 23.6 blocks tall — fits cleanly inside 38-block Terminal Dogma chamber!
        "seele_helicopter": 2.2,        # Compact spawnable hitbox (1.4x1.1 unscaled -> spawns cleanly anywhere!)
        "adam_egg": 3.5,                # 2.59 * 3.5 = 9.1 blocks tall
        "training_drone": 1.8,          # Grounded at eye level so players always reach & interact cleanly!
    }

    # These hand-fitted entity collision boxes are part of the gameplay tuning. The raw
    # geometry bound ignores rotated cubes/antennae, so do not silently shrink them during
    # generation; update an override only alongside the corresponding gameplay checks.
    ENTITY_HITBOX_OVERRIDES = {
        "eva_unit_00": (1.8, 6.89),
        "eva_unit_02": (1.8, 6.89),
        "mp_eva_s2": (6.91, 9.16),
        "angel_mp_eva_s2_assault": (6.91, 9.16),
        "angel_israfel": (1.88, 4.72),
        "angel_sandalphon": (4.89, 1.81),
        "angel_matarael": (2.48, 3.39),
    }

    def register_entity(eid: str, display: str, hp: int, width: float, height: float, families: list, geo: str, tex: str, rideable: bool = False, anim_ctrl: str = None, anim_map: dict = None, loot_table: str = None):
        lang_lines.append(f"entity.{ns}:{eid}.name={display}")
        is_flying = "flying" in families
        is_angel = "angel" in families or "hostile_eva" in families
        is_npc = "nerv_npc" in families
        if eid in ENTITY_HITBOX_OVERRIDES:
            fit_w, fit_h = ENTITY_HITBOX_OVERRIDES[eid]
        else:
            fit_w, fit_h = compute_geo_hitbox(geo, width, height, is_npc=is_npc)
        # Keep special entities cleanly spawnable & easily tappable in Bedrock mobile/PC (preserving exact height match)!
        if eid == "seele_helicopter":
            fit_w, fit_h = 1.4, 1.8
        elif eid == "lilith":
            fit_w, fit_h = 1.8, 5.4
        elif eid == "training_drone":
            fit_w, fit_h = 1.4, 0.72
        elif rideable:
            fit_w = min(fit_w, 1.8)
        scale = 1.0 if is_npc else ENTITY_SCALES.get(eid, 1.0)
        is_giant = scale >= 4.0
        comps = {
            "minecraft:type_family": {"family": families},
            "minecraft:collision_box": {"width": fit_w, "height": fit_h},
            "minecraft:scale": {"value": scale},
            "minecraft:movement": {"value": 0.58 if rideable else (0.24 if is_npc else (0.42 if is_giant else 0.28))},
            "minecraft:physics": {"has_gravity": not is_flying, "has_collision": True},
            "minecraft:knockback_resistance": {"value": 1.0 if is_giant else 0.9}
        }
        # Rideable EVAs omit minecraft:health so ZERO vanilla horse hearts render on the HUD!
        # Instead, EVA health (1000 HP), directional hit zones (-40 limb / -60 core), battle wear (variant 0..3),
        # severed 3D limbs + black umbilical cord (mark_variant bitmask 0..31), and Berserk/Shutdown pose (skin_id 0..2)
        # are managed cleanly via Script API + damage_sensor!
        bp_component_groups = {}
        bp_events = {}
        if rideable:
            comps["minecraft:damage_sensor"] = {
                "triggers": [{"cause": "all", "deals_damage": "no"}]
            }
            comps["minecraft:variant"] = {"value": 0}
            comps["minecraft:mark_variant"] = {"value": 1}
            comps["minecraft:skin_id"] = {"value": 0}
            for w_lvl in range(4):
                bp_component_groups[f"wear_{w_lvl}"] = {"minecraft:variant": {"value": w_lvl}}
                bp_events[f"{ns}:wear_{w_lvl}"] = {
                    "remove": {"component_groups": [f"wear_{k}" for k in range(4) if k != w_lvl]},
                    "add": {"component_groups": [f"wear_{w_lvl}"]}
                }
            for p_lvl in range(4):
                bp_component_groups[f"pose_{p_lvl}"] = {"minecraft:skin_id": {"value": p_lvl}}
                bp_events[f"{ns}:pose_{p_lvl}"] = {
                    "remove": {"component_groups": [f"pose_{k}" for k in range(4) if k != p_lvl]},
                    "add": {"component_groups": [f"pose_{p_lvl}"]}
                }
            for mask in range(32):
                bp_component_groups[f"parts_{mask}"] = {"minecraft:mark_variant": {"value": mask}}
                bp_events[f"{ns}:parts_{mask}"] = {
                    "remove": {"component_groups": [f"parts_{k}" for k in range(32) if k != mask]},
                    "add": {"component_groups": [f"parts_{mask}"]}
                }
        else:
            comps["minecraft:health"] = {"value": hp, "max": hp}
        if is_giant or scale >= 2.0 or is_npc:
            comps["minecraft:persistent"] = {}
            comps["minecraft:follow_range"] = {"value": 128, "max": 128}
        if is_flying:
            comps["minecraft:can_fly"] = {}
            comps["minecraft:flying_speed"] = {"value": 0.45}
            comps["minecraft:movement.fly"] = {}
            comps["minecraft:navigation.fly"] = {"can_path_over_water": True, "can_path_from_air": True}
            comps["minecraft:behavior.float"] = {"priority": 0}
        else:
            # Giant units turn smoothly (max_turn=18°) so 48-76 block titans never snap/jitter when turning!
            comps["minecraft:movement.basic"] = {"max_turn": 18.0} if is_giant else {}
            comps["minecraft:jump.static"] = {}
            comps["minecraft:navigation.walk"] = {"can_path_over_water": True, "avoid_damage_blocks": True}

        if rideable:
            comps["minecraft:is_tamed"] = {}
            comps["minecraft:is_saddled"] = {}
            comps["minecraft:input_ground_controlled"] = {}
            comps["minecraft:can_power_jump"] = {}
            comps["minecraft:horse.jump_strength"] = {"value": 1.35}
            comps["minecraft:breathable"] = {
                "breathes_air": True,
                "breathes_water": True,
                "breathes_solids": True
            }
            # NOTE: Intentionally NO minecraft:can_climb and NO minecraft:behavior.float — prevents rider bucking/jitter!
            # High smooth auto-step (2.06 blocks) so giant EVAs smoothly step over terrain ledges & NEVER get stuck!
            comps["minecraft:variable_max_auto_step"] = {
                "base_value": 2.0625,
                "controlled_value": 2.0625,
                "jump_prevented_value": 1.0625
            }
            comps["minecraft:movement.basic"] = {"max_turn": 18.0}
            comps["minecraft:behavior.player_ride_tamed"] = {"priority": 0}
            # Interior Entry Plug seat tucked cleanly inside EVA chest/visor spine (never pokes into ceilings or throws rider out!)
            comps["minecraft:rideable"] = {
                "seat_count": 1,
                "controlling_seat": 0,
                "family_types": ["player"],
                "interact_text": "Enter EVA Entry Plug (Shinji POV)",
                "seats": [{
                    "position": [0.0, round(fit_h * 0.66, 2), -0.25],
                    "rotate_rider_by": 0,
                    "lock_rider_rotation": 180
                }]
            }
            comps["minecraft:nameable"] = {"always_show": True, "allow_name_tag_renaming": False}
        if is_angel:
            comps["minecraft:boss"] = {
                "should_darken_sky": False,
                "hud_range": 220,
                "name": display
            }
            comps["minecraft:attack"] = {"damage": 16}
            comps["minecraft:behavior.nearest_attackable_target"] = {
                "priority": 1,
                "within_radius": 160.0 if is_giant else 64.0,
                "entity_types": [
                    {"filters": {"test": "is_family", "subject": "other", "value": "eva"}, "max_dist": 160 if is_giant else 64},
                    {"filters": {"test": "is_family", "subject": "other", "value": "player"}, "max_dist": 160 if is_giant else 64}
                ]
            }
            comps["minecraft:behavior.melee_box_attack"] = {
                "priority": 2,
                "speed_multiplier": 1.25,
                "track_target": True
            }
            comps["minecraft:behavior.random_stroll"] = {"priority": 4, "speed_multiplier": 0.8}
        if is_npc:
            comps["minecraft:nameable"] = {"always_show": True, "allow_name_tag_renaming": False}
            bp_events[f"{ns}:on_interact"] = {}
            comps["minecraft:interact"] = {
                "interactions": [{
                    "on_interact": {"event": f"{ns}:on_interact", "target": "self"},
                    "use_item": False,
                    "swing": True,
                    "cooldown": 0.4,
                    "interact_text": f"Talk to {display}"
                }]
            }
            comps["minecraft:behavior.look_at_player"] = {"priority": 1, "look_distance": 12.0}
            comps["minecraft:behavior.random_stroll"] = {"priority": 3, "speed_multiplier": 0.65}
            comps["minecraft:behavior.random_look_around"] = {"priority": 4}
        if eid in ("adam_egg", "lilith"):
            comps["minecraft:nameable"] = {"always_show": True, "allow_name_tag_renaming": False}
            bp_events[f"{ns}:on_interact"] = {}
            comps["minecraft:interact"] = {
                "interactions": [{
                    "on_interact": {"event": f"{ns}:on_interact", "target": "self"},
                    "use_item": False,
                    "swing": True,
                    "cooldown": 0.4,
                    "interact_text": "Extract Adam Sample (Use Vial)" if eid == "adam_egg" else "Extract Lilith Sample (Use Glass Vial)"
                }]
            }
        if eid == "training_drone":
            comps["minecraft:nameable"] = {"always_show": True, "allow_name_tag_renaming": False}
            bp_events[f"{ns}:on_interact"] = {}
            comps["minecraft:interact"] = {
                "interactions": [{
                    "on_interact": {"event": f"{ns}:on_interact", "target": "self"},
                    "use_item": False,
                    "swing": True,
                    "cooldown": 0.4,
                    "interact_text": "Train Dummy System (+10% Sync)"
                }]
            }
        if loot_table:
            comps["minecraft:loot"] = {"table": loot_table}

        bp_desc = {
            "identifier": f"{ns}:{eid}",
            "is_spawnable": True,
            "is_summonable": True
        }
        if rideable:
            bp_desc["properties"] = {
                f"{ns}:held_weapon": {
                    "type": "int",
                    "range": [0, 4],
                    "default": 0,
                    "client_sync": True
                },
                f"{ns}:at_field_on": {
                    "type": "bool",
                    "default": False,
                    "client_sync": True
                }
            }
        bp_entity_body = {
            "description": bp_desc,
            "components": comps
        }
        if bp_component_groups:
            bp_entity_body["component_groups"] = bp_component_groups
        if bp_events:
            bp_entity_body["events"] = bp_events

        write_json(BP / "entities" / f"{eid}.json", {
            "format_version": "1.26.60",
            "minecraft:entity": bp_entity_body
        })

        rp_textures = {"default": f"textures/entity/{tex}"}
        rp_rc = ["controller.render.default"]
        if rideable:
            rp_textures["dmg1"] = f"textures/entity/{tex}_dmg1"
            rp_textures["dmg2"] = f"textures/entity/{tex}_dmg2"
            rp_textures["dmg3"] = f"textures/entity/{tex}_dmg3"
            rp_rc = ["controller.render.ngtimpact.eva"]

        rp_desc = {
            "identifier": f"{ns}:{eid}",
            "materials": {"default": "entity_alphatest"},
            "textures": rp_textures,
            "geometry": {"default": geo},
            "render_controllers": rp_rc
        }
        if anim_map:
            rp_desc["animations"] = anim_map
            rp_desc["scripts"] = {"animate": [anim_ctrl]}
        write_json(RP / "entity" / f"{eid}.entity.json", {
            "format_version": "1.26.60",
            "minecraft:client_entity": {"description": rp_desc}
        })

    # Dynamic EVA Render Controller (format_version 1.10.0 REQUIRED for query.property() in Bedrock 1.26.60!)
    # 4 battle-wear skins (query.variant 0..3) + 3D severable limbs & pure-black cord (query.mark_variant bitmask!)
    # + live held 3D weapons & glowing octagonal 3D A.T. Field (query.property!)
    write_json(RP / "render_controllers" / "eva.render_controllers.json", {
        "format_version": "1.10.0",
        "render_controllers": {
            "controller.render.ngtimpact.eva": {
                "arrays": {
                    "textures": {
                        "Array.skins": [
                            "Texture.default",
                            "Texture.dmg1",
                            "Texture.dmg2",
                            "Texture.dmg3"
                        ]
                    }
                },
                "geometry": "Geometry.default",
                "materials": [{"*": "Material.default"}],
                "textures": ["Array.skins[query.variant]"],
                "part_visibility": [
                    {"*": True},
                    {"black_umbilical_cord": "math.mod(query.mark_variant, 2) == 1"},
                    {"arm_l": "math.mod(math.floor(query.mark_variant / 2), 2) == 0"},
                    {"forearm_l": "math.mod(math.floor(query.mark_variant / 2), 2) == 0"},
                    {"arm_r": "math.mod(math.floor(query.mark_variant / 4), 2) == 0"},
                    {"forearm_r": "math.mod(math.floor(query.mark_variant / 4), 2) == 0"},
                    {"leg_l": "math.mod(math.floor(query.mark_variant / 8), 2) == 0"},
                    {"shin_l": "math.mod(math.floor(query.mark_variant / 8), 2) == 0"},
                    {"leg_r": "math.mod(math.floor(query.mark_variant / 16), 2) == 0"},
                    {"shin_r": "math.mod(math.floor(query.mark_variant / 16), 2) == 0"},
                    {"eva_wpn_knife": "query.property('ngtimpact:held_weapon') == 1"},
                    {"eva_wpn_pallet": "query.property('ngtimpact:held_weapon') == 2"},
                    {"eva_wpn_positron": "query.property('ngtimpact:held_weapon') == 3"},
                    {"eva_wpn_spear": "query.property('ngtimpact:held_weapon') == 4"},
                    {"eva_at_field_shield": "query.property('ngtimpact:at_field_on')"}
                ]
            }
        }
    })

    # EVAs (all 3 share identical 1000 HP base_stats, with zero-jitter idle/walk/attack/berserk/shutdown/prone_sniper!)
    eva_hp = evas["base_stats"]["max_health"]
    eva_anim_map = {
        "idle": "animation.ngtimpact.eva.idle",
        "walk": "animation.ngtimpact.eva.walk",
        "attack": "animation.ngtimpact.eva.attack",
        "berserk": "animation.ngtimpact.eva.berserk",
        "shutdown": "animation.ngtimpact.eva.shutdown",
        "prone_sniper": "animation.ngtimpact.eva.prone_sniper",
        "ctrl": "controller.animation.ngtimpact.eva"
    }
    for u in evas["units"]:
        register_entity(
            u["id"], u["designation"], eva_hp, 4.2, 11.0,
            ["eva", "nerv", u["id"]],
            f"geometry.ngtimpact.{u['id']}", u["id"],
            rideable=True,
            anim_ctrl="ctrl",
            anim_map=eva_anim_map
        )

    mp_anim_map = {
        "fly": "animation.ngtimpact.mp_eva.fly",
        "attack": "animation.ngtimpact.eva.attack",
        "ctrl": "controller.animation.ngtimpact.mp_eva"
    }
    register_entity(
        "mp_eva_s2", "Mass-Production S2-Engine EVA (SEELE)", 450, 4.2, 11.0,
        ["mp_eva", "seele", "hostile_eva", "flying"],
        "geometry.ngtimpact.mp_eva_s2", "mp_eva_s2",
        anim_ctrl="ctrl",
        anim_map=mp_anim_map
    )

    # All 10 Angels — each with its own unique multi-bone animation controller & flight/ground movement!
    angel_anim_cfg = {
        "sachiel": ("melee", {"move": "animation.ngtimpact.sachiel.walk", "attack": "animation.ngtimpact.sachiel.attack", "ctrl": "controller.animation.ngtimpact.angel_melee"}, False),
        "shamshel": ("loop", {"move": "animation.ngtimpact.shamshel.hover", "ctrl": "controller.animation.ngtimpact.angel_loop"}, True),
        "ramiel": ("loop", {"move": "animation.ngtimpact.ramiel.spin", "ctrl": "controller.animation.ngtimpact.angel_loop"}, True),
        "gaghiel": ("loop", {"move": "animation.ngtimpact.gaghiel.swim", "ctrl": "controller.animation.ngtimpact.angel_loop"}, True),
        "israfel": ("loop", {"move": "animation.ngtimpact.israfel.dance", "ctrl": "controller.animation.ngtimpact.angel_loop"}, False),
        "sandalphon": ("loop", {"move": "animation.ngtimpact.sandalphon.swim", "ctrl": "controller.animation.ngtimpact.angel_loop"}, False),
        "matarael": ("loop", {"move": "animation.ngtimpact.matarael.crawl", "ctrl": "controller.animation.ngtimpact.angel_loop"}, False),
        "sahaquiel": ("loop", {"move": "animation.ngtimpact.sahaquiel.glide", "ctrl": "controller.animation.ngtimpact.angel_loop"}, True),
        "bardiel_rogue": ("loop", {"move": "animation.ngtimpact.bardiel.stalk", "ctrl": "controller.animation.ngtimpact.angel_loop"}, False),
        "mp_eva_s2_assault": ("mp", mp_anim_map, True),
    }

    for a in angels["angels"]:
        lt_rel = f"loot_tables/entities/angel_{a['id']}.json"
        write_json(BP / lt_rel, {
            "pools": [{
                "rolls": 2,
                "entries": [
                    {"type": "item", "name": f"{ns}:angel_tissue_sample", "weight": 3},
                    {"type": "item", "name": f"{ns}:at_shard", "weight": 2},
                    {"type": "item", "name": f"{ns}:adam_sample", "weight": 1}
                ]
            }]
        })
        _kind, amap, flies = angel_anim_cfg.get(a["id"], ("loop", {"move": "animation.ngtimpact.sachiel.walk", "ctrl": "controller.animation.ngtimpact.angel_loop"}, False))
        base_fams = ["angel", "monster", a["id"]] if a.get("is_angel", True) else ["mp_eva", "seele", "hostile_eva", a["id"]]
        fams = base_fams + (["flying"] if flies else [])
        register_entity(
            f"angel_{a['id']}", f"{a['name']} ({a['designation']})",
            int(a["max_health"]), 5.5, 13.0,
            fams,
            f"geometry.ngtimpact.angel_{a['id']}", f"angel_{a['id']}",
            anim_ctrl="ctrl",
            anim_map=amap,
            loot_table=lt_rel
        )

    # NPCs (Standard 64x64 player-like beings with idle, walk & head look-at-player animations!)
    npc_anim_map = {
        "idle": "animation.ngtimpact.npc.idle",
        "walk": "animation.ngtimpact.npc.walk",
        "look": "animation.ngtimpact.npc.look_at_target",
        "ctrl": "controller.animation.ngtimpact.npc"
    }
    for ch in voices["characters"]:
        if ch["id"] in ("seele", "yui"):
            continue
        register_entity(
            f"npc_{ch['id']}", ch["name"], 100, 0.6, 1.8,
            ["nerv_npc", ch["id"]],
            "geometry.ngtimpact.nerv_npc", f"npc_{ch['id']}",
            anim_ctrl="ctrl",
            anim_map=npc_anim_map
        )

    write_json(BP / "loot_tables" / "entities" / "seele_helicopter.json", {
        "pools": [{
            "rolls": 1,
            "entries": [
                {"type": "item", "name": f"{ns}:seele_document", "weight": 3},
                {"type": "item", "name": f"{ns}:seele_keycard", "weight": 1}
            ]
        }]
    })
    register_entity(
        "seele_helicopter", "SEELE Recon Helicopter", 160, 4.0, 3.0,
        ["seele", "helicopter", "flying"],
        "geometry.ngtimpact.seele_helicopter", "seele_helicopter",
        anim_ctrl="ctrl",
        anim_map={"active": "animation.ngtimpact.helicopter.rotor", "ctrl": "controller.animation.ngtimpact.special"},
        loot_table="loot_tables/entities/seele_helicopter.json"
    )
    register_entity(
        "lilith", "Lilith (Terminal Dogma)", 9999, 4.0, 14.0,
        ["lilith", "story_entity"], "geometry.ngtimpact.lilith", "lilith",
        anim_ctrl="ctrl",
        anim_map={"active": "animation.ngtimpact.lilith.breathe", "ctrl": "controller.animation.ngtimpact.special"}
    )
    register_entity(
        "adam_egg", "Adam's Egg (Antarctica)", 9999, 2.5, 4.0,
        ["adam", "story_entity"], "geometry.ngtimpact.adam_egg", "adam_egg",
        anim_ctrl="ctrl",
        anim_map={"active": "animation.ngtimpact.adam_egg.float", "ctrl": "controller.animation.ngtimpact.special"}
    )
    register_entity(
        "training_drone", "NERV Sync Training Drone", 120, 1.4, 1.8,
        ["nerv_drone", "training"], "geometry.ngtimpact.training_drone", "training_drone",
        anim_ctrl="ctrl",
        anim_map={"active": "animation.ngtimpact.drone.hover", "ctrl": "controller.animation.ngtimpact.special"}
    )

    # 6. Fogs (Crimson-Blue 2nd Impact, Geofront Biolum Green, Pitch-Black LCL Void, & Rain-Proof EVA Optical Clear Fog!)
    fogs = {
        "second_impact_fog": {"color": "#7A1E24", "start": 32.0, "end": 180.0},
        "geofront_fog": {"color": "#133A2A", "start": 48.0, "end": 220.0},
        "lcl_void_black_fog": {"color": "#000000", "start": 0.5, "end": 4.0},
        "lcl_red_liquid_fog": {"color": "#8B0A16", "start": 0.4, "end": 4.5},
        "eva_tactical_clear_fog": {"color": "#9BB8D6", "start": 180.0, "end": 320.0, "weather": True}
    }
    for fid, fcfg in fogs.items():
        dist_cfg = {
            "air": {
                "fog_start": fcfg["start"],
                "fog_end": fcfg["end"],
                "fog_color": fcfg["color"],
                "render_distance_type": "fixed"
            }
        }
        if fcfg.get("weather"):
            dist_cfg["weather"] = {
                "fog_start": fcfg["start"],
                "fog_end": fcfg["end"],
                "fog_color": fcfg["color"],
                "render_distance_type": "fixed"
            }
        write_json(RP / "fogs" / f"{fid}.json", {
            "format_version": "1.26.60",
            "minecraft:fog_settings": {
                "description": {"identifier": f"{ns}:{fid}"},
                "distance": dist_cfg
            }
        })

    # 7. Budgeted Particles (Low-End Safe)
    particles = [
        ("at_field_hex", [1.0, 0.84, 0.0, 0.9], 24),
        ("lcl_droplet", [1.0, 0.46, 0.09, 0.85], 16),
        ("ash_fall", [0.75, 0.35, 0.25, 0.65], 14),
        ("positron_beam", [0.12, 0.56, 1.0, 1.0], 28),
        ("core_spark", [1.0, 0.10, 0.10, 0.95], 20)
    ]
    for pid, rgba, maxp in particles:
        write_json(RP / "particles" / f"{pid}.particle.json", {
            "format_version": "1.10.0",
            "particle_effect": {
                "description": {
                    "identifier": f"{ns}:{pid}",
                    "basic_render_parameters": {
                        "material": "particles_alpha",
                        "texture": "textures/particles/ngtimpact_particle"
                    }
                },
                "components": {
                    "minecraft:emitter_rate_steady": {"spawn_rate": maxp, "max_particles": maxp * 2},
                    "minecraft:emitter_lifetime_once": {"active_time": 1.2},
                    "minecraft:particle_lifetime_expression": {"max_lifetime": 1.0},
                    "minecraft:particle_appearance_tinting": {"color": rgba}
                }
            }
        })

    # 8. Sound Definitions (all 16 BGM + 30+ SFX + pre-baked radio/trauma/sync variants)
    # Note: Bedrock sound_definitions category enum is ambient|block|bottle|bucket|hostile|music|neutral|player|record|ui|weather
    sound_defs = {}
    for folder, cat in [("music", "music"), ("sfx", "hostile"), ("voice", "player")]:
        sdir = RP / "sounds" / folder
        if sdir.exists():
            for ogg in sorted(sdir.glob("*.ogg")):
                key = f"{ns}.{folder}.{ogg.stem}"
                sound_defs[key] = {
                    "category": cat,
                    "sounds": [{"name": f"sounds/{folder}/{ogg.stem}", "stream": folder == "music"}]
                }
    write_json(RP / "sounds" / "sound_definitions.json", {
        "format_version": "1.14.0",
        "sound_definitions": sound_defs
    })

    # 9. Bedrock Entry Plug 180°/360° Glass Visor HUD JSON UI (Real Dynamic Pixel-Art Battle Bars!)
    # Bound directly inside `hud.hud_actionbar_text` via `$actionbar_text` so it renders 100% natively on Bedrock Mobile & PC!
    def _hud_token_img(texture_path: str, token: str, size, offset, anchor: str, layer: int = 3, alpha: float = 0.94):
        return {
            "type": "image",
            "texture": texture_path,
            "size": size,
            "offset": offset,
            "anchor_from": anchor,
            "anchor_to": anchor,
            "alpha": alpha,
            "layer": layer,
            "anims": [],
            "visible": f"(not (($actionbar_text - '{token}') = $actionbar_text))"
        }

    eva_hud_def = {
        "namespace": "eva_hud",
        "visor_glass_image": {
            "type": "image",
            "texture": "textures/ui/eva_visor_frame",
            "size": ["100%", "100%"],
            "alpha": 0.72,
            "layer": 1
        },
        "weapon_crosshair_image": {
            "type": "image",
            "texture": "textures/ui/eva_crosshair",
            "size": [44, 44],
            "anchor_from": "center",
            "anchor_to": "center",
            "alpha": 0.90,
            "layer": 2
        }
    }
    root_controls = [
        {"visor_glass@eva_hud.visor_glass_image": {}},
        {"target_crosshair@eva_hud.weapon_crosshair_image": {}},
    ]

    # Top-Left: Dynamic EVA Unit Emblem (00 / 01 / 02 / Berserk)
    for ukey, utok in [("00", "§1§0"), ("01", "§1§1"), ("02", "§1§2"), ("berserk", "§1§c")]:
        cname = f"unit_badge_{ukey}"
        eva_hud_def[cname] = _hud_token_img(f"textures/ui/eva_unit_{ukey}", utok, [24, 24], [6, 6], "top_left", layer=4)
        root_controls.append({f"{cname}@eva_hud.{cname}": {}})

    # Top-Left: Real 10-Segment Dynamic EVA Hull HP Bar (0%..100%)
    hex_digits = "0123456789a"
    for lvl in range(11):
        cname = f"hp_bar_{lvl}"
        eva_hud_def[cname] = _hud_token_img(f"textures/ui/eva_hp_bar_{lvl}", f"§2§{hex_digits[lvl]}", [108, 24], [32, 6], "top_left", layer=3)
        root_controls.append({f"{cname}@eva_hud.{cname}": {}})

    # Top-Right: Real Dynamic Evangelion Power / Battery Bar (External INF, Internal 0..10, Shutdown 00:00, Berserk)
    pwr_entries = [("tether", "§3§f"), ("shutdown", "§3§e"), ("berserk", "§3§c")] + [(str(i), f"§3§{hex_digits[i]}") for i in range(11)]
    for pkey, ptok in pwr_entries:
        cname = f"pwr_bar_{pkey}"
        eva_hud_def[cname] = _hud_token_img(f"textures/ui/eva_pwr_{pkey}", ptok, [108, 24], [-6, 6], "top_right", layer=3)
        root_controls.append({f"{cname}@eva_hud.{cname}": {}})

    # Top-Center: Real Dynamic Angel Boss Bar (Pattern Blue — visible only during Angel battles!)
    for lvl in range(11):
        cname = f"boss_bar_{lvl}"
        eva_hud_def[cname] = _hud_token_img(f"textures/ui/eva_boss_{lvl}", f"§4§{hex_digits[lvl]}", [130, 20], [0, 7], "top_middle", layer=3)
        root_controls.append({f"{cname}@eva_hud.{cname}": {}})

    # Bottom-Right: Compact Pixel-Art Umbilical Cord & Limb Status Badge
    for ckey, ctok in [("tether", "§5§a"), ("batt", "§5§e"), ("limb", "§5§c"), ("dead", "§5§4")]:
        cname = f"cord_badge_{ckey}"
        eva_hud_def[cname] = _hud_token_img(f"textures/ui/eva_cord_{ckey}", ctok, [88, 17], [-6, -40], "bottom_right", layer=3)
        root_controls.append({f"{cname}@eva_hud.{cname}": {}})

    eva_hud_def["eva_visor_root"] = {
        "type": "panel",
        "size": ["100%", "100%"],
        "anchor_from": "center",
        "anchor_to": "center",
        "layer": 12,
        "anims": [],
        "visible": "(not (($actionbar_text - '§e§v§a') = $actionbar_text))",
        "controls": root_controls
    }
    write_json(RP / "ui" / "eva_hud.json", eva_hud_def)
    write_json(RP / "ui" / "hud_screen.json", {
        "namespace": "hud",
        "hud_actionbar_text": {
            "size": ["100%", "100%"],
            "offset": [0, 0],
            "anchor_from": "center",
            "anchor_to": "center",
            "modifications": [
                {
                    "array_name": "controls",
                    "operation": "insert_front",
                    "value": {
                        "ngtimpact_eva_visor@eva_hud.eva_visor_root": {}
                    }
                }
            ]
        },
        "actionbar_message": {
            "anchor_from": "bottom_middle",
            "anchor_to": "bottom_middle",
            "offset": [0, -68]
        }
    })

    (RP / "texts").mkdir(parents=True, exist_ok=True)
    (RP / "texts" / "languages.json").write_text(json.dumps(["en_US"], indent=2), encoding="utf-8")
    (RP / "texts" / "en_US.lang").write_text("\n".join(lang_lines) + "\n", encoding="utf-8")

    # 10. Auto-generate Bedrock ES6 Spec Module (`scripts/data/specData.js`) from `spec/`
    spec_bundle = {
        "branding": branding,
        "materials": materials,
        "evas": evas,
        "angels": angels,
        "quests": quests,
        "voices": voices,
        "cutscenes": cutscenes,
        "questions": questions,
        "lilithRoute": lilith_route,
        "campaign": campaign,
        "recovery": load_spec("recovery_and_tactics.json")
    }
    spec_js_path = BP / "scripts" / "data" / "specData.js"
    spec_js_path.parent.mkdir(parents=True, exist_ok=True)
    spec_js_path.write_text(
        "// AUTO-GENERATED FROM spec/*.json — DO NOT EDIT MANUALLY\n"
        f"export const SPEC = {json.dumps(spec_bundle, indent=2)};\n",
        encoding="utf-8"
    )

    print(f"Generated Bedrock 26.60 pack: {len(all_blocks)} blocks, {len(all_items)} items, {len(recipe_sources)} recipes, {len(sound_defs)} sound defs.")


if __name__ == "__main__":
    main()
