package com.ngtimpact.fabric;

import com.ngtimpact.client.ThirdImpactClient;
import net.fabricmc.api.ClientModInitializer;

/**
 * Fabric client entrypoint registering HUD overlays, cockpit panels, cutscenes, and dynamic audio.
 */
public final class ThirdImpactFabricClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        ThirdImpactClient.initClient();
    }
}
