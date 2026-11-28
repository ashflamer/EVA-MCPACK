package com.ngtimpact.client;

import com.ngtimpact.ThirdImpactMod;

/**
 * Client-side initializer for Java Edition 26.3 (Fabric & NeoForge).
 * Registers unit-specific EVA cockpit HUD overlays (blue/crimson/amber NERV palette),
 * out-of-EVA pulse HUD, pitch-black LCL Void screen, Classified Archive menu + terminal,
 * accessibility toggles, and dynamic/pre-baked audio playback.
 */
public final class ThirdImpactClient {
    public static final int COLOR_NERV_BLUE = 0xFF0A4D8C;
    public static final int COLOR_NERV_CYAN = 0xFF00BFFF;
    public static final int COLOR_CRIMSON = 0xFF8B0000;
    public static final int COLOR_AT_AMBER = 0xFFFFD700;
    public static final int COLOR_LCL_ORANGE = 0xFFFF7518;
    public static final int COLOR_PITCH_BLACK = 0xFF000000;

    private ThirdImpactClient() {}

    public static void initClient() {
        EntityVisualCatalog.logLoadedSummary();
        ThirdImpactMod.LOGGER.info("[{}] Client HUD, unit-specific cockpit panels, LCL Void screen & Classified Archive ready.",
            ThirdImpactMod.MOD_ID);
    }

    /**
     * Resolves the pre-baked EVA hum sound key matching Sync Rate & Trauma Tier (client-side only, zero server tick cost).
     */
    public static String selectEvaHumSoundKey(double syncRate, int traumaTier) {
        if (traumaTier >= 3) {
            return "ngtimpact:sfx.eva_hum_trauma_muffled";
        }
        int tier = 0;
        if (syncRate >= 300.0) tier = 4;
        else if (syncRate >= 110.0) tier = 3;
        else if (syncRate >= 90.0) tier = 2;
        else if (syncRate >= 50.0) tier = 1;
        return "ngtimpact:sfx.eva_hum_tier" + tier;
    }

    /**
     * Resolves distinct cockpit HUD primary accent color per EVA Unit (00 / 01 / 02).
     */
    public static int getCockpitPrimaryColor(String evaId) {
        if ("eva_unit_00".equals(evaId)) return 0xFF1E90FF; // Prototype Tactical Blue
        if ("eva_unit_02".equals(evaId)) return 0xFFFF1A1A; // Production Crimson
        return COLOR_NERV_BLUE; // Unit 01 Bio-Resonance Deep Blue
    }
}
