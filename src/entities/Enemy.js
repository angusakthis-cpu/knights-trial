import { PALETTE } from "../config/constants.js";
import { Collision } from "../engine/Collision.js";

export const ENEMY_STATES = Object.freeze({
    IDLE: "IDLE",
    PATROL: "PATROL",
    CHASE: "CHASE",
    ATTACK: "ATTACK",
    HURT: "HURT",
    DEFEATED: "DEFEATED",
});

export const ENEMY_TYPES = Object.freeze({
    GUARD: {
        name: "Basic Guard",
        maxHp: 60,
        speed: 85,
        damage: 12,
        attackCooldown: 1.1,
        detectRange: 210,
        attackRange: 44,
        bodyColor: "#5c647d",
        trimColor: PALETTE.ACCENT_CRIMSON,
    },
    ARMORED_KNIGHT: {
        name: "Armored Knight",
        maxHp: 120,
        speed: 55,
        damage: 18,
        attackCooldown: 1.4,
        detectRange: 190,
        attackRange: 48,
        bodyColor: "#3f465c",
        trimColor: PALETTE.ACCENT_GOLD,
    },
    DARK_WARRIOR: {
        name: "Dark Warrior",
        maxHp: 80,
        speed: 135,
        damage: 22,
        attackCooldown: 0.85,
        detectRange: 250,
        attackRange: 46,
        bodyColor: "#231d30",
        trimColor: "#c0395b",
    },
});

/**
 * Medieval fantasy enemy with patrol, chase, attack, hurt, and defeat states.
 */
export class Enemy {
    constructor(x, y, type = ENEMY_TYPES.GUARD, patrolSpan = 120) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.maxHp = type.maxHp;
        this.hp = type.maxHp;
        this.speed = type.speed;
        this.damage = type.damage;
        this.attackCooldown = type.attackCooldown;
        this.detectRange = type.detectRange;
        this.attackRange = type.attackRange;

        this.patrolMinX = Math.max(40, x - patrolSpan);
        this.patrolMaxX = Math.min(920, x + patrolSpan);
        this.facing = -1;
        this.state = ENEMY_STATES.PATROL;
        this.animTime = 0;
        this.stateTimer = 0;
        this.attackCooldownTimer = 0;
        this.attackDuration = 0.42;
        this.hasDealtDamage = false;
        this.hitFlash = 0;
        this.defeatDuration = 0.6;
        this.readyForRemoval = false;
    }

    get isAlive() {
        return this.state !== ENEMY_STATES.DEFEATED;
    }

    getBounds() {
        return {
            x: this.x - 14,
            y: this.y - 60,
            width: 28,
            height: 60,
        };
    }

    takeDamage(amount) {
        if (!this.isAlive) return false;
        this.hp = Math.max(0, this.hp - amount);
        this.hitFlash = 0.18;

        if (this.hp === 0) {
            this.state = ENEMY_STATES.DEFEATED;
            this.stateTimer = 0;
        } else if (this.state !== ENEMY_STATES.ATTACK) {
            this.state = ENEMY_STATES.HURT;
            this.stateTimer = 0;
        }
        return true;
    }

    update(dt, knight, worldWidth) {
        this.animTime += dt;
        this.stateTimer += dt;
        if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
        if (this.attackCooldownTimer > 0) this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);

        if (this.state === ENEMY_STATES.DEFEATED) {
            if (this.stateTimer >= this.defeatDuration) {
                this.readyForRemoval = true;
            }
            return;
        }

        if (this.state === ENEMY_STATES.HURT) {
            if (this.stateTimer >= 0.22) {
                this.state = ENEMY_STATES.CHASE;
                this.stateTimer = 0;
            }
            return;
        }

        const dx = knight.x - this.x;
        const dist = Math.abs(dx);

        if (this.state === ENEMY_STATES.ATTACK) {
            const progress = this.stateTimer / this.attackDuration;
            if (!this.hasDealtDamage && progress >= 0.45 && dist <= this.attackRange + 12) {
                this.hasDealtDamage = true;
                knight.triggerDamage(this.damage);
            }
            if (this.stateTimer >= this.attackDuration) {
                this.state = ENEMY_STATES.CHASE;
                this.stateTimer = 0;
            }
            return;
        }

        // AI transitions
        if (dist <= this.attackRange && this.attackCooldownTimer <= 0) {
            this.facing = dx >= 0 ? 1 : -1;
            this.state = ENEMY_STATES.ATTACK;
            this.stateTimer = 0;
            this.hasDealtDamage = false;
            this.attackCooldownTimer = this.attackCooldown;
            return;
        }

        if (dist <= this.detectRange) {
            this.state = ENEMY_STATES.CHASE;
            this.facing = dx >= 0 ? 1 : -1;
            if (dist > this.attackRange * 0.75) {
                this.x += this.facing * this.speed * dt;
            }
        } else if (this.state === ENEMY_STATES.IDLE) {
            if (this.stateTimer >= 0.8) {
                this.state = ENEMY_STATES.PATROL;
                this.stateTimer = 0;
                this.facing *= -1;
            }
        } else {
            this.state = ENEMY_STATES.PATROL;
            this.x += this.facing * (this.speed * 0.65) * dt;
            if (this.x <= this.patrolMinX) {
                this.x = this.patrolMinX;
                this.state = ENEMY_STATES.IDLE;
                this.stateTimer = 0;
            } else if (this.x >= this.patrolMaxX) {
                this.x = this.patrolMaxX;
                this.state = ENEMY_STATES.IDLE;
                this.stateTimer = 0;
            }
        }

        this.x = Math.min(Math.max(this.x, 40), worldWidth - 40);
    }

    render(ctx) {
        ctx.save();
        ctx.translate(Math.round(this.x), Math.round(this.y));

        if (this.state === ENEMY_STATES.DEFEATED) {
            const fade = Math.max(0, 1 - this.stateTimer / this.defeatDuration);
            ctx.globalAlpha = fade;
            ctx.rotate(this.facing * 1.2 * (1 - fade));
        }

        ctx.scale(this.facing, 1);

        const bob = this.state === ENEMY_STATES.PATROL || this.state === ENEMY_STATES.CHASE
            ? Math.abs(Math.sin(this.animTime * 8)) * -3
            : Math.sin(this.animTime * 2.5) * 1;
        ctx.translate(0, bob);

        // Armor & body
        ctx.fillStyle = this.hitFlash > 0 ? "#ffffff" : this.type.bodyColor;
        ctx.fillRect(-12, -44, 24, 26);
        ctx.fillRect(-9, -60, 18, 16); // Helmet

        // Legs
        ctx.fillRect(-8, -18, 6, 18);
        ctx.fillRect(2, -18, 6, 18);

        // Trim & glowing eyes
        ctx.fillStyle = this.type.trimColor;
        ctx.fillRect(-12, -26, 24, 4);
        ctx.fillRect(1, -55, 6, 3);

        // Weapon
        ctx.save();
        ctx.translate(10, -34);
        const swing = this.state === ENEMY_STATES.ATTACK
            ? -1.4 + (this.stateTimer / this.attackDuration) * 2.5
            : -0.2;
        ctx.rotate(swing);
        ctx.fillStyle = "#cfd6ea";
        ctx.fillRect(-2, -28, 4, 28);
        ctx.restore();

        ctx.restore();

        // Compact HP bar above living enemy
        if (this.isAlive && this.hp < this.maxHp) {
            const barW = 32;
            const ratio = this.hp / this.maxHp;
            ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
            ctx.fillRect(this.x - barW / 2, this.y - 72, barW, 5);
            ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
            ctx.fillRect(this.x - barW / 2, this.y - 72, barW * ratio, 5);
        }
    }
}
