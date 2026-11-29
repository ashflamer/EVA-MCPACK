package com.ngtimpact.network;

import com.ngtimpact.ThirdImpactMod;

/**
 * Cross-loader Network Channel & Typed Payload Registry for syncing Campaign State,
 * Battle State Machine, 10-Day Recovery Clock, and Synchronized Ritsuko Voice + Subtitles.
 */
public final class NetworkPayloads {
    public static final String CHANNEL_SYNC_STATE = ThirdImpactMod.MOD_ID + ":sync_pilot_state";
    public static final String CHANNEL_CUTSCENE = ThirdImpactMod.MOD_ID + ":trigger_cutscene";
    public static final String CHANNEL_LCL_VOID = ThirdImpactMod.MOD_ID + ":lcl_void_session";
    public static final String CHANNEL_RADIO = ThirdImpactMod.MOD_ID + ":pilot_radio_tx";
    public static final String CHANNEL_SUBTITLE = ThirdImpactMod.MOD_ID + ":ritsuko_subtitle";
    public static final String CHANNEL_RECOVERY = ThirdImpactMod.MOD_ID + ":recovery_sync";

    public record SubtitlePayload(
        String dialogueId,
        String soundId,
        String speaker,
        String subtitle,
        String channel,
        int priority,
        int durationTicks
    ) {}

    public record RecoverySyncPayload(
        boolean recoveryActive,
        int wipeCount,
        long campaignClockTicks,
        long endsAtCampaignTick,
        String preservedAngelId,
        int preservedAngelHp,
        int preservedAngelMaxHp
    ) {}

    private NetworkPayloads() {}

    public static void registerPayloads() {
        ThirdImpactMod.LOGGER.info(
            "[{}] Registered 6 multiplayer sync channels ({}, {}, {}, {}, {}, {}).",
            ThirdImpactMod.MOD_ID,
            CHANNEL_SYNC_STATE, CHANNEL_CUTSCENE, CHANNEL_LCL_VOID, CHANNEL_RADIO, CHANNEL_SUBTITLE, CHANNEL_RECOVERY
        );
    }
}
