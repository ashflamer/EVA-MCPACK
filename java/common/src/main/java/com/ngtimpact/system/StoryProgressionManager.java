package com.ngtimpact.system;

import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;
import com.ngtimpact.entity.EvaBioUnitMechanics;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Unified Story, Operational Clock, SEELE Active Threat, MP-EVA Finale, & LCL Void Controller.
 * Shares identical rules and state transitions with Bedrock's Scripting API via spec/*.json.
 */
public final class StoryProgressionManager {
    private StoryProgressionManager() {}

    public static void tickSecond(MinecraftServer server, long currentTick) {
        WorldStateData ws = WorldStateData.getOrCreate(server);
        if (ws.blackoutRemainingSeconds > 0) {
            ws.blackoutRemainingSeconds--;
        }

        for (ServerPlayer player : server.getPlayerList().getPlayers()) {
            PlayerPilotData pilot = PlayerPilotData.get(player.getUUID(), player.getName().getString());
            if (player.getUUID().equals(ws.lilithPilotUuid)) {
                ws.lilithPilotLastSeenTick = currentTick;
            }
            String state = EvaBioUnitMechanics.tickBatterySecond(pilot);
            if ("LILITH_TIER4_UNPOWERED_AUTONOMOUS".equals(state) && pilot.batterySecondsLeft == -1) {
                player.displayClientMessage(Component.literal("[UNIT 01] Unpowered Autonomous Activation — Yui Resonance Active"), true);
            }
        }
    }

    public static void tickOperationalMinute(MinecraftServer server, long currentTick) {
        WorldStateData ws = WorldStateData.getOrCreate(server);
        ws.operationalHour = (ws.operationalHour + 1) % 24;
        if (ws.operationalHour == 0) {
            ws.operationalCycle++;
            // Misato 80+ Bond passive +1% sync per operational cycle
            for (ServerPlayer player : server.getPlayerList().getPlayers()) {
                PlayerPilotData pilot = PlayerPilotData.get(player.getUUID(), player.getName().getString());
                if (pilot.npcBonds.getOrDefault("misato", 0) >= 80) {
                    pilot.adjustSync(1.0);
                }
            }
        }

        // Pre-Invasion Readiness Countdown in Act 1
        if (ws.act == 1 && ws.preInvasionCountdownSeconds > 0) {
            ws.preInvasionCountdownSeconds = Math.max(0, ws.preInvasionCountdownSeconds - 60);
            if (ws.preInvasionCountdownSeconds == 0) {
                if (ws.nervHqPowered && ws.eva00Assembled) {
                    ws.act = 2;
                    broadcast(server, "[NERV BRIDGE] Pre-Invasion Countdown expired. Pattern Blue approaching Tokyo-2!");
                } else {
                    ws.preInvasionCountdownSeconds = 180;
                    broadcast(server, "[MISATO] NERV HQ power or Eva Unit 00 incomplete — holding emergency extension!");
                }
            }
        }

        // SEELE Night Watch Helicopter Patrol every 3 operational cycles after Angel 3 (or Day 1 in NG+)
        boolean heliActive = ws.ngPlus || ws.angelsDefeated.size() >= 3;
        if (heliActive && ws.operationalHour == 22 && ws.operationalCycle % 3 == 0) {
            broadcast(server, "[SEELE ALERT] Unmarked black recon helicopter detected scanning Tokyo-2 MAGI relays!");
        }
    }

    /**
     * Evaluates "Answer Right -> Break Free" across all connected players in the Pitch-Black LCL Void.
     * Threshold: >= 65% Identity Affirmation across 5 questions.
     */
    public static String evaluateInstrumentalityEnding(MinecraftServer server, long currentTick) {
        WorldStateData ws = WorldStateData.getOrCreate(server);
        if (ws.cityIntegrity < 20) {
            broadcast(server, "[ENDING C — THIRD IMPACT] Tokyo-2 fell below 20% integrity. The world dissolves to white.");
            return "third_impact";
        }
        List<ServerPlayer> players = server.getPlayerList().getPlayers();
        if (players.isEmpty()) return "waiting";

        int brokeFree = 0;
        boolean ngSecret = false;
        for (ServerPlayer p : players) {
            PlayerPilotData pd = PlayerPilotData.get(p.getUUID(), p.getName().getString());
            if (!pd.lclCompleted) return "waiting";
            resolvePersonalPilotEnding(ws, pd, currentTick);
            if (pd.lclPassedThreshold) brokeFree++;
            if (ws.ngPlus && pd.traumaTier >= 5 && (currentTick - pd.lclStartTick) <= 1200L
                && pd.npcBonds.values().stream().allMatch(v -> v >= 80)) {
                ngSecret = true;
            }
        }

        String collective;
        if (brokeFree == 0) {
            broadcast(server, "[ENDING C — THIRD IMPACT] All pilots dissolved. Reversed credits begin.");
            collective = "third_impact";
        } else if (brokeFree < players.size()) {
            ws.ngPlusUnlocked = true;
            broadcast(server, "[ENDING B — THE OCEAN] Some chose the sea; dawn breaks quietly over Tokyo-2.");
            collective = "instrumentality";
        } else {
            ws.ngPlusUnlocked = true;
            ws.classifiedArchiveUnlocked = true;
            if (ngSecret) {
                broadcast(server, "[NG+ SECRET ENDING] \"You already knew the answer. I just needed to hear you say it.\"");
                collective = "ng_plus_secret";
            } else {
                broadcast(server, "[ENDING A — TRUE END] Congratulations! New Game+ and Classified Archive unlocked.");
                collective = "true_end";
            }
        }

        String cardKey = "third_impact".equals(collective)
            ? "nerv_motto"
            : ("true_end".equals(collective) ? "yui_farewell" : "ep26_congratulations");
        FinalTitleCard card = finishCampaignWithFinalTitleCard(ws, cardKey);
        broadcast(server, card.japanese + " — \"" + card.english + "\"");
        broadcast(server, "[CAMPAIGN COMPLETE — THE END] Neon Genesis: Third Impact has concluded.");
        ws.saveToDisk(server);
        return collective;
    }

    public static final class ScheduledAngel {
        public final String id;
        public final int minDays;
        public final int maxDays;
        public final boolean volcano;

        public ScheduledAngel(String id, int minDays, int maxDays, boolean volcano) {
            this.id = id;
            this.minDays = minDays;
            this.maxDays = maxDays;
            this.volcano = volcano;
        }
    }

    /** Fixed, authored Angel arrivals mirrored from spec/campaign.json. The MP-EVA finale is separate. */
    public static final List<ScheduledAngel> CAMPAIGN_SCHEDULE = List.of(
        new ScheduledAngel("sachiel",      10, 10, false),
        new ScheduledAngel("shamshel",     10, 10, false),
        new ScheduledAngel("ramiel",       10, 10, false),
        new ScheduledAngel("gaghiel",       5,  5, false),
        new ScheduledAngel("israfel",      10, 10, false),
        new ScheduledAngel("sandalphon",    5,  5, true),
        new ScheduledAngel("matarael",     10, 10, false),
        new ScheduledAngel("sahaquiel",    10, 10, false),
        new ScheduledAngel("bardiel_rogue", 10, 10, false)
    );

    public static final class FinalTitleCard {
        public final String key;
        public final String japanese;
        public final String english;

        public FinalTitleCard(String key, String japanese, String english) {
            this.key = key;
            this.japanese = japanese;
            this.english = english;
        }
    }

    public static final Map<String, FinalTitleCard> FINAL_TITLE_CARDS = Map.of(
        "nerv_motto", new FinalTitleCard(
            "nerv_motto",
            "神は天に在り、全て世は事も無し",
            "God's in His heaven, all's right with the world."
        ),
        "ep26_congratulations", new FinalTitleCard(
            "ep26_congratulations",
            "そして、全ての子供達に おめでとう",
            "And to all the children... Congratulations!"
        ),
        "yui_farewell", new FinalTitleCard(
            "yui_farewell",
            "太陽と月と地球がある限り、大丈夫。",
            "As long as the Sun, the Moon, and the Earth exist, everything will be all right."
        )
    );

    public static boolean triggerSecondImpactFromAntarctica(WorldStateData state, int spawnX, int spawnZ) {
        if (state.act > 0) return false;
        state.act = 1;
        state.antarcticaX = spawnX;
        state.antarcticaZ = spawnZ;
        // Tokyo-2 & Underground Central Dogma sit far, far away (+2400, +2400) from Antarctica!
        state.tokyo2X = spawnX + 2400;
        state.tokyo2Z = spawnZ + 2400;
        state.seeleScenario = state.ngPlus ? 5 : 2;
        return true;
    }

    public static boolean onEva00Assembled(WorldStateData state, long currentTick) {
        state.eva00Assembled = true;
        if (!state.angelsDefeated.contains("sachiel") && !state.campaignScheduleActive) {
            state.campaignScheduleActive = true;
            state.nextScheduledAngelId = "sachiel";
            state.nextScheduledAngelDueTick = currentTick + 10L * WorldStateData.TICKS_PER_CAMPAIGN_DAY;
            return true;
        }
        return false;
    }

    public static double trainWithDummySystem(PlayerPilotData pilot) {
        pilot.syncRate = Math.min(100.0, pilot.syncRate + 10.0);
        pilot.peakSyncRate = Math.max(pilot.peakSyncRate, pilot.syncRate);
        pilot.dummySessionsCompleted++;
        return pilot.syncRate;
    }

    public static boolean deployVolcanoMissionEva(WorldStateData state, PlayerPilotData pilot, String evaId) {
        return deployVolcanoMissionEva(state, pilot, evaId, state.campaignClockTicks);
    }

    public static boolean deployVolcanoMissionEva(WorldStateData state, PlayerPilotData pilot, String evaId, long currentTick) {
        if (!"sandalphon".equals(state.nextScheduledAngelId)
            || currentTick < state.nextScheduledAngelDueTick
            || !state.campaignScheduleActive) return false;
        if (!"eva_unit_01".equals(evaId) && !"eva_unit_02".equals(evaId)) return false;
        if ("eva_unit_01".equals(evaId) && !state.eva01Assembled) return false;
        if ("eva_unit_02".equals(evaId) && !state.eva02Assembled) return false;
        if (state.volcanoEvaId != null && !state.volcanoEvaId.equals(evaId)) return false;
        state.volcanoEvaId = evaId;
        pilot.volcanoProgSuitEquipped = true;
        return true;
    }

    public static String scheduleNextCampaignAngel(WorldStateData state, String defeatedAngelId, long currentTick, Random rng) {
        int idx = -1;
        for (int i = 0; i < CAMPAIGN_SCHEDULE.size(); i++) {
            if (CAMPAIGN_SCHEDULE.get(i).id.equals(defeatedAngelId)) {
                idx = i;
                break;
            }
        }
        if (idx < 0 || !state.angelsDefeated.contains(defeatedAngelId)) return null;
        for (int i = 0; i < idx; i++) {
            if (!state.angelsDefeated.contains(CAMPAIGN_SCHEDULE.get(i).id)) return null;
        }
        if (!defeatedAngelId.equals(state.nextScheduledAngelId)) return null;
        if ("sandalphon".equals(defeatedAngelId)) {
            state.firearmsUnlocked = true;
            state.volcanoEvaId = null;
        }
        int nextIdx = idx + 1;
        if (nextIdx >= CAMPAIGN_SCHEDULE.size()) {
            state.campaignScheduleActive = true;
            state.final20DayPrepActive = true;
            state.nextScheduledAngelId = "mp_eva_s2_assault";
            state.nextScheduledAngelDueTick = currentTick + 20L * WorldStateData.TICKS_PER_CAMPAIGN_DAY;
            state.act = Math.max(state.act, 3);
            return "mp_eva_s2_assault";
        }
        ScheduledAngel next = CAMPAIGN_SCHEDULE.get(nextIdx);
        int span = Math.max(0, next.maxDays - next.minDays);
        int days = next.minDays + (span > 0 ? rng.nextInt(span + 1) : 0);
        state.campaignScheduleActive = true;
        state.nextScheduledAngelId = next.id;
        state.nextScheduledAngelDueTick = currentTick + days * WorldStateData.TICKS_PER_CAMPAIGN_DAY;
        return next.id;
    }

    public static void startSeeleMpEvaFinale(WorldStateData state, long currentTick) {
        state.act = Math.max(state.act, 3);
        state.mpEvaFinalePhase = 1;
        state.mpEvaFinaleStage = 1;
        state.mpEvaFinaleStartedTick = currentTick;
        state.eva01DelayTicks = 6000L; // 5 minutes
        state.eva02Impaled = false;
        state.eva00Overloaded = false;
        state.eva01Launched = false;
        state.eva01LiftBlocks = 0;
        state.mpEvasSpawned = 1;
    }

    public static void triggerEva02ImpaleRedLcl(WorldStateData state, Collection<PlayerPilotData> pilots) {
        state.mpEvaFinaleStage = 2;
        state.eva02Impaled = true;
        for (PlayerPilotData p : pilots) {
            if ("eva_unit_02".equals(p.pilotingEvaId)) p.inRedLclRealm = true;
        }
    }

    public static void triggerEva00OverloadSacrifice(WorldStateData state, Collection<PlayerPilotData> pilots) {
        state.mpEvaFinaleStage = 3;
        state.eva00Overloaded = true;
        for (PlayerPilotData p : pilots) {
            if ("eva_unit_00".equals(p.pilotingEvaId)) p.inRedLclRealm = true;
        }
    }

    public static void launchEva01AndSkyAscension(WorldStateData state, Collection<PlayerPilotData> pilots) {
        state.mpEvaFinaleStage = 4;
        state.eva01Launched = true;
        state.mpEvasSpawned = 3;
        state.eva01LiftBlocks = 150;
        state.mpEvaFinalePhase = 2;
        state.act = Math.max(state.act, 4);
        for (PlayerPilotData p : pilots) p.inRedLclRealm = false;
        state.mpEvaFinaleStage = 5;
    }

    public static String resolvePersonalPilotEnding(WorldStateData state, PlayerPilotData pilot, long currentTick) {
        if (!pilot.lclCompleted || pilot.lclAffirmationScores.size() < 5) return null;
        double avg = pilot.lclAffirmationScores.stream().mapToInt(Integer::intValue).average().orElse(0.0);
        boolean ngSecret = state.ngPlus
            && pilot.traumaTier >= 5
            && (currentTick - pilot.lclStartTick) <= 1200L
            && pilot.npcBonds.values().stream().allMatch(v -> v >= 80);

        if (ngSecret) pilot.personalEnding = "ng_plus_secret";
        else if (pilot.lclPassedThreshold && avg >= 65.0) pilot.personalEnding = "true_end";
        else if (avg >= 40.0) pilot.personalEnding = "instrumentality";
        else pilot.personalEnding = "third_impact";
        return pilot.personalEnding;
    }

    public static FinalTitleCard finishCampaignWithFinalTitleCard(WorldStateData state, String preferredCardKey) {
        String key = (preferredCardKey != null && FINAL_TITLE_CARDS.containsKey(preferredCardKey))
            ? preferredCardKey
            : (state.ngPlus ? "ep26_congratulations" : "yui_farewell");
        FinalTitleCard card = FINAL_TITLE_CARDS.get(key);
        state.campaignCompleted = true;
        state.finalTitleCardKey = card.key;
        state.mpEvaFinaleStage = 6;
        return card;
    }

    public static void broadcast(MinecraftServer server, String text) {
        Component msg = Component.literal(text);
        for (ServerPlayer p : server.getPlayerList().getPlayers()) {
            p.sendSystemMessage(msg);
        }
    }
}
