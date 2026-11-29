package com.ngtimpact.config;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Accessibility, Low-End Device & Aternos Server Configuration.
 * Eliminates mandatory external config-mod dependencies while supporting optional ClothConfig/ModMenu screens.
 */
public final class ThirdImpactConfig {
    private static final ThirdImpactConfig INSTANCE = new ThirdImpactConfig();

    public boolean reduceFlashes = false;
    public boolean reduceScreenShake = false;
    public boolean reduceStatic = false;
    public boolean subtitlesAlwaysOn = true;
    public boolean lowEndMode = false;
    public boolean canonicalFullScaleEvas = true;
    public boolean suppressVanillaHostiles = true;
    public int destructionBlocksPerTickNormal = 96;
    public int destructionBlocksPerTickLowEnd = 32;
    public int maxParticlesPerEvaNormal = 300;
    public int maxParticlesPerEvaLowEnd = 80;

    private ThirdImpactConfig() {}

    public static ThirdImpactConfig get() {
        return INSTANCE;
    }

    public static void load() {
        Path cfg = Path.of("config", "ngtimpact.properties");
        if (!Files.exists(cfg)) {
            save();
        }
    }

    public static void save() {
        try {
            Path dir = Path.of("config");
            Files.createDirectories(dir);
            String body = "# Neon Genesis: Third Impact Config (Aternos & Low-End Safe)\n"
                + "reduceFlashes=" + INSTANCE.reduceFlashes + "\n"
                + "reduceScreenShake=" + INSTANCE.reduceScreenShake + "\n"
                + "reduceStatic=" + INSTANCE.reduceStatic + "\n"
                + "subtitlesAlwaysOn=" + INSTANCE.subtitlesAlwaysOn + "\n"
                + "lowEndMode=" + INSTANCE.lowEndMode + "\n"
                + "canonicalFullScaleEvas=" + INSTANCE.canonicalFullScaleEvas + "\n"
                + "suppressVanillaHostiles=" + INSTANCE.suppressVanillaHostiles + "\n";
            Files.writeString(dir.resolve("ngtimpact.properties"), body);
        } catch (Exception ignored) {
            // Safe fallback on read-only containers
        }
    }

    public int getDestructionBlocksPerTick() {
        return lowEndMode ? destructionBlocksPerTickLowEnd : destructionBlocksPerTickNormal;
    }

    public int getMaxParticlesPerEva() {
        return lowEndMode ? maxParticlesPerEvaLowEnd : maxParticlesPerEvaNormal;
    }

    public int getEvaVisualHeightBlocks() {
        return canonicalFullScaleEvas ? 48 : 28;
    }
}
