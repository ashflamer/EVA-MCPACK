package com.ngtimpact.entity;

import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.PathfinderMob;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.world.entity.ai.goal.RandomLookAroundGoal;
import net.minecraft.world.entity.ai.goal.WaterAvoidingRandomStrollGoal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;

/**
 * Unified base entity for EVAs, all 10 Angels, NERV NPCs (64x64 player-like beings),
 * SEELE Recon Helicopter, Lilith, Adam's Egg, and Training Drone in Java Edition 26.3.
 * Driven by the shared Bedrock/GeckoLib `.geo.json`, Box-UV `.png`, and `ngtimpact.animation.json`.
 */
public class ThirdImpactMobEntity extends PathfinderMob {
    private final String roleCategory;

    public ThirdImpactMobEntity(EntityType<? extends PathfinderMob> type, Level level, String roleCategory) {
        super(type, level);
        this.roleCategory = roleCategory;
    }

    public String getRoleCategory() {
        return roleCategory;
    }

    @Override
    protected void registerGoals() {
        this.goalSelector.addGoal(0, new FloatGoal(this));
        if ("angel".equals(roleCategory)) {
            this.goalSelector.addGoal(2, new MeleeAttackGoal(this, 1.15D, true));
            this.goalSelector.addGoal(5, new WaterAvoidingRandomStrollGoal(this, 0.85D));
            this.goalSelector.addGoal(7, new LookAtPlayerGoal(this, Player.class, 48.0F));
        } else if ("npc".equals(roleCategory)) {
            this.goalSelector.addGoal(2, new LookAtPlayerGoal(this, Player.class, 12.0F));
            this.goalSelector.addGoal(4, new WaterAvoidingRandomStrollGoal(this, 0.65D));
            this.goalSelector.addGoal(6, new RandomLookAroundGoal(this));
        } else if ("eva".equals(roleCategory)) {
            this.goalSelector.addGoal(4, new LookAtPlayerGoal(this, Player.class, 24.0F));
        }
    }

    public static AttributeSupplier.Builder createAttributesFor(double maxHealth, double moveSpeed, double attackDamage) {
        return PathfinderMob.createMobAttributes()
            .add(Attributes.MAX_HEALTH, maxHealth)
            .add(Attributes.MOVEMENT_SPEED, moveSpeed)
            .add(Attributes.ATTACK_DAMAGE, attackDamage)
            .add(Attributes.KNOCKBACK_RESISTANCE, 0.90D)
            .add(Attributes.FOLLOW_RANGE, 64.0D);
    }
}
