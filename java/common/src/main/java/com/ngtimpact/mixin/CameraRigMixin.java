package com.ngtimpact.mixin;

import com.ngtimpact.config.ThirdImpactConfig;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;

/**
 * Smooth 1st-person cockpit eye-level & 3rd-person giant EVA camera rig with accessibility shake clamping.
 */
@Mixin(Camera.class)
public abstract class CameraRigMixin {
    protected double ngtimpact$getPilotEyeElevation() {
        return ThirdImpactConfig.get().getEvaVisualHeightBlocks() * 0.86;
    }
}
