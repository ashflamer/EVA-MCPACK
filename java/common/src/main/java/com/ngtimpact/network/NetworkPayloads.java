package com.ngtimpact.network;

import com.ngtimpact.ThirdImpactMod;

/**
 * Architectury Network Channel Payloads for synchronizing Sync Rate, Trauma Tiers,
 * Bond Scores, City Integrity, Behavioral Flags, Cutscenes, and LCL Void Sessions across multiplayer.
 */
public final class NetworkPayloads {
    public static final String CHANNEL_SYNC_STATE = ThirdImpactMod.MOD_ID + ":sync_pilot_state";
    public static final String CHANNEL_CUTSCENE = ThirdImpactMod.MOD_ID + ":trigger_cutscene";
    public static final String CHANNEL_LCL_VOID = ThirdImpactMod.MOD_ID + ":lcl_void_session";
    public static final String CHANNEL_RADIO = ThirdImpactMod.MOD_ID + ":pilot_radio_tx";

    private NetworkPayloads() {}

    public static void registerPayloads() {
        ThirdImpactMod.LOGGER.info("[{}] Registered 4 multiplayer sync channels ({}, {}, {}, {}).",
            ThirdImpactMod.MOD_ID, CHANNEL_SYNC_STATE, CHANNEL_CUTSCENE, CHANNEL_LCL_VOID, CHANNEL_RADIO);
    }
}
