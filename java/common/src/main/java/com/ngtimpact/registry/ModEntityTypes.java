package com.ngtimpact.registry;

import com.ngtimpact.ThirdImpactMod;
import com.ngtimpact.entity.ThirdImpactMobEntity;
import dev.architectury.registry.level.entity.EntityAttributeRegistry;
import dev.architectury.registry.registries.DeferredRegister;
import dev.architectury.registry.registries.RegistrySupplier;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Registers all 24 custom entities in Java Edition 26.3 (Fabric + NeoForge) matching Bedrock 1-to-1:
 * - 3 Playable EVAs (identical 400 HP base stats) + MP-EVA S2
 * - All 10 individually sculpted Angels
 * - All 6 Player-like NERV NPCs (Misato, Ritsuko, Kaworu, Maya, Makoto, Shigeru)
 * - 4 Special Story Entities (Lilith, Adam's Egg, SEELE Recon Helicopter, Training Drone)
 */
public final class ModEntityTypes {
    public static final DeferredRegister<EntityType<?>> ENTITY_TYPES =
        DeferredRegister.create(ThirdImpactMod.MOD_ID, Registries.ENTITY_TYPE);

    public static final Map<String, RegistrySupplier<EntityType<ThirdImpactMobEntity>>> ALL = new LinkedHashMap<>();

    private record EntitySpec(String id, String role, MobCategory cat, float w, float h, double hp, double speed, double dmg) {}

    private static final List<EntitySpec> SPECS = List.of(
        // 3 Equal-Base Playable EVAs + MP-EVA S2
        new EntitySpec("eva_unit_00", "eva", MobCategory.MISC, 4.2f, 11.0f, 400, 0.36, 18),
        new EntitySpec("eva_unit_01", "eva", MobCategory.MISC, 4.2f, 11.0f, 400, 0.36, 18),
        new EntitySpec("eva_unit_02", "eva", MobCategory.MISC, 4.2f, 11.0f, 400, 0.36, 18),
        new EntitySpec("mp_eva_s2",   "angel", MobCategory.MONSTER, 4.2f, 11.0f, 450, 0.34, 22),

        // All 10 Angels
        new EntitySpec("angel_sachiel",          "angel", MobCategory.MONSTER, 5.5f, 13.0f, 500, 0.28, 16),
        new EntitySpec("angel_shamshel",         "angel", MobCategory.MONSTER, 5.5f, 13.0f, 560, 0.30, 18),
        new EntitySpec("angel_ramiel",           "angel", MobCategory.MONSTER, 6.0f, 14.0f, 760, 0.24, 26),
        new EntitySpec("angel_gaghiel",          "angel", MobCategory.MONSTER, 6.0f, 9.0f,  620, 0.32, 20),
        new EntitySpec("angel_israfel",          "angel", MobCategory.MONSTER, 5.0f, 12.0f, 700, 0.33, 22),
        new EntitySpec("angel_sandalphon",       "angel", MobCategory.MONSTER, 5.5f, 9.0f,  680, 0.30, 21),
        new EntitySpec("angel_matarael",         "angel", MobCategory.MONSTER, 6.0f, 12.0f, 640, 0.29, 19),
        new EntitySpec("angel_sahaquiel",        "angel", MobCategory.MONSTER, 10.0f, 8.0f, 900, 0.32, 30),
        new EntitySpec("angel_bardiel_rogue",    "angel", MobCategory.MONSTER, 4.5f, 11.5f, 780, 0.35, 24),
        new EntitySpec("angel_mp_eva_s2_assault","angel", MobCategory.MONSTER, 4.5f, 11.5f, 950, 0.36, 28),

        // All 6 Anime Player-Style NERV NPCs
        new EntitySpec("npc_misato",  "npc", MobCategory.CREATURE, 0.6f, 1.8f, 100, 0.24, 4),
        new EntitySpec("npc_ritsuko", "npc", MobCategory.CREATURE, 0.6f, 1.8f, 100, 0.24, 4),
        new EntitySpec("npc_kaworu",  "npc", MobCategory.CREATURE, 0.6f, 1.8f, 100, 0.24, 4),
        new EntitySpec("npc_maya",    "npc", MobCategory.CREATURE, 0.6f, 1.8f, 100, 0.24, 4),
        new EntitySpec("npc_makoto",  "npc", MobCategory.CREATURE, 0.6f, 1.8f, 100, 0.24, 4),
        new EntitySpec("npc_shigeru", "npc", MobCategory.CREATURE, 0.6f, 1.8f, 100, 0.24, 4),

        // 4 Special Story Entities
        new EntitySpec("lilith",           "story", MobCategory.MISC, 4.0f, 14.0f, 9999, 0.0, 0),
        new EntitySpec("adam_egg",         "story", MobCategory.MISC, 2.5f, 4.0f,  9999, 0.0, 0),
        new EntitySpec("seele_helicopter", "angel", MobCategory.MONSTER, 4.0f, 3.0f, 160, 0.36, 12),
        new EntitySpec("training_drone",   "story", MobCategory.MISC, 1.2f, 2.2f, 120, 0.26, 4)
    );

    private ModEntityTypes() {}

    public static void registerAll() {
        for (EntitySpec s : SPECS) {
            ResourceKey<EntityType<?>> key = ResourceKey.create(Registries.ENTITY_TYPE, ModRegistries.id(s.id()));
            RegistrySupplier<EntityType<ThirdImpactMobEntity>> sup = ENTITY_TYPES.register(s.id(), () ->
                EntityType.Builder.<ThirdImpactMobEntity>of((t, lvl) -> new ThirdImpactMobEntity(t, lvl, s.role()), s.cat())
                    .sized(s.w(), s.h())
                    .clientTrackingRange(128)
                    .build(key)
            );
            ALL.put(s.id(), sup);
            EntityAttributeRegistry.register(sup, () -> ThirdImpactMobEntity.createAttributesFor(s.hp(), s.speed(), s.dmg()));
        }
        ENTITY_TYPES.register();
        ThirdImpactMod.LOGGER.info("[{}] Registered {} 3D entity types (EVAs, 10 Angels, 6 player-like NPCs & specials).",
            ThirdImpactMod.MOD_ID, ALL.size());
    }
}
