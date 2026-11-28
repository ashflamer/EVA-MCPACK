package com.ngtimpact.system;

import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;
import com.ngtimpact.entity.EvaBioUnitMechanics;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;

import java.util.List;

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
            if (pd.lclPassedThreshold) brokeFree++;
            if (ws.ngPlus && pd.traumaTier >= 5 && (currentTick - pd.lclStartTick) <= 1200L
                && pd.npcBonds.values().stream().allMatch(v -> v >= 80)) {
                ngSecret = true;
            }
        }

        if (brokeFree == 0) {
            broadcast(server, "[ENDING C — THIRD IMPACT] All pilots dissolved. Reversed credits begin.");
            return "third_impact";
        }
        if (brokeFree < players.size()) {
            ws.ngPlusUnlocked = true;
            broadcast(server, "[ENDING B — THE OCEAN] Some chose the sea; dawn breaks quietly over Tokyo-2.");
            return "instrumentality";
        }

        ws.ngPlusUnlocked = true;
        ws.classifiedArchiveUnlocked = true;
        if (ngSecret) {
            broadcast(server, "[NG+ SECRET ENDING] \"You already knew the answer. I just needed to hear you say it.\"");
            return "ng_plus_secret";
        }
        broadcast(server, "[ENDING A — TRUE END] Congratulations! New Game+ and Classified Archive unlocked.");
        return "true_end";
    }

    public static void broadcast(MinecraftServer server, String text) {
        Component msg = Component.literal(text);
        for (ServerPlayer p : server.getPlayerList().getPlayers()) {
            p.sendSystemMessage(msg);
        }
    }
}
