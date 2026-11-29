package com.ngtimpact.client;

import com.ngtimpact.ThirdImpactMod;
import com.ngtimpact.registry.ModRegistries;
import net.minecraft.resources.ResourceLocation;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Maps every one of the 24 Java entities to its shared 3D `.geo.json` model,
 * Box-UV `.png` texture (or 64x64 anime player skin for NPCs), and signature animation clip
 * in `assets/ngtimpact/animations/ngtimpact.animation.json`.
 */
public final class EntityVisualCatalog {
    public record VisualBinding(ResourceLocation geo, ResourceLocation texture, ResourceLocation animations, String primaryAnim, float renderScale) {}

    private static final ResourceLocation SHARED_ANIMS = ModRegistries.id("animations/ngtimpact.animation.json");
    private static final Map<String, VisualBinding> BINDINGS = new LinkedHashMap<>();

    static {
        // 3 Playable Giant EVAs (~48-49 blocks tall, scale 6.8x) + Winged MP-EVA S2 (~52 blocks tall, scale 5.6x)
        bind("eva_unit_00", "eva_unit_00", "eva_unit_00", "animation.ngtimpact.eva.idle", 6.8f);
        bind("eva_unit_01", "eva_unit_01", "eva_unit_01", "animation.ngtimpact.eva.idle", 6.8f);
        bind("eva_unit_02", "eva_unit_02", "eva_unit_02", "animation.ngtimpact.eva.idle", 6.8f);
        bind("mp_eva_s2",   "mp_eva_s2",   "mp_eva_s2",   "animation.ngtimpact.mp_eva.fly", 5.6f);

        // All 10 Colossal Angels / Finale Bosses (43-53 blocks tall; orbital/aquatic spans up to 76 blocks)
        bind("angel_sachiel",           "angel_sachiel",           "angel_sachiel",           "animation.ngtimpact.sachiel.walk", 9.5f);
        bind("angel_shamshel",          "angel_shamshel",          "angel_shamshel",          "animation.ngtimpact.shamshel.hover", 10.0f);
        bind("angel_ramiel",            "angel_ramiel",            "angel_ramiel",            "animation.ngtimpact.ramiel.spin", 15.0f);
        bind("angel_gaghiel",           "angel_gaghiel",           "angel_gaghiel",           "animation.ngtimpact.gaghiel.swim", 10.0f);
        bind("angel_israfel",           "angel_israfel",           "angel_israfel",           "animation.ngtimpact.israfel.dance", 9.5f);
        bind("angel_sandalphon",        "angel_sandalphon",        "angel_sandalphon",        "animation.ngtimpact.sandalphon.swim", 10.0f);
        bind("angel_matarael",          "angel_matarael",          "angel_matarael",          "animation.ngtimpact.matarael.crawl", 13.0f);
        bind("angel_sahaquiel",         "angel_sahaquiel",         "angel_sahaquiel",         "animation.ngtimpact.sahaquiel.glide", 12.0f);
        bind("angel_bardiel_rogue",     "angel_bardiel_rogue",     "angel_bardiel_rogue",     "animation.ngtimpact.bardiel.stalk", 6.8f);
        bind("angel_mp_eva_s2_assault", "angel_mp_eva_s2_assault", "angel_mp_eva_s2_assault", "animation.ngtimpact.mp_eva.fly", 5.6f);

        // All 6 Player-Like 64x64 Anime NPCs (exact 2-block standard human scale = 1.0f!)
        for (String npc : new String[]{"npc_misato", "npc_ritsuko", "npc_kaworu", "npc_maya", "npc_makoto", "npc_shigeru"}) {
            bind(npc, "nerv_npc", npc, "animation.ngtimpact.npc.idle", 1.0f);
        }

        // 4 Special Story Entities (Colossal 53-block Lilith, 9-block Adam Egg, full-size Helicopter, Drone)
        bind("lilith",           "lilith",           "lilith",           "animation.ngtimpact.lilith.breathe", 9.5f);
        bind("adam_egg",         "adam_egg",         "adam_egg",         "animation.ngtimpact.adam_egg.float", 3.5f);
        bind("seele_helicopter", "seele_helicopter", "seele_helicopter", "animation.ngtimpact.helicopter.rotor", 2.2f);
        bind("training_drone",   "training_drone",   "training_drone",   "animation.ngtimpact.drone.hover", 1.5f);
    }

    private EntityVisualCatalog() {}

    private static void bind(String entityId, String geoName, String texName, String primaryAnim, float renderScale) {
        BINDINGS.put(entityId, new VisualBinding(
            ModRegistries.id("geo/" + geoName + ".geo.json"),
            ModRegistries.id("textures/entity/" + texName + ".png"),
            SHARED_ANIMS,
            primaryAnim,
            renderScale
        ));
    }

    public static Map<String, VisualBinding> all() {
        return Collections.unmodifiableMap(BINDINGS);
    }

    public static VisualBinding get(String entityId) {
        return BINDINGS.get(entityId);
    }

    public static void logLoadedSummary() {
        ThirdImpactMod.LOGGER.info("[{}] Bound {} Java 3D entity models, Box-UV textures & animations (GeckoLib-compatible).",
            ThirdImpactMod.MOD_ID, BINDINGS.size());
    }
}
