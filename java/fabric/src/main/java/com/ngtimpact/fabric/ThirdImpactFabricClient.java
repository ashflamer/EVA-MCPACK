package com.ngtimpact.fabric;

import com.ngtimpact.client.SubtitleOverlayController;
import com.ngtimpact.client.ThirdImpactClient;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.Minecraft;

/**
 * Fabric client entrypoint registering HUD overlays, bottom-right priority subtitle overlay
 * (HudRenderCallback), cockpit panels, cutscenes, and dynamic audio.
 */
public final class ThirdImpactFabricClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        ThirdImpactClient.initClient();
        HudRenderCallback.EVENT.register((guiGraphics, tickDelta) -> {
            Minecraft mc = Minecraft.getInstance();
            SubtitleOverlayController.renderCornerOverlay(
                guiGraphics,
                mc.getWindow().getGuiScaledWidth(),
                mc.getWindow().getGuiScaledHeight()
            );
        });
    }
}
