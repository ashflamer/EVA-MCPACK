package com.ngtimpact.mixin;

import net.minecraft.client.renderer.LightTexture;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

/**
 * Provides full-brightness underground cave visibility in Second Impact Earth without touching
 * gameplay light-level mechanics or requiring Iris/OptiFine shader mods.
 */
@Mixin(LightTexture.class)
public abstract class CaveLightMixin {
    @ModifyVariable(method = "getBrightness", at = @At("HEAD"), argsOnly = true, require = 0)
    private static int ngtimpact$ensureFullUndergroundVisibility(int lightLevel) {
        return Math.max(lightLevel, 13);
    }
}
