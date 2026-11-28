package com.ngtimpact.data;

import net.minecraft.server.MinecraftServer;

import java.util.*;

/**
 * Server-side persistent world state (Acts 0-4, Tokyo-2 City Integrity, SEELE Scenarios 1-23,
 * Angel Behavioral Flag Registry, Lilith Bond + Softlock Fallback, NG+ & Archive Unlock).
 */
public final class WorldStateData {
    private static final Map<MinecraftServer, WorldStateData> CACHE = new WeakHashMap<>();

    public int act = 0; // 0=Antarctica Prologue, 1=Tokyo-2/NERV, 2=Angel War, 3=Fracture/Finale, 4=Instrumentality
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
    public String angel9Choice = null; // "option_a_dummy" | "option_b_manual"
    public int mpEvaFinalePhase = 0; // 0=inactive, 1=00&02 first, 2=01 suspended ascent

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

    public static WorldStateData getOrCreate(MinecraftServer server) {
        return CACHE.computeIfAbsent(server, s -> new WorldStateData());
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
