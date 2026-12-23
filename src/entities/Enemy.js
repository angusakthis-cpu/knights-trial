import { PALETTE } from "../config/constants.js";
import { Collision } from "../engine/Collision.js";

export const ENEMY_STATES = Object.freeze({
    IDLE: "IDLE",
    PATROL: "PATROL",
    CHASE: "CHASE",
    ATTACK: "ATTACK",
    WINDUP: "WINDUP",
    RECOVER: "RECOVER",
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
    CASTLE_DUELIST: {
        name: "Castle Duelist",
        maxHp: 75,
        scoreValue: 100,
        speed: 72,
        damage: 14,
        attackCooldown: 1.8,
        detectRange: 250,
        attackRange: 54,
        bodyColor: "#424b68",
        trimColor: "#e6b84c",
        combatProfile: {
            windup: 0.72,
            active: 0.3,
            recovery: 0.88,
            range: 56,
            attackHeight: 46,
        },
    },
    CASTLE_BRUTE: {
        name: "Castle Brute",
        maxHp: 105,
        scoreValue: 150,
        speed: 48,
        damage: 21,
        attackCooldown: 2.45,
        detectRange: 230,
        attackRange: 72,
        bodyColor: "#493746",
        trimColor: "#d94a56",
        combatProfile: {
            windup: 1.05,
            active: 0.38,
            recovery: 1.2,
            range: 76,
            attackHeight: 58,
        },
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

    getAttackBounds() {
        const profile = this.type.combatProfile;
        if (!profile || this.state !== ENEMY_STATES.ATTACK) return null;

        return {
            x: this.facing === 1 ? this.x + 8 : this.x - profile.range,
            y: this.y - profile.attackHeight - 4,
            width: profile.range,
            height: profile.attackHeight,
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

        if (this.type.combatProfile) {
            this._updateAdvancedCombat(dt, knight, worldWidth);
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

    _updateAdvancedCombat(dt, knight, worldWidth) {
        const profile = this.type.combatProfile;
        if (this.state === ENEMY_STATES.HURT) {
            if (this.stateTimer >= 0.24) {
                this.state = ENEMY_STATES.CHASE;
                this.stateTimer = 0;
            }
            return;
        }

        const dx = knight.x - this.x;
        const distance = Math.abs(dx);
        if (this.state === ENEMY_STATES.WINDUP) {
            if (this.stateTimer >= profile.windup) {
                this.state = ENEMY_STATES.ATTACK;
                this.stateTimer = 0;
                this.hasDealtDamage = false;
            }
            return;
        }

        if (this.state === ENEMY_STATES.ATTACK) {
            if (!this.hasDealtDamage && this.stateTimer >= profile.active * 0.35) {
                this.hasDealtDamage = true;
                const attackBounds = this.getAttackBounds();
                if (attackBounds && Collision.intersects(attackBounds, knight.getBounds())) {
                    knight.triggerDamage(this.damage);
                }
            }
            if (this.stateTimer >= profile.active) {
                this.state = ENEMY_STATES.RECOVER;
                this.stateTimer = 0;
            }
            return;
        }

        if (this.state === ENEMY_STATES.RECOVER) {
            if (this.stateTimer >= profile.recovery) {
                this.state = ENEMY_STATES.CHASE;
                this.stateTimer = 0;
            }
            return;
        }

        if (distance <= profile.range && this.attackCooldownTimer <= 0) {
            this.facing = dx >= 0 ? 1 : -1;
            this.state = ENEMY_STATES.WINDUP;
            this.stateTimer = 0;
            this.attackCooldownTimer = this.attackCooldown;
            return;
        }

        if (distance <= this.detectRange) {
            this.state = ENEMY_STATES.CHASE;
            this.facing = dx >= 0 ? 1 : -1;
            if (distance > profile.range * 0.72) {
                this.x += this.facing * this.speed * dt;
            }
        } else {
            this.state = ENEMY_STATES.PATROL;
            this.x += this.facing * (this.speed * 0.55) * dt;
            if (this.x <= this.patrolMinX || this.x >= this.patrolMaxX) {
                this.x = Math.min(Math.max(this.x, this.patrolMinX), this.patrolMaxX);
                this.facing *= -1;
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

        const isMoving = this.state === ENEMY_STATES.PATROL || this.state === ENEMY_STATES.CHASE;
        const gaitSpeed = this.state === ENEMY_STATES.CHASE ? 12 : 8;
        const gait = isMoving ? Math.sin(this.animTime * gaitSpeed) : 0;
        const bob = isMoving
            ? Math.abs(gait) * -3
            : Math.sin(this.animTime * 2.2) * 1.2;
        const attackProgress = this.state === ENEMY_STATES.ATTACK
            ? Math.min(1, this.stateTimer / (this.type.combatProfile?.active || this.attackDuration))
            : 0;
        const bodyTilt = this.state === ENEMY_STATES.WINDUP
            ? -0.12
            : this.state === ENEMY_STATES.ATTACK
                ? 0.1 * Math.sin(attackProgress * Math.PI)
                : this.state === ENEMY_STATES.RECOVER
                    ? -0.06
                    : this.state === ENEMY_STATES.HURT
                        ? 0.12 * Math.sin(this.stateTimer * 28)
                        : 0;
        ctx.translate(0, bob);
        ctx.rotate(bodyTilt);

        // Armor & body
        ctx.fillStyle = this.hitFlash > 0
            ? "#ffffff"
            : this.state === ENEMY_STATES.HURT
                ? "#d97b83"
                : this.type.bodyColor;
        ctx.fillRect(-12, -44, 24, 26);
        ctx.fillRect(-9, -60, 18, 16); // Helmet

        // Legs
        const stride = isMoving ? gait * 5 : 0;
        const brace = this.state === ENEMY_STATES.WINDUP || this.state === ENEMY_STATES.RECOVER ? 2 : 0;
        ctx.fillRect(-8, -18 + Math.max(0, stride) + brace, 6, 18);
        ctx.fillRect(2, -18 + Math.max(0, -stride) + brace, 6, 18);

        // Trim & glowing eyes
        ctx.fillStyle = this.type.trimColor;
        ctx.fillRect(-12, -26, 24, 4);
        ctx.fillRect(1, -55, 6, 3);

        // Weapon
        ctx.save();
        ctx.translate(10, -34);
        const swing = this.state === ENEMY_STATES.WINDUP
            ? -1.05
            : this.state === ENEMY_STATES.ATTACK
                ? -1.55 + attackProgress * 2.7
                : this.state === ENEMY_STATES.RECOVER
                    ? 0.45
                    : -0.2 + (isMoving ? Math.sin(this.animTime * gaitSpeed) * 0.08 : 0);
        ctx.rotate(swing);
        ctx.fillStyle = "#cfd6ea";
        ctx.fillRect(-2, -28, 4, 28);
        if (this.state === ENEMY_STATES.ATTACK) {
            ctx.strokeStyle = `rgba(230, 193, 92, ${(Math.sin(attackProgress * Math.PI) * 0.72).toFixed(2)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 31, -Math.PI * 0.7, -Math.PI * 0.08);
            ctx.stroke();
        }
        ctx.restore();

        ctx.restore();

        if (this.isAlive && this.type.combatProfile) {
            const profile = this.type.combatProfile;
            if (this.state === ENEMY_STATES.WINDUP) {
                const pulse = 0.55 + 0.35 * Math.sin(this.stateTimer * 18);
                ctx.fillStyle = `rgba(217, 74, 86, ${pulse.toFixed(2)})`;
                const attackX = this.facing === 1 ? this.x + 10 : this.x - profile.range - 10;
                ctx.fillRect(attackX, this.y - 8, profile.range, 5);
                ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
                ctx.font = "bold 12px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.fillText("!", this.x, this.y - 78);
            } else if (this.state === ENEMY_STATES.RECOVER) {
                ctx.fillStyle = PALETTE.TEXT_MUTED;
                ctx.font = "bold 10px system-ui, sans-serif";
                ctx.textAlign = "center";
                ctx.fillText("RECOVER", this.x, this.y - 78);
            }
        }

        // Castle enemies keep a visible health bar so damage is easy to read.
        if (this.isAlive && (this.hp < this.maxHp || this.type.combatProfile)) {
            const barW = this.type.combatProfile ? 42 : 32;
            const ratio = this.hp / this.maxHp;
            ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
            ctx.fillRect(this.x - barW / 2, this.y - 73, barW, 6);
            ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
            ctx.fillRect(this.x - barW / 2, this.y - 73, barW * ratio, 6);
        }
    }
}
