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
        // 3 Equal-Base Playable Giant EVAs (~48-49 blocks tall!) + Winged MP-EVA S2 (~52 blocks tall!)
        new EntitySpec("eva_unit_00", "eva", MobCategory.MISC, 13.74f, 48.21f, 400, 0.58, 18),
        new EntitySpec("eva_unit_01", "eva", MobCategory.MISC, 15.16f, 49.23f, 400, 0.58, 18),
        new EntitySpec("eva_unit_02", "eva", MobCategory.MISC, 15.16f, 48.21f, 400, 0.58, 18),
        new EntitySpec("mp_eva_s2",   "angel", MobCategory.MONSTER, 39.03f, 52.42f, 450, 0.44, 22),

        // All 10 Colossal Angels / Finale Bosses (~43-53 blocks tall; orbital/aquatic spans up to 76 blocks!)
        new EntitySpec("angel_sachiel",          "angel", MobCategory.MONSTER, 24.61f, 45.22f, 500, 0.42, 16),
        new EntitySpec("angel_shamshel",         "angel", MobCategory.MONSTER, 27.70f, 45.60f, 560, 0.44, 18),
        new EntitySpec("angel_ramiel",           "angel", MobCategory.MONSTER, 51.60f, 52.50f, 760, 0.36, 26),
        new EntitySpec("angel_gaghiel",          "angel", MobCategory.MONSTER, 72.90f, 22.30f, 620, 0.46, 20),
        new EntitySpec("angel_israfel",          "angel", MobCategory.MONSTER, 17.48f, 44.46f, 700, 0.45, 22),
        new EntitySpec("angel_sandalphon",       "angel", MobCategory.MONSTER, 45.00f, 14.10f, 680, 0.42, 21),
        new EntitySpec("angel_matarael",         "angel", MobCategory.MONSTER, 30.29f, 43.68f, 640, 0.42, 19),
        new EntitySpec("angel_sahaquiel",        "angel", MobCategory.MONSTER, 75.72f, 13.80f, 900, 0.44, 30),
        new EntitySpec("angel_bardiel_rogue",    "angel", MobCategory.MONSTER, 14.42f, 50.86f, 780, 0.48, 24),
        new EntitySpec("angel_mp_eva_s2_assault","angel", MobCategory.MONSTER, 39.03f, 52.42f, 950, 0.48, 28),

        // All 6 Anime Player-Style NERV NPCs (exact standard 2-block Minecraft player 0.6 x 1.8 hitbox)
        new EntitySpec("npc_misato",  "npc", MobCategory.CREATURE, 0.60f, 1.80f, 100, 0.24, 4),
        new EntitySpec("npc_ritsuko", "npc", MobCategory.CREATURE, 0.60f, 1.80f, 100, 0.24, 4),
        new EntitySpec("npc_kaworu",  "npc", MobCategory.CREATURE, 0.60f, 1.80f, 100, 0.24, 4),
        new EntitySpec("npc_maya",    "npc", MobCategory.CREATURE, 0.60f, 1.80f, 100, 0.24, 4),
        new EntitySpec("npc_makoto",  "npc", MobCategory.CREATURE, 0.60f, 1.80f, 100, 0.24, 4),
        new EntitySpec("npc_shigeru", "npc", MobCategory.CREATURE, 0.60f, 1.80f, 100, 0.24, 4),

        // 4 Special Story Entities (Colossal ~53-block Lilith, 9-block Adam Egg, full-size Helicopter, Drone)
        new EntitySpec("lilith",           "story", MobCategory.MISC, 45.98f, 53.39f, 9999, 0.0, 0),
        new EntitySpec("adam_egg",         "story", MobCategory.MISC, 6.06f, 9.07f, 9999, 0.0, 0),
        new EntitySpec("seele_helicopter", "angel", MobCategory.MONSTER, 13.29f, 4.11f, 160, 0.40, 12),
        new EntitySpec("training_drone",   "story", MobCategory.MISC, 1.88f, 0.93f, 120, 0.28, 4)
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
