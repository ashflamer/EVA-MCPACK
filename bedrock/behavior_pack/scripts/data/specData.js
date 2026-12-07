// AUTO-GENERATED FROM spec/*.json — DO NOT EDIT MANUALLY
export const SPEC = {
  "branding": {
    "schema_version": "2.1.0",
    "mod_id": "ngtimpact",
    "namespace": "ngtimpact",
    "rename_layer": {
      "display_name": "Neon Genesis: Third Impact",
      "original_safe_alias": "Third Impact: Bio-Unit Protocol",
      "city_name": "Tokyo-2",
      "organization_name": "NERV",
      "antagonist_council": "SEELE",
      "tagline": "The Angels are coming. The Evas are waiting. The choice \u2014 always \u2014 is yours."
    },
    "versions": {
      "mod_version": "2.7.0",
      "java": {
        "target_minecraft": "26.3",
        "supported_minecraft": [
          "26.1.2",
          "26.2",
          "26.3"
        ],
        "java_version": 25,
        "obfuscated": false,
        "architectury_loom": "1.17.0",
        "architectury_api": "22.1.7",
        "fabric_loader": "0.19.5",
        "fabric_api": "0.160.5+26.3",
        "neoforge": "26.3.0.48-beta",
        "geckolib": "5.5.7",
        "optional_integrations": [
          "patchouli",
          "epicfight",
          "iris",
          "trinkets",
          "curios",
          "modmenu"
        ]
      },
      "bedrock": {
        "target_minecraft": "26.60",
        "min_engine_version": [
          1,
          26,
          60
        ],
        "block_format_version": "1.26.60",
        "item_format_version": "1.26.60",
        "entity_format_version": "1.21.60",
        "loot_format_version": "1.26.60",
        "recipe_format_version": "1.21.50",
        "script_server_version": "2.11.0",
        "script_ui_version": "2.3.0",
        "collision_box_array_only": true
      }
    },
    "palette": {
      "crimson_dark": "#8B0000",
      "crimson_alert": "#FF1A1A",
      "nerv_blue_deep": "#0A4D8C",
      "nerv_blue_tactical": "#1E90FF",
      "nerv_blue_cyan": "#00BFFF",
      "clinical_white": "#F0F0F0",
      "void_black": "#0A0A0A",
      "pure_black": "#000000",
      "at_field_amber": "#FFD700",
      "lcl_orange": "#FF7518",
      "ocean_teal": "#006994",
      "geofront_biolum": "#2E8B57"
    },
    "performance_defaults": {
      "aternos_safe": true,
      "destruction_blocks_per_tick_normal": 96,
      "destruction_blocks_per_tick_low_end": 32,
      "max_particles_per_eva_normal": 300,
      "max_particles_per_eva_low_end": 80,
      "eva_default_scale_blocks": 28,
      "eva_full_scale_blocks": 48,
      "ai_tick_interval_distant": 4
    },
    "accessibility_defaults": {
      "reduce_flashes": false,
      "reduce_screen_shake": false,
      "reduce_static": false,
      "subtitles_always_on": true,
      "content_warning_notice": "Contains psychological horror themes, flashing alerts (toggleable), and heavy emotional scenarios. Use /ngtimpact config to enable Accessibility Mode at any time."
    }
  },
  "materials": {
    "schema_version": "2.1.0",
    "ores": [
      {
        "id": "bakelite_ore",
        "name": "Bakelite Ore",
        "pickaxe_tier": "stone",
        "min_y": -10,
        "max_y": 48,
        "bedrock_min_y": -10,
        "bedrock_max_y": 48,
        "vein_size": 8,
        "veins_per_chunk": 10,
        "drop": "bakelite_plate",
        "drop_min": 1,
        "drop_max": 2,
        "color_primary": "#3A3D42",
        "color_accent": "#E6ECEF",
        "use": "EVA armor plating and structural seals"
      },
      {
        "id": "at_crystal_ore",
        "name": "A.T. Crystal",
        "pickaxe_tier": "iron",
        "min_y": -48,
        "max_y": 16,
        "bedrock_min_y": -48,
        "bedrock_max_y": 16,
        "vein_size": 5,
        "veins_per_chunk": 7,
        "drop": "at_shard",
        "drop_min": 1,
        "drop_max": 2,
        "color_primary": "#1A1822",
        "color_accent": "#FFD700",
        "use": "A.T. Field generators and EVA core stabilizers"
      },
      {
        "id": "magi_mineral_ore",
        "name": "Magi Mineral",
        "pickaxe_tier": "iron",
        "min_y": -72,
        "max_y": -16,
        "bedrock_min_y": -56,
        "bedrock_max_y": -12,
        "vein_size": 6,
        "veins_per_chunk": 7,
        "drop": "magi_circuit_fragment",
        "drop_min": 1,
        "drop_max": 2,
        "color_primary": "#0D2B38",
        "color_accent": "#00BFFF",
        "use": "MAGI supercomputer logic and research stations"
      },
      {
        "id": "soul_alloy_ore",
        "name": "Soul Alloy Deposit",
        "pickaxe_tier": "diamond",
        "min_y": -96,
        "max_y": -36,
        "bedrock_min_y": -58,
        "bedrock_max_y": -32,
        "vein_size": 5,
        "veins_per_chunk": 6,
        "drop": "soul_alloy_ingot",
        "drop_min": 1,
        "drop_max": 1,
        "color_primary": "#3D2B35",
        "color_accent": "#F4C2D7",
        "use": "EVA core housing and neural matrix containment"
      },
      {
        "id": "nervsteel_ore",
        "name": "NervSteel Vein",
        "pickaxe_tier": "stone",
        "min_y": -60,
        "max_y": 24,
        "bedrock_min_y": -54,
        "bedrock_max_y": 24,
        "vein_size": 9,
        "veins_per_chunk": 12,
        "drop": "nervsteel_ingot",
        "drop_min": 1,
        "drop_max": 2,
        "color_primary": "#262B34",
        "color_accent": "#5A7D9A",
        "use": "EVA endoskeleton frames and reinforced bunkers"
      },
      {
        "id": "lcl_mineral_ore",
        "name": "LCL Mineral",
        "pickaxe_tier": "iron",
        "min_y": -112,
        "max_y": -52,
        "bedrock_min_y": -58,
        "bedrock_max_y": -24,
        "vein_size": 6,
        "veins_per_chunk": 7,
        "drop": "crystallized_lcl",
        "drop_min": 1,
        "drop_max": 3,
        "color_primary": "#382214",
        "color_accent": "#FF7518",
        "use": "LCL tanks, immersion fluid, and umbilical conduits"
      },
      {
        "id": "adam_excavation_trace",
        "name": "Deep Adam Trace Deposit",
        "pickaxe_tier": "diamond",
        "min_y": -148,
        "max_y": -96,
        "bedrock_min_y": -58,
        "bedrock_max_y": -44,
        "vein_size": 3,
        "veins_per_chunk": 3,
        "drop": "adam_sample",
        "drop_min": 1,
        "drop_max": 1,
        "color_primary": "#1E1C24",
        "color_accent": "#FFF2B2",
        "use": "Supplementary biological samples alongside Antarctic Lab samples (balanced: 14 total needed across all units)"
      }
    ],
    "unique_story_items": [
      {
        "id": "adam_sample",
        "name": "Adam Biological Sample",
        "color": "#FFF2B2",
        "source": "Antarctica Prologue Lab Cache + Deep Adam Trace Deposits + Angel Tissue Research",
        "stack_size": 16
      },
      {
        "id": "lilith_sample",
        "name": "Lilith Sample Vial",
        "color": "#E6D0FF",
        "source": "Collected directly from Lilith entity in Terminal Dogma using Empty Sample Vial (never a mineable ore)",
        "stack_size": 1
      },
      {
        "id": "lilith_sample_residue",
        "name": "Lilith Sample Residue",
        "color": "#C9A0FF",
        "source": "Retained by the Chosen Pilot after assembling Eva Unit 01; consumed during Sync Sacrifice",
        "stack_size": 1
      },
      {
        "id": "empty_sample_vial",
        "name": "Empty Sample Vial",
        "color": "#D6F5FF",
        "source": "Crafted for biological extraction from Lilith or Angel remains",
        "stack_size": 16
      },
      {
        "id": "terminal_dogma_keycard",
        "name": "Terminal Dogma Keycard (Level 4)",
        "color": "#1E90FF",
        "source": "Craftable after MAGI Level 4 Clearance research",
        "stack_size": 1
      },
      {
        "id": "seele_keycard",
        "name": "SEELE Encrypted Keycard",
        "color": "#8B0000",
        "source": "Dropped by intercepted SEELE Patrol Helicopters",
        "stack_size": 4
      },
      {
        "id": "seele_document",
        "name": "SEELE Classified Dossier",
        "color": "#1C1C1C",
        "source": "SEELE Helicopter wreckage and Monolith rooms",
        "stack_size": 16
      },
      {
        "id": "dead_sea_scroll_fragment",
        "name": "Dead Sea Scroll Fragment",
        "color": "#D8C090",
        "source": "Rare Dead Sea Shore ruin caches",
        "stack_size": 16
      },
      {
        "id": "nerv_field_guide",
        "name": "NERV Operations Manual",
        "color": "#0A4D8C",
        "source": "Starter item (native built-in guidebook; optional Patchouli hook)",
        "stack_size": 1
      },
      {
        "id": "eva_coolant_module",
        "name": "Magma Coolant Module (D-Type)",
        "color": "#00BFFF",
        "source": "Crafted for Sandalphon volcanic dive",
        "stack_size": 4
      },
      {
        "id": "flare_launcher",
        "name": "Tactical Illumination Flare",
        "color": "#FF7518",
        "source": "Crafted for Matarael blackout combat",
        "stack_size": 16
      },
      {
        "id": "angel_tissue_sample",
        "name": "Angel Tissue Sample",
        "color": "#AA2244",
        "source": "Dropped by defeated Angels for Containment Pod study",
        "stack_size": 16
      }
    ],
    "crafted_materials": [
      {
        "id": "bakelite_plate",
        "name": "Bakelite Plate",
        "color": "#D4DCE2",
        "stack_size": 64
      },
      {
        "id": "at_shard",
        "name": "A.T. Shard",
        "color": "#FFD700",
        "stack_size": 64
      },
      {
        "id": "magi_circuit_fragment",
        "name": "Magi Circuit Board",
        "color": "#00BFFF",
        "stack_size": 64
      },
      {
        "id": "soul_alloy_ingot",
        "name": "Soul Alloy Ingot",
        "color": "#F2B8D0",
        "stack_size": 64
      },
      {
        "id": "nervsteel_ingot",
        "name": "NervSteel Ingot",
        "color": "#5A7D9A",
        "stack_size": 64
      },
      {
        "id": "crystallized_lcl",
        "name": "Crystallized LCL",
        "color": "#FF7518",
        "stack_size": 64
      },
      {
        "id": "bakelite_composite",
        "name": "Bakelite Composite",
        "color": "#9AA8B6",
        "stack_size": 64,
        "recipe": {
          "bakelite_plate": 2,
          "nervsteel_ingot": 2
        },
        "output_count": 2
      },
      {
        "id": "at_field_emitter",
        "name": "A.T. Field Emitter",
        "color": "#FFB800",
        "stack_size": 16,
        "recipe": {
          "at_shard": 4,
          "magi_circuit_fragment": 1
        },
        "output_count": 1
      },
      {
        "id": "soul_matrix",
        "name": "Soul Matrix",
        "color": "#F5A0C8",
        "stack_size": 16,
        "recipe": {
          "soul_alloy_ingot": 2,
          "crystallized_lcl": 2,
          "at_shard": 1
        },
        "output_count": 1,
        "note": "Balanced: does NOT consume an Adam Sample per matrix; Adam Samples are inserted directly into the EVA Creation Chamber"
      },
      {
        "id": "eva_armor_segment",
        "name": "EVA Armor Segment",
        "color": "#4A607A",
        "stack_size": 16,
        "recipe": {
          "bakelite_composite": 3,
          "nervsteel_ingot": 2
        },
        "output_count": 1
      },
      {
        "id": "positron_component",
        "name": "Positron Rifle Component",
        "color": "#1E90FF",
        "stack_size": 8,
        "requires_research": "positron_optics",
        "recipe": {
          "magi_circuit_fragment": 3,
          "at_field_emitter": 1,
          "nervsteel_ingot": 3
        },
        "output_count": 1
      },
      {
        "id": "umbilical_cable_segment",
        "name": "Black Umbilical Cable Segment",
        "color": "#0A0A0F",
        "stack_size": 64,
        "recipe": {
          "bakelite_plate": 2,
          "crystallized_lcl": 1,
          "nervsteel_ingot": 1
        },
        "output_count": 10
      },
      {
        "id": "eva_replacement_arm",
        "name": "3D EVA Replacement Arm",
        "color": "#4D2488",
        "stack_size": 4,
        "recipe": {
          "eva_armor_segment": 2,
          "soul_matrix": 1,
          "nervsteel_ingot": 2
        },
        "output_count": 1
      },
      {
        "id": "eva_replacement_leg",
        "name": "3D EVA Replacement Leg",
        "color": "#4D2488",
        "stack_size": 4,
        "recipe": {
          "eva_armor_segment": 2,
          "soul_matrix": 1,
          "nervsteel_ingot": 2
        },
        "output_count": 1
      },
      {
        "id": "plugsuit_standard",
        "name": "Shinji Ikari Plugsuit 01 (NERV)",
        "color": "#1E90FF",
        "stack_size": 1,
        "recipe": {
          "bakelite_composite": 3,
          "crystallized_lcl": 2,
          "magi_circuit_fragment": 1
        },
        "output_count": 1
      },
      {
        "id": "plugsuit_rei",
        "name": "Rei Ayanami Plugsuit 00 (First Child)",
        "color": "#EAF4FF",
        "stack_size": 1,
        "recipe": {
          "bakelite_composite": 3,
          "crystallized_lcl": 2,
          "magi_circuit_fragment": 1
        },
        "output_count": 1
      },
      {
        "id": "plugsuit_asuka",
        "name": "Asuka Langley Soryu Plugsuit 02 (Second Child)",
        "color": "#D21E28",
        "stack_size": 1,
        "recipe": {
          "bakelite_composite": 3,
          "crystallized_lcl": 2,
          "magi_circuit_fragment": 1
        },
        "output_count": 1
      },
      {
        "id": "plugsuit_eva01",
        "name": "Plugsuit 01 (Lilith Resonance)",
        "color": "#4B2E83",
        "stack_size": 1,
        "locked_until_endgame": true
      },
      {
        "id": "sdat_player",
        "name": "Shinji's SDAT Cassette Player (Track 25/26)",
        "color": "#2C3E50",
        "stack_size": 1,
        "note": "Shinji Ikari's iconic Sony SDAT player \u2014 calms trauma, plays atmospheric anime audio, and boosts sync focus."
      },
      {
        "id": "gendo_letter",
        "name": "Gendo's Summons Letter ('COME' \u2014 Story Journal)",
        "color": "#F2E6C8",
        "stack_size": 1,
        "note": "Opens Shinji Ikari's Anime Episode Storyline Journal (Ep. 00 - Ep. 26 / End of Evangelion) & Pilot Identity selector."
      },
      {
        "id": "eva_repair_kit",
        "name": "NERV EVA Subsystem Repair Kit",
        "color": "#2ECC71",
        "stack_size": 16,
        "recipe": {
          "bakelite_composite": 2,
          "nervsteel_ingot": 2,
          "crystallized_lcl": 2
        },
        "output_count": 1,
        "note": "Restores +35% integrity across damaged EVA subsystems during Maintenance or 10-Day Post-Wipe Recovery."
      }
    ],
    "weapons": [
      {
        "id": "progressive_knife",
        "name": "Progressive Knife",
        "damage": 18,
        "at_pierce": 0.25,
        "unlock": "start",
        "color": "#B8C7D9",
        "recipe": {
          "nervsteel_ingot": 3,
          "at_shard": 2
        }
      },
      {
        "id": "pallet_rifle",
        "name": "Combat Pallet Rifle",
        "damage": 14,
        "range": 64,
        "at_pierce": 0.1,
        "unlock": "start",
        "color": "#3B424D",
        "recipe": {
          "nervsteel_ingot": 4,
          "bakelite_plate": 2
        }
      },
      {
        "id": "positron_rifle",
        "name": "Prototype Positron Rifle",
        "damage": 85,
        "range": 140,
        "at_pierce": 0.65,
        "unlock": "research:positron_optics",
        "color": "#1E90FF",
        "recipe": {
          "positron_component": 3,
          "nervsteel_ingot": 4,
          "at_field_emitter": 1
        }
      },
      {
        "id": "at_field_blade",
        "name": "Offensive A.T. Field Projection",
        "damage": 38,
        "range": 18,
        "at_pierce": 0.85,
        "unlock": "sync:90",
        "color": "#FFD700"
      },
      {
        "id": "spear_of_longinus",
        "name": "Spear of Longinus",
        "damage": 999,
        "range": 160,
        "at_pierce": 1.0,
        "unlock": "angel8_defeated_and_sync_sacrifice",
        "color": "#CC0000",
        "recipe": {
          "core_fragment_block": 1,
          "adam_sample": 1,
          "nervsteel_ingot": 12,
          "at_shard": 8
        },
        "note": "Fixed chicken-and-egg contradiction: unlockable after Angel 8 + Divine Artifact research + Lilith Pilot Sync Sacrifice so it can be forged and deployed in the Finale."
      },
      {
        "id": "eva_fists",
        "name": "EVA Heavy Strike (Fists)",
        "damage": 24,
        "aoe_radius": 6,
        "at_pierce": 0.15,
        "unlock": "start",
        "color": "#5E6B78"
      }
    ],
    "machines": [
      {
        "id": "magi_terminal",
        "name": "MAGI Supercomputer Terminal",
        "blast_resistance": 12,
        "color": "#0A4D8C",
        "accent": "#00BFFF",
        "function": "Research tree, Quest log, Personnel Records, SEELE Countdown, In-world Classified Archive"
      },
      {
        "id": "eva_assembly_core",
        "name": "EVA Creation Chamber Controller",
        "blast_resistance": 18,
        "color": "#1B2E4B",
        "accent": "#FFD700",
        "function": "Validates the 32x32x64 EVA Creation Hangar via corner beacons and runs construction/repair"
      },
      {
        "id": "lcl_tank",
        "name": "LCL Immersion Tank",
        "blast_resistance": 8,
        "color": "#5A3820",
        "accent": "#FF7518",
        "function": "Interactive anti-AFK neural sync calibration (pulse alignment prompts)"
      },
      {
        "id": "sync_rate_monitor",
        "name": "Sync Rate Monitor",
        "blast_resistance": 8,
        "color": "#0D2438",
        "accent": "#00BFFF",
        "function": "Displays pilot sync waveform; watchtower placement grants 60s Angel radar warning"
      },
      {
        "id": "at_field_projector",
        "name": "A.T. Field City Projector",
        "blast_resistance": 20,
        "color": "#443A18",
        "accent": "#FFD700",
        "function": "Reduces Angel destruction radius in Tokyo-2 by 40% while powered"
      },
      {
        "id": "angel_containment_pod",
        "name": "Angel Containment Pod",
        "blast_resistance": 15,
        "color": "#2A1525",
        "accent": "#FF1A1A",
        "function": "Analyzes Angel tissue and core samples to unlock combat specialities"
      },
      {
        "id": "umbilical_power_station",
        "name": "Umbilical Power Station",
        "blast_resistance": 14,
        "color": "#263340",
        "accent": "#FF7518",
        "function": "Supplies unlimited external power to EVAs connected via Umbilical Cables"
      },
      {
        "id": "cryo_storage_chamber",
        "name": "CryoStorage Chamber",
        "blast_resistance": 14,
        "color": "#14384D",
        "accent": "#D6F5FF",
        "function": "Preserves Adam Samples, Lilith Residue, and Angel specimens"
      },
      {
        "id": "positron_cannon_platform",
        "name": "Positron Cannon Platform",
        "blast_resistance": 18,
        "color": "#12263A",
        "accent": "#1E90FF",
        "function": "5x5 capacitor array powering Positron Rifle shots (solo-drone assisted if 1 player)"
      },
      {
        "id": "research_bench",
        "name": "NERV Research Bench",
        "blast_resistance": 8,
        "color": "#343E4A",
        "accent": "#00BFFF",
        "function": "Analyzes minerals, Dead Sea Scrolls, and SEELE dossiers"
      },
      {
        "id": "monolith_display",
        "name": "SEELE Monolith Display",
        "blast_resistance": 24,
        "color": "#0A0A0A",
        "accent": "#8B0000",
        "function": "Emits distorted SEELE transmissions and stores decoded Monolith fragments"
      },
      {
        "id": "cage_hatch",
        "name": "EVA Launch Cage Hatch",
        "blast_resistance": 20,
        "color": "#3B444E",
        "accent": "#FFD700",
        "function": "Animated launch shaft hatch connecting Geofront EVA Hangars to Tokyo-2 surface"
      }
    ],
    "structural_blocks": [
      {
        "id": "nerv_plating",
        "name": "NERV Structural Plating",
        "blast_resistance": 12,
        "color": "#48525E",
        "accent": "#1E90FF",
        "city_block": true
      },
      {
        "id": "central_dogma_concrete",
        "name": "Central Dogma Concrete",
        "blast_resistance": 14,
        "color": "#24282E",
        "accent": "#3C4450",
        "city_block": true
      },
      {
        "id": "geofront_grass",
        "name": "Geofront Bioluminescent Turf",
        "blast_resistance": 4,
        "color": "#1E5B3A",
        "accent": "#42D48A",
        "city_block": false
      },
      {
        "id": "lcl_pool_block",
        "name": "LCL Immersion Fluid",
        "blast_resistance": 100,
        "color": "#FF7518",
        "accent": "#FFAA55",
        "passable": true,
        "city_block": false,
        "note": "Java uses custom fluid + block; Bedrock uses passable custom block with script immersion/breathing/regen"
      },
      {
        "id": "armor_plating_block",
        "name": "Tokyo-2 Armor Plating",
        "blast_resistance": 36,
        "color": "#2C3540",
        "accent": "#FFD700",
        "city_block": true,
        "blast_multiplier": 3
      },
      {
        "id": "entry_plug_hatch",
        "name": "Entry Plug Boarding Hatch",
        "blast_resistance": 16,
        "color": "#F0F0F0",
        "accent": "#0A4D8C",
        "city_block": false
      },
      {
        "id": "angel_membrane",
        "name": "Angel Membrane",
        "blast_resistance": 10,
        "color": "#2A1228",
        "accent": "#8B0000",
        "city_block": false
      },
      {
        "id": "s2_engine_casing",
        "name": "S2 Engine Casing",
        "blast_resistance": 24,
        "color": "#E6E6EA",
        "accent": "#FF1A1A",
        "city_block": false
      },
      {
        "id": "core_fragment_block",
        "name": "Angel Core Fragment",
        "blast_resistance": 22,
        "color": "#8B0000",
        "accent": "#FF1A1A",
        "city_block": false
      },
      {
        "id": "seele_monolith_block",
        "name": "SEELE Monolith",
        "blast_resistance": 30,
        "color": "#0A0A0A",
        "accent": "#FF1A1A",
        "city_block": false
      },
      {
        "id": "scorched_earth",
        "name": "Scorched Wasteland Soil",
        "blast_resistance": 4,
        "color": "#6E2B1E",
        "accent": "#A6422A",
        "city_block": false
      },
      {
        "id": "obsidian_ridge_stone",
        "name": "Obsidian Ridge Basalt",
        "blast_resistance": 18,
        "color": "#14131A",
        "accent": "#FF4500",
        "city_block": false
      },
      {
        "id": "toxic_flat_clay",
        "name": "Toxic Flats Silt",
        "blast_resistance": 5,
        "color": "#5C6166",
        "accent": "#7A8288",
        "city_block": false
      },
      {
        "id": "antarctic_lab_hull",
        "name": "Antarctic Expedition Hull",
        "blast_resistance": 14,
        "color": "#D8E4EE",
        "accent": "#0A4D8C",
        "city_block": false
      }
    ]
  },
  "evas": {
    "schema_version": "2.1.0",
    "design_rules": {
      "identical_base_stats": true,
      "creation_room_dimensions": {
        "width": 32,
        "depth": 32,
        "height": 64,
        "validation_mode": "corner_beacons_and_controller"
      },
      "scale_modes": {
        "default_giant_blocks": 48,
        "performance_default_blocks": 48,
        "canonical_high_end_blocks": 49,
        "npc_and_player_height_blocks": 2,
        "unobstructed_360_visor_camera": true
      },
      "multipart_hitboxes": [
        "feet_left",
        "feet_right",
        "legs",
        "torso",
        "arm_left",
        "arm_right",
        "head_cockpit"
      ]
    },
    "base_stats": {
      "max_health": 1000,
      "core_hit_damage": 60,
      "limb_hit_damage": 40,
      "base_armor": 20,
      "base_speed": 0.58,
      "jump_height": 4.5,
      "at_field_capacity": 100,
      "internal_battery_seconds": 300
    },
    "units": [
      {
        "id": "eva_unit_00",
        "designation": "Prototype Unit 00",
        "primary_color": "#1E90FF",
        "secondary_color": "#F0F0F0",
        "accent_color": "#FFD700",
        "cockpit_panel": {
          "theme_name": "PROTOTYPE-BLUE-AMBER",
          "primary_hex": "#1E90FF",
          "accent_hex": "#FFD700",
          "layout": "dual_analog_diagnostic_bars"
        },
        "source_material": "adam_sample",
        "build_recipe": {
          "adam_sample": 3,
          "soul_matrix": 6,
          "bakelite_composite": 16,
          "nervsteel_ingot": 12,
          "at_shard": 6,
          "crystallized_lcl": 4
        },
        "assembly_minutes": 4,
        "finale_role": "deploys_first_with_02_against_mp_evas"
      },
      {
        "id": "eva_unit_01",
        "designation": "Test Type Unit 01",
        "primary_color": "#4B2E83",
        "secondary_color": "#39FF14",
        "accent_color": "#1E90FF",
        "cockpit_panel": {
          "theme_name": "TEST-TYPE-BIO-RESONANCE",
          "primary_hex": "#0A4D8C",
          "accent_hex": "#00BFFF",
          "layout": "tri_wave_neural_matrix"
        },
        "source_material": "lilith_sample",
        "build_recipe": {
          "lilith_sample": 1,
          "soul_matrix": 6,
          "bakelite_composite": 16,
          "nervsteel_ingot": 12,
          "at_shard": 6,
          "crystallized_lcl": 4
        },
        "assembly_minutes": 4,
        "lilith_exclusive_perks": {
          "activates_when_unpowered": true,
          "sync_floor": 50,
          "sync_start": 70,
          "emergency_battery_tiers": [
            {
              "tier": 1,
              "name": "STANDARD INTERNAL",
              "duration_seconds": 300,
              "color": "#FFD700",
              "effect": "Normal operation on internal cells"
            },
            {
              "tier": 2,
              "name": "EMERGENCY RESERVE",
              "duration_seconds": 120,
              "color": "#FF7518",
              "effect": "Rerouted auxiliary capacitors; red pulse alert; +10% attack speed"
            },
            {
              "tier": 3,
              "name": "CRITICAL OVERDRIVE",
              "duration_seconds": 45,
              "color": "#FF1A1A",
              "effect": "Neural bio-feedback surge; +25% damage; warning klaxon"
            },
            {
              "tier": 4,
              "name": "UNPOWERED AUTONOMOUS ACTIVATION",
              "duration_seconds": -1,
              "color": "#FFFFFF",
              "effect": "Unit 01 moves even at 0:00 power; eyes ignite white; Yui resonance protects pilot"
            }
          ],
          "per_angel_emergency_cutscene_slots": {
            "enabled": true,
            "sequence": "black_screen_to_hospital_bed",
            "bonus_hearts_after_first_hospital": 10,
            "cooldown_minutes_normal": 30,
            "cooldown_minutes_trauma4": 60
          }
        },
        "finale_role": "deploys_last_ascends_suspended_in_air"
      },
      {
        "id": "eva_unit_02",
        "designation": "Production Model Unit 02",
        "primary_color": "#B22222",
        "secondary_color": "#FF7518",
        "accent_color": "#1E90FF",
        "cockpit_panel": {
          "theme_name": "PRODUCTION-CRIMSON-TACTICAL",
          "primary_hex": "#FF1A1A",
          "accent_hex": "#1E90FF",
          "layout": "quad_optic_combat_grid"
        },
        "source_material": "adam_sample",
        "build_recipe": {
          "adam_sample": 3,
          "soul_matrix": 6,
          "bakelite_composite": 16,
          "nervsteel_ingot": 12,
          "at_shard": 6,
          "crystallized_lcl": 4
        },
        "assembly_minutes": 4,
        "finale_role": "deploys_first_with_00_against_mp_evas"
      }
    ],
    "mp_eva_enemy_unit": {
      "id": "mp_eva_s2",
      "designation": "Mass-Production S2-Engine EVA",
      "primary_color": "#F0F0F0",
      "secondary_color": "#1C1C1C",
      "accent_color": "#8B0000",
      "has_s2_engine": true,
      "infinite_power": true,
      "winged_flight": true,
      "weapon": "Heavy Replica Double-Blade",
      "squad_count_multiplayer": 5,
      "squad_count_solo": 3
    },
    "specialities": [
      {
        "id": "prog_blade_mastery",
        "name": "Close-Quarters Prog-Blade Mastery",
        "unlock": "training:combat_sim",
        "description": "Unlocks 3-hit Progressive Knife combo, parry window, and core-finisher plunge."
      },
      {
        "id": "at_field_projection",
        "name": "A.T. Field Barrier & Offensive Projection",
        "unlock": "training:at_field_drill",
        "description": "Reduces neutralization time from 10s to 7s and unlocks directional A.T. Field shockwave push."
      },
      {
        "id": "positron_ballistics",
        "name": "Long-Range Positron Ballistics",
        "unlock": "training:precision_positron",
        "description": "Stabilizes Positron Rifle aim sway and reduces capacitor recharge time by 30%."
      },
      {
        "id": "heavy_grapple_intercept",
        "name": "Heavy Grapple & Aerial Intercept",
        "unlock": "quest:angel_autopsy",
        "description": "Improves Angel grapple hold duration and doubles orbital catch stabilization vs Sahaquiel."
      },
      {
        "id": "umbilical_power_engineering",
        "name": "Umbilical & Emergency Power Management",
        "unlock": "quest:lcl_purification",
        "description": "Extends internal battery reserve by +60s and enables rapid cable hot-swap mid-combat."
      },
      {
        "id": "synchronized_formation",
        "name": "Synchronized Dual-Unit Formation",
        "unlock": "quest:dual_sync_protocol",
        "description": "When two EVAs (or pilot + NERV AI Support Unit) coordinate within 35 blocks, both gain +15% damage and sync stability."
      }
    ],
    "sync_rate_tiers": [
      {
        "min": 0,
        "max": 29,
        "label": "CRITICAL DESYNC",
        "speed_mult": 0.6,
        "damage_mult": 0.65,
        "specials": false
      },
      {
        "min": 30,
        "max": 49,
        "label": "MINIMAL LINK",
        "speed_mult": 0.85,
        "damage_mult": 0.85,
        "specials": false
      },
      {
        "min": 50,
        "max": 69,
        "label": "NOMINAL",
        "speed_mult": 1.0,
        "damage_mult": 1.0,
        "specials": true
      },
      {
        "min": 70,
        "max": 89,
        "label": "OPTIMAL",
        "speed_mult": 1.15,
        "damage_mult": 1.2,
        "specials": true
      },
      {
        "min": 90,
        "max": 109,
        "label": "HIGH RESONANCE",
        "speed_mult": 1.28,
        "damage_mult": 1.35,
        "specials": true
      },
      {
        "min": 110,
        "max": 299,
        "label": "BORDERLINE OVER-SYNC",
        "speed_mult": 1.4,
        "damage_mult": 1.55,
        "pain_transfer": true,
        "specials": true
      },
      {
        "min": 300,
        "max": 400,
        "label": "TRANSCENDENT THRESHOLD",
        "speed_mult": 1.55,
        "damage_mult": 1.85,
        "pain_transfer": true,
        "berserk_risk": true,
        "specials": true
      }
    ],
    "trauma_rules": {
      "max_tier": 5,
      "max_increase_per_act": 1,
      "regular_death_adds_trauma": false,
      "triggers": [
        "berserk_episode",
        "emergency_hospital_cutscene",
        "dummy_system_guilt",
        "seele_critical_sabotage",
        "prolonged_oversync_300"
      ]
    }
  },
  "angels": {
    "schema_version": "2.1.0",
    "learning_system": {
      "observation_phase_angels": [
        1,
        2,
        3,
        4,
        5
      ],
      "adaptation_phase_angels": [
        6,
        7,
        8,
        9,
        10
      ],
      "tracked_flags": [
        "atfield_direction",
        "combat_range",
        "defense_zone",
        "cable_behavior",
        "weapon_primary",
        "berserk_frequency"
      ]
    },
    "hard_boss_count": 4,
    "angels": [
      {
        "number": 1,
        "id": "sachiel",
        "name": "Sachiel",
        "designation": "3rd Angel",
        "difficulty": "MODERATE",
        "is_hard_tier": false,
        "learning_role": "observe",
        "max_health": 600,
        "scale_blocks": 30,
        "at_field_layers": 1,
        "destruction_radius": 36,
        "color_primary": "#1C2438",
        "color_accent": "#F0F0F0",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E01",
        "attacks": [
          "light_lance_thrust",
          "cross_beam_blast",
          "phase2_mask_rupture_rush"
        ],
        "special_mechanic": "Tutorial Angel: teaches A.T. Field neutralization. At 10% HP arms a 36-block time-sliced self-destruct unless core is shattered.",
        "solo_scaling": "Standard 1-player balanced"
      },
      {
        "number": 2,
        "id": "shamshel",
        "name": "Shamshel",
        "designation": "4th Angel",
        "difficulty": "MODERATE",
        "is_hard_tier": false,
        "learning_role": "observe",
        "max_health": 720,
        "scale_blocks": 34,
        "at_field_layers": 1,
        "destruction_radius": 24,
        "color_primary": "#6B2D5C",
        "color_accent": "#FF66B2",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E02",
        "attacks": [
          "plasma_whip_slash",
          "whip_impale_slam",
          "cable_sever_strike"
        ],
        "special_mechanic": "Energy whips explicitly target Umbilical Cables; severing triggers internal battery countdown (and Lilith multi-tier emergency battery for Unit 01).",
        "solo_scaling": "Cable sever cooldown +25% when solo"
      },
      {
        "number": 3,
        "id": "ramiel",
        "name": "Ramiel",
        "designation": "5th Angel",
        "difficulty": "HARD",
        "is_hard_tier": true,
        "learning_role": "observe",
        "max_health": 980,
        "scale_blocks": 40,
        "at_field_layers": 2,
        "destruction_radius": 44,
        "color_primary": "#0A4D8C",
        "color_accent": "#00BFFF",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E03",
        "attacks": [
          "precision_particle_beam",
          "radial_at_pulse",
          "octahedral_drill_shift"
        ],
        "special_mechanic": "Hard Boss #1. Geometric octahedron whose particle beam partially pierces A.T. Fields. Requires Positron Rifle + shield bearer coordination.",
        "solo_scaling": "When solo, NERV deploys an autonomous Aegis Shield Drone to tank the counter-beam while the player fires the Positron Rifle."
      },
      {
        "number": 4,
        "id": "gaghiel",
        "name": "Gaghiel",
        "designation": "6th Angel",
        "difficulty": "MODERATE_CHALLENGING",
        "is_hard_tier": false,
        "learning_role": "observe",
        "max_health": 840,
        "scale_blocks": 44,
        "at_field_layers": 1,
        "destruction_radius": 32,
        "color_primary": "#004B6B",
        "color_accent": "#006994",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E04",
        "attacks": [
          "abyssal_jaw_grab",
          "tidal_tail_wave",
          "hydro_at_burst"
        ],
        "special_mechanic": "Dead Sea naval ambush. Defend the UN Naval Escort Carrier while managing underwater EVA movement penalties.",
        "solo_scaling": "Carrier hull armor increased +40% when solo"
      },
      {
        "number": 5,
        "id": "israfel",
        "name": "Israfel",
        "designation": "7th Angel",
        "difficulty": "HARD",
        "is_hard_tier": true,
        "learning_role": "observe",
        "max_health": 1100,
        "scale_blocks": 30,
        "at_field_layers": 2,
        "destruction_radius": 34,
        "color_primary": "#1E90FF",
        "color_accent": "#F0F0F0",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E05",
        "attacks": [
          "twin_harmonic_slash",
          "sonic_clap_shockwave",
          "mitotic_split_regen"
        ],
        "special_mechanic": "Hard Boss #2. Splits into Israfel-Alpha and Israfel-Beta; both cores must be destroyed within a 10-second window or the surviving twin regenerates the other.",
        "solo_scaling": "When solo, NERV deploys a Synchronized AI Partner EVA that mirrors the player's timing window (extended to 16s)."
      },
      {
        "number": 6,
        "id": "sandalphon",
        "name": "Sandalphon",
        "designation": "8th Angel",
        "difficulty": "MODERATE_CHALLENGING",
        "is_hard_tier": false,
        "learning_role": "adapt",
        "adaptation_rules": "Adapts to combat_range and weapon_primary observed in Angels 1-5.",
        "max_health": 880,
        "scale_blocks": 28,
        "at_field_layers": 1,
        "destruction_radius": 24,
        "color_primary": "#8B2500",
        "color_accent": "#FF7518",
        "core_color": "#FFD700",
        "emergency_cutscene_slot": "CS-E06",
        "attacks": [
          "magma_thermal_burst",
          "molten_plume_spit",
          "pressure_body_ram"
        ],
        "special_mechanic": "Volcanic Excavation Site boss. Requires D-Type Magma Coolant Module; hatches after 20 minutes if players choose observation over immediate capture.",
        "solo_scaling": "Thermal drain reduced 30% when solo"
      },
      {
        "number": 7,
        "id": "matarael",
        "name": "Matarael",
        "designation": "9th Angel",
        "difficulty": "MODERATE_CHALLENGING",
        "is_hard_tier": false,
        "learning_role": "adapt",
        "adaptation_rules": "Adapts to defense_zone and cable_behavior; targets light/power infrastructure first.",
        "max_health": 820,
        "scale_blocks": 32,
        "at_field_layers": 1,
        "destruction_radius": 28,
        "color_primary": "#141418",
        "color_accent": "#708090",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E07",
        "attacks": [
          "corrosive_acid_deluge",
          "arachnid_snare_web",
          "ventral_optic_beam"
        ],
        "special_mechanic": "Strikes during SEELE's total Geofront Blackout (no HUD/radar). Use Illumination Flares to track its core in the dark.",
        "solo_scaling": "Flare illumination duration doubled when solo"
      },
      {
        "number": 8,
        "id": "sahaquiel",
        "name": "Sahaquiel",
        "designation": "10th Angel",
        "difficulty": "HARD",
        "is_hard_tier": true,
        "learning_role": "adapt",
        "adaptation_rules": "Reads defense_zone flag and shifts orbital impact vector away from the densest AT Field Projector cluster.",
        "max_health": 1350,
        "scale_blocks": 60,
        "at_field_layers": 3,
        "destruction_radius": 180,
        "color_primary": "#4A154B",
        "color_accent": "#FF7518",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E08",
        "attacks": [
          "orbital_kinetic_drop",
          "omnidirectional_eye_beam",
          "at_gravity_crush"
        ],
        "special_mechanic": "Hard Boss #3. Falls from orbit toward Tokyo-2. EVAs must intercept and hold it mid-air before shattering its core; failure runs a time-sliced crater queue. Defeating Angel 8 unlocks Divine Artifact Analysis (Spear of Longinus path).",
        "solo_scaling": "When fewer than 3 players are online, AI-piloted reserve EVAs hold the flanking sectors while the player anchors center and shatters the core."
      },
      {
        "number": 9,
        "id": "bardiel_rogue",
        "name": "Bardiel (Corrupted Bio-Frame)",
        "designation": "13th Angel",
        "difficulty": "MODERATE_CHALLENGING",
        "is_hard_tier": false,
        "learning_role": "adapt",
        "adaptation_rules": "Mirrors atfield_direction, weapon_primary, and berserk_frequency directly from pilot combat telemetry.",
        "max_health": 1150,
        "scale_blocks": 28,
        "at_field_layers": 2,
        "destruction_radius": 32,
        "color_primary": "#161B26",
        "color_accent": "#8B0000",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E09",
        "attacks": [
          "parasitic_tendril_lunge",
          "mirrored_eva_combo",
          "at_counter_shatter"
        ],
        "special_mechanic": "Moral Choice before engagement: Option A (Activate Dummy System \u2014 unanimous vote, robotic dismantle CS-23, +1 guilt Trauma) vs Option B (Refuse Dummy System \u2014 manual duel against a learning bio-frame, no guilt Trauma, CS-24).",
        "solo_scaling": "Single player casts the deciding vote directly."
      },
      {
        "number": 10,
        "id": "mp_eva_s2_assault",
        "name": "Mass-Production S2-Engine EVA Squadron",
        "designation": "Final Assault \u2014 SEELE Mass-Production Evangelion Series (NOT an Angel)",
        "is_angel": false,
        "lore_classification": "seele_mass_production_eva_not_angel",
        "difficulty": "EXTREME",
        "is_hard_tier": true,
        "learning_role": "adapt",
        "adaptation_rules": "Uses ALL 6 Behavioral Flags simultaneously with coordinated flanking, infinite S2-Engine power, and Spear-class replica blades.",
        "max_health": 1800,
        "scale_blocks": 30,
        "at_field_layers": 3,
        "destruction_radius": 64,
        "color_primary": "#F0F0F0",
        "color_accent": "#8B0000",
        "core_color": "#FF1A1A",
        "emergency_cutscene_slot": "CS-E10",
        "attacks": [
          "s2_winged_dive_slash",
          "replica_lance_barrage",
          "resonance_encirclement_rite"
        ],
        "special_mechanic": "Hard Boss #4 (CANON FINALE). Phase 1: Eva Unit 00 and Eva Unit 02 launch FIRST to defend Tokyo-2 and fight heroically until overwhelmed and wrecked by the S2-Engine EVAs. Phase 2: Eva Unit 01 (Lilith Pilot) launches LAST, breaks through the Geofront dome, deploys the Spear of Longinus, and ascends suspended in the air as the S2-Engine units encircle it \u2014 triggering Act 4 Instrumentality!",
        "solo_scaling": "When solo, NERV AI deploys Units 00 & 02 in Phase 1 (which the player can pilot or command) before the scripted handover to Unit 01's final ascent."
      }
    ]
  },
  "quests": {
    "schema_version": "2.1.0",
    "acts": [
      {
        "act": 0,
        "id": "act0_antarctica_prologue",
        "title": "ACT 0 \u2014 Antarctica: The Second Impact",
        "summary": "Playable expedition prologue. Players explore the Antarctic Research Lab, uncover Adam's Egg, extract early lab samples, and witness the catastrophic Second Impact before waking 15 years later at Tokyo-2."
      },
      {
        "act": 1,
        "id": "act1_tokyo2_and_nerv",
        "title": "ACT 1 \u2014 Rebuilding Tokyo-2 & Awakening NERV",
        "summary": "Restore power to NERV HQ inside the Geofront, fortify Tokyo-2, assemble Eva Unit 00 and Eva Unit 02 in the 32x32x64 Creation Chamber, and complete the Pre-Invasion Readiness Countdown."
      },
      {
        "act": 2,
        "id": "act2_angel_war",
        "title": "ACT 2 \u2014 The Angel War",
        "summary": "Defend Tokyo-2 against Angels 1 through 8, unlock Terminal Dogma, claim the Lilith Sample for Eva Unit 01, survive SEELE sabotage and night helicopter patrols, and forge the Spear of Longinus after Angel 8."
      },
      {
        "act": 3,
        "id": "act3_fracture_and_reckoning",
        "title": "ACT 3 \u2014 Fracture & The Final Assault",
        "summary": "Face Angel 9 (Dummy System Moral Choice), optional Kaworu philosophical interlude, and the final SEELE invasion where Eva-00 and Eva-02 fall to the S2-Engine EVAs before Eva-01 ascends."
      },
      {
        "act": 4,
        "id": "act4_instrumentality",
        "title": "ACT 4 \u2014 Human Instrumentality (LCL Void)",
        "summary": "Inside a pitch-black void with only the Voice of Instrumentality, each pilot answers 5 playthrough-weighted psychological questions to earn the right to break free \u2014 deciding between True End, Instrumentality End, or Third Impact End."
      }
    ],
    "pre_invasion_countdown": {
      "default_cycles": 2,
      "cycle_duration_seconds": 600,
      "readiness_gates": [
        "nerv_hq_powered",
        "eva_unit_00_assembled"
      ],
      "skippable_via_command": true
    },
    "seele_scenarios": {
      "total": 23,
      "ng_plus_start": 5,
      "warning_threshold": 20,
      "instrumentality_trigger": 23
    },
    "research_tree": [
      {
        "id": "magi_bootstrap",
        "name": "MAGI Triad Initialization",
        "cost_seconds": 30,
        "prereq": [],
        "materials": {
          "magi_circuit_fragment": 4
        },
        "unlocks": "Unlocks Quest Log & Angel Telemetry"
      },
      {
        "id": "eva_chassis_blueprints",
        "name": "Bio-Unit Chassis Architecture",
        "cost_seconds": 45,
        "prereq": [
          "magi_bootstrap"
        ],
        "materials": {
          "nervsteel_ingot": 6,
          "bakelite_plate": 6
        },
        "unlocks": "Unlocks EVA Creation Chamber & Units 00/02"
      },
      {
        "id": "city_at_defense",
        "name": "Tokyo-2 A.T. Projector Grid",
        "cost_seconds": 60,
        "prereq": [
          "magi_bootstrap"
        ],
        "materials": {
          "at_shard": 6,
          "magi_circuit_fragment": 2
        },
        "unlocks": "Unlocks A.T. Field Projector (-40% blast radius)"
      },
      {
        "id": "positron_optics",
        "name": "Positron Sniper Optics",
        "cost_seconds": 90,
        "prereq": [
          "eva_chassis_blueprints"
        ],
        "materials": {
          "magi_circuit_fragment": 8,
          "at_shard": 6
        },
        "unlocks": "Unlocks Positron Rifle & Cannon Platform"
      },
      {
        "id": "terminal_dogma_access",
        "name": "Classified Level 4 Clearance",
        "cost_seconds": 90,
        "prereq": [
          "eva_chassis_blueprints"
        ],
        "materials": {
          "angel_tissue_sample": 2,
          "magi_circuit_fragment": 4
        },
        "unlocks": "Unlocks Terminal Dogma Keycard & Lilith Chamber"
      },
      {
        "id": "magma_coolant_d_type",
        "name": "D-Type Volcanic Coolant",
        "cost_seconds": 75,
        "prereq": [
          "positron_optics"
        ],
        "materials": {
          "bakelite_composite": 4,
          "crystallized_lcl": 4
        },
        "unlocks": "Unlocks Magma Coolant Module for Sandalphon"
      },
      {
        "id": "blackout_countermeasures",
        "name": "Auxiliary Flare & Backup Grid",
        "cost_seconds": 60,
        "prereq": [
          "city_at_defense"
        ],
        "materials": {
          "crystallized_lcl": 4,
          "nervsteel_ingot": 4
        },
        "unlocks": "Unlocks Tactical Illumination Flares & faster blackout recovery"
      },
      {
        "id": "seele_scenario_analyst",
        "name": "Classified SEELE Scenario Analysis",
        "cost_seconds": 90,
        "prereq": [
          "terminal_dogma_access"
        ],
        "materials": {
          "seele_document": 3
        },
        "unlocks": "Reveals SEELE Countdown (Scenarios 1-23) in MAGI"
      },
      {
        "id": "dummy_plug_protocol",
        "name": "Dummy System Telemetry",
        "cost_seconds": 90,
        "prereq": [
          "terminal_dogma_access"
        ],
        "materials": {
          "soul_alloy_ingot": 4,
          "magi_circuit_fragment": 6
        },
        "unlocks": "Unlocks Dummy System briefing before Angel 9"
      },
      {
        "id": "divine_artifact_analysis",
        "name": "Divine Artifact Analysis (Longinus)",
        "cost_seconds": 120,
        "prereq": [
          "terminal_dogma_access",
          "positron_optics"
        ],
        "materials": {
          "core_fragment_block": 2,
          "adam_sample": 1
        },
        "unlocks": "Unlocks Spear of Longinus Sync Sacrifice after Angel 8"
      },
      {
        "id": "gehirn_secret_archive",
        "name": "Classified Gehirn Archive",
        "cost_seconds": 60,
        "prereq": [
          "seele_scenario_analyst"
        ],
        "materials": {
          "dead_sea_scroll_fragment": 2
        },
        "unlocks": "Ritsuko 80+ Bond hidden lore on Adam, Lilith & Original Project"
      }
    ],
    "side_quests": [
      {
        "id": "q01_antarctic_samples",
        "title": "Antarctic Bio-Vault Recovery",
        "giver": "Ritsuko",
        "objective": "Extract 3 Adam Lab Samples before Second Impact collapse.",
        "reward": "3x Adam Biological Samples"
      },
      {
        "id": "q02_city_foundations",
        "title": "Tokyo-2 Perimeter Foundations",
        "giver": "Misato",
        "objective": "Place 10 Tokyo-2 Armor Plating blocks along the city defense ring.",
        "reward": "Unlocks A.T. Field Projector Blueprint"
      },
      {
        "id": "q03_power_geofront",
        "title": "Awaken the Geofront Grid",
        "giver": "Ritsuko",
        "objective": "Connect 2 Umbilical Power Stations to NERV HQ.",
        "reward": "+5% Sync stability & NERV lights active"
      },
      {
        "id": "q04_watchtower_radar",
        "title": "Early Warning Watchtowers",
        "giver": "Makoto",
        "objective": "Build 2 elevated watchtowers with Sync Rate Monitors.",
        "reward": "60-second advance Angel radar warning"
      },
      {
        "id": "q05_lcl_purification",
        "title": "LCL Purification Cycle",
        "giver": "Maya",
        "objective": "Construct and fill 3 LCL Immersion Tanks.",
        "reward": "Unlocks Umbilical Power Engineering speciality"
      },
      {
        "id": "q06_classified_level4",
        "title": "Classified Level 4 Clearance",
        "giver": "Ritsuko",
        "objective": "Defeat 2 Angels and complete Terminal Dogma Access research.",
        "reward": "Terminal Dogma Keycard"
      },
      {
        "id": "q07_positron_problem",
        "title": "The Positron Calibration",
        "giver": "Ritsuko",
        "objective": "Gather 16 Magi Circuit Boards and clear Precision Positron training.",
        "reward": "Positron Rifle & Ballistics speciality"
      },
      {
        "id": "q08_angel_autopsy",
        "title": "Angel Core Autopsy",
        "giver": "Ritsuko",
        "objective": "Analyze 3 Angel Tissue Samples at the Containment Pod.",
        "reward": "Unlocks Heavy Grapple & Aerial Intercept speciality"
      },
      {
        "id": "q09_dual_sync_protocol",
        "title": "Harmonic Synchronization Drill",
        "giver": "Misato",
        "objective": "Complete 2 synchronized combat simulations.",
        "reward": "Unlocks Synchronized Dual-Unit Formation speciality"
      },
      {
        "id": "q10_seele_monoliths",
        "title": "Twelve Voices of SEELE",
        "giver": "Shigeru",
        "objective": "Locate all 12 SEELE Monolith fragments hidden across the wasteland.",
        "reward": "Full Instrumentality Dossier + Archive unlock"
      },
      {
        "id": "q11_intercept_helicopter",
        "title": "Black Rotor Interception",
        "giver": "Misato",
        "objective": "Drive off or shoot down a SEELE night patrol helicopter.",
        "reward": "SEELE Encrypted Keycard + Dossier"
      },
      {
        "id": "q12_scenario_analyst",
        "title": "Scenario Analyst",
        "giver": "Makoto",
        "objective": "Decode 3 SEELE Dossiers at the Research Bench.",
        "reward": "Unlocks live SEELE Countdown (Scenarios 1-23) in MAGI"
      },
      {
        "id": "q13_dead_sea_scrolls",
        "title": "Dead Sea Scroll Shards",
        "giver": "Ritsuko",
        "objective": "Recover 3 Dead Sea Scroll Fragments from Dead Sea Shore ruins.",
        "reward": "Reveals Angel origin lore & +10 Ritsuko Bond"
      },
      {
        "id": "q14_gehirn_files",
        "title": "The Buried Gehirn Archive",
        "giver": "Ritsuko",
        "objective": "Excavate the underground Gehirn Research Archive below Tokyo-2.",
        "reward": "Unlocks Full EVA Origin Records"
      },
      {
        "id": "q15_naval_blackbox",
        "title": "UN Carrier Black Box",
        "giver": "Misato",
        "objective": "Protect the UN Escort Carrier against Gaghiel and recover its telemetry drive.",
        "reward": "2x Adam Biological Samples + Naval Armor Alloy"
      },
      {
        "id": "q16_volcanic_coolant",
        "title": "Magma Dive Preparation",
        "giver": "Maya",
        "objective": "Craft and test a D-Type Magma Coolant Module before entering the Volcanic Site.",
        "reward": "Thermal shield boost +5% Sync"
      },
      {
        "id": "q17_blackout_flares",
        "title": "Lights in the Dark",
        "giver": "Shigeru",
        "objective": "Stockpile 12 Tactical Illumination Flares before SEELE cuts the grid.",
        "reward": "Emergency flare supply crate"
      },
      {
        "id": "q18_second_impact_memorial",
        "title": "Second Impact Memorial",
        "giver": "Misato",
        "objective": "Build a memorial beacon at the designated Tokyo-2 overlook.",
        "reward": "Plays Antarctic remembrance log +15 Misato Bond"
      },
      {
        "id": "q19_city_rebuilder",
        "title": "Concrete & Resolve",
        "giver": "Makoto",
        "objective": "Repair at least 50 damaged city blocks after an Angel assault.",
        "reward": "+10% City Integrity bonus & Armor Plating cache"
      },
      {
        "id": "q20_at_field_grid",
        "title": "Layered Hex Defense",
        "giver": "Maya",
        "objective": "Power 4 A.T. Field Projectors across all 4 quadrants of Tokyo-2.",
        "reward": "Full 40% citywide blast reduction"
      },
      {
        "id": "q21_s2_theory",
        "title": "Super Solenoid Hypothesis",
        "giver": "Ritsuko",
        "objective": "Inspect an S2 Engine Casing dropped from high-tier Angels.",
        "reward": "Warns NERV of SEELE's S2-Engine EVA program"
      },
      {
        "id": "q22_kaworu_dialogue",
        "title": "The Fifth Visitor",
        "giver": "Kaworu",
        "objective": "Hold 3 philosophical conversations with Kaworu during Act 3 interlude.",
        "reward": "Unlocks Kaworu's LCL Void cameo & +25 Kaworu Bond"
      },
      {
        "id": "q23_pilot_check_in",
        "title": "Quiet Before Dawn",
        "giver": "Misato",
        "objective": "Check in with all 5 NERV bridge operators before the Final Assault.",
        "reward": "+10 Bond across NERV crew & morale buff"
      },
      {
        "id": "q24_spear_preparation",
        "title": "The Price of the Lance",
        "giver": "Ritsuko",
        "objective": "Complete Divine Artifact Analysis and authorize the Sync Sacrifice.",
        "reward": "Unlocks Spear of Longinus forging for the Finale"
      }
    ]
  },
  "voices": {
    "schema_version": "2.1.0",
    "voice_bible_policy": "All audio is 100% original synthesized/procedural vocal-formant and ambient sound design with simultaneous subtitles. Zero voice-actor cloning or copyrighted audio.",
    "characters": [
      {
        "id": "misato",
        "name": "Misato Katsuragi",
        "role": "NERV Tactical Operations Commander",
        "timbre": "warm_commanding_alto",
        "color": "#1E90FF",
        "bond_effects": {
          "tier50": "Tactical battle radio callouts & flank tips",
          "tier80": "+1% passive sync per operational cycle"
        },
        "lines": {
          "briefing": "This isn't just a battle \u2014 it's the fate of everyone left in Tokyo-2.",
          "angel_flank": "Eva Unit 01, its A.T. Field is weakest from the right flank!",
          "city_warning": "Tokyo-2 structural integrity is dropping. Keep the fight away from the central grid!",
          "city_critical": "If we lose the city, we lose everything. The pilots are on their own.",
          "bond80_victory": "Good work today. Really. I'm glad you came back in one piece.",
          "hospital_wake": "You're in the medical bay. You survived. Don't push yourself yet.",
          "seele_20": "They're almost ready. Whatever SEELE is planning \u2014 it's coming soon.",
          "dummy_warning": "If we activate the Dummy System, Unit 01 will tear that frame apart automatically. Someone may still be inside."
        }
      },
      {
        "id": "ritsuko",
        "name": "Ritsuko Akagi",
        "role": "NERV Chief Scientist",
        "timbre": "cool_analytical_mezzo",
        "color": "#00BFFF",
        "bond_effects": {
          "tier50": "-25% MAGI research time & 60s SEELE pre-warning",
          "tier80": "Unlocks Classified Gehirn Archive node"
        },
        "lines": {
          "briefing": "The Evas are not machines. Never forget that when you step inside the entry plug.",
          "battery_2min": "Internal battery at two minutes. Reconnect the Umbilical Cable immediately!",
          "blackout": "Emergency power only. The MAGI are running on backup capacitors.",
          "seele_hack": "SEELE accessed our network externally. One research node has been compromised.",
          "dummy_push": "There is no other option. The telemetry numbers are clear.",
          "option_b_aftermath": "You chose the harder path. The numbers don't care. But I understand why.",
          "monologue_dogma": "I've been down here before. I know what is hanging on that cross. I'll tell you when it's time."
        }
      },
      {
        "id": "makoto",
        "name": "Makoto Hyuga",
        "role": "Tactical Bridge Operator",
        "timbre": "crisp_urgent_tenor",
        "color": "#4682B4",
        "lines": {
          "approach": "Angel approaching at vector 42. Time to Tokyo-2 perimeter: 8 minutes.",
          "hp50": "Target at fifty percent! Core shielding is fracturing \u2014 keep pressing!",
          "radar_tower": "Watchtower sync relays online. We've got a 60-second early-warning margin."
        }
      },
      {
        "id": "maya",
        "name": "Maya Ibuki",
        "role": "Bio-Sync & Telemetry Operator",
        "timbre": "clear_empathetic_soprano",
        "color": "#87CEFA",
        "lines": {
          "sync_spike": "Pilot sync exceeding 90 percent \u2014 neural feedback rising, be careful!",
          "cable_cut": "Umbilical Cable severed! Switching to internal battery reserves!",
          "unit01_tier4": "Impossible! Power reads zero-point-zero... Unit 01 is moving on its own!",
          "sync_rising": "Sync rate climbing... 68... 70... they're holding the link!"
        }
      },
      {
        "id": "shigeru",
        "name": "Shigeru Aoba",
        "role": "Communications & Electronic Warfare Operator",
        "timbre": "dry_steady_baritone",
        "color": "#708090",
        "lines": {
          "pattern_blue": "Pattern Blue confirmed across all arrays. It's definitely an Angel.",
          "comms_jammed": "Radio interference spiking \u2014 SEELE monolith signature detected on encrypted band.",
          "mp_eva_drop": "Nine\u2014wait, multiple white bio-signatures dropping from altitude! They carry S2 Engines!"
        }
      },
      {
        "id": "kaworu",
        "name": "Kaworu Nagisa",
        "role": "Enigmatic Act 3 Visitor (Optional Philosophical Bond Arc)",
        "timbre": "serene_resonant_tenor",
        "color": "#E6E6FA",
        "bond_effects": {
          "tier50": "Deep philosophical lore unlocked",
          "tier80": "Appears briefly beside the Voice in the LCL Void"
        },
        "lines": {
          "arrival": "Humans... so fragile, so desperate to keep their borders intact. I find it beautiful.",
          "philosophy": "If you never let another person touch your A.T. Field, you never get hurt \u2014 and you never truly live.",
          "lcl_cameo": "You fought well. Live well too."
        }
      },
      {
        "id": "gendo",
        "name": "Commander Gendo Ikari",
        "role": "NERV Supreme Commander",
        "timbre": "cold_authoritative_bass",
        "color": "#8B4513",
        "bond_effects": {
          "tier50": "Unlocks classified SEELE scenario briefing",
          "tier80": "Rare acknowledgment of Shinji's resolve"
        },
        "lines": {
          "briefing": "It has been three years, Shinji. Pilot Evangelion Unit-01 \u2014 or leave.",
          "order": "If you will not pilot it, Rei will have to launch again in her condition.",
          "dummy_system": "Cut the pilot's circuit. Activate the Dummy System immediately.",
          "finale": "Everything proceeds according to the Dead Sea Scrolls. Come, Rei."
        }
      },
      {
        "id": "rei",
        "name": "Rei Ayanami",
        "role": "First Child \u2014 EVA Unit-00 Pilot",
        "timbre": "quiet_ethereal_soprano",
        "color": "#ADD8E6",
        "bond_effects": {
          "tier50": "EVA-00 shield support during Operation Yashima",
          "tier80": "Warm smile before the Final Battle"
        },
        "lines": {
          "briefing": "Ikari-kun... if I die, I can be replaced. You don't have to force yourself.",
          "shield": "I will protect you, Ikari-kun. Focus on the Positron Rifle shot.",
          "smile": "I don't know what expression to make at a time like this... Thank you, Ikari-kun.",
          "lilith": "I am not a doll. I am going home \u2014 to the place waiting for me."
        }
      },
      {
        "id": "asuka",
        "name": "Asuka Langley Soryu",
        "role": "Second Child \u2014 EVA Unit-02 Pilot",
        "timbre": "fiery_confident_alto",
        "color": "#FF2400",
        "bond_effects": {
          "tier50": "Synchronized Dual-EVA strike bonus (+15% DMG vs Israfel)",
          "tier80": "Unlocks Asuka's proud recognition of Shinji"
        },
        "lines": {
          "briefing": "Anta baka?! You're the Third Child? Step aside and watch how a real pilot handles EVA-02!",
          "sync_dance": "Match my rhythm, Shinji! We only get one shot to shatter both cores together!",
          "volcano": "Thermal armor or not, I'm going into Mt. Hakone. Try to keep up!",
          "pride": "I won't lose to anyone \u2014 not to an Angel, and definitely not to you, Shinji!"
        }
      },
      {
        "id": "seele",
        "name": "SEELE Council (Sound Only)",
        "role": "Antagonist Shadow Council",
        "timbre": "distorted_choral_bass_monolith",
        "color": "#8B0000",
        "lines": {
          "scenario": "Scenario 23 is proceeding according to the Dead Sea Scrolls. NERV has served its purpose.",
          "s2_deploy": "Deploy the Mass-Production S2-Engine series. Clear Units 00 and 02. Leave Unit 01 intact for the Rite.",
          "instrumentality": "All boundaries shall dissolve. Humanity returns to its single origin."
        }
      },
      {
        "id": "yui",
        "name": "Yui (Unit 01 Resonance)",
        "role": "Soul Within Eva Unit 01",
        "timbre": "gentle_ethereal_whisper",
        "color": "#F0F0F0",
        "lines": {
          "lilith_found": "You've found me.",
          "tier4_unpowered": "You are not alone. Even when the power dies, I am here. I will always be here.",
          "sync_sacrifice": "You gave something up to carry that lance. I'll hold the weight for you."
        }
      }
    ],
    "system_and_entity_voices": [
      {
        "id": "nerv_pa_announcer",
        "name": "NERV Facility PA Announcer",
        "timbre": "echoing_clinical_intercom",
        "lines": {
          "alert_red": "Attention. Condition Red. All non-essential personnel report immediately to Geofront Shelter Level 3.",
          "launch_sequence": "Eva Unit launch rail unlocked. Electromagnetic catapult charged. Launching in 3... 2... 1.",
          "blackout_pa": "Main power offline. Switching to auxiliary chemical lighting."
        }
      },
      {
        "id": "magi_triad",
        "name": "MAGI Supercomputer (Melchior / Balthasar / Casper)",
        "timbre": "tri_tone_synthetic_chime",
        "lines": {
          "vote_pass": "MAGI Triad Consensus: Melchior APPROVED. Balthasar APPROVED. Casper APPROVED.",
          "intrusion": "Warning. External logic breach detected in Casper-3. Counter-intrusion required.",
          "scenario_update": "Classified Scenario Index incremented. Reviewing Dead Sea Scroll correlation."
        }
      },
      {
        "id": "eva_vocalizations",
        "name": "EVA Bio-Unit Vocalizations (00 / 01 / 02 / MP-Series)",
        "timbre": "layered_mechanical_organic_roar",
        "variants": [
          "unit00_hydraulic_pulse",
          "unit01_berserk_howl",
          "unit02_combat_resonate",
          "mp_eva_choral_screech"
        ]
      },
      {
        "id": "angel_vocalizations",
        "name": "Angel Resonance Signatures (All 10 Angels)",
        "timbre": "crystalline_subbass_harmonic",
        "variants": [
          "sachiel_low_chant",
          "shamshel_electric_hiss",
          "ramiel_geometric_choir",
          "gaghiel_abyssal_sonar",
          "israfel_dual_bell_harmony",
          "sandalphon_magma_tremor",
          "matarael_acid_chitter",
          "sahaquiel_orbital_drone",
          "bardiel_distorted_static_scream",
          "mp_eva_wing_resonance"
        ]
      },
      {
        "id": "voice_of_instrumentality",
        "name": "The Voice of Instrumentality",
        "timbre": "calm_genderless_echo_void",
        "color": "#F0F0F0",
        "lines": {
          "universal_prompt": "The choice is yours. It has always been yours. To return to a bounded self, you must answer honestly \u2014 and choose to endure being you.",
          "break_free": "You have answered with your own voice. You refuse to dissolve. Congratulations.",
          "ocean": "Then rest. Let the borders go. You have earned the quiet of the ocean.",
          "third_impact": "You could not hold it back. Perhaps it was always going to return to nothing."
        }
      }
    ],
    "unprompted_monologues": [
      {
        "id": "mono_01",
        "trigger": "after_angel_1",
        "npc": "misato",
        "text": "You did better than I had any right to ask. I've lost people to explosions like Second Impact before... I'm proud of you, and I'm terrified of sending you back up there."
      },
      {
        "id": "mono_02",
        "trigger": "after_terminal_dogma",
        "npc": "ritsuko",
        "text": "I've stood on that catwalk before. I know what is hanging on that cross down there. When the time comes, don't ask me why we kept it secret \u2014 ask yourself if you could have fought knowing."
      },
      {
        "id": "mono_03",
        "trigger": "after_angel_9",
        "npc": "misato",
        "text": "On September 13th, my father shoved me into an escape capsule and stayed behind in the red water. Every time I order an Eva to launch, I hear that hatch lock again."
      },
      {
        "id": "mono_04",
        "trigger": "on_kaworu_arrival",
        "npc": "ritsuko",
        "text": "(Whispering near the MAGI) He's here. SEELE moved early. It's starting."
      },
      {
        "id": "mono_05",
        "trigger": "before_act4_bridge",
        "npc": "none",
        "text": "[The Command Bridge stands completely silent. No operators remain at the consoles. Only Misato's blue tactical jacket rests folded on her chair.]"
      }
    ]
  },
  "cutscenes": {
    "schema_version": "2.1.0",
    "rendering_modes": {
      "java": "3D camera rig mixin + custom HUD letterbox/fade overlay with accessibility toggles",
      "bedrock": "Native player.camera.setCamera API choreography + fade/title/subtitle chains + accessibility guards"
    },
    "cutscenes": [
      {
        "id": "CS-01",
        "name": "Second Impact Prologue & Collapse",
        "trigger": "Act 0 Antarctica Adam's Egg activation",
        "duration_sec": 28,
        "camera": "overhead_lab_shake_to_white",
        "flash_safe_alt": "smooth_crimson_fade",
        "bgm": "bgm_01_wasteland"
      },
      {
        "id": "CS-02",
        "name": "Geofront First Descent",
        "trigger": "First entry into Geofront cavern",
        "duration_sec": 14,
        "camera": "sweeping_orbit_central_dogma",
        "bgm": "bgm_02_geofront"
      },
      {
        "id": "CS-03",
        "name": "NERV HQ Power Restoration",
        "trigger": "Geofront power grid restored",
        "duration_sec": 12,
        "camera": "command_bridge_pan",
        "bgm": "bgm_02_geofront"
      },
      {
        "id": "CS-04",
        "name": "Pattern Blue \u2014 Angel Arrival",
        "trigger": "Angel spawn (customized per Angel silhouette/vector)",
        "duration_sec": 9,
        "camera": "low_angle_angel_reveal",
        "bgm": "bgm_03_angel_approach"
      },
      {
        "id": "CS-05",
        "name": "Target Neutralized",
        "trigger": "Angel core shattered",
        "duration_sec": 8,
        "camera": "core_shatter_slow_orbit",
        "bgm": "bgm_05_boarding"
      },
      {
        "id": "CS-06",
        "name": "EVA Creation Chamber Ignition",
        "trigger": "EVA assembly complete inside 32x32x64 hangar",
        "duration_sec": 12,
        "camera": "vertical_hangar_reveal",
        "bgm": "bgm_05_boarding"
      },
      {
        "id": "CS-07",
        "name": "Entry Plug LCL Immersion",
        "trigger": "First EVA boarding",
        "duration_sec": 10,
        "camera": "cockpit_first_person_fill",
        "bgm": "bgm_05_boarding"
      },
      {
        "id": "CS-08",
        "name": "Terminal Dogma \u2014 Lilith Resonance",
        "trigger": "Lilith Sample extracted via Empty Sample Vial",
        "duration_sec": 12,
        "camera": "crucifix_zoom_slow",
        "flash_safe_alt": "soft_violet_fade",
        "bgm": "bgm_08_lcl_void"
      },
      {
        "id": "CS-09",
        "name": "Unit 01 Unpowered Activation",
        "trigger": "Lilith pilot Tier-4 unpowered emergency activation",
        "duration_sec": 16,
        "camera": "eva01_eye_ignition_orbit",
        "bgm": "bgm_06_berserk"
      },
      {
        "id": "CS-10",
        "name": "Medical Bay Awakening (Hospital)",
        "trigger": "Lilith emergency slot / Angel 9 aftermath",
        "duration_sec": 20,
        "camera": "ceiling_first_person_bed",
        "bgm": "bgm_12_hospital"
      },
      {
        "id": "CS-11",
        "name": "Kaworu Arrival (Optional Act 3 Interlude)",
        "trigger": "Act 3 interlude start",
        "duration_sec": 12,
        "camera": "shoreline_profile_pan",
        "bgm": "bgm_07_kaworu"
      },
      {
        "id": "CS-12",
        "name": "SEELE Helicopter Breach Alert",
        "trigger": "First SEELE patrol detected",
        "duration_sec": 8,
        "camera": "skyline_rotor_track",
        "bgm": "bgm_16_seele"
      },
      {
        "id": "CS-13",
        "name": "Final Assault Phase 1 \u2014 Units 00 & 02 Fall",
        "trigger": "MP-EVA S2 Squadron overwhelms Eva-00 and Eva-02",
        "duration_sec": 18,
        "camera": "battlefield_wide_descent",
        "bgm": "bgm_04_combat"
      },
      {
        "id": "CS-14",
        "name": "Final Assault Phase 2 \u2014 Unit 01 Suspended Ascension",
        "trigger": "Eva-01 launches last, rises suspended in air encircled by S2 EVAs",
        "duration_sec": 22,
        "camera": "spiral_ascent_sky_canopy",
        "bgm": "bgm_16_seele"
      },
      {
        "id": "CS-15",
        "name": "LCL Void Entry \u2014 Pure Darkness",
        "trigger": "Transition into pitch-black LCL Void",
        "duration_sec": 10,
        "camera": "static_black_void",
        "bgm": "bgm_08_lcl_void"
      },
      {
        "id": "CS-16",
        "name": "The Voice of Instrumentality (5 Questions)",
        "trigger": "Psychological interrogation inside pitch-black void",
        "duration_sec": 60,
        "camera": "static_black_void",
        "bgm": "bgm_09_questions"
      },
      {
        "id": "CS-17",
        "name": "Breaking Free \u2014 Identity Affirmed",
        "trigger": "Player passes Identity Threshold (answers right)",
        "duration_sec": 14,
        "camera": "void_crack_to_dawn_shore",
        "flash_safe_alt": "warm_sunrise_fade",
        "bgm": "bgm_10_breaking_free"
      },
      {
        "id": "CS-18",
        "name": "True End \u2014 Congratulations & Credits",
        "trigger": "Ending A triggered",
        "duration_sec": 35,
        "camera": "tokyo2_dawn_coastline",
        "bgm": "bgm_11_credits"
      },
      {
        "id": "CS-19",
        "name": "Instrumentality End \u2014 The Ocean",
        "trigger": "Ending B triggered (partial return / partial dissolution)",
        "duration_sec": 28,
        "camera": "calm_horizon_fade",
        "bgm": "bgm_13_instrumentality"
      },
      {
        "id": "CS-20",
        "name": "Third Impact End \u2014 The World Unmade",
        "trigger": "Ending C triggered (all dissolve or city <20% or defeat)",
        "duration_sec": 30,
        "camera": "dissolving_sky_reverse_credits",
        "bgm": "bgm_14_third_impact_rev"
      },
      {
        "id": "CS-21",
        "name": "Sync Sacrifice \u2014 Forging Longinus",
        "trigger": "Lilith pilot sacrifices Sync Rate to 0%",
        "duration_sec": 12,
        "camera": "magi_chamber_golden_shimmer",
        "flash_safe_alt": "amber_pulse_fade",
        "bgm": "bgm_10_breaking_free"
      },
      {
        "id": "CS-22",
        "name": "Sahaquiel Intercepted \u2014 Tokyo-2 Cheers",
        "trigger": "Angel 8 defeated before crater impact",
        "duration_sec": 12,
        "camera": "city_skyline_sunrise_sweep",
        "bgm": "bgm_10_breaking_free"
      },
      {
        "id": "CS-23",
        "name": "Angel 9 \u2014 Option A: Dummy System Override",
        "trigger": "Unanimous vote to activate Dummy System",
        "duration_sec": 24,
        "camera": "rigid_robotic_telemetry_cam",
        "bgm": "bgm_06_berserk"
      },
      {
        "id": "CS-24",
        "name": "Angel 9 \u2014 Option B: The Harder Path",
        "trigger": "Manual victory after refusing Dummy System",
        "duration_sec": 12,
        "camera": "bridge_ritsuko_closeup",
        "bgm": "bgm_12_hospital"
      },
      {
        "id": "CS-25",
        "name": "NG+ Secret Ending \u2014 Already Known",
        "trigger": "NG+ all Bonds 80+, Trauma 5, answers right under 60s",
        "duration_sec": 24,
        "camera": "starlight_dawn_pan",
        "bgm": "bgm_11_credits"
      },
      {
        "id": "CS-E01_TO_E10",
        "name": "Per-Angel Emergency Cutscene Slots (Lilith Pilot)",
        "trigger": "Unit 01 Lilith Pilot critical hit during any Angel 1-10 encounter",
        "duration_sec": 15,
        "camera": "black_screen_to_hospital_bed",
        "bgm": "bgm_12_hospital",
        "note": "Parameterized slot per Angel (CS-E01 through CS-E10) with Angel-specific Misato/Ritsuko wake-up line."
      }
    ]
  },
  "questions": {
    "schema_version": "2.1.0",
    "evaluation_rules": {
      "questions_per_player": 5,
      "identity_breakthrough_threshold_percent": 65,
      "description": "ANSWER RIGHT -> BREAK FREE: Each question has 3 choices scored on self_axis (0-10), acceptance_axis (0-10), and identity_affirmation (0-100). Players whose average identity_affirmation across their 5 questions meets or exceeds 65% earn the Breakthrough to break free (True End). Players below 65% slip toward dissolution (Instrumentality End / Third Impact End), with one final desperate resolve check if teammates pull them back."
    },
    "standard_questions": [
      {
        "id": "Q01",
        "weight_tag": "universal",
        "prompt": "If your memories were erased and placed in another body, would that person still be you?",
        "choices": [
          {
            "label": "Yes \u2014 identity is the choices I make right now, even carrying scars I can't name.",
            "self": 9,
            "accept": 8,
            "affirm": 90
          },
          {
            "label": "No \u2014 without the exact memories of who hurt and loved me, I cease to exist.",
            "self": 6,
            "accept": 4,
            "affirm": 55
          },
          {
            "label": "It doesn't matter; nobody is truly separate anyway.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q02",
        "weight_tag": "universal",
        "prompt": "You stand in a room full of allies yet feel completely unreachable. Is human connection real?",
        "choices": [
          {
            "label": "It is real precisely because crossing the gap between minds takes courage.",
            "self": 8,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "It is a fragile truce we invent to survive the silence.",
            "self": 6,
            "accept": 5,
            "affirm": 60
          },
          {
            "label": "No \u2014 every boundary is a wall we should tear down forever.",
            "self": 1,
            "accept": 2,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q03",
        "weight_tag": "universal",
        "prompt": "If you could erase grief, loneliness, and fear from your life forever, would you?",
        "choices": [
          {
            "label": "No \u2014 erasing pain would erase the proof that anything ever mattered to me.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Only the worst nights, if I could keep who I am.",
            "self": 6,
            "accept": 6,
            "affirm": 65
          },
          {
            "label": "Yes \u2014 I would give up my name just to stop hurting.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q04",
        "weight_tag": "universal",
        "prompt": "Are you more afraid of dying, or of having lived without ever choosing for yourself?",
        "choices": [
          {
            "label": "Of never choosing for myself \u2014 I want my life to be mine, flaws included.",
            "self": 9,
            "accept": 8,
            "affirm": 90
          },
          {
            "label": "Of dying before I finish protecting what was entrusted to me.",
            "self": 7,
            "accept": 6,
            "affirm": 70
          },
          {
            "label": "Of both \u2014 I'd rather sleep in the dark where neither can reach me.",
            "self": 2,
            "accept": 1,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q05",
        "weight_tag": "universal",
        "prompt": "If the world could be made painless by erasing every trace of your existence, would you agree?",
        "choices": [
          {
            "label": "No \u2014 a painless world built on erasing people is just an empty ocean.",
            "self": 9,
            "accept": 8,
            "affirm": 90
          },
          {
            "label": "I would hesitate, because my life counts alongside theirs.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "Yes \u2014 take my place and end the noise.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q06",
        "weight_tag": "universal",
        "prompt": "The pilots who fought beside you \u2014 did you trust them, or simply need their armor?",
        "choices": [
          {
            "label": "I trusted them even knowing they could fail me, because trust requires risk.",
            "self": 8,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "We survived together; maybe trust grows slowly out of shared scars.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "Nobody can really be trusted while minds stay separate.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q07",
        "weight_tag": "trauma_high",
        "prompt": "You have endured cracks across your screen and silence after screaming. When does survival stop being strength?",
        "choices": [
          {
            "label": "When you forget you are allowed to ask for help and still stay yourself.",
            "self": 8,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Survival is never wasted as long as I keep standing up.",
            "self": 8,
            "accept": 6,
            "affirm": 75
          },
          {
            "label": "It was never strength \u2014 I was just too stubborn to dissolve.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q08",
        "weight_tag": "kaworu_high",
        "prompt": "You spoke gently with someone who stood on the other side of humanity's fate. Can caring for someone you must lose still be love?",
        "choices": [
          {
            "label": "Yes \u2014 brevity does not make kindness a lie.",
            "self": 8,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "It hurts too much to name it, yet I don't regret meeting them.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "No \u2014 caring only sharpens the blade when they leave.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q09",
        "weight_tag": "dummy_option_a",
        "prompt": "You authorized the Dummy System because the telemetry demanded it. When does efficiency become cruelty?",
        "choices": [
          {
            "label": "The moment we treat a living person as a rounding error \u2014 I have to own that mistake.",
            "self": 9,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "War leaves no clean hands, only choices we must live with.",
            "self": 6,
            "accept": 6,
            "affirm": 65
          },
          {
            "label": "Cruelty disappears once everyone merges into one mind.",
            "self": 1,
            "accept": 2,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q10",
        "weight_tag": "dummy_option_b",
        "prompt": "You refused the easy override and bled for the harder path. Would you still choose it if you had lost?",
        "choices": [
          {
            "label": "Yes \u2014 how we fight defines whether the world we save is worth living in.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "I don't know, but I couldn't look away while a machine did my dirty work.",
            "self": 8,
            "accept": 7,
            "affirm": 80
          },
          {
            "label": "Maybe it was foolish pride; surrendering is quieter.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q11",
        "weight_tag": "city_builder",
        "prompt": "You rebuilt Tokyo-2 block by block knowing another Angel would smash it. Why build what can break?",
        "choices": [
          {
            "label": "Because shelter matters today, even in a world that refuses to stay unbroken.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "To prove to myself that my hands can make something, not only destroy.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Habit \u2014 in the end every wall turns to dust.",
            "self": 2,
            "accept": 3,
            "affirm": 25
          }
        ]
      },
      {
        "id": "Q12",
        "weight_tag": "oversync",
        "prompt": "At 300% sync, the border between your pulse and the EVA blurred. Did you want to stay inside that power?",
        "choices": [
          {
            "label": "It tempted me, but I am a person, not a weapon.",
            "self": 9,
            "accept": 8,
            "affirm": 90
          },
          {
            "label": "Only long enough to protect the people behind me.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "Yes \u2014 being vast and numb was better than being small.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q13",
        "weight_tag": "universal",
        "prompt": "What is an A.T. Field to you now \u2014 a shield that saves you, or a cage that isolates you?",
        "choices": [
          {
            "label": "Both \u2014 it is the outline that lets me say 'here I am' and still reach out.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "A necessary armor until I learn who I can lower it for.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "Only a cage; melt it away.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q14",
        "weight_tag": "universal",
        "prompt": "When nobody is giving you orders from the bridge, who are you?",
        "choices": [
          {
            "label": "Someone still learning what I want to build once the sirens stop.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "A tired survivor trying to remember ordinary mornings.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "Nothing at all \u2014 without a mission I vanish.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q15",
        "weight_tag": "universal",
        "prompt": "Why did you pilot the giant?",
        "choices": [
          {
            "label": "Because someone had to stand between the sky and the people below, and I chose to stay.",
            "self": 9,
            "accept": 8,
            "affirm": 90
          },
          {
            "label": "At first because I was told to; by the end, because I wanted to see tomorrow.",
            "self": 8,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "Because nobody needed me outside the entry plug.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q16",
        "weight_tag": "universal",
        "prompt": "If someone hates you for what you could not save, can you still forgive yourself?",
        "choices": [
          {
            "label": "Forgiveness is hard, but carrying responsibility is better than disappearing.",
            "self": 8,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "I don't know yet \u2014 I need time in the real world to earn it.",
            "self": 7,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "No \u2014 if they hate me, I don't deserve a separate body.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q17",
        "weight_tag": "universal",
        "prompt": "In the silence between battles, what frightened you more: the Angels, or your own thoughts?",
        "choices": [
          {
            "label": "My own thoughts \u2014 and facing them is the only battle that truly frees me.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Both, yet neither gets to decide who I become.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "My thoughts \u2014 please quiet them forever.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q18",
        "weight_tag": "universal",
        "prompt": "If tomorrow is ordinary, cold, and imperfect \u2014 no glory, no prophecy \u2014 do you still want it?",
        "choices": [
          {
            "label": "More than anything. An ordinary morning is what we fought for.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "Yes, even if it feels strange after so much red sky.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "No \u2014 ordinary life is just slow disappointment.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q19",
        "weight_tag": "universal",
        "prompt": "Can two people ever truly understand each other?",
        "choices": [
          {
            "label": "Never completely \u2014 and trying anyway is what makes conversation sacred.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Enough to stand side by side when it counts.",
            "self": 7,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "Only when all minds merge into one sea.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q20",
        "weight_tag": "universal",
        "prompt": "When you look at the version of yourself from Antarctica \u2014 before the water turned red \u2014 what do you say?",
        "choices": [
          {
            "label": "We made mistakes we couldn't foresee, and we will still rebuild what comes next.",
            "self": 9,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "I wish I could warn you, yet I won't abandon where we ended up.",
            "self": 7,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "I wish we had never woken up from the ice.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q21",
        "weight_tag": "universal",
        "prompt": "You watched Units 00 and 02 fall before the sky opened. Does defeat mean their fight was meaningless?",
        "choices": [
          {
            "label": "Never \u2014 they bought the seconds that made a choice possible.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "It hurts terribly, and remembering them is my duty now.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "If everything ends in loss, fighting was pointless.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q22",
        "weight_tag": "universal",
        "prompt": "What do you owe the people who didn't make it to the shore?",
        "choices": [
          {
            "label": "To live honestly in the world they protected, not to vanish in guilt.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "To remember their names when the sirens fade.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "To join them in the quiet.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q23",
        "weight_tag": "universal",
        "prompt": "Is loneliness a flaw in humanity, or the price of having a heart of your own?",
        "choices": [
          {
            "label": "The price of having a heart of my own \u2014 and a price I'm willing to pay.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "It aches, yet it teaches me to treasure warmth when I find it.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "A design flaw that Instrumentality corrects.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q24",
        "weight_tag": "universal",
        "prompt": "If you return, you will be misunderstood again, hurt again, tired again. Why walk back into the rain?",
        "choices": [
          {
            "label": "Because joy, music, and real hands to hold only exist out there in the rain.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "Because even a bruised reality is better than an artificial dream.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "I can't face the rain anymore.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q25",
        "weight_tag": "universal",
        "prompt": "Who holds the right to decide humanity's next form \u2014 SEELE, the Angels, or ordinary flawed people?",
        "choices": [
          {
            "label": "Every single person, one messy choice at a time.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Nobody gets to force a single answer onto billions of souls.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Anyone who can finally stop the conflict.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "Q26",
        "weight_tag": "universal",
        "prompt": "When you surrendered your Sync Rate to forge the Spear, what remained when the meter read zero?",
        "choices": [
          {
            "label": "Me \u2014 the pilot beneath the numbers.",
            "self": 10,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "A quieter strength that didn't depend on a machine.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Just emptiness.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "Q27",
        "weight_tag": "universal",
        "prompt": "Do you believe you are worthy of existing even when you are not useful to anyone?",
        "choices": [
          {
            "label": "Yes \u2014 my existence is not a debt I have to pay off in combat.",
            "self": 10,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "I struggle to believe it, but I want to learn how.",
            "self": 7,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "No \u2014 if I'm not needed, I shouldn't take up space.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q28",
        "weight_tag": "universal",
        "prompt": "What sound do you want to hear first if this black void cracks open?",
        "choices": [
          {
            "label": "The voices of my friends arguing over what to rebuild first.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Wind over real water, with no klaxons anywhere.",
            "self": 8,
            "accept": 9,
            "affirm": 85
          },
          {
            "label": "Nothing at all \u2014 keep the silence.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q29",
        "weight_tag": "universal",
        "prompt": "If your reflection in the water looks broken, do you shatter the mirror or keep looking?",
        "choices": [
          {
            "label": "Keep looking \u2014 I can't heal what I refuse to see.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Take a breath and accept that scars are part of my face now.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Sink beneath the water so there is no reflection left.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "Q30",
        "weight_tag": "universal",
        "prompt": "One final truth before the dark decides: do you choose to remain yourself?",
        "choices": [
          {
            "label": "Yes. I am myself \u2014 bounded, imperfect, and alive.",
            "self": 10,
            "accept": 10,
            "affirm": 100
          },
          {
            "label": "I am afraid, yet I still reach for my own name.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "No. Let the borders dissolve.",
            "self": 0,
            "accept": 1,
            "affirm": 0
          }
        ]
      }
    ],
    "ng_plus_questions": [
      {
        "id": "NG01",
        "prompt": "You came back for a second cycle knowing how Units 00 and 02 fall. Is repetition hope or obsession?",
        "choices": [
          {
            "label": "Hope \u2014 every cycle lets us meet pain with clearer eyes.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "A promise to carry everyone further than before.",
            "self": 8,
            "accept": 7,
            "affirm": 80
          },
          {
            "label": "Obsession \u2014 I don't know how to leave the war behind.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG02",
        "prompt": "Knowing the Angels learn from your habits, what part of yourself still refuses to change?",
        "choices": [
          {
            "label": "My refusal to abandon the people beside me.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "My fear of failing them when the sky opens.",
            "self": 7,
            "accept": 7,
            "affirm": 75
          },
          {
            "label": "Nothing \u2014 I am hollow beneath the armor.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG03",
        "prompt": "If time looped forever in Antarctica, would you still open the chamber?",
        "choices": [
          {
            "label": "No \u2014 wisdom means refusing pride dressed as destiny.",
            "self": 9,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "Even if it happened anyway, I would face the aftermath honestly.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "Let the loop swallow everything.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG04",
        "prompt": "You knew Kaworu earlier this time, yet the end still came. Was more time a gift or a curse?",
        "choices": [
          {
            "label": "A gift \u2014 grief is only the shadow cast by real warmth.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "Both, and I would still sit beside him again.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "A curse \u2014 knowing earlier only doubled the wound.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG05",
        "prompt": "SEELE started at Scenario 5, stealing your quiet days. What survives when time is taken from you?",
        "choices": [
          {
            "label": "The clarity of what truly matters right now.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "The bonds forged under pressure.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "Only exhaustion.",
            "self": 1,
            "accept": 1,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG06",
        "prompt": "If your Trauma Tier reached 5 and every glass edge fractured, why did you not eject for good?",
        "choices": [
          {
            "label": "Because broken glass still lets light through.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Because someone still needed a shield in Tokyo-2.",
            "self": 8,
            "accept": 7,
            "affirm": 80
          },
          {
            "label": "Because I forgot what life outside the plug looks like.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG07",
        "prompt": "When the Voice asks whether you exist, are you answering the Voice \u2014 or convincing yourself?",
        "choices": [
          {
            "label": "Convincing myself \u2014 and choosing to believe my own answer.",
            "self": 10,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Both; certainty is something we practice daily.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Neither \u2014 I am only reciting words.",
            "self": 1,
            "accept": 1,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG08",
        "prompt": "Is mercy for an enemy weakness or the highest proof of humanity?",
        "choices": [
          {
            "label": "Proof that power didn't erase our conscience.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "A line we draw so we recognize ourselves after victory.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "A luxury the weak can't afford.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG09",
        "prompt": "If everyone else chose the Ocean and only you stepped onto the dawn shore, would you still go?",
        "choices": [
          {
            "label": "Yes \u2014 and I would keep a lantern lit in case anyone wants to return.",
            "self": 10,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "It would be terrifying, yet one living voice still matters.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "No \u2014 alone on the shore is worse than dissolving.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG10",
        "prompt": "Do you fear being forgotten more than being misunderstood?",
        "choices": [
          {
            "label": "Neither defines my worth; living sincerely does.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Being misunderstood hurts, yet I can keep speaking.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "I want to be forgotten completely.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG11",
        "prompt": "If the MAGI voted two against one that you should dissolve, would you obey the math?",
        "choices": [
          {
            "label": "Never \u2014 a human soul is not a majority vote.",
            "self": 10,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Machines measure odds, not meaning.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "If the logic is absolute, maybe they are right.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG12",
        "prompt": "What part of the old world before Second Impact do you miss most, even if you never saw it?",
        "choices": [
          {
            "label": "A blue sky with ordinary clouds and unafraid children.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "The chance to build without sirens in the background.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "Nothing \u2014 the old world deserved to end.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG13",
        "prompt": "When Unit 01 moved at zero power, did you feel protected or possessed?",
        "choices": [
          {
            "label": "Protected \u2014 and reminded that love outlives batteries.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Both, which taught me to stay awake inside the link.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "Possessed \u2014 I was never really in control.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG14",
        "prompt": "Can guilt ever build anything, or only corrode?",
        "choices": [
          {
            "label": "When faced honestly, guilt becomes care and accountability.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "It reminds us not to repeat the same cold choice.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "It only rots until nothing is left.",
            "self": 1,
            "accept": 1,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG15",
        "prompt": "If your closest ally begged you to stay in the LCL Void with them, what would you answer?",
        "choices": [
          {
            "label": "I love you too much to trap either of us in a dream \u2014 come back to the shore with me.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "I will hold your hand, but I must walk toward the dawn.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "I'll stay with you in the dark forever.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG16",
        "prompt": "What makes a promise real when the sky itself can crack?",
        "choices": [
          {
            "label": "Keeping it in the small moments while we breathe.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Choosing honesty even when we can't guarantee tomorrow.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Nothing \u2014 promises are comforting lies.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG17",
        "prompt": "Why does the heartbeat speed up when your Sync Rate was high?",
        "choices": [
          {
            "label": "Because I was fighting with everything I had to stay anchored in myself.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Because fear and courage share the exact same pulse.",
            "self": 8,
            "accept": 9,
            "affirm": 85
          },
          {
            "label": "Because I was already losing my mind to the signal.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG18",
        "prompt": "If the Spear of Longinus could pierce one truth in your own heart, what would it break?",
        "choices": [
          {
            "label": "The lie that I have to carry every burden alone.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "The habit of hiding behind duty.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "The illusion that I want to survive.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG19",
        "prompt": "Why do humans build memorials over craters?",
        "choices": [
          {
            "label": "So loss becomes a promise to cherish who is still here.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "To mark that we endured and refused to forget.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Because we are addicted to our own grief.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG20",
        "prompt": "Is hope rational in a post-Impact world?",
        "choices": [
          {
            "label": "Hope isn't a spreadsheet \u2014 it's a decision to act as if tomorrow can be kinder.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Rational or not, it is the only engine that keeps Tokyo-2 standing.",
            "self": 8,
            "accept": 8,
            "affirm": 80
          },
          {
            "label": "No \u2014 hope only delays the inevitable collapse.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG21",
        "prompt": "What if the person you are protecting doesn't know your name?",
        "choices": [
          {
            "label": "Their life still matters just as much as mine.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Protection shouldn't demand applause.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Then why bleed for strangers?",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG22",
        "prompt": "When the red ocean reflects the moon, do you see an ending or a coastline?",
        "choices": [
          {
            "label": "A coastline \u2014 even scarred oceans eventually meet land.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "A reminder of how far we've already swum.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "An ending waiting to swallow the shore.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG23",
        "prompt": "Could you lay down the Progressive Knife if peace arrived tomorrow?",
        "choices": [
          {
            "label": "Gladly \u2014 weapons are meant to become obsolete.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "My hands might shake at first, yet I want to learn peace.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "No \u2014 fighting is the only language I speak now.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG24",
        "prompt": "What separates courage from numbness?",
        "choices": [
          {
            "label": "Courage feels every ounce of fear and still steps forward for love.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "Caring about the outcome even when it hurts.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Nothing \u2014 both just keep walking until they break.",
            "self": 1,
            "accept": 2,
            "affirm": 15
          }
        ]
      },
      {
        "id": "NG25",
        "prompt": "If your story were locked inside a Classified Archive, what single sentence would you leave at the bottom?",
        "choices": [
          {
            "label": "We were afraid, we were imperfect, and we chose to live anyway.",
            "self": 10,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "Remember Tokyo-2, and build gentler things than we had to.",
            "self": 8,
            "accept": 9,
            "affirm": 85
          },
          {
            "label": "Do not open this file.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG26",
        "prompt": "When you hear static on the radio and nobody answers, what keeps you transmitting?",
        "choices": [
          {
            "label": "The belief that someone on the other end might still be listening.",
            "self": 9,
            "accept": 9,
            "affirm": 95
          },
          {
            "label": "Refusing to let silence have the final word.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Nothing \u2014 I switch the radio off.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG27",
        "prompt": "Is it selfish to want to live when others fell so you could stand here?",
        "choices": [
          {
            "label": "No \u2014 living fully is the truest way to honor their sacrifice.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "It feels heavy, yet throwing away the life they saved would be worse.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Yes \u2014 I shouldn't be the one left standing.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG28",
        "prompt": "If the S2-Engine offers endless power without a tether, why keep the Umbilical Cable at all?",
        "choices": [
          {
            "label": "Because needing others is not a weakness; tethers keep us human.",
            "self": 9,
            "accept": 10,
            "affirm": 95
          },
          {
            "label": "Limits remind us who we are fighting for.",
            "self": 8,
            "accept": 8,
            "affirm": 85
          },
          {
            "label": "Cut every tether \u2014 dependence only gets you killed.",
            "self": 2,
            "accept": 2,
            "affirm": 20
          }
        ]
      },
      {
        "id": "NG29",
        "prompt": "You already know the dawn awaits past this darkness. Why did you listen to my questions again?",
        "choices": [
          {
            "label": "Because choosing life is not a one-time victory; you choose it every day.",
            "self": 10,
            "accept": 10,
            "affirm": 100
          },
          {
            "label": "To see if my answer grew kinder the second time around.",
            "self": 8,
            "accept": 9,
            "affirm": 85
          },
          {
            "label": "Because I'm not sure I want the dawn this time.",
            "self": 1,
            "accept": 1,
            "affirm": 10
          }
        ]
      },
      {
        "id": "NG30",
        "prompt": "Final NG+ Reckoning: Knowing every scar ahead, do you claim your own name once more?",
        "choices": [
          {
            "label": "Yes \u2014 I already knew the answer. I choose to live.",
            "self": 10,
            "accept": 10,
            "affirm": 100
          },
          {
            "label": "With every fracture still visible, yes.",
            "self": 9,
            "accept": 9,
            "affirm": 90
          },
          {
            "label": "No \u2014 close the book.",
            "self": 0,
            "accept": 0,
            "affirm": 0
          }
        ]
      }
    ]
  },
  "lilithRoute": {
    "schema_version": "2.1.0",
    "route_mode": "configurable_open_slot",
    "description": "Default Terminal Dogma Lilith access route with pluggable custom hook and multiplayer softlock protection.",
    "default_route": {
      "required_angels_defeated": 2,
      "required_research": "terminal_dogma_access",
      "required_item": "terminal_dogma_keycard",
      "extraction_tool": "empty_sample_vial",
      "target_entity": "ngtimpact:lilith"
    },
    "custom_route_override": {
      "enabled": false,
      "custom_trigger_tag": "ngtimpact_custom_lilith_unlock",
      "notes": "Server owners or storytellers can set enabled=true and grant tag ngtimpact_custom_lilith_unlock via quest/event/command to plug in any custom Lilith acquisition sequence."
    },
    "softlock_fallback": {
      "enabled": true,
      "offline_timeout_minutes": 45,
      "allow_admin_reassignment": true,
      "admin_command": "/ngtimpact admin reassign-lilith <player>",
      "emergency_backup_vial_at_magi": true,
      "behavior": "If the bonded Lilith pilot disconnects permanently or admin reassigns, NERV Command authorizes emergency neural transfer so Eva Unit 01 and the Spear of Longinus Sync Sacrifice can never softlock a multiplayer server."
    }
  },
  "campaign": {
    "schema_version": "1.0.0",
    "title": "Neon Genesis: Third Impact \u2014 Story Campaign",
    "continuity": "anime_aligned_with_documented_project_adaptations",
    "encounter_policy": "authored_order_only",
    "random_campaign_encounters": false,
    "initial_angel_id": "sachiel",
    "first_angel_delay_days": 10,
    "final_preparation_days": 20,
    "volcano_mission_id": "sandalphon",
    "naval_mission_id": "gaghiel",
    "angel_order": [
      "sachiel",
      "shamshel",
      "ramiel",
      "gaghiel",
      "israfel",
      "sandalphon",
      "matarael",
      "sahaquiel",
      "bardiel_rogue"
    ],
    "missions": [
      {
        "id": "antarctica_prologue",
        "chapter": 1,
        "act": 0,
        "kind": "prologue",
        "episode": 0,
        "title": "PROLOGUE \u2014 THE ICE VAULT",
        "speaker": "Dr. Ritsuko Akagi",
        "location_id": "antarctica_site",
        "briefing": "Antarctica, 2000. Enter the research vault, examine Adam's Egg, and recover the samples before the expedition's last transmission cuts out.",
        "objective": "Use an Empty Sample Vial on Adam's Egg to secure the samples and begin the Second Impact transition.",
        "completion": "second_impact_transition",
        "icon": "textures/items/adam_sample"
      },
      {
        "id": "tokyo2_reconstruction",
        "chapter": 2,
        "act": 1,
        "kind": "preparation",
        "title": "ACT I \u2014 WAKE THE GEOFONT",
        "speaker": "Misato Katsuragi",
        "location_id": "nerv_hq_bridge",
        "briefing": "Fifteen years later, Tokyo-2 is NERV's last line. Meet the operations crew, restore the Geofront grid, and prepare the city before the first Pattern Blue alert.",
        "objective": "Restore NERV HQ power with an Umbilical Power Station and bring the MAGI Terminal online.",
        "completion": "nerv_hq_powered",
        "icon": "textures/items/nerv_field_guide"
      },
      {
        "id": "eva00_assembly",
        "chapter": 3,
        "act": 1,
        "kind": "preparation",
        "title": "ACT I \u2014 FIRST ACTIVATION",
        "speaker": "Dr. Ritsuko Akagi",
        "location_id": "maintenance_bay",
        "briefing": "The city is powered, but NERV cannot defend it without an active Bio-Unit. Complete the first launchable EVA and run the pre-invasion readiness checks.",
        "objective": "Assemble EVA Unit-00 in the Creation Chamber. MAGI then begins the fixed ten-day warning window for Sachiel.",
        "completion": "eva_unit_00_assembled",
        "icon": "textures/items/eva_ctrl_primary_strike"
      },
      {
        "id": "sachiel",
        "chapter": 4,
        "act": 2,
        "kind": "angel",
        "episode": 1,
        "angel_id": "sachiel",
        "days_after_previous": 10,
        "title": "EPISODE 01 \u2014 ANGEL ATTACK: SACHIEL",
        "speaker": "Misato Katsuragi",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          28,
          4,
          32
        ],
        "briefing": "Pattern Blue at the Tokyo-2 perimeter. Sachiel is the first combat deployment: learn to raise an A.T. Field, close safely, and expose the core.",
        "objective": "Launch an EVA and neutralize the Third Angel, Sachiel, before its self-destruct reaches the city.",
        "completion": "angel_defeated",
        "icon": "textures/items/at_shard"
      },
      {
        "id": "shamshel",
        "chapter": 5,
        "act": 2,
        "kind": "angel",
        "episode": 3,
        "angel_id": "shamshel",
        "days_after_previous": 10,
        "title": "EPISODE 03 \u2014 THE TRANSFER: SHAMSHEL",
        "speaker": "Makoto Hyuga",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          -30,
          12,
          22
        ],
        "briefing": "A new Pattern Blue approaches. Shamshel's energy whips can sever an EVA's umbilical cable; maintain formation and watch the battery clock.",
        "objective": "Cut through Shamshel's whip range, protect the power cable, and destroy its core.",
        "completion": "angel_defeated",
        "icon": "textures/items/eva_ctrl_cable_toggle"
      },
      {
        "id": "ramiel",
        "chapter": 6,
        "act": 2,
        "kind": "angel",
        "episode": 6,
        "angel_id": "ramiel",
        "days_after_previous": 10,
        "title": "EPISODE 06 \u2014 OPERATION YASHIMA: RAMIEL",
        "speaker": "Misato Katsuragi",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          0,
          18,
          -38
        ],
        "briefing": "Ramiel's particle beam can pierce an A.T. Field. MAGI assigns a coordinated shield-and-rifle operation instead of a frontal charge.",
        "objective": "Hold the shield line, charge the Positron Rifle, and land a precise core shot.",
        "completion": "angel_defeated",
        "icon": "textures/items/positron_rifle"
      },
      {
        "id": "gaghiel",
        "chapter": 7,
        "act": 2,
        "kind": "angel",
        "episode": 8,
        "angel_id": "gaghiel",
        "days_after_previous": 5,
        "title": "EPISODE 08 \u2014 ASUKA ARRIVES: GAGHIEL",
        "speaker": "Asuka Langley Soryu",
        "location_id": "un_carrier",
        "spawn_anchor": "carrier",
        "spawn_offset": [
          0,
          8,
          0
        ],
        "briefing": "Asuka and EVA-02 arrive with the UN carrier group. Gaghiel attacks from the Red Sea; this is a naval rescue, not a volcano mission.",
        "objective": "Defend the carrier, deploy the assigned EVA squad, and bring Gaghiel down.",
        "completion": "angel_defeated",
        "icon": "textures/items/eva_ctrl_grapple"
      },
      {
        "id": "israfel",
        "chapter": 8,
        "act": 2,
        "kind": "angel",
        "episode": 9,
        "angel_id": "israfel",
        "days_after_previous": 10,
        "title": "EPISODE 09 \u2014 BOTH OF YOU, DANCE: ISRAFEL",
        "speaker": "Misato Katsuragi",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          32,
          2,
          30
        ],
        "briefing": "Israfel divides into two cores. NERV replaces solo aggression with a rehearsed, synchronized two-unit plan.",
        "objective": "Coordinate both EVA pilots and destroy Israfel's twin cores inside the synchronization window.",
        "completion": "angel_defeated",
        "icon": "textures/items/eva_ctrl_radio_panel"
      },
      {
        "id": "sandalphon",
        "chapter": 9,
        "act": 2,
        "kind": "angel",
        "episode": 10,
        "angel_id": "sandalphon",
        "days_after_previous": 5,
        "title": "EPISODE 10 \u2014 MAGMADIVER: SANDALPHON",
        "speaker": "Dr. Ritsuko Akagi",
        "location_id": "volcanic_site",
        "spawn_anchor": "volcano",
        "spawn_offset": [
          0,
          0,
          0
        ],
        "briefing": "Thermal readings point to Sandalphon inside the Mount Hakone caldera. This is the campaign's single-EVA D-Type Prog Suit operation.",
        "objective": "Equip one EVA with the Volcano Prog Suit, descend into the caldera, and neutralize Sandalphon.",
        "completion": "angel_defeated",
        "icon": "textures/items/eva_coolant_module"
      },
      {
        "id": "matarael",
        "chapter": 10,
        "act": 2,
        "kind": "angel",
        "episode": 11,
        "angel_id": "matarael",
        "days_after_previous": 10,
        "title": "EPISODE 11 \u2014 THE DAY TOKYO-2 STOOD STILL: MATARAEL",
        "speaker": "Maya Ibuki",
        "location_id": "geofront_dome",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          0,
          14,
          -26
        ],
        "briefing": "A blackout traps NERV inside the Geofront. Matarael's acid eye is descending through the shaft while radar and the normal HUD are unavailable.",
        "objective": "Use tactical illumination, restore a safe launch route, and destroy Matarael's exposed core.",
        "completion": "angel_defeated",
        "icon": "textures/items/flare_launcher"
      },
      {
        "id": "sahaquiel",
        "chapter": 11,
        "act": 2,
        "kind": "angel",
        "episode": 12,
        "angel_id": "sahaquiel",
        "days_after_previous": 10,
        "title": "EPISODE 12 \u2014 THE ORBITAL INTERCEPT: SAHAQUIEL",
        "speaker": "Misato Katsuragi",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          0,
          62,
          0
        ],
        "briefing": "Sahaquiel is falling toward Tokyo-2. The squad must intercept it in the air and keep the impact away from the city grid.",
        "objective": "Reach Sahaquiel, hold it with the EVA A.T. Fields, and shatter its core before impact.",
        "completion": "angel_defeated",
        "icon": "textures/items/eva_ctrl_at_field"
      },
      {
        "id": "bardiel_rogue",
        "chapter": 12,
        "act": 3,
        "kind": "angel",
        "episode": 18,
        "angel_id": "bardiel_rogue",
        "days_after_previous": 10,
        "title": "EPISODE 18 \u2014 THE CHOICE OF LIFE: BARDIEL",
        "speaker": "Commander Gendo Ikari",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          22,
          2,
          -22
        ],
        "briefing": "Bardiel has infected an EVA frame. A pilot may still be inside. NERV presents the Dummy System choice before authorizing the fight.",
        "objective": "Make the Dummy System decision, then stop Bardiel while limiting harm to the trapped pilot.",
        "completion": "angel_defeated",
        "icon": "textures/items/seele_keycard"
      },
      {
        "id": "kaworu_interlude",
        "chapter": 13,
        "act": 3,
        "kind": "optional_interlude",
        "episode": 24,
        "optional": true,
        "unlock_after": "bardiel_rogue",
        "title": "EPISODE 24 \u2014 THE FIFTH VISITOR",
        "speaker": "Kaworu Nagisa",
        "location_id": "terminal_dogma",
        "briefing": "A quiet optional interlude follows Bardiel: meet Kaworu in Terminal Dogma, question what SEELE and NERV have hidden, and decide how much of the bond to pursue.",
        "objective": "Find Kaworu in Terminal Dogma and speak with him. This character appears only after the story reaches this chapter.",
        "completion": "kaworu_bond_milestone",
        "icon": "textures/items/lcl_pool_block"
      },
      {
        "id": "final_preparations",
        "chapter": 14,
        "act": 3,
        "kind": "final_prep",
        "title": "ACT III \u2014 TWENTY DAYS BEFORE THE ASSAULT",
        "speaker": "Misato Katsuragi",
        "location_id": "nerv_hq_bridge",
        "briefing": "The nine authored Angel encounters are over. SEELE is moving its Mass-Production Eva units. Use the fixed preparation window to repair, resupply, and ready the squad.",
        "objective": "Prepare the three EVA units for the Mass-Production S\u00b2-Engine assault. The final enemy is SEELE's Eva squadron, not an Angel.",
        "completion": "finale_launch",
        "icon": "textures/items/spear_of_longinus"
      },
      {
        "id": "mp_eva_s2_assault",
        "chapter": 15,
        "act": 3,
        "kind": "finale",
        "episode": 26,
        "angel_id": "mp_eva_s2_assault",
        "location_id": "tokyo2_perimeter",
        "spawn_anchor": "tokyo2",
        "spawn_offset": [
          0,
          92,
          0
        ],
        "title": "END OF EVANGELION \u2014 SEELE'S MASS-PRODUCTION EVA ASSAULT",
        "speaker": "SEELE Council",
        "briefing": "White wings cross the sky above Tokyo-2. SEELE's Mass-Production Eva squadron descends to begin the Human Instrumentality scenario.",
        "objective": "Survive the scripted Unit-00/02 defense and Unit-01 ascent, then enter the Instrumentality sequence.",
        "completion": "finale_complete",
        "icon": "textures/items/spear_of_longinus"
      },
      {
        "id": "instrumentality",
        "chapter": 16,
        "act": 4,
        "kind": "ending",
        "title": "ACT IV \u2014 THE LCL VOID",
        "speaker": "Voice of Instrumentality",
        "location_id": "lcl_realm",
        "briefing": "With the final assault concluded, each pilot faces the Instrumentality questions alone. The ending is personal: the pilot's answers decide what they return to.",
        "objective": "Complete the five LCL Void questions and choose the outcome for your pilot.",
        "completion": "campaign_complete",
        "icon": "textures/items/crystallized_lcl"
      }
    ]
  },
  "recovery": {
    "schema_version": "2.2.0",
    "continuity_registry": {
      "policy": "All Evangelion lore entries are explicitly tagged as canon, project_original, alternate_universe, or deliberate_deviation. Never present original/AU additions as canon.",
      "entries": [
        {
          "id": "lore_mp_eva_classification",
          "tag": "canon",
          "topic": "Mass Production Evangelions (EVA-05..13)",
          "statement": "Mass Production EVAs are SEELE's S2-Engine-equipped Evangelion units (artificial humans cloned from Adam), NOT Angels. In this modpack they serve as the final SEELE assault encounter."
        },
        {
          "id": "lore_eva01_origin_vs_pilot",
          "tag": "canon",
          "topic": "EVA Unit-01 Origin vs Pilot Identity",
          "statement": "Evangelion Unit-01 is uniquely cloned from Lilith (unlike other EVAs cloned from Adam) and houses Yui Ikari's soul. The pilot's personal identity is distinct from the EVA's biological origin."
        },
        {
          "id": "lore_tokyo2_setting",
          "tag": "deliberate_deviation",
          "topic": "Tokyo-2 Fortified Perimeter vs Canonical Hakone Fortress City",
          "statement": "In Neon Genesis Evangelion canon, NERV Headquarters and the GeoFront lie beneath the third-iteration fortress city in Hakone, while Tokyo-2 is the interim capital in Nagano. This modpack deliberately sets its playable alternate-universe perimeter at Tokyo-2 as an AU campaign continuity."
        },
        {
          "id": "lore_antarctica_prologue",
          "tag": "project_original",
          "topic": "Playable Act 0 Antarctica Prologue",
          "statement": "Canon establishes Second Impact occurred in Antarctica on September 13, 2000 via the Katsuragi Expedition's contact experiment with Adam. The playable Act 0 Minecraft prologue around Adam's Embryo is a project-original gameplay opening."
        },
        {
          "id": "lore_ten_day_recovery",
          "tag": "project_original",
          "topic": "Ten-Day Total Party Wipe Recovery Protocol",
          "statement": "The 10-Minecraft-day NERV repair and tactical recovery window following a total squad defeat is a project-original gameplay system inspired by NERV's extended EVA reconstruction cycles in canon."
        },
        {
          "id": "lore_angel_classifications",
          "tag": "canon",
          "topic": "Angel Classifications (Sachiel through Bardiel)",
          "statement": "Sachiel (3rd), Shamshel (4th), Ramiel (5th), Gaghiel (6th), Israfel (7th), Sandalphon (8th), Matarael (9th), Sahaquiel (10th), and Bardiel (13th, parasitic infection of EVA-03) follow Neon Genesis Evangelion television series numbering."
        }
      ]
    },
    "campaign_clock": {
      "unit": "minecraft_campaign_days",
      "ticks_per_day": 24000,
      "recovery_duration_days": 10,
      "recovery_duration_ticks": 240000,
      "notes": "Unified monotonic campaign clock persisted in Bedrock Dynamic Properties and Java SavedData. 10 Minecraft days = 240,000 game ticks (200 real minutes at 20 TPS). Does NOT mix real-world wall-clock days with Minecraft days. Offline players take zero damage."
    },
    "eva_subsystems": {
      "structural": {
        "label": "Structural Frame & Armor",
        "min_integrity": 0,
        "max_integrity": 100,
        "penalty_effect": "Increases incoming damage vulnerability up to +60% at 0% integrity."
      },
      "legs": {
        "label": "Leg Actuators & Mobility",
        "min_integrity": 0,
        "max_integrity": 100,
        "penalty_effect": "Reduces EVA movement speed and dodge effectiveness by up to 45%."
      },
      "arms": {
        "label": "Arm Hydraulics & Manipulators",
        "min_integrity": 0,
        "max_integrity": 100,
        "penalty_effect": "Reduces melee & grapple attack multiplier by up to 40%."
      },
      "weapons": {
        "label": "Weapon Mounts & Oscillators",
        "min_integrity": 0,
        "max_integrity": 100,
        "penalty_effect": "Reduces Progressive Knife, Rifle & Blade output by up to 35%."
      },
      "energy": {
        "label": "Internal Power & Umbilical Bus",
        "min_integrity": 0,
        "max_integrity": 100,
        "penalty_effect": "Reduces internal battery duration & A.T. Field recharge by up to 50%."
      },
      "sync_instability": {
        "label": "Neural Sync Stability",
        "min_integrity": 0,
        "max_integrity": 100,
        "penalty_effect": "Lower stability increases sync drift and pain-transfer risk."
      }
    },
    "angel_intelligence": {
      "sachiel": {
        "classification": "3rd Angel",
        "is_angel": true,
        "recommended_weapons": [
          "progressive_knife",
          "at_field_blade"
        ],
        "weakness": "Close-quarters high-frequency core puncture after neutralizing single-layer A.T. Field.",
        "environmental_risk": "Self-destruct blast radius (36 blocks) below 10% HP."
      },
      "shamshel": {
        "classification": "4th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "progressive_knife",
          "pallet_rifle"
        ],
        "weakness": "Exposed lower core between whip sweeps; protect Umbilical Cable.",
        "environmental_risk": "High-voltage plasma whips sever Umbilical Cables."
      },
      "ramiel": {
        "classification": "5th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "positron_rifle",
          "at_field_blade"
        ],
        "weakness": "Long-range Positron Sniper beam synced with defensive A.T. shield cover.",
        "environmental_risk": "High-energy particle beam pierces weak A.T. barriers across open terrain."
      },
      "gaghiel": {
        "classification": "6th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "positron_rifle",
          "progressive_knife"
        ],
        "weakness": "Internal throat core exposed during 28-degree jaw lunge.",
        "environmental_risk": "Aquatic drag slows EVA leg actuators and limits dodging."
      },
      "israfel": {
        "classification": "7th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "progressive_knife",
          "at_field_blade"
        ],
        "weakness": "Synchronized flanking strike destroying Alpha and Beta cores within the 10-second split window.",
        "environmental_risk": "Desynchronized kills trigger rapid mitotic regeneration."
      },
      "sandalphon": {
        "classification": "8th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "progressive_knife",
          "positron_rifle"
        ],
        "weakness": "Thermal shock via coolant + high-frequency Progressive Knife puncture.",
        "environmental_risk": "Extreme magma pressure and thermal energy drain."
      },
      "matarael": {
        "classification": "9th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "pallet_rifle",
          "positron_rifle"
        ],
        "weakness": "Central ventral eye exposed from underneath during acid deluge.",
        "environmental_risk": "GeoFront Blackout disables standard HUD and umbilical grid."
      },
      "sahaquiel": {
        "classification": "10th Angel",
        "is_angel": true,
        "recommended_weapons": [
          "at_field_blade",
          "progressive_knife"
        ],
        "weakness": "Multi-unit A.T. Field intercept catch followed by central core shatter.",
        "environmental_risk": "Catastrophic orbital kinetic impact threatening Tokyo-2."
      },
      "bardiel_rogue": {
        "classification": "13th Angel (Parasitic Infection of EVA-03)",
        "is_angel": true,
        "recommended_weapons": [
          "progressive_knife",
          "at_field_blade"
        ],
        "weakness": "Severing dorsal parasite tendrils disrupts mirrored EVA combat adaptations.",
        "environmental_risk": "Mirrors pilot primary weapon and flank habits; Entry Plug hazard."
      },
      "mp_eva_s2_assault": {
        "classification": "SEELE Mass-Production S2-Engine EVA Series (NOT an Angel)",
        "is_angel": false,
        "recommended_weapons": [
          "spear_of_longinus",
          "at_field_blade",
          "progressive_knife"
        ],
        "weakness": "Destroy internal S2 cores completely; severed limbs regenerate if S2 Engine stays intact.",
        "environmental_risk": "Coordinated aerial flanking with Replica Lances and infinite S2 power."
      }
    },
    "world_locations": [
      {
        "id": "antarctica_site",
        "name": "Antarctica Prologue Expedition Site",
        "act_min": 0,
        "coords": [
          0,
          70,
          0
        ],
        "continuity": "project_original"
      },
      {
        "id": "tokyo2_perimeter",
        "name": "Tokyo-2 Fortified Perimeter",
        "act_min": 1,
        "coords": [
          0,
          72,
          120
        ],
        "continuity": "deliberate_deviation"
      },
      {
        "id": "un_carrier",
        "name": "UN Naval Carrier \u2014 Red Sea Operation",
        "act_min": 2,
        "coords": [
          0,
          76,
          50
        ],
        "continuity": "canon"
      },
      {
        "id": "nerv_hq_bridge",
        "name": "NERV HQ Tactical Command Bridge",
        "act_min": 1,
        "coords": [
          0,
          42,
          0
        ],
        "continuity": "canon"
      },
      {
        "id": "geofront_dome",
        "name": "GeoFront Subterranean Cavern",
        "act_min": 1,
        "coords": [
          0,
          32,
          -40
        ],
        "continuity": "canon"
      },
      {
        "id": "maintenance_bay",
        "name": "NERV EVA Cage & Maintenance Bay",
        "act_min": 1,
        "coords": [
          28,
          36,
          -12
        ],
        "continuity": "canon"
      },
      {
        "id": "terminal_dogma",
        "name": "Terminal Dogma \u2014 Central Shaft",
        "act_min": 2,
        "coords": [
          0,
          -24,
          -64
        ],
        "continuity": "canon"
      },
      {
        "id": "volcanic_site",
        "name": "Mount Asama Volcanic Excavation Site",
        "act_min": 2,
        "coords": [
          240,
          68,
          -180
        ],
        "continuity": "canon"
      }
    ],
    "dialogue_registry": [
      {
        "id": "ritsuko.pre_battle.briefing",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_pre_battle_briefing",
        "channel": "RITSUKO_TACTICAL",
        "priority": 3,
        "cooldown_ticks": 400,
        "duration_ticks": 110,
        "subtitle": "MAGI tactical projection online. Review target pattern, subsystem integrity, and weapon loadouts before launch."
      },
      {
        "id": "ritsuko.battle.incoming_attack",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_incoming_attack",
        "channel": "CRITICAL_ALERT",
        "priority": 4,
        "cooldown_ticks": 160,
        "duration_ticks": 85,
        "subtitle": "High-energy spike detected on target core! Evasive maneuvers \u2014 reinforce your A.T. Field now!"
      },
      {
        "id": "ritsuko.battle.weakness_found",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_weakness_found",
        "channel": "RITSUKO_TACTICAL",
        "priority": 3,
        "cooldown_ticks": 240,
        "duration_ticks": 100,
        "subtitle": "MAGI spectral analysis confirms A.T. Field phase fracture. Target core is exposed \u2014 focus fire!"
      },
      {
        "id": "ritsuko.battle.critical_damage",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_critical_damage",
        "channel": "CRITICAL_ALERT",
        "priority": 4,
        "cooldown_ticks": 200,
        "duration_ticks": 100,
        "subtitle": "Warning: EVA structural and actuator integrity dropping into the red zone. Energy bus destabilizing!"
      },
      {
        "id": "ritsuko.battle.retreat_advised",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_retreat_advised",
        "channel": "CRITICAL_ALERT",
        "priority": 4,
        "cooldown_ticks": 300,
        "duration_ticks": 105,
        "subtitle": "Projected survival probability has fallen below acceptable thresholds. Tactical withdrawal to Maintenance Bay recommended."
      },
      {
        "id": "ritsuko.battle.pilot_disconnected",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_pilot_disconnected",
        "channel": "MISSION_UPDATE",
        "priority": 2,
        "cooldown_ticks": 120,
        "duration_ticks": 95,
        "subtitle": "Pilot neural link dropped. Holding unit in protective standby and recalculating squad combat readiness."
      },
      {
        "id": "ritsuko.battle.paused_no_pilots",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_battle_paused",
        "channel": "MISSION_UPDATE",
        "priority": 2,
        "cooldown_ticks": 120,
        "duration_ticks": 90,
        "subtitle": "All pilots offline. Engagement state and target telemetry suspended safely until squad reconnection."
      },
      {
        "id": "ritsuko.post_battle.victory",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_post_victory",
        "channel": "RITSUKO_TACTICAL",
        "priority": 3,
        "cooldown_ticks": 200,
        "duration_ticks": 100,
        "subtitle": "Target silenced. Return units to the cages for LCL filtration, armor diagnostics, and neural debrief."
      },
      {
        "id": "ritsuko.post_battle.wipe_analysis",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_wipe_analysis",
        "channel": "CRITICAL_ALERT",
        "priority": 4,
        "cooldown_ticks": 200,
        "duration_ticks": 120,
        "subtitle": "All active Evangelions neutralized. Target remains at damaged status. Initiating 10-day NERV reconstruction protocol."
      },
      {
        "id": "ritsuko.recovery.guidance",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_recovery_guidance",
        "channel": "RITSUKO_TACTICAL",
        "priority": 3,
        "cooldown_ticks": 300,
        "duration_ticks": 115,
        "subtitle": "Use the 10-day window to fabricate EVA Repair Kits and restore damaged actuators \u2014 or deploy early if you accept the risk."
      },
      {
        "id": "ritsuko.recovery.early_deploy_warning",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_early_deploy",
        "channel": "CRITICAL_ALERT",
        "priority": 4,
        "cooldown_ticks": 160,
        "duration_ticks": 110,
        "subtitle": "Repairs are incomplete. Launching now retains all subsystem penalties against the target. Proceed with extreme caution."
      },
      {
        "id": "ritsuko.reconnect.missed_briefing",
        "speaker": "ritsuko",
        "speaker_name": "Dr. Ritsuko Akagi",
        "sound_id": "ngtimpact.voice.ritsuko_reconnect_briefing",
        "channel": "MISSION_UPDATE",
        "priority": 3,
        "cooldown_ticks": 100,
        "duration_ticks": 110,
        "subtitle": "Welcome back to NERV telemetry. Synchronizing current campaign chapter, target HP, and EVA repair status."
      },
      {
        "id": "misato.iconic.launch",
        "speaker": "misato",
        "speaker_name": "Misato Katsuragi",
        "sound_id": "ngtimpact.voice.misato_launch",
        "channel": "RITSUKO_TACTICAL",
        "priority": 3,
        "cooldown_ticks": 240,
        "duration_ticks": 95,
        "subtitle": "All locks disengaged! Evangelion launch \u2014 show them everything NERV was built for!"
      },
      {
        "id": "misato.iconic.rally",
        "speaker": "misato",
        "speaker_name": "Misato Katsuragi",
        "sound_id": "ngtimpact.voice.misato_rally",
        "channel": "NPC_DIALOGUE",
        "priority": 1,
        "cooldown_ticks": 300,
        "duration_ticks": 100,
        "subtitle": "Don't run away from this fight \u2014 I'm right here on command bridge watching your back."
      },
      {
        "id": "maya.iconic.telemetry",
        "speaker": "maya",
        "speaker_name": "Maya Ibuki",
        "sound_id": "ngtimpact.voice.maya_telemetry",
        "channel": "MISSION_UPDATE",
        "priority": 2,
        "cooldown_ticks": 200,
        "duration_ticks": 90,
        "subtitle": "Harmonics locked! Neural pulse steady across all channels \u2014 LCL pressure nominal!"
      },
      {
        "id": "makoto.iconic.pattern_blue",
        "speaker": "makoto",
        "speaker_name": "Makoto Hyuga",
        "sound_id": "ngtimpact.voice.makoto_pattern_blue",
        "channel": "CRITICAL_ALERT",
        "priority": 4,
        "cooldown_ticks": 200,
        "duration_ticks": 85,
        "subtitle": "Blood type verified: Pattern Blue! Target crossing the outer defense perimeter!"
      },
      {
        "id": "shigeru.iconic.comms",
        "speaker": "shigeru",
        "speaker_name": "Shigeru Aoba",
        "sound_id": "ngtimpact.voice.shigeru_comms",
        "channel": "MISSION_UPDATE",
        "priority": 2,
        "cooldown_ticks": 240,
        "duration_ticks": 90,
        "subtitle": "All emergency arrays live. Maintaining encrypted tactical comms across every EVA cockpit."
      },
      {
        "id": "kaworu.iconic.grace",
        "speaker": "kaworu",
        "speaker_name": "Kaworu Nagisa",
        "sound_id": "ngtimpact.voice.kaworu_grace",
        "channel": "NPC_DIALOGUE",
        "priority": 1,
        "cooldown_ticks": 300,
        "duration_ticks": 105,
        "subtitle": "The A.T. Field is the light of the soul \u2014 the wall every heart builds, yet longs to cross."
      }
    ]
  }
};
