package com.ngtimpact.system;

import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;
import net.minecraft.server.MinecraftServer;

import java.util.*;

/**
 * Shared Java Common Persistent Async Multiplayer & 10-Day Total Party Wipe Recovery Manager.
 * Mirrors Bedrock's angelSystem.js + evaSystem.js 1:1 across Fabric and NeoForge.
 */
public final class CampaignRecoveryManager {
    private CampaignRecoveryManager() {}

    public record DisconnectOutcome(boolean pausedBattle, int remainingPilots, int preservedHp) {}
    public record ReconnectOutcome(boolean resumedBattle, boolean inRecovery, String briefingSummary) {}
    public record EvaDefeatOutcome(boolean totalPartyWipe, int survivingEvas, int preservedAngelHp, long recoveryEndsTick) {}

    public static DisconnectOutcome onPlayerDisconnect(
        MinecraftServer server,
        WorldStateData ws,
        UUID disconnectedId,
        String playerName,
        Collection<PlayerPilotData> remainingOnlinePilots,
        long currentTick
    ) {
        WorldStateData.ActiveEncounterState enc = ws.activeEncounter;
        if (enc != null && enc.hp > 0 && enc.battleState == WorldStateData.BattleState.ACTIVE) {
            long activeCount = remainingOnlinePilots.stream()
                .filter(p -> !p.playerId.equals(disconnectedId) && (enc.participatingPilots.contains(p.playerId) || p.pilotingEvaId != null))
                .count();
            if (remainingOnlinePilots.isEmpty() || activeCount == 0) {
                enc.battleState = WorldStateData.BattleState.PAUSED;
                ws.battleState = WorldStateData.BattleState.PAUSED;
                ws.appendEvent("battle_paused", playerName + " disconnected — paused " + enc.angelId + " at " + enc.hp + "/" + enc.maxHp + " HP", currentTick);
                ws.saveToDisk(server);
                return new DisconnectOutcome(true, 0, enc.hp);
            }
            ws.appendEvent("pilot_disconnect", playerName + " disconnected (" + activeCount + " pilot(s) active)", currentTick);
            ws.saveToDisk(server);
            return new DisconnectOutcome(false, (int) activeCount, enc.hp);
        }
        ws.saveToDisk(server);
        return new DisconnectOutcome(false, remainingOnlinePilots.size(), 0);
    }

    public static ReconnectOutcome onPlayerJoinOrReconnect(
        MinecraftServer server,
        WorldStateData ws,
        PlayerPilotData pilot,
        long currentTick
    ) {
        boolean resumed = false;
        WorldStateData.ActiveEncounterState enc = ws.activeEncounter;
        if (enc != null && enc.hp > 0) {
            enc.participatingPilots.add(pilot.playerId);
            if (enc.battleState == WorldStateData.BattleState.PAUSED) {
                enc.battleState = WorldStateData.BattleState.ACTIVE;
                ws.battleState = WorldStateData.BattleState.ACTIVE;
                resumed = true;
                ws.appendEvent("battle_resumed", pilot.playerName + " reconnected — resumed " + enc.angelId + " at " + enc.hp + "/" + enc.maxHp + " HP", currentTick);
            }
        }
        List<String> missed = new ArrayList<>();
        for (WorldStateData.CampaignEventEntry ev : ws.missedEventLog) {
            if (ev.seq > pilot.lastSeenEventSeq) missed.add(ev.summary);
        }
        pilot.lastSeenEventSeq = ws.eventSeq;
        pilot.saveToDisk(server);
        ws.saveToDisk(server);

        String briefing = missed.isEmpty()
            ? "Campaign telemetry synchronized. No missed critical events."
            : String.join(" | ", missed.subList(Math.max(0, missed.size() - 3), missed.size()));
        return new ReconnectOutcome(resumed, ws.recovery.active, briefing);
    }

    public static EvaDefeatOutcome onEvaDefeated(
        MinecraftServer server,
        WorldStateData ws,
        PlayerPilotData pilot,
        String evaId,
        Collection<PlayerPilotData> onlinePilots,
        long currentTick
    ) {
        WorldStateData.EvaSubsystemCondition cond = ws.getEvaCondition(evaId);
        cond.structural = Math.max(0, cond.structural - 65);
        cond.legs = Math.max(0, cond.legs - 55);
        cond.arms = Math.max(0, cond.arms - 50);
        cond.weapons = Math.max(0, cond.weapons - 45);
        cond.energy = Math.max(0, cond.energy - 60);
        cond.syncInstability = Math.max(0, cond.syncInstability - 40);
        cond.defeated = true;

        pilot.pilotingEvaId = null;
        pilot.atFieldActive = false;
        pilot.saveToDisk(server);

        WorldStateData.ActiveEncounterState enc = ws.activeEncounter;
        if (enc != null) enc.defeatedEvas.add(evaId);

        int surviving = 0;
        for (PlayerPilotData p : onlinePilots) {
            if (p.pilotingEvaId != null && !ws.getEvaCondition(p.pilotingEvaId).defeated) {
                surviving++;
            }
        }

        if (surviving > 0) {
            ws.appendEvent("eva_down", evaId + " neutralized; " + surviving + " EVA(s) still operational", currentTick);
            ws.saveToDisk(server);
            return new EvaDefeatOutcome(false, surviving, enc != null ? enc.hp : 0, 0L);
        }

        // Total Party Wipe: preserve Angel HP & campaign, launch 10-Minecraft-day Recovery Period!
        String angelId = enc != null ? enc.angelId : (ws.recovery.preservedAngelId != null ? ws.recovery.preservedAngelId : "sachiel");
        int angelHp = enc != null ? enc.hp : Math.max(1, ws.recovery.preservedAngelHp);
        int angelMax = enc != null ? enc.maxHp : Math.max(angelHp, ws.recovery.preservedAngelMaxHp);
        int phase = enc != null ? enc.phase : ws.recovery.preservedBattlePhase;

        ws.recovery.active = true;
        ws.recovery.wipeCount++;
        ws.recovery.startedAtCampaignTick = ws.campaignClockTicks;
        ws.recovery.endsAtCampaignTick = ws.campaignClockTicks + WorldStateData.RECOVERY_DURATION_TICKS;
        ws.recovery.preservedAngelId = angelId;
        ws.recovery.preservedAngelHp = angelHp;
        ws.recovery.preservedAngelMaxHp = angelMax;
        ws.recovery.preservedBattlePhase = phase;
        ws.recovery.earlyDeploymentApproved = false;
        ws.recovery.expiredHandled = false;
        ws.activeEncounter = null;
        ws.battleState = WorldStateData.BattleState.AFTERMATH;
        ws.appendEvent("total_party_wipe", "Total Party Wipe #" + ws.recovery.wipeCount + " — " + angelId + " preserved at " + angelHp + "/" + angelMax + " HP", currentTick);
        ws.saveToDisk(server);
        return new EvaDefeatOutcome(true, 0, angelHp, ws.recovery.endsAtCampaignTick);
    }

    public static void repairEvaSubsystems(MinecraftServer server, WorldStateData ws, String evaId, int amount, long currentTick) {
        WorldStateData.EvaSubsystemCondition c = ws.getEvaCondition(evaId);
        c.structural = Math.min(100, c.structural + amount);
        c.legs = Math.min(100, c.legs + amount);
        c.arms = Math.min(100, c.arms + amount);
        c.weapons = Math.min(100, c.weapons + amount);
        c.energy = Math.min(100, c.energy + amount);
        c.syncInstability = Math.min(100, c.syncInstability + amount);
        if (c.structural >= 30 && c.legs >= 30) c.defeated = false;
        if (ws.recovery.active) ws.recovery.repairMissionsCompleted++;
        ws.appendEvent("eva_repair", evaId + " repaired +" + amount + "%", currentTick);
        ws.saveToDisk(server);
    }

    public static WorldStateData.ActiveEncounterState deployDuringRecovery(
        MinecraftServer server,
        WorldStateData ws,
        PlayerPilotData pilot,
        String evaId,
        long currentTick
    ) {
        WorldStateData.EvaSubsystemCondition c = ws.getEvaCondition(evaId);
        c.defeated = false;
        pilot.pilotingEvaId = evaId;
        pilot.saveToDisk(server);

        if (ws.recovery.preservedAngelId == null || ws.recovery.preservedAngelHp <= 0) return ws.activeEncounter;
        WorldStateData.ActiveEncounterState enc = new WorldStateData.ActiveEncounterState();
        enc.angelId = ws.recovery.preservedAngelId;
        enc.hp = ws.recovery.preservedAngelHp;
        enc.maxHp = ws.recovery.preservedAngelMaxHp;
        enc.phase = ws.recovery.preservedBattlePhase;
        enc.battleState = WorldStateData.BattleState.ACTIVE;
        enc.participatingPilots.add(pilot.playerId);
        ws.activeEncounter = enc;
        ws.battleState = WorldStateData.BattleState.ACTIVE;
        ws.recovery.earlyDeploymentApproved = ws.campaignClockTicks < ws.recovery.endsAtCampaignTick;
        ws.recovery.active = false;
        ws.appendEvent("recovery_redeploy", "Redeployed " + evaId + " vs " + enc.angelId + " at preserved " + enc.hp + " HP", currentTick);
        ws.saveToDisk(server);
        return enc;
    }

    public static boolean advanceCampaignClock(MinecraftServer server, WorldStateData ws, long deltaTicks, long currentTick) {
        if (deltaTicks <= 0) return false;
        ws.campaignClockTicks += deltaTicks;
        if (ws.recovery.active && ws.campaignClockTicks >= ws.recovery.endsAtCampaignTick && !ws.recovery.expiredHandled) {
            ws.recovery.active = false;
            ws.recovery.expiredHandled = true;
            for (String eid : List.of("eva_unit_00", "eva_unit_01", "eva_unit_02")) {
                WorldStateData.EvaSubsystemCondition c = ws.getEvaCondition(eid);
                c.structural = Math.max(c.structural, 75);
                c.legs = Math.max(c.legs, 75);
                c.arms = Math.max(c.arms, 75);
                c.weapons = Math.max(c.weapons, 75);
                c.energy = Math.max(c.energy, 75);
                c.syncInstability = Math.max(c.syncInstability, 75);
                c.defeated = false;
            }
            ws.appendEvent("recovery_expired", "10-day recovery elapsed; EVAs restored to >=75% while preserving " + ws.recovery.preservedAngelId + " at " + ws.recovery.preservedAngelHp + " HP", currentTick);
            ws.saveToDisk(server);
            return true;
        }
        return false;
    }
}
