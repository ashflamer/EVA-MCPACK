package com.ngtimpact.fabric;

import com.ngtimpact.ThirdImpactMod;
import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;
import com.ngtimpact.system.CampaignRecoveryManager;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

import java.util.ArrayList;
import java.util.List;

/**
 * Fabric Loader 0.19.5+ entrypoint for Minecraft 26.3 (unobfuscated, Java 25).
 * Wires Fabric ServerLifecycleEvents, ServerPlayConnectionEvents, and ServerTickEvents
 * to persistent WorldStateData, async multiplayer battle pause/resume, and 10-day recovery clock.
 */
public final class ThirdImpactFabric implements ModInitializer {
    @Override
    public void onInitialize() {
        ThirdImpactMod.init("fabric");

        ServerLifecycleEvents.SERVER_STARTING.register(server -> WorldStateData.getOrCreate(server));
        ServerLifecycleEvents.SERVER_STOPPING.register(server -> {
            WorldStateData ws = WorldStateData.getOrCreate(server);
            ws.saveToDisk(server);
            for (ServerPlayer sp : server.getPlayerList().getPlayers()) {
                PlayerPilotData.loadOrCreate(server, sp.getUUID(), sp.getName().getString()).saveToDisk(server);
            }
        });

        ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> {
            ServerPlayer sp = handler.getPlayer();
            WorldStateData ws = WorldStateData.getOrCreate(server);
            PlayerPilotData pilot = PlayerPilotData.loadOrCreate(server, sp.getUUID(), sp.getName().getString());
            CampaignRecoveryManager.ReconnectOutcome out = CampaignRecoveryManager.onPlayerJoinOrReconnect(
                server, ws, pilot, server.getTickCount()
            );
            sp.sendSystemMessage(Component.literal("[Dr. Ritsuko Akagi] " + out.briefingSummary()));
        });

        ServerPlayConnectionEvents.DISCONNECT.register((handler, server) -> {
            ServerPlayer sp = handler.getPlayer();
            WorldStateData ws = WorldStateData.getOrCreate(server);
            List<PlayerPilotData> remaining = new ArrayList<>();
            for (ServerPlayer other : server.getPlayerList().getPlayers()) {
                if (!other.getUUID().equals(sp.getUUID())) {
                    remaining.add(PlayerPilotData.loadOrCreate(server, other.getUUID(), other.getName().getString()));
                }
            }
            CampaignRecoveryManager.onPlayerDisconnect(
                server, ws, sp.getUUID(), sp.getName().getString(), remaining, server.getTickCount()
            );
        });

        ServerTickEvents.END_SERVER_TICK.register(server -> {
            if (server.getTickCount() % 20 == 0) {
                WorldStateData ws = WorldStateData.getOrCreate(server);
                CampaignRecoveryManager.advanceCampaignClock(server, ws, 20L, server.getTickCount());
            }
        });
    }
}
