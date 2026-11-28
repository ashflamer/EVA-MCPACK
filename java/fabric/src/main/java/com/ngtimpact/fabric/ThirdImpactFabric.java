package com.ngtimpact.fabric;

import com.ngtimpact.ThirdImpactMod;
import net.fabricmc.api.ModInitializer;

/**
 * Fabric Loader 0.19.5+ entrypoint for Minecraft 26.3 (unobfuscated, Java 25).
 */
public final class ThirdImpactFabric implements ModInitializer {
    @Override
    public void onInitialize() {
        ThirdImpactMod.init("fabric");
    }
}
