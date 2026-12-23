import { PALETTE } from "../config/constants.js";
import { Collision } from "../engine/Collision.js";

export const KNIGHT_STATES = Object.freeze({
    IDLE: "IDLE",
    WALK: "WALK",
    RUN: "RUN",
    ATTACK: "ATTACK",
    SHIELD: "SHIELD",
    JUMP: "JUMP",
    LAND: "LAND",
    DAMAGE: "DAMAGE",
    VICTORY: "VICTORY",
});

/**
 * Medieval armored knight player character with procedural 2D skeletal animations.
 */
export class Knight {
    constructor(x = 480, y = 430) {
        this.x = x;
        this.y = y;
        this.groundY = y;
        this.vx = 0;
        this.vy = 0;
        this.facing = 1; // 1 = right, -1 = left
        this.isGrounded = true;

        this.walkSpeed = 180;
        this.runSpeed = 290;
        this.acceleration = 1400;
        this.deceleration = 1600;
        this.gravity = 1500;
        this.jumpVelocity = -540;

        this.state = KNIGHT_STATES.IDLE;
        this.animTime = 0;
        this.stateTimer = 0;
        this.attackDuration = 0.36;
        this.attackCooldown = 0.45;
        this.attackCooldownTimer = 0;
        this.hasHitThisSwing = false;
        this.damageDuration = 0.32;
        this.landingDuration = 0.18;
        this.invulnTimer = 0;

        this.maxHp = 100;
        this.hp = this.maxHp;
        this.isBlocking = false;
        this.swingParticles = [];
        this.onCombatEvent = null;
    }

    /**
     * Return the knight's axis-aligned bounding box.
     */
    getBounds() {
        return {
            x: this.x - 14,
            y: this.y - 66,
            width: 28,
            height: 66,
        };
    }

    /**
     * Smoothly transition between animation states.
     * @param {string} nextState
     */
    setState(nextState) {
        if (this.state === nextState) return;
        this.state = nextState;
        this.stateTimer = 0;
    }

    /**
     * Return the sword's active attack hitbox during a swing, or null.
     */
    getAttackBounds() {
        if (this.state !== KNIGHT_STATES.ATTACK) return null;
        const progress = this.stateTimer / this.attackDuration;
        if (progress < 0.2 || progress > 0.85) return null;

        return {
            x: this.facing === 1 ? this.x + 6 : this.x - 44,
            y: this.y - 54,
            width: 38,
            height: 32,
        };
    }

    _emitCombatEvent(type) {
        if (typeof this.onCombatEvent === "function") {
            this.onCombatEvent(type);
        }
    }

    triggerAttack() {
        if (
            this.attackCooldownTimer > 0 ||
            this.state === KNIGHT_STATES.ATTACK ||
            this.state === KNIGHT_STATES.DAMAGE ||
            this.state === KNIGHT_STATES.VICTORY
        ) {
            return false;
        }
        this.attackCooldownTimer = this.attackCooldown;
        this.hasHitThisSwing = false;
        this.isBlocking = false;
        this.setState(KNIGHT_STATES.ATTACK);
        this._spawnSwingParticles();
        this._emitCombatEvent("attack");
        return true;
    }

    _spawnSwingParticles() {
        for (let i = 0; i < 8; i++) {
            this.swingParticles.push({
                x: this.x + this.facing * (18 + i * 3),
                y: this.y - 46 + (i - 4) * 4,
                vx: this.facing * (45 + i * 8),
                vy: -20 + i * 6,
                life: 0.28,
                maxLife: 0.28,
            });
        }
    }

    triggerDamage(amount = 15) {
        if (this.invulnTimer > 0) return false;
        if (this.isBlocking) {
            this.invulnTimer = 0.4;
            this._emitCombatEvent("block");
            return false;
        }
        this.hp = Math.max(0, this.hp - amount);
        this.invulnTimer = 0.8;
        this.setState(KNIGHT_STATES.DAMAGE);
        this._emitCombatEvent("damage");
        return true;
    }

    triggerVictory() {
        this.setState(KNIGHT_STATES.VICTORY);
    }

    /**
     * Update knight movement and animation timers.
     * @param {number} dt
     * @param {Set<string>} keys
     * @param {number} worldWidth
     */
    update(dt, keys, worldWidth, solids = []) {
        this.updateAnimation(dt);
        const wasGrounded = this.isGrounded;

        if (this.state === KNIGHT_STATES.ATTACK && this.stateTimer >= this.attackDuration) {
            this.setState(KNIGHT_STATES.IDLE);
        } else if (this.state === KNIGHT_STATES.DAMAGE && this.stateTimer >= this.damageDuration) {
            this.setState(KNIGHT_STATES.IDLE);
        } else if (this.state === KNIGHT_STATES.VICTORY) {
            return;
        }

        const actionLocked = this.state === KNIGHT_STATES.ATTACK || this.state === KNIGHT_STATES.DAMAGE;
        const moveLeft = !actionLocked && (keys.has("ArrowLeft") || keys.has("KeyA"));
        const moveRight = !actionLocked && (keys.has("ArrowRight") || keys.has("KeyD"));
        const jumpPressed = !actionLocked && (keys.has("ArrowUp") || keys.has("KeyW") || keys.has("Space"));
        const isRunning = keys.has("ShiftLeft") || keys.has("ShiftRight");
        const blockPressed = !actionLocked && keys.has("KeyK");

        if (blockPressed && !this.isBlocking) {
            this._emitCombatEvent("shield");
        }
        this.isBlocking = blockPressed;

        let dir = 0;
        if (!this.isBlocking) {
            if (moveLeft) dir -= 1;
            if (moveRight) dir += 1;
        }

        const maxSpeed = isRunning ? this.runSpeed : this.walkSpeed;
        const targetVx = dir * maxSpeed;

        if (dir !== 0) {
            this.facing = dir;
            const step = this.acceleration * dt;
            if (this.vx < targetVx) {
                this.vx = Math.min(this.vx + step, targetVx);
            } else if (this.vx > targetVx) {
                this.vx = Math.max(this.vx - step, targetVx);
            }
        } else {
            const step = this.deceleration * dt;
            if (this.vx > 0) {
                this.vx = Math.max(0, this.vx - step);
            } else if (this.vx < 0) {
                this.vx = Math.min(0, this.vx + step);
            }
        }

        if (jumpPressed && this.isGrounded) {
            this.vy = this.jumpVelocity;
            this.isGrounded = false;
            this.setState(KNIGHT_STATES.JUMP);
        }

        this.x += this.vx * dt;
        if (this.x < 40) {
            this.x = 40;
            this.vx = 0;
        } else if (this.x > worldWidth - 40) {
            this.x = worldWidth - 40;
            this.vx = 0;
        }
        for (const solid of solids) {
            Collision.resolveHorizontal(this, solid);
        }

        this.vy += this.gravity * dt;
        this.y += this.vy * dt;
        this.isGrounded = false;

        for (const solid of solids) {
            Collision.resolveVertical(this, solid);
        }

        if (this.y >= this.groundY) {
            this.y = this.groundY;
            this.vy = 0;
            this.isGrounded = true;
        }

        const landed = !wasGrounded && this.isGrounded;
        if (landed && !actionLocked) {
            this.setState(KNIGHT_STATES.LAND);
            this._emitCombatEvent("land");
        }

        if (!actionLocked) {
            if (!this.isGrounded) {
                this.setState(KNIGHT_STATES.JUMP);
            } else if (landed || (this.state === KNIGHT_STATES.LAND && this.stateTimer < this.landingDuration)) {
                // Preserve the short landing pose while movement resumes.
            } else if (this.isBlocking) {
                this.setState(KNIGHT_STATES.SHIELD);
            } else if (Math.abs(this.vx) > 10) {
                this.setState(isRunning ? KNIGHT_STATES.RUN : KNIGHT_STATES.WALK);
            } else {
                this.setState(KNIGHT_STATES.IDLE);
            }
        }
    }

    updateAnimation(dt) {
        this.animTime += dt;
        this.stateTimer += dt;
        if (this.invulnTimer > 0) {
            this.invulnTimer = Math.max(0, this.invulnTimer - dt);
        }
        if (this.attackCooldownTimer > 0) {
            this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
        }

        for (let i = this.swingParticles.length - 1; i >= 0; i--) {
            const p = this.swingParticles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.life <= 0) {
                this.swingParticles.splice(i, 1);
            }
        }
    }

    /**
     * Render the armored knight at its current position and animation frame.
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx) {
        ctx.save();
        ctx.translate(Math.round(this.x), Math.round(this.y));
        ctx.scale(this.facing, 1);

        const pose = this._computePose();

        // Ground shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(0, pose.bodyY);
        ctx.rotate(pose.bodyTilt);

        this._renderCape(ctx, pose);
        this._renderLegs(ctx, pose);
        this._renderTorsoAndArmor(ctx);
        this._renderHelmet(ctx);
        this._renderSword(ctx, pose);
        this._renderShield(ctx, pose);

        if (this.state === KNIGHT_STATES.DAMAGE || this.invulnTimer > 0) {
            const flash = this.state === KNIGHT_STATES.DAMAGE
                ? 0.16 + 0.12 * Math.max(0, Math.sin(this.animTime * 28))
                : 0.1;
            ctx.fillStyle = `rgba(217, 74, 86, ${flash.toFixed(2)})`;
            ctx.fillRect(-20, -68, 40, 68);
        }

        ctx.restore();

        // Render sword swing particles in world space
        for (const p of this.swingParticles) {
            const alpha = Math.max(0, p.life / p.maxLife).toFixed(2);
            ctx.fillStyle = `rgba(124, 242, 255, ${alpha})`;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), 3, 3);
        }
    }

    _computePose() {
        const t = this.animTime;
        const pose = {
            bodyY: 0,
            bodyTilt: 0,
            legSwing: 0,
            frontLegY: 0,
            backLegY: 0,
            capeWave: Math.sin(t * 3) * 3,
            swordAngle: -0.25,
            swordSlashArc: 0,
            shieldX: -12,
            shieldY: -36,
            shieldActive: false,
        };

        switch (this.state) {
            case KNIGHT_STATES.IDLE:
                pose.bodyY = -1 + Math.sin(t * 2.2) * 1.2;
                pose.bodyTilt = Math.sin(t * 1.1) * 0.018;
                pose.capeWave = Math.sin(t * 2.4) * 4;
                break;
            case KNIGHT_STATES.WALK:
                pose.bodyY = Math.abs(Math.sin(t * 7)) * -3;
                pose.legSwing = Math.sin(t * 7) * 7;
                pose.frontLegY = Math.max(0, Math.sin(t * 7)) * -3;
                pose.backLegY = Math.max(0, Math.sin(t * 7 + Math.PI)) * -3;
                pose.swordAngle = -0.25 + Math.sin(t * 7) * 0.12;
                break;
            case KNIGHT_STATES.RUN:
                pose.bodyY = Math.abs(Math.sin(t * 12)) * -4;
                pose.bodyTilt = 0.14;
                pose.legSwing = Math.sin(t * 12) * 11;
                pose.frontLegY = Math.max(0, Math.sin(t * 12)) * -6;
                pose.backLegY = Math.max(0, Math.sin(t * 12 + Math.PI)) * -6;
                pose.capeWave = -8 + Math.sin(t * 12) * 4;
                pose.swordAngle = -0.6;
                break;
            case KNIGHT_STATES.JUMP:
                pose.bodyY = -3;
                pose.bodyTilt = Math.max(-0.1, Math.min(0.1, -this.vy / 900));
                pose.legSwing = -4;
                pose.frontLegY = -5;
                pose.backLegY = -1;
                pose.shieldX = 3;
                pose.shieldY = -41;
                pose.swordAngle = -0.75;
                pose.capeWave = -7 + Math.sin(t * 5) * 2;
                break;
            case KNIGHT_STATES.LAND: {
                const compression = Math.max(0, 1 - this.stateTimer / this.landingDuration);
                pose.bodyY = compression * 4;
                pose.bodyTilt = compression * 0.08;
                pose.legSwing = compression * -3;
                pose.frontLegY = compression * 2;
                pose.backLegY = compression * 2;
                pose.shieldY = -34;
                break;
            }
            case KNIGHT_STATES.ATTACK: {
                const p = Math.max(0, Math.min(this.stateTimer / this.attackDuration, 1));
                pose.bodyTilt = 0.1 * Math.sin(p * Math.PI);
                pose.bodyY = -Math.sin(p * Math.PI) * 1.5;
                pose.swordAngle = -1.75 + p * 2.9;
                pose.swordSlashArc = Math.sin(p * Math.PI) ** 0.7;
                pose.shieldX = -15;
                break;
            }
            case KNIGHT_STATES.SHIELD: {
                const brace = Math.sin(Math.min(this.stateTimer, 0.25) * 11) * 1.2;
                pose.bodyTilt = -0.05;
                pose.shieldX = 8 + brace;
                pose.shieldY = -39;
                pose.swordAngle = -0.1;
                pose.shieldActive = true;
                break;
            }
            case KNIGHT_STATES.DAMAGE:
                pose.bodyTilt = -0.3 * Math.exp(-this.stateTimer * 8);
                pose.bodyY = -2 * Math.exp(-this.stateTimer * 5);
                pose.shieldX = -6;
                pose.capeWave = -5;
                break;
            case KNIGHT_STATES.VICTORY:
                pose.bodyY = Math.sin(t * 4) * 2 - 3;
                pose.bodyTilt = Math.sin(t * 2) * 0.035;
                pose.swordAngle = -1.45 + Math.sin(t * 2) * 0.08;
                pose.shieldX = 3;
                pose.shieldY = -42;
                break;
        }

        return pose;
    }

    _renderCape(ctx, pose) {
        ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
        ctx.beginPath();
        ctx.moveTo(-8, -46);
        ctx.lineTo(-22 + pose.capeWave, -10);
        ctx.lineTo(-6, -12);
        ctx.closePath();
        ctx.fill();
    }

    _renderLegs(ctx, pose) {
        ctx.fillStyle = "#4c5470";
        // Back leg
        ctx.fillRect(-7 - pose.legSwing * 0.6, -20 + pose.backLegY, 7, 20);
        // Front leg
        ctx.fillRect(1 + pose.legSwing * 0.6, -20 + pose.frontLegY, 7, 20);
    }

    _renderTorsoAndArmor(ctx) {
        // Steel breastplate
        ctx.fillStyle = "#6c7596";
        ctx.fillRect(-11, -46, 22, 26);

        // Gold trim & belt
        ctx.fillStyle = PALETTE.ACCENT_GOLD;
        ctx.fillRect(-11, -24, 22, 4);

        // Pauldron
        ctx.fillStyle = "#8a94b8";
        ctx.fillRect(-13, -48, 12, 9);
    }

    _renderHelmet(ctx) {
        // Plume
        ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
        ctx.fillRect(-6, -72, 10, 6);

        // Greathelm
        ctx.fillStyle = "#8a94b8";
        ctx.fillRect(-9, -66, 18, 20);

        // Glowing visor slit
        ctx.fillStyle = "#7cf2ff";
        ctx.fillRect(0, -59, 8, 3);
    }

    _renderSword(ctx, pose) {
        ctx.save();
        ctx.translate(8, -36);
        ctx.rotate(pose.swordAngle);

        // Hilt
        ctx.fillStyle = PALETTE.ACCENT_GOLD;
        ctx.fillRect(-2, -6, 4, 10);
        ctx.fillRect(-5, -6, 10, 3);

        // Blade
        ctx.fillStyle = "#dce3f5";
        ctx.fillRect(-2, -34, 4, 28);

        // Arcane slash trail
        if (pose.swordSlashArc > 0.1) {
            ctx.strokeStyle = `rgba(124, 242, 255, ${(pose.swordSlashArc * 0.75).toFixed(2)})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, 34, -Math.PI * 0.7, -Math.PI * 0.1);
            ctx.stroke();
        }

        ctx.restore();
    }

    _renderShield(ctx, pose) {
        ctx.save();
        ctx.translate(pose.shieldX, pose.shieldY);
        if (pose.shieldActive) {
            ctx.shadowColor = "#7cf2ff";
            ctx.shadowBlur = 9;
        }

        // Kite shield body
        ctx.fillStyle = "#343b54";
        ctx.strokeStyle = PALETTE.ACCENT_GOLD;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-8, -10);
        ctx.lineTo(8, -10);
        ctx.lineTo(8, 4);
        ctx.lineTo(0, 14);
        ctx.lineTo(-8, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = pose.shieldActive ? "#7cf2ff" : PALETTE.ACCENT_GOLD;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4, -1);
        ctx.lineTo(0, 5);
        ctx.lineTo(-4, -1);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }
}
