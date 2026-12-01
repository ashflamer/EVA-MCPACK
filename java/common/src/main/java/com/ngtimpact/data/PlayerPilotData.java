package com.ngtimpact.data;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import net.minecraft.server.MinecraftServer;
import net.minecraft.world.level.storage.LevelResource;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/**
 * Persistent per-player Pilot state synced across sessions, server restarts, and multiplayer reconnects.
 */
public final class PlayerPilotData {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Map<UUID, PlayerPilotData> PILOTS = new HashMap<>();

    public UUID playerId;
    public String playerName;
    public boolean joinedMidCampaign = false;
    public float audioVolume = 0.85f;
    public boolean subtitlesEnabled = true;
    public final Set<String> seenDialogueIds = new LinkedHashSet<>();
    public int lastSeenEventSeq = 0;
    public String chosenStrategy = "balanced";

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
    public int batteryTier = 1;
    public int batterySecondsLeft = 300;
    public int atFieldCharge = 100;
    public boolean atFieldActive = false;
    public int atFieldRemainingSec = 0; // 2 minutes (120s) active duration
    public int atFieldCooldownSec = 0;  // 15s cooldown
    public boolean proneSniperActive = false; // Strictly EVA-00 Positron Sniper prone stance
    public int longinusCooldownSec = 0; // 60s recoil lockout after Spear of Longinus

    public final Set<String> specialities = new LinkedHashSet<>();
    public final Map<String, Integer> npcBonds = new HashMap<>();

    public final List<Integer> lclAffirmationScores = new ArrayList<>();
    public boolean lclCompleted = false;
    public boolean lclPassedThreshold = false;
    public long lclStartTick = 0L;

    public int dummySessionsCompleted = 0;
    public boolean volcanoProgSuitEquipped = false;
    public boolean inRedLclRealm = false;
    public String personalEnding = null; // Independent per-pilot ending (never altered by other players!)

    public PlayerPilotData() {}

    public PlayerPilotData(UUID id, String name) {
        this.playerId = id;
        this.playerName = name;
        ensureDefaultBonds();
    }

    public void ensureDefaultBonds() {
        npcBonds.putIfAbsent("misato", 20);
        npcBonds.putIfAbsent("ritsuko", 15);
        npcBonds.putIfAbsent("makoto", 15);
        npcBonds.putIfAbsent("maya", 15);
        npcBonds.putIfAbsent("shigeru", 15);
        npcBonds.putIfAbsent("kaworu", 0);
    }

    public static PlayerPilotData get(UUID id, String name) {
        return PILOTS.computeIfAbsent(id, k -> new PlayerPilotData(k, name));
    }

    public static PlayerPilotData loadOrCreate(MinecraftServer server, UUID id, String name) {
        if (PILOTS.containsKey(id)) return PILOTS.get(id);
        if (server != null) {
            Path p = resolvePath(server, id);
            if (Files.exists(p)) {
                try {
                    PlayerPilotData loaded = GSON.fromJson(Files.readString(p, StandardCharsets.UTF_8), PlayerPilotData.class);
                    if (loaded != null) {
                        loaded.playerId = id;
                        loaded.playerName = name;
                        loaded.ensureDefaultBonds();
                        PILOTS.put(id, loaded);
                        return loaded;
                    }
                } catch (Exception ignored) {}
            }
        }
        return get(id, name);
    }

    public void saveToDisk(MinecraftServer server) {
        if (server == null || playerId == null) return;
        Path p = resolvePath(server, playerId);
        try {
            Files.createDirectories(p.getParent());
            Files.writeString(p, GSON.toJson(this), StandardCharsets.UTF_8);
        } catch (IOException ignored) {}
    }

    private static Path resolvePath(MinecraftServer server, UUID id) {
        return server.getWorldPath(LevelResource.ROOT).resolve("data").resolve("ngtimpact_pilots").resolve(id + ".json");
    }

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
