package com.ngtimpact.neoforge;

import com.ngtimpact.ThirdImpactMod;
import com.ngtimpact.client.SubtitleOverlayController;
import com.ngtimpact.client.ThirdImpactClient;
import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;
import com.ngtimpact.system.CampaignRecoveryManager;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLEnvironment;
import net.neoforged.neoforge.client.event.RegisterGuiLayersEvent;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerEvent;
import net.neoforged.neoforge.event.server.ServerStartingEvent;
import net.neoforged.neoforge.event.server.ServerStoppingEvent;
import net.neoforged.neoforge.event.tick.ServerTickEvent;

import java.util.ArrayList;
import java.util.List;

/**
 * NeoForge 26.3 entrypoint — uses native NeoForge.EVENT_BUS lifecycle/player/tick hooks
 * and RegisterGuiLayersEvent for the bottom-right priority subtitle overlay while sharing
 * 100% of campaign, recovery, and readiness logic via Architectury common module.
 */
@Mod(ThirdImpactMod.MOD_ID)
public final class ThirdImpactNeoForge {
    public ThirdImpactNeoForge(IEventBus modEventBus) {
        ThirdImpactMod.init("neoforge");

        NeoForge.EVENT_BUS.addListener((ServerStartingEvent ev) -> WorldStateData.getOrCreate(ev.getServer()));
        NeoForge.EVENT_BUS.addListener((ServerStoppingEvent ev) -> {
            MinecraftServer server = ev.getServer();
            WorldStateData.getOrCreate(server).saveToDisk(server);
            for (ServerPlayer sp : server.getPlayerList().getPlayers()) {
                PlayerPilotData.loadOrCreate(server, sp.getUUID(), sp.getName().getString()).saveToDisk(server);
            }
        });
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedInEvent ev) -> {
            if (ev.getEntity() instanceof ServerPlayer sp && sp.getServer() != null) {
                MinecraftServer server = sp.getServer();
                WorldStateData ws = WorldStateData.getOrCreate(server);
                PlayerPilotData pilot = PlayerPilotData.loadOrCreate(server, sp.getUUID(), sp.getName().getString());
                CampaignRecoveryManager.ReconnectOutcome out = CampaignRecoveryManager.onPlayerJoinOrReconnect(
                    server, ws, pilot, server.getTickCount()
                );
                sp.sendSystemMessage(Component.literal("[Dr. Ritsuko Akagi] " + out.briefingSummary()));
            }
        });
        NeoForge.EVENT_BUS.addListener((PlayerEvent.PlayerLoggedOutEvent ev) -> {
            if (ev.getEntity() instanceof ServerPlayer sp && sp.getServer() != null) {
                MinecraftServer server = sp.getServer();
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
            }
        });
        NeoForge.EVENT_BUS.addListener((ServerTickEvent.Post ev) -> {
            MinecraftServer server = ev.getServer();
            if (server.getTickCount() % 20 == 0) {
                WorldStateData ws = WorldStateData.getOrCreate(server);
                CampaignRecoveryManager.advanceCampaignClock(server, ws, 20L, server.getTickCount());
            }
        });

        if (FMLEnvironment.dist == Dist.CLIENT) {
            ThirdImpactClient.initClient();
            modEventBus.addListener((RegisterGuiLayersEvent ev) -> {
                ev.registerAboveAll(
                    ResourceLocation.fromNamespaceAndPath(ThirdImpactMod.MOD_ID, "ritsuko_subtitle_overlay"),
                    (guiGraphics, deltaTracker) -> {
                        Minecraft mc = Minecraft.getInstance();
                        SubtitleOverlayController.renderCornerOverlay(
                            guiGraphics,
                            mc.getWindow().getGuiScaledWidth(),
                            mc.getWindow().getGuiScaledHeight()
                        );
                    }
                );
            });
        }
    }
}
