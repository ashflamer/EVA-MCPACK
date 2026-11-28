package com.ngtimpact.registry;

import com.ngtimpact.ThirdImpactMod;
import dev.architectury.registry.registries.DeferredRegister;
import dev.architectury.registry.registries.RegistrySupplier;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockBehaviour;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Unified Architectury Deferred Registries for Blocks, Items & Sounds (Fabric + NeoForge 26.3).
 * Matches spec/materials.json & generated datapack assets 1-to-1.
 */
public final class ModRegistries {
    public static final DeferredRegister<Block> BLOCKS = DeferredRegister.create(ThirdImpactMod.MOD_ID, Registries.BLOCK);
    public static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ThirdImpactMod.MOD_ID, Registries.ITEM);
    public static final DeferredRegister<SoundEvent> SOUNDS = DeferredRegister.create(ThirdImpactMod.MOD_ID, Registries.SOUND_EVENT);

    public static final Map<String, RegistrySupplier<Block>> REGISTERED_BLOCKS = new LinkedHashMap<>();
    public static final Map<String, RegistrySupplier<Item>> REGISTERED_ITEMS = new LinkedHashMap<>();

    private static final List<String> ALL_BLOCK_IDS = List.of(
        "bakelite_ore", "at_crystal_ore", "magi_mineral_ore", "soul_alloy_ore", "nervsteel_ore", "lcl_mineral_ore", "adam_excavation_trace",
        "magi_terminal", "eva_assembly_core", "lcl_tank", "sync_rate_monitor", "at_field_projector", "angel_containment_pod",
        "umbilical_power_station", "cryo_storage_chamber", "positron_cannon_platform", "research_bench", "monolith_display", "cage_hatch",
        "nerv_plating", "central_dogma_concrete", "geofront_grass", "lcl_pool_block", "armor_plating_block", "entry_plug_hatch",
        "angel_membrane", "s2_engine_casing", "core_fragment_block", "seele_monolith_block", "scorched_earth",
        "obsidian_ridge_stone", "toxic_flat_clay", "antarctic_lab_hull"
    );

    private static final List<String> ALL_ITEM_IDS = List.of(
        "adam_sample", "lilith_sample", "lilith_sample_residue", "empty_sample_vial", "terminal_dogma_keycard",
        "seele_keycard", "seele_document", "dead_sea_scroll_fragment", "nerv_field_guide", "eva_coolant_module",
        "flare_launcher", "angel_tissue_sample", "bakelite_plate", "at_shard", "magi_circuit_fragment",
        "soul_alloy_ingot", "nervsteel_ingot", "crystallized_lcl", "bakelite_composite", "at_field_emitter",
        "soul_matrix", "eva_armor_segment", "positron_component", "umbilical_cable_segment", "plugsuit_standard",
        "plugsuit_eva01", "progressive_knife", "pallet_rifle", "positron_rifle", "at_field_blade",
        "spear_of_longinus", "eva_fists"
    );

    private ModRegistries() {}

    public static void registerAll() {
        for (String id : ALL_BLOCK_IDS) {
            float blast = id.equals("armor_plating_block") ? 36.0f : 12.0f;
            ResourceKey<Block> blockKey = ResourceKey.create(Registries.BLOCK, id(id));
            ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, id(id));
            RegistrySupplier<Block> blk = BLOCKS.register(id, () ->
                new Block(BlockBehaviour.Properties.of().setId(blockKey).strength(3.0f, blast))
            );
            REGISTERED_BLOCKS.put(id, blk);
            ITEMS.register(id, () -> new BlockItem(blk.get(), new Item.Properties().setId(itemKey).useBlockDescriptionPrefix()));
        }

        for (String id : ALL_ITEM_IDS) {
            int maxStack = (id.contains("plugsuit") || id.contains("knife") || id.contains("rifle") || id.contains("spear") || id.equals("lilith_sample")) ? 1 : 64;
            ResourceKey<Item> itemKey = ResourceKey.create(Registries.ITEM, id(id));
            REGISTERED_ITEMS.put(id, ITEMS.register(id, () -> new Item(new Item.Properties().setId(itemKey).stacksTo(maxStack))));
        }

        BLOCKS.register();
        ITEMS.register();
        SOUNDS.register();
        ThirdImpactMod.LOGGER.info("[{}] Registered {} blocks and {} standalone items.",
            ThirdImpactMod.MOD_ID, ALL_BLOCK_IDS.size(), ALL_ITEM_IDS.size());
    }

    public static ResourceLocation id(String path) {
        return ResourceLocation.fromNamespaceAndPath(ThirdImpactMod.MOD_ID, path);
    }
}
