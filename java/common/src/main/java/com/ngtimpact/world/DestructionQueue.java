package com.ngtimpact.world;

import com.ngtimpact.data.WorldStateData;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

/**
 * Time-Sliced City Destruction Queue (Main-Thread Safe — Zero Off-Thread Mutations!).
 * Prevents lag spikes or crashes on Aternos servers even during Sahaquiel's orbital impact.
 */
public final class DestructionQueue {
    private static final class DestructionJob {
        final ServerLevel level;
        final String sourceName;
        final List<BlockPos> positions;
        int index = 0;
        int destroyedCount = 0;

        DestructionJob(ServerLevel level, String sourceName, List<BlockPos> positions) {
            this.level = level;
            this.sourceName = sourceName;
            this.positions = positions;
        }
    }

    private static final Deque<DestructionJob> QUEUE = new ArrayDeque<>();

    private DestructionQueue() {}

    public static int enqueueBlast(ServerLevel level, BlockPos center, int rawRadius, String sourceName, boolean lowEnd) {
        WorldStateData ws = WorldStateData.getOrCreate(level.getServer());
        double reduction = ws.atProjectorsPowered > 0 ? 0.60 : 1.0;
        int effRadius = Math.max(4, Math.min(64, (int) Math.round(rawRadius * reduction)));
        int step = lowEnd ? 2 : 1;
        int rSq = effRadius * effRadius;

        List<BlockPos> list = new ArrayList<>();
        for (int dx = -effRadius; dx <= effRadius; dx += step) {
            for (int dz = -effRadius; dz <= effRadius; dz += step) {
                int hSq = dx * dx + dz * dz;
                if (hSq > rSq) continue;
                for (int dy = -4; dy <= 6; dy += step) {
                    if (hSq + dy * dy <= rSq) {
                        list.add(center.offset(dx, dy, dz));
                    }
                }
            }
        }
        QUEUE.addLast(new DestructionJob(level, sourceName, list));
        return list.size();
    }

    public static void tickSlice(MinecraftServer server, int maxBlocksThisTick) {
        if (QUEUE.isEmpty()) return;
        DestructionJob job = QUEUE.peekFirst();
        if (job == null) return;

        int processed = 0;
        while (processed < maxBlocksThisTick && job.index < job.positions.size()) {
            BlockPos pos = job.positions.get(job.index++);
            processed++;
            if (!job.level.isLoaded(pos)) continue;

            BlockState state = job.level.getBlockState(pos);
            if (state.isAir() || state.is(Blocks.BEDROCK)) continue;

            // Tokyo-2 Armor Plating has 3x blast resistance (survives 2 of 3 hits)
            String blockKey = state.getBlock().getDescriptionId();
            if (blockKey.contains("armor_plating_block") && (job.index % 3 != 0)) continue;

            job.level.setBlock(pos, Blocks.AIR.defaultBlockState(), 2);
            job.destroyedCount++;
        }

        if (job.index >= job.positions.size()) {
            QUEUE.pollFirst();
            WorldStateData ws = WorldStateData.getOrCreate(server);
            ws.cityBlocksDestroyed += job.destroyedCount;
            ws.recalculateCityIntegrity();

            Component report = Component.literal(
                "[TOKYO-2 DAMAGE REPORT] Source: " + job.sourceName
                    + " | Blocks Lost: " + job.destroyedCount
                    + " | City Integrity: " + ws.cityIntegrity + "%"
            );
            for (ServerPlayer player : server.getPlayerList().getPlayers()) {
                player.sendSystemMessage(report);
            }
            if (ws.cityIntegrity < 20) {
                ws.seeleScenario = Math.min(23, ws.seeleScenario + 2);
            }
        }
    }
}
