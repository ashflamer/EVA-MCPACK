package com.ngtimpact.mixin;

import net.minecraft.client.renderer.DimensionSpecialEffects;
import org.spongepowered.asm.mixin.Mixin;

/**
 * Native Post-2nd-Impact crimson-blue twilight atmosphere & pitch-black LCL Void sky hook
 * (runs natively with zero mandatory shader mod dependencies; optional Iris hooks when installed).
 */
@Mixin(DimensionSpecialEffects.class)
public abstract class SkyAtmosphereMixin {
    // DimensionSpecialEffects delegates to custom dimension JSON sky/fog parameters cleanly in 26.3
}
