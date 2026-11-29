package com.ngtimpact.client;

import com.ngtimpact.config.ThirdImpactConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphics;

/**
 * Priority-managed Corner Subtitle Overlay shared by Fabric (HudRenderCallback)
 * and NeoForge (RegisterGuiLayersEvent). Renders compactly in the bottom-right corner
 * away from hotbar, crosshair, and cockpit telemetry with smooth alpha fade-in/out.
 */
public final class SubtitleOverlayController {
    private static String currentDialogueId = null;
    private static String currentSpeaker = "";
    private static String currentText = "";
    private static String currentChannel = "NPC_DIALOGUE";
    private static int currentPriority = 0;
    private static long shownAtMs = 0L;
    private static long durationMs = 0L;

    private SubtitleOverlayController() {}

    public static void pushSubtitle(String dialogueId, String speaker, String text, String channel, int priority, int durationTicks) {
        long now = System.currentTimeMillis();
        boolean active = currentDialogueId != null && (now - shownAtMs) < durationMs;
        if (active && currentPriority > priority) {
            return; // Never let lower-priority dialogue overwrite a Critical Alert or Ritsuko Tactical callout!
        }
        currentDialogueId = dialogueId;
        currentSpeaker = speaker;
        currentText = text;
        currentChannel = channel;
        currentPriority = priority;
        shownAtMs = now;
        durationMs = Math.max(1500L, durationTicks * 50L);
    }

    public static void renderCornerOverlay(GuiGraphics graphics, int screenWidth, int screenHeight) {
        if (!ThirdImpactConfig.get().subtitlesAlwaysOn || currentDialogueId == null) return;
        long elapsed = System.currentTimeMillis() - shownAtMs;
        if (elapsed >= durationMs) {
            currentDialogueId = null;
            return;
        }

        // Smooth 250ms fade-in & 400ms fade-out
        float alpha = 1.0f;
        if (elapsed < 250L) alpha = elapsed / 250.0f;
        else if (durationMs - elapsed < 400L) alpha = Math.max(0.0f, (durationMs - elapsed) / 400.0f);
        int a = Math.max(12, Math.min(230, (int) (alpha * 220)));

        Font font = Minecraft.getInstance().font;
        String header = "[" + currentChannel + "] " + currentSpeaker;
        String body = currentText.length() > 74 ? currentText.substring(0, 71) + "..." : currentText;
        int boxW = Math.min(260, Math.max(font.width(header), font.width(body)) + 14);
        int boxH = 30;
        int x = screenWidth - boxW - 10;
        int y = screenHeight - boxH - 42; // Compact bottom-right corner above hotbar edge

        int bgColor = (a << 24) | 0x0A101E;
        int accentColor = switch (currentChannel) {
            case "CRITICAL_ALERT" -> (a << 24) | 0xFF3344;
            case "RITSUKO_TACTICAL" -> (a << 24) | 0x00BFFF;
            case "MISSION_UPDATE" -> (a << 24) | 0xFFB800;
            default -> (a << 24) | 0xB8C7D9;
        };

        graphics.fill(x, y, x + boxW, y + boxH, bgColor);
        graphics.fill(x, y, x + 3, y + boxH, accentColor);
        graphics.drawString(font, header, x + 7, y + 4, accentColor, true);
        graphics.drawString(font, body, x + 7, y + 16, (a << 24) | 0xF0F4FA, true);
    }
}
