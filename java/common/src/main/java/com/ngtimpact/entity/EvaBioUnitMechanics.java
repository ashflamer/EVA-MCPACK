package com.ngtimpact.entity;

import com.ngtimpact.config.ThirdImpactConfig;
import com.ngtimpact.data.PlayerPilotData;
import net.minecraft.world.phys.AABB;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Giant Entity Multi-Part Hitbox & Identical EVA Stats Controller.
 * - All 3 EVAs (Unit 00, Unit 01, Unit 02) share IDENTICAL base stats (HP 400, Armor 20, Speed 0.42).
 * - Only Eva Unit 01's Lilith Pilot receives special perks (activates when unpowered, 4-tier battery,
 *   per-Angel emergency hospital cutscene slots).
 * - Multi-part hitboxes (feet, legs, torso, arms, head/cockpit) + extended render culling AABB prevent
 *   giant entity clipping, vanishing at screen edges, or broken melee reach.
 */
public final class EvaBioUnitMechanics {
    public static final double BASE_MAX_HEALTH = 1000.0;
    public static final double BASE_ARMOR = 20.0;
    public static final double BASE_SPEED = 0.42;

    public static final int AT_FIELD_DURATION_SEC = 120; // 2 minutes
    public static final int AT_FIELD_COOLDOWN_SEC = 15;  // 15 seconds
    public static final double AT_FIELD_PULSE_DMG = 45.0;
    public static final double PROG_KNIFE_DMG = 75.0;
    public static final double PALLET_RIFLE_DMG = 105.0;
    public static final double AT_FIELD_BLADE_DMG = 135.0;
    public static final double POSITRON_SNIPER_DMG = 240.0; // Strictly EVA-00 prone/"sleeping" sniper position!
    public static final double SPEAR_OF_LONGINUS_DMG = 420.0; // Huge canon penalty on use!

    public record WeaponActionResult(
        boolean allowed,
        String reason,
        double damage,
        boolean proneSniperStance,
        boolean hugePenaltyApplied
    ) {}

    public record MultiPartBounds(Map<String, AABB> partBoxes, AABB extendedRenderCullBox) {}

    private EvaBioUnitMechanics() {}

    public static MultiPartBounds computeMultiPartHitboxes(double cx, double cy, double cz) {
        double h = ThirdImpactConfig.get().getEvaVisualHeightBlocks();
        double w = h * 0.24;

        Map<String, AABB> parts = new LinkedHashMap<>();
        parts.put("feet_left", new AABB(cx + 0.5, cy, cz - 1.8, cx + w * 0.6, cy + h * 0.08, cz + 1.8));
        parts.put("feet_right", new AABB(cx - w * 0.6, cy, cz - 1.8, cx - 0.5, cy + h * 0.08, cz + 1.8));
        parts.put("legs", new AABB(cx - w * 0.6, cy + h * 0.08, cz - 2.0, cx + w * 0.6, cy + h * 0.45, cz + 2.0));
        parts.put("torso", new AABB(cx - w * 0.85, cy + h * 0.45, cz - 2.6, cx + w * 0.85, cy + h * 0.82, cz + 2.6));
        parts.put("arm_left", new AABB(cx + w * 0.85, cy + h * 0.42, cz - 1.8, cx + w * 1.35, cy + h * 0.80, cz + 1.8));
        parts.put("arm_right", new AABB(cx - w * 1.35, cy + h * 0.42, cz - 1.8, cx - w * 0.85, cy + h * 0.80, cz + 1.8));
        parts.put("head_cockpit", new AABB(cx - 2.2, cy + h * 0.82, cz - 2.4, cx + 2.2, cy + h, cz + 2.4));

        // Inflated culling AABB prevents giant EVAs from popping out of view near frustum borders
        AABB renderBox = new AABB(cx - h, cy - 8.0, cz - h, cx + h, cy + h + 16.0, cz + h);
        return new MultiPartBounds(parts, renderBox);
    }

    /**
     * Activates handheld A.T. Field barrier for 2 minutes (120s) with 15s cooldown + 45 DMG pulse.
     */
    public static WeaponActionResult activateAtField(PlayerPilotData pilot) {
        if (pilot.pilotingEvaId == null) {
            return new WeaponActionResult(false, "requires_eva", 0.0, false, false);
        }
        if (!pilot.atFieldActive && pilot.atFieldCooldownSec > 0) {
            return new WeaponActionResult(false, "cooldown", 0.0, pilot.proneSniperActive, false);
        }
        if (!pilot.atFieldActive) {
            pilot.atFieldActive = true;
            pilot.atFieldRemainingSec = AT_FIELD_DURATION_SEC;
            pilot.atFieldCooldownSec = 0;
        }
        return new WeaponActionResult(true, "at_field_active", AT_FIELD_PULSE_DMG, pilot.proneSniperActive, false);
    }

    /**
     * Executes handheld EVA weapon attack matching Bedrock's exact distinct damage tiers,
     * EVA-00 exclusive prone/"sleeping" Positron Sniper stance, and Spear of Longinus huge penalty!
     */
    public static WeaponActionResult useHeldEvaWeapon(PlayerPilotData pilot, String weaponId, double distanceBlocks, int currentAct) {
        if (pilot.pilotingEvaId == null && !"progressive_knife".equals(weaponId)) {
            return new WeaponActionResult(false, "requires_eva", 0.0, false, false);
        }
        if ("at_field_emitter".equals(weaponId)) {
            return activateAtField(pilot);
        }
        if ("positron_rifle".equals(weaponId)) {
            if (!"eva_unit_00".equals(pilot.pilotingEvaId)) {
                return new WeaponActionResult(false, "eva_00_only_sniper", 0.0, false, false);
            }
            pilot.equippedWeapon = "positron_rifle";
            pilot.proneSniperActive = true;
            return new WeaponActionResult(true, "prone_sniper_hit", POSITRON_SNIPER_DMG, true, false);
        }
        pilot.proneSniperActive = false;
        if ("progressive_knife".equals(weaponId)) {
            if (distanceBlocks > 24.0) {
                return new WeaponActionResult(false, "out_of_melee_range", 0.0, false, false);
            }
            pilot.equippedWeapon = "progressive_knife";
            return new WeaponActionResult(true, "prog_knife_hit", PROG_KNIFE_DMG, false, false);
        }
        if ("pallet_rifle".equals(weaponId)) {
            pilot.equippedWeapon = "pallet_rifle";
            return new WeaponActionResult(true, "pallet_rifle_hit", PALLET_RIFLE_DMG, false, false);
        }
        if ("at_field_blade".equals(weaponId)) {
            pilot.equippedWeapon = "at_field_blade";
            return new WeaponActionResult(true, "at_field_blade_hit", AT_FIELD_BLADE_DMG, false, false);
        }
        if ("spear_of_longinus".equals(weaponId)) {
            if (pilot.longinusCooldownSec > 0) {
                return new WeaponActionResult(false, "longinus_cooldown", 0.0, false, false);
            }
            pilot.equippedWeapon = "spear_of_longinus";
            // HUGE CANON PENALTY: -45% Sync, -180s Battery, +1 Trauma, 60s Recoil Lockout!
            pilot.adjustSync(-45.0);
            pilot.batterySecondsLeft = Math.max(15, pilot.batterySecondsLeft - 180);
            pilot.longinusCooldownSec = 60;
            pilot.tryAddTrauma(currentAct, "spear_of_longinus_recoil");
            return new WeaponActionResult(true, "spear_huge_penalty", SPEAR_OF_LONGINUS_DMG, false, true);
        }
        return new WeaponActionResult(false, "unknown_weapon", 0.0, false, false);
    }

    /**
     * Advances internal battery, 2-minute A.T. Field barrier, 15s cooldown & Longinus recoil timers by 1 second.
     */
    public static String tickBatterySecond(PlayerPilotData pilot) {
        if (pilot.atFieldActive) {
            pilot.atFieldRemainingSec = Math.max(0, pilot.atFieldRemainingSec - 1);
            if (pilot.atFieldRemainingSec <= 0) {
                pilot.atFieldActive = false;
                pilot.atFieldCooldownSec = AT_FIELD_COOLDOWN_SEC;
            }
        } else if (pilot.atFieldCooldownSec > 0) {
            pilot.atFieldCooldownSec = Math.max(0, pilot.atFieldCooldownSec - 1);
        }
        if (pilot.longinusCooldownSec > 0) {
            pilot.longinusCooldownSec = Math.max(0, pilot.longinusCooldownSec - 1);
        }
        if (pilot.pilotingEvaId == null || pilot.umbilicalConnected) return "UMBILICAL";
        if (pilot.batterySecondsLeft > 0) {
            pilot.batterySecondsLeft--;
            return "INTERNAL_T" + pilot.batteryTier;
        }
        if (pilot.isLilithPilot && "eva_unit_01".equals(pilot.pilotingEvaId)) {
            if (pilot.batteryTier == 1) {
                pilot.batteryTier = 2;
                pilot.batterySecondsLeft = 120;
                return "LILITH_TIER2_RESERVE";
            } else if (pilot.batteryTier == 2) {
                pilot.batteryTier = 3;
                pilot.batterySecondsLeft = 45;
                return "LILITH_TIER3_OVERDRIVE";
            } else if (pilot.batteryTier == 3) {
                pilot.batteryTier = 4;
                pilot.batterySecondsLeft = -1;
                return "LILITH_TIER4_UNPOWERED_AUTONOMOUS";
            }
            return "LILITH_TIER4_UNPOWERED_AUTONOMOUS";
        }
        pilot.pilotingEvaId = null;
        return "SHUTDOWN_EJECT";
    }
}
