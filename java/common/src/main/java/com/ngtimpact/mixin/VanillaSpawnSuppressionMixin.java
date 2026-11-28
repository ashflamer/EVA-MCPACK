package com.ngtimpact.mixin;

import com.ngtimpact.ThirdImpactMod;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.level.NaturalSpawner;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Globally suppresses vanilla hostile and passive mob spawning inside Second Impact Earth & LCL Void
 * so only custom Angels, EVAs, and NERV/SEELE entities inhabit the post-Impact world.
 */
@Mixin(NaturalSpawner.class)
public abstract class VanillaSpawnSuppressionMixin {
    @Inject(method = "spawnCategoryForChunk", at = @At("HEAD"), cancellable = true, require = 0)
    private static void ngtimpact$suppressVanillaSpawns(CallbackInfo ci) {
        if (ThirdImpactMod.getServerTickCount() >= 0L) {
            ci.cancel();
        }
    }
}
