package com.ngtimpact.neoforge;

import com.ngtimpact.ThirdImpactMod;
import com.ngtimpact.client.ThirdImpactClient;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLEnvironment;

/**
 * NeoForge 26.3 entrypoint — shares 100% of game logic with Fabric via Architectury common module.
 */
@Mod(ThirdImpactMod.MOD_ID)
public final class ThirdImpactNeoForge {
    public ThirdImpactNeoForge() {
        ThirdImpactMod.init("neoforge");
        if (FMLEnvironment.dist == Dist.CLIENT) {
            ThirdImpactClient.initClient();
        }
    }
}
