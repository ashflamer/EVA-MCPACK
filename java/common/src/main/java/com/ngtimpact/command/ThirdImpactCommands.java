package com.ngtimpact.command;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.ngtimpact.ThirdImpactMod;
import com.ngtimpact.config.ThirdImpactConfig;
import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;
import com.ngtimpact.system.StoryProgressionManager;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;

/**
 * Full Java Debug, Admin & Accessibility Command Suite (`/ngtimpact ...`).
 * Mirrors Bedrock's `!ngtimpact` command suite 1-to-1.
 */
public final class ThirdImpactCommands {
    private ThirdImpactCommands() {}

    public static void register(CommandDispatcher<CommandSourceStack> dispatcher) {
        dispatcher.register(Commands.literal("ngtimpact")
            .then(Commands.literal("status").executes(ctx -> {
                WorldStateData ws = WorldStateData.getOrCreate(ctx.getSource().getServer());
                ctx.getSource().sendSuccess(() -> Component.literal(
                    "[THIRD IMPACT] Act=" + ws.act
                        + " | Tokyo-2=" + ws.cityIntegrity + "%"
                        + " | Angels=" + ws.angelsDefeated.size() + "/10"
                        + " | SEELE=" + ws.seeleScenario + "/23"
                        + " | LowEnd=" + ThirdImpactConfig.get().lowEndMode
                ), false);
                return 1;
            }))
            .then(Commands.literal("skip-act").executes(ctx -> {
                WorldStateData ws = WorldStateData.getOrCreate(ctx.getSource().getServer());
                ws.act = Math.min(4, ws.act + 1);
                ctx.getSource().sendSuccess(() -> Component.literal("[DEBUG] Advanced to Act " + ws.act), true);
                return 1;
            }))
            .then(Commands.literal("set-sync")
                .then(Commands.argument("value", IntegerArgumentType.integer(0, 400)).executes(ctx -> {
                    ServerPlayer player = ctx.getSource().getPlayerOrException();
                    int val = IntegerArgumentType.getInteger(ctx, "value");
                    PlayerPilotData pd = PlayerPilotData.get(player.getUUID(), player.getName().getString());
                    pd.syncRate = val;
                    pd.peakSyncRate = Math.max(pd.peakSyncRate, val);
                    ctx.getSource().sendSuccess(() -> Component.literal("[DEBUG] Sync Rate set to " + val + "%"), false);
                    return 1;
                })))
            .then(Commands.literal("set-trauma")
                .then(Commands.argument("tier", IntegerArgumentType.integer(0, 5)).executes(ctx -> {
                    ServerPlayer player = ctx.getSource().getPlayerOrException();
                    int tier = IntegerArgumentType.getInteger(ctx, "tier");
                    PlayerPilotData pd = PlayerPilotData.get(player.getUUID(), player.getName().getString());
                    pd.traumaTier = tier;
                    ctx.getSource().sendSuccess(() -> Component.literal("[DEBUG] Trauma Tier set to " + tier + "/5"), false);
                    return 1;
                })))
            .then(Commands.literal("spawn-angel")
                .then(Commands.argument("angelId", StringArgumentType.word()).executes(ctx -> {
                    String aid = StringArgumentType.getString(ctx, "angelId");
                    StoryProgressionManager.broadcast(ctx.getSource().getServer(),
                        "[PATTERN BLUE] Spawning Angel encounter: " + aid + " targeting Tokyo-2!");
                    return 1;
                })))
            .then(Commands.literal("trigger-ending")
                .then(Commands.argument("ending", StringArgumentType.word()).executes(ctx -> {
                    String e = StringArgumentType.getString(ctx, "ending");
                    StoryProgressionManager.broadcast(ctx.getSource().getServer(),
                        "[ENDING TRIGGERED] Sequence: " + e);
                    return 1;
                })))
            .then(Commands.literal("admin")
                .then(Commands.literal("reassign-lilith").executes(ctx -> {
                    ServerPlayer player = ctx.getSource().getPlayerOrException();
                    WorldStateData ws = WorldStateData.getOrCreate(ctx.getSource().getServer());
                    PlayerPilotData pd = PlayerPilotData.get(player.getUUID(), player.getName().getString());
                    ws.lilithPilotUuid = player.getUUID();
                    ws.lilithPilotName = player.getName().getString();
                    ws.lilithPilotLastSeenTick = ThirdImpactMod.getServerTickCount();
                    pd.isLilithPilot = true;
                    pd.lilithResidueHeld = true;
                    pd.syncRate = Math.max(pd.syncRate, 70.0);
                    ctx.getSource().sendSuccess(() -> Component.literal(
                        "[SOFTLOCK FALLBACK] Reassigned Lilith Pilot & Eva Unit 01 link to " + pd.playerName
                    ), true);
                    return 1;
                })))
            .then(Commands.literal("config")
                .then(Commands.literal("low-end-toggle").executes(ctx -> {
                    ThirdImpactConfig cfg = ThirdImpactConfig.get();
                    cfg.lowEndMode = !cfg.lowEndMode;
                    ThirdImpactConfig.save();
                    ctx.getSource().sendSuccess(() -> Component.literal(
                        "[CONFIG] Low-End / Aternos Performance Mode = " + cfg.lowEndMode
                    ), false);
                    return 1;
                }))
                .then(Commands.literal("reduce-flashes-toggle").executes(ctx -> {
                    ThirdImpactConfig cfg = ThirdImpactConfig.get();
                    cfg.reduceFlashes = !cfg.reduceFlashes;
                    ThirdImpactConfig.save();
                    ctx.getSource().sendSuccess(() -> Component.literal(
                        "[ACCESSIBILITY] Reduce Flashing Alerts = " + cfg.reduceFlashes
                    ), false);
                    return 1;
                })))
        );
    }
}
