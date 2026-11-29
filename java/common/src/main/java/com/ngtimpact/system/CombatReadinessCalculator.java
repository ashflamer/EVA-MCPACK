package com.ngtimpact.system;

import com.ngtimpact.data.PlayerPilotData;
import com.ngtimpact.data.WorldStateData;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Deterministic 13-Factor Combat Readiness & Win Probability Calculator (5% - 95%).
 * Matches Bedrock tacticalAdvisor.js 1:1 for identical gameplay behavior on Java Fabric & NeoForge.
 */
public final class CombatReadinessCalculator {
    public record Factor(String key, int delta, String detail) {}
    public record Estimate(int winProbability, String grade, int avgEvaIntegrity, List<Factor> factors) {}

    private CombatReadinessCalculator() {}

    public static Estimate compute(
        WorldStateData ws,
        PlayerPilotData pilot,
        String evaId,
        String angelId,
        double angelHpRatio,
        int teamCount,
        String positioning,
        boolean flankingActive
    ) {
        WorldStateData.EvaSubsystemCondition c = ws.getEvaCondition(evaId);
        double avg = c.averageIntegrity();
        double score = 50.0;
        List<Factor> factors = new ArrayList<>();

        int condDelta = clamp((int) Math.round(((avg - 70.0) / 30.0) * 12.0), -24, 12);
        score += condDelta;
        factors.add(new Factor("eva_condition", condDelta, "EVA avg integrity " + Math.round(avg) + "%"));

        Set<String> rec = switch (angelId) {
            case "ramiel" -> Set.of("positron_rifle", "at_field_blade");
            case "matarael" -> Set.of("pallet_rifle", "positron_rifle");
            case "mp_eva_s2_assault" -> Set.of("spear_of_longinus", "at_field_blade", "progressive_knife");
            default -> Set.of("progressive_knife", "at_field_blade");
        };
        int weaponDelta = rec.contains(pilot.equippedWeapon) ? 10 : ("spear_of_longinus".equals(pilot.equippedWeapon) ? 12 : -6);
        if (c.weapons < 60) weaponDelta -= 4;
        score += weaponDelta;
        factors.add(new Factor("weapon_effectiveness", weaponDelta, "Equipped " + pilot.equippedWeapon));

        int energyDelta = clamp((pilot.umbilicalConnected ? 5 : -6) + (int) Math.round(((c.energy - 70.0) / 30.0) * 4.0), -10, 6);
        score += energyDelta;
        factors.add(new Factor("available_energy", energyDelta, "Energy bus " + c.energy + "%"));

        int syncDelta = clamp((int) Math.round((pilot.syncRate - 50.0) / 6.0), -10, 10);
        score += syncDelta;
        factors.add(new Factor("synchronization", syncDelta, "Sync Rate " + pilot.syncRate + "%"));

        int teamDelta = teamCount >= 3 ? 10 : (teamCount == 2 ? 5 : 0);
        score += teamDelta;
        factors.add(new Factor("team_composition", teamDelta, teamCount + " pilot(s)"));

        int pilotDelta = pilot.traumaTier >= 4 ? -8 : (pilot.traumaTier >= 2 ? -4 : 2);
        score += pilotDelta;
        factors.add(new Factor("pilot_condition", pilotDelta, "Trauma " + pilot.traumaTier + "/5"));

        int posDelta = switch (positioning) {
            case "elevated" -> 6;
            case "optimal" -> 5;
            case "exposed" -> -6;
            case "underwater" -> -5;
            default -> 0;
        };
        score += posDelta;
        factors.add(new Factor("positioning", posDelta, "Position: " + positioning));

        int mobDelta = clamp((int) Math.round(((c.legs - 65.0) / 35.0) * 6.0), -8, 5);
        score += mobDelta;
        factors.add(new Factor("mobility_dodge", mobDelta, "Leg mobility " + c.legs + "%"));

        int flankDelta = flankingActive ? 6 : -2;
        score += flankDelta;
        factors.add(new Factor("flanking_coordination", flankDelta, flankingActive ? "Flanking active" : "Frontal"));

        int hpBonus = (int) Math.round((1.0 - Math.max(0.05, Math.min(1.0, angelHpRatio))) * 16.0);
        score += hpBonus;
        factors.add(new Factor("target_health", hpBonus, "Target HP " + Math.round(angelHpRatio * 100) + "%"));

        int envDelta = (ws.blackoutRemainingSeconds > 0 ? -7 : 0) + (ws.atProjectorsPowered >= 1 ? 4 : 0) + (ws.cityIntegrity < 40 ? -3 : 0);
        score += envDelta;
        factors.add(new Factor("battlefield_conditions", envDelta, "Blackout/Projectors/City"));

        int stratDelta = switch (pilot.chosenStrategy == null ? "balanced" : pilot.chosenStrategy) {
            case "flank" -> 5;
            case "defensive" -> avg < 65 ? 5 : 2;
            case "aggressive" -> avg < 65 ? -4 : 3;
            default -> 2;
        };
        score += stratDelta;
        factors.add(new Factor("chosen_strategy", stratDelta, "Strategy: " + pilot.chosenStrategy));

        int winProb = clamp((int) Math.round(score), 5, 95);
        String grade = winProb >= 80 ? "S" : winProb >= 68 ? "A" : winProb >= 55 ? "B" : winProb >= 40 ? "C" : winProb >= 25 ? "D" : "F";
        return new Estimate(winProb, grade, (int) Math.round(avg), factors);
    }

    private static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }
}
