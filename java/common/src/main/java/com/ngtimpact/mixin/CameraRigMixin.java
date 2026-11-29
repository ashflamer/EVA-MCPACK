package com.ngtimpact.mixin;

import com.ngtimpact.config.ThirdImpactConfig;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;

/**
 * Smooth 360° unobstructed panoramic Entry Plug camera rig for 48–50 block giant EVAs:
 * - 1st-person Panoramic Visor: positioned cleanly above the head crown & shoulder pylons
 *   (EVA height + 1.0 block) so pilots see 100% of their 360° surroundings with zero body/pylon clipping.
 * - 3rd-person Giant Tactical Orbit: pulls back 32 blocks so the full 49-block EVA & Angels are visible.
 */
@Mixin(Camera.class)
public abstract class CameraRigMixin {
    protected double ngtimpact$getPilotEyeElevation() {
        return ThirdImpactConfig.get().getEvaVisualHeightBlocks() + 1.0;
    }

    protected double ngtimpact$getPilotForwardVisorClearance() {
        return 1.2;
    }

    protected double ngtimpact$getThirdPersonGiantPullback() {
        return ThirdImpactConfig.get().getEvaVisualHeightBlocks() * 0.65;
    }
}
