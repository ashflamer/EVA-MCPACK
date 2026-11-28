package com.ngtimpact.data;

import java.util.*;

/**
 * Per-player Pilot state synced across sessions & multiplayer join/reconnect.
 */
public final class PlayerPilotData {
    private static final Map<UUID, PlayerPilotData> PILOTS = new HashMap<>();

    public final UUID playerId;
    public String playerName;
    public double syncRate = 45.0;
    public double peakSyncRate = 45.0;
    public int traumaTier = 0;
    public final Map<Integer, Integer> traumaGainedPerAct = new HashMap<>();

    public boolean isLilithPilot = false;
    public boolean lilithResidueHeld = false;
    public boolean syncSacrificed = false;
    public boolean bonusHeartsGranted = false;
    public long hospitalCooldownUntilTick = 0L;

    public String pilotingEvaId = null;
    public String equippedWeapon = "progressive_knife";
    public boolean umbilicalConnected = true;
    public int batteryTier = 1; // Lilith Unit 01 uses Tiers 1 -> 2 -> 3 -> 4 (Unpowered Autonomous)
    public int batterySecondsLeft = 300;
    public int atFieldCharge = 100;
    public boolean atFieldActive = false;

    public final Set<String> specialities = new LinkedHashSet<>();
    public final Map<String, Integer> npcBonds = new HashMap<>();

    // LCL Void Question Session ("Answer Right -> Break Free", threshold >= 65%)
    public final List<Integer> lclAffirmationScores = new ArrayList<>();
    public boolean lclCompleted = false;
    public boolean lclPassedThreshold = false;
    public long lclStartTick = 0L;

    public PlayerPilotData(UUID id, String name) {
        this.playerId = id;
        this.playerName = name;
        npcBonds.put("misato", 20);
        npcBonds.put("ritsuko", 15);
        npcBonds.put("makoto", 15);
        npcBonds.put("maya", 15);
        npcBonds.put("shigeru", 15);
        npcBonds.put("kaworu", 0);
    }

    public static PlayerPilotData get(UUID id, String name) {
        return PILOTS.computeIfAbsent(id, k -> new PlayerPilotData(k, name));
    }

    /**
     * Paced Trauma increase: regular deaths NEVER add trauma; max +1 tier per Act.
     */
    public boolean tryAddTrauma(int currentAct, String reason) {
        if (traumaTier >= 5) return false;
        int gained = traumaGainedPerAct.getOrDefault(currentAct, 0);
        if (gained >= 1) return false;
        traumaTier++;
        traumaGainedPerAct.put(currentAct, gained + 1);
        adjustSync(-3.0);
        return true;
    }

    public void adjustSync(double delta) {
        double eff = (delta > 0 && traumaTier >= 1) ? delta * 0.95 : delta;
        double floor = (isLilithPilot && !syncSacrificed) ? 50.0 : 0.0;
        double cap = traumaTier >= 2 ? 360.0 : 400.0;
        syncRate = Math.max(floor, Math.min(cap, Math.round((syncRate + eff) * 10.0) / 10.0));
        if (syncRate > peakSyncRate) peakSyncRate = syncRate;
    }

    public double getAverageIdentityAffirmation() {
        if (lclAffirmationScores.isEmpty()) return 0.0;
        return lclAffirmationScores.stream().mapToInt(Integer::intValue).average().orElse(0.0);
    }
}
