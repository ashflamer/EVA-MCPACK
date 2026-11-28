package com.ngtimpact;

import com.ngtimpact.command.ThirdImpactCommands;
import com.ngtimpact.config.ThirdImpactConfig;
import com.ngtimpact.data.WorldStateData;
import com.ngtimpact.network.NetworkPayloads;
import com.ngtimpact.registry.ModEntityTypes;
import com.ngtimpact.registry.ModRegistries;
import com.ngtimpact.system.StoryProgressionManager;
import com.ngtimpact.world.DestructionQueue;
import dev.architectury.event.events.common.CommandRegistrationEvent;
import dev.architectury.event.events.common.LifecycleEvent;
import dev.architectury.event.events.common.TickEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Neon Genesis: Third Impact — Multi-Loader Common Entrypoint (Fabric + NeoForge, MC 26.3 / Java 25).
 * Single-threaded main-server tick scheduler ensures zero concurrency corruption and smooth Aternos hosting.
 */
public final class ThirdImpactMod {
    public static final String MOD_ID = "ngtimpact";
    public static final String DISPLAY_NAME = "Neon Genesis: Third Impact";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    private static volatile boolean initialized = false;
    private static long serverTickCount = 0L;

    private ThirdImpactMod() {}

    public static void init(String loaderName) {
        if (initialized) return;
        initialized = true;

        LOGGER.info("[{}] Initializing {} v2.1.0 on {} (MC 26.3 / Java 25)", MOD_ID, DISPLAY_NAME, loaderName);
        ThirdImpactConfig.load();
        ModRegistries.registerAll();
        ModEntityTypes.registerAll();
        NetworkPayloads.registerPayloads();

        CommandRegistrationEvent.EVENT.register((dispatcher, registry, selection) ->
            ThirdImpactCommands.register(dispatcher)
        );

        LifecycleEvent.SERVER_STARTED.register(server -> {
            WorldStateData.getOrCreate(server);
            LOGGER.info("[{}] WorldStateData loaded. Aternos/Low-End safe tick budget active (max {} blocks/tick).",
                MOD_ID, ThirdImpactConfig.get().getDestructionBlocksPerTick());
        });

        // Strict main-thread tick-budgeted scheduler — NEVER mutates world state off-thread!
        TickEvent.SERVER_POST.register(server -> {
            serverTickCount++;
            DestructionQueue.tickSlice(server, ThirdImpactConfig.get().getDestructionBlocksPerTick());

            if (serverTickCount % 20L == 0L) {
                StoryProgressionManager.tickSecond(server, serverTickCount);
            }
            if (serverTickCount % 1200L == 0L) {
                StoryProgressionManager.tickOperationalMinute(server, serverTickCount);
            }
        });
    }

    public static long getServerTickCount() {
        return serverTickCount;
    }
}
