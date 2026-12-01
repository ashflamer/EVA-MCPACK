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
 * Persistent server-side campaign world state (Acts 0-4, Async Multiplayer Battle State Machine,
 * Unified 10-Day Campaign Recovery Clock, 6-Subsystem EVA Condition, Tokyo-2 Integrity,
 * Behavioral Flags, Discovered Locations & Missed-Event Reconnect Log).
 * Persists across server restarts via world data storage (shared across Fabric & NeoForge).
 */
public final class WorldStateData {
    public static final long TICKS_PER_CAMPAIGN_DAY = 24_000L;
    public static final int RECOVERY_DURATION_DAYS = 10;
    public static final long RECOVERY_DURATION_TICKS = TICKS_PER_CAMPAIGN_DAY * RECOVERY_DURATION_DAYS;

    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Map<MinecraftServer, WorldStateData> CACHE = new WeakHashMap<>();

    public enum BattleState {
        IDLE, PREPARATION, ACTIVE, PAUSED, VICTORY, RETREAT, DEFEAT, AFTERMATH
    }

    public static final class EvaSubsystemCondition {
        public int structural = 100;
        public int legs = 100;
        public int arms = 100;
        public int weapons = 100;
        public int energy = 100;
        public int syncInstability = 100;
        public boolean defeated = false;

        public double averageIntegrity() {
            return (structural + legs + arms + weapons + energy + syncInstability) / 6.0;
        }
    }

    public static final class ActiveEncounterState {
        public String angelId;
        public int hp;
        public int maxHp;
        public int atFieldLayersRemaining;
        public boolean atFieldNeutralized;
        public int phase = 1;
        public BattleState battleState = BattleState.ACTIVE;
        public final Set<UUID> participatingPilots = new LinkedHashSet<>();
        public final Set<String> defeatedEvas = new LinkedHashSet<>();
        public final Set<UUID> rewardedPilots = new LinkedHashSet<>();
    }

    public static final class RecoveryState {
        public boolean active = false;
        public int wipeCount = 0;
        public long startedAtCampaignTick = 0L;
        public long endsAtCampaignTick = 0L;
        public String preservedAngelId = null;
        public int preservedAngelHp = 0;
        public int preservedAngelMaxHp = 0;
        public int preservedBattlePhase = 1;
        public boolean earlyDeploymentApproved = false;
        public int repairMissionsCompleted = 0;
        public boolean expiredHandled = false;
    }

    public static final class CampaignEventEntry {
        public int seq;
        public long tick;
        public String kind;
        public String summary;

        public CampaignEventEntry() {}
        public CampaignEventEntry(int seq, long tick, String kind, String summary) {
            this.seq = seq;
            this.tick = tick;
            this.kind = kind;
            this.summary = summary;
        }
    }

    public int act = 0;
    public long campaignClockTicks = 0L;
    public BattleState battleState = BattleState.IDLE;
    public boolean ngPlus = false;
    public boolean ngPlusUnlocked = false;
    public boolean classifiedArchiveUnlocked = false;

    public int cityIntegrity = 100;
    public int cityBlocksInitial = 400;
    public int cityBlocksDestroyed = 0;
    public int cityBlocksRebuilt = 0;
    public int atProjectorsPowered = 0;
    public int watchtowersBuilt = 0;

    public boolean nervHqPowered = false;
    public boolean eva00Assembled = false;
    public boolean eva01Assembled = false;
    public boolean eva02Assembled = false;
    public int preInvasionCountdownSeconds = 1200;

    public int operationalCycle = 1;
    public int operationalHour = 8;
    public int seeleScenario = 1;
    public boolean seeleCountdownVisible = false;
    public int blackoutRemainingSeconds = 0;
    public int monolithsFound = 0;

    public UUID lilithPilotUuid = null;
    public String lilithPilotName = null;
    public long lilithPilotLastSeenTick = 0L;
    public boolean lilithCustomRouteUnlocked = false;

    public boolean spearSacrificeComplete = false;

    // Complete Survival Campaign Schedule, Far-Away Tokyo-2, Volcano 1-EVA Mission,
    // 3-S2-MP-EVA Finale & Universal Final Title Card state
    public int antarcticaX = 0;
    public int antarcticaZ = 0;
    public int tokyo2X = 2400;
    public int tokyo2Z = 2400;
    public boolean campaignScheduleActive = false;
    public String nextScheduledAngelId = null;
    public long nextScheduledAngelDueTick = 0L;
    public String volcanoEvaId = null;
    public boolean firearmsUnlocked = false;
    public boolean final20DayPrepActive = false;

    public int mpEvaFinaleStage = 0;
    public long mpEvaFinaleStartedTick = 0L;
    public long eva01DelayTicks = 6000L; // 5 minutes
    public boolean eva02Impaled = false;
    public boolean eva00Overloaded = false;
    public boolean eva01Launched = false;
    public int eva01LiftBlocks = 0;
    public int mpEvasSpawned = 0;

    public boolean campaignCompleted = false;
    public String finalTitleCardKey = null;
    public String angel9Choice = null;
    public int mpEvaFinalePhase = 0;

    public ActiveEncounterState activeEncounter = null;
    public RecoveryState recovery = new RecoveryState();
    public final Map<String, EvaSubsystemCondition> evaConditions = new LinkedHashMap<>();
    public final Set<String> discoveredLocations = new LinkedHashSet<>(List.of("antarctica_site"));
    public int eventSeq = 0;
    public final List<CampaignEventEntry> missedEventLog = new ArrayList<>();

    public final Set<String> angelsDefeated = new LinkedHashSet<>();
    public final Set<String> unlockedResearch = new LinkedHashSet<>();
    public final Map<String, Integer> lockedResearchHours = new HashMap<>();
    public final Set<String> completedQuests = new LinkedHashSet<>();
    public final Set<String> triggeredMonologues = new LinkedHashSet<>();

    // Behavioral Flag Registry (Recorded in Angels 1-5; Applied in Angels 6-10)
    public String flagAtFieldDirection = "N";
    public String flagCombatRange = "mid";
    public String flagDefenseZone = "NE";
    public String flagCableBehavior = "steady";
    public String flagWeaponPrimary = "progressive_knife";
    public int flagBerserkFrequency = 0;

    public WorldStateData() {
        ensureDefaults();
    }

    public void ensureDefaults() {
        evaConditions.computeIfAbsent("eva_unit_00", k -> new EvaSubsystemCondition());
        evaConditions.computeIfAbsent("eva_unit_01", k -> new EvaSubsystemCondition());
        evaConditions.computeIfAbsent("eva_unit_02", k -> new EvaSubsystemCondition());
        if (recovery == null) recovery = new RecoveryState();
        if (battleState == null) battleState = BattleState.IDLE;
    }

    public EvaSubsystemCondition getEvaCondition(String evaId) {
        ensureDefaults();
        return evaConditions.computeIfAbsent(evaId, k -> new EvaSubsystemCondition());
    }

    public int appendEvent(String kind, String summary, long tick) {
        eventSeq++;
        missedEventLog.add(new CampaignEventEntry(eventSeq, tick, kind, summary));
        while (missedEventLog.size() > 20) {
            missedEventLog.remove(0);
        }
        return eventSeq;
    }

    private static Path resolveSavePath(MinecraftServer server) {
        return server.getWorldPath(LevelResource.ROOT).resolve("data").resolve("ngtimpact_campaign.json");
    }

    public static WorldStateData getOrCreate(MinecraftServer server) {
        return CACHE.computeIfAbsent(server, WorldStateData::loadFromDisk);
    }

    public static WorldStateData loadFromDisk(MinecraftServer server) {
        Path path = resolveSavePath(server);
        if (Files.exists(path)) {
            try {
                String json = Files.readString(path, StandardCharsets.UTF_8);
                WorldStateData loaded = GSON.fromJson(json, WorldStateData.class);
                if (loaded != null) {
                    loaded.ensureDefaults();
                    return loaded;
                }
            } catch (Exception ignored) {
                // Fall back to fresh state if unreadable
            }
        }
        return new WorldStateData();
    }

    public void saveToDisk(MinecraftServer server) {
        if (server == null) return;
        Path path = resolveSavePath(server);
        try {
            Files.createDirectories(path.getParent());
            Files.writeString(path, GSON.toJson(this), StandardCharsets.UTF_8);
        } catch (IOException ignored) {
            // Non-fatal in read-only test harnesses
        }
    }

    public String toJson() {
        return GSON.toJson(this);
    }

    public static WorldStateData fromJson(String json) {
        WorldStateData d = GSON.fromJson(json, WorldStateData.class);
        if (d == null) d = new WorldStateData();
        d.ensureDefaults();
        return d;
    }

    public void recalculateCityIntegrity() {
        int netLoss = Math.max(0, cityBlocksDestroyed - cityBlocksRebuilt);
        int denom = Math.max(100, cityBlocksInitial);
        cityIntegrity = Math.max(0, Math.min(100, Math.round(100f - (netLoss * 100f / denom))));
    }

    public boolean isLilithFallbackAvailable(long currentTick) {
        if (lilithPilotUuid == null) return true;
        long timeoutTicks = 45L * 60L * 20L;
        return (currentTick - lilithPilotLastSeenTick) >= timeoutTicks;
    }
}
