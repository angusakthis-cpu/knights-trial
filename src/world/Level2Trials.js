import { PALETTE } from "../config/constants.js";
import { Collision } from "../engine/Collision.js";
import { DrawUtils } from "../engine/DrawUtils.js";
import { Enemy, ENEMY_TYPES } from "../entities/Enemy.js";

/**
 * Coordinates Level 2's connected combat encounters, switches, plates, and doors.
 */
export class Level2Trials {
    constructor() {
        this.reset();
    }

    reset() {
        this.time = 0;
        this.switchA = { x: 145, y: 394, width: 22, height: 36, activated: false, progress: 0 };
        this.plateA = { x: 455, y: 422, width: 58, height: 8, activated: false, progress: 0 };
        this.switchB = { x: 600, y: 394, width: 22, height: 36, activated: false, progress: 0 };
        this.plateB = { x: 770, y: 422, width: 58, height: 8, activated: false, progress: 0 };
        this.gateA = { x: 370, y: 300, width: 24, height: 130, openProgress: 0 };
        this.gateB = { x: 845, y: 300, width: 24, height: 130, openProgress: 0 };
        this.exit = { x: 900, y: 390, width: 34, height: 40 };
        this.waveOneCleared = false;
        this.waveTwoCleared = false;
        this.activeWave = 1;
        this.completed = false;
        this.message = "Activate Switch A, then defeat the first castle guard.";
    }

    createWave(wave) {
        if (wave === 1) {
            this.activeWave = 1;
            return [new Enemy(300, 430, ENEMY_TYPES.CASTLE_DUELIST, 58)];
        }
        if (wave === 2 && this.switchB.activated && !this.waveTwoCleared) {
            this.activeWave = 2;
            return [
                new Enemy(700, 430, ENEMY_TYPES.CASTLE_DUELIST, 42),
                new Enemy(770, 430, ENEMY_TYPES.CASTLE_BRUTE, 38),
            ];
        }
        return [];
    }

    getSolids() {
        const solids = [];
        if (this.gateA.openProgress < 0.92) solids.push(this.gateA);
        if (this.gateB.openProgress < 0.92) solids.push(this.gateB);
        return solids;
    }

    markWaveCleared() {
        if (this.activeWave === 1 && !this.waveOneCleared) {
            this.waveOneCleared = true;
            this.activeWave = 0;
            this.message = this.switchA.activated
                ? "First seal broken! Cross the open gate and stand on Plate A."
                : "First guard defeated. Activate Switch A to release the first gate.";
        } else if (this.activeWave === 2 && !this.waveTwoCleared) {
            this.waveTwoCleared = true;
            this.activeWave = 0;
            this.message = "Keep guards defeated! Stand on Plate B to unseal the exit.";
        }
    }

    update(dt, knight) {
        this.time += dt;
        const bounds = knight.getBounds();

        if (
            !this.plateA.activated &&
            this.switchA.activated &&
            this.waveOneCleared &&
            this.gateA.openProgress >= 0.92 &&
            Collision.intersects(bounds, this.plateA)
        ) {
            this.plateA.activated = true;
            this.message = "Plate A engaged! Activate Switch B to summon the keep guards.";
        }

        if (
            !this.plateB.activated &&
            this.switchB.activated &&
            this.waveTwoCleared &&
            Collision.intersects(bounds, this.plateB)
        ) {
            this.plateB.activated = true;
            this.message = "Plate B engaged! The final castle door is opening.";
        }

        for (const sw of [this.switchA, this.switchB]) {
            sw.progress = this._stepDoor(sw.progress, sw.activated, dt * 3);
        }
        for (const plate of [this.plateA, this.plateB]) {
            plate.progress = this._stepDoor(plate.progress, plate.activated, dt * 3);
        }

        const gateAOpen = this.switchA.activated && this.waveOneCleared;
        const gateBOpen = this.switchB.activated && this.waveTwoCleared && this.plateB.activated;
        if (gateAOpen && this.gateA.openProgress < 0.92) {
            this.message = "First castle door unlocked!";
        }
        if (gateBOpen && this.gateB.openProgress < 0.92) {
            this.message = "Final castle door unlocked! Reach the exit and press E.";
        }
        this.gateA.openProgress = this._stepDoor(this.gateA.openProgress, gateAOpen, dt);
        this.gateB.openProgress = this._stepDoor(this.gateB.openProgress, gateBOpen, dt);
    }

    handleInteract(knight) {
        if (this.completed) return { completed: false };
        const bounds = knight.getBounds();

        if (this._isNear(bounds, this.switchA)) {
            if (this.switchA.activated) {
                this.message = "Switch A is already active. Clear the first guard.";
            } else {
                this.switchA.activated = true;
                this.message = this.waveOneCleared
                    ? "Switch A active! The first castle door is releasing."
                    : "Switch A active! Defeat the duelist to release the first door.";
            }
            return { completed: false };
        }

        if (this._isNear(bounds, this.switchB)) {
            if (this.switchB.activated) {
                this.message = this.waveTwoCleared
                    ? "Switch B is active. Stand on Plate B to unseal the exit."
                    : "Switch B is active. Defeat the keep guards.";
                return { completed: false };
            }
            if (!this.switchA.activated || !this.waveOneCleared || !this.plateA.activated) {
                this.message = "Switch B is sealed. Activate Switch A, defeat the duelist, and stand on Plate A first.";
                return { completed: false };
            }

            this.switchB.activated = true;
            this.message = "Switch B active! Two keep guards are approaching.";
            return { completed: false, spawnWave: 2 };
        }

        if (this._isNear(bounds, this.exit)) {
            if (!this._allObjectivesComplete()) {
                this.message = this._getRemainingObjectiveMessage();
                return { completed: false };
            }

            this.completed = true;
            this.message = "Castle trial complete!";
            knight.triggerVictory();
            return { completed: true };
        }

        this.message = "Move close to a rune switch or the final door to interact.";
        return { completed: false };
    }

    getCompletedCount() {
        return [
            this.switchA.activated,
            this.waveOneCleared,
            this.plateA.activated,
            this.switchB.activated,
            this.waveTwoCleared,
            this.plateB.activated,
        ].filter(Boolean).length;
    }

    _allObjectivesComplete() {
        return this.getCompletedCount() === 6;
    }

    _getRemainingObjectiveMessage() {
        if (!this.switchA.activated) return "Exit sealed: activate Switch A.";
        if (!this.waveOneCleared) return "Exit sealed: defeat the first castle guard.";
        if (!this.plateA.activated) return "Exit sealed: stand on Plate A beyond the first door.";
        if (!this.switchB.activated) return "Exit sealed: activate Switch B.";
        if (!this.waveTwoCleared) return "Exit sealed: defeat both keep guards.";
        if (!this.plateB.activated) return "Exit sealed: stand on Plate B.";
        return "The final door is still opening. Wait a moment.";
    }

    _stepDoor(current, shouldOpen, dt) {
        return shouldOpen ? Math.min(1, current + 2.4 * dt) : current;
    }

    _isNear(bounds, target) {
        const expanded = {
            x: target.x - 18,
            y: target.y - 12,
            width: target.width + 36,
            height: target.height + 24,
        };
        return Collision.intersects(bounds, expanded);
    }

    render(ctx, knight) {
        this._renderSwitch(ctx, this.switchA, "A");
        this._renderSwitch(ctx, this.switchB, "B");
        this._renderPlate(ctx, this.plateA, "I");
        this._renderPlate(ctx, this.plateB, "II");
        this._renderDoor(ctx, this.gateA, "I");
        this._renderDoor(ctx, this.gateB, "II");
        this._renderExit(ctx);

        const bounds = knight.getBounds();
        for (const target of [this.switchA, this.switchB, this.exit]) {
            if (target !== this.exit && target.activated) continue;
            if (this._isNear(bounds, target)) {
                const promptX = target.x + target.width / 2;
                const promptY = target.y - 14 + Math.sin(this.time * 5) * 2;
                ctx.fillStyle = "rgba(9, 10, 15, 0.82)";
                ctx.fillRect(promptX - 14, promptY - 14, 28, 18);
                DrawUtils.drawText(ctx, "[E]", promptX, promptY, {
                    color: PALETTE.ACCENT_GOLD,
                    font: "bold 13px system-ui, sans-serif",
                    align: "center",
                });
                break;
            }
        }

    }

    _renderSwitch(ctx, sw, label) {
        const progress = sw.progress ?? Number(sw.activated);
        ctx.save();
        if (progress > 0.05) {
            ctx.shadowColor = "#4ade80";
            ctx.shadowBlur = 4 + Math.sin(this.time * 6) * 2;
        }
        ctx.fillStyle = "#2b2f44";
        ctx.fillRect(sw.x, sw.y + 16, sw.width, 20);
        ctx.fillStyle = progress > 0.5 ? "#4ade80" : PALETTE.ACCENT_CRIMSON;
        ctx.fillRect(sw.x + 4 + progress * 8, sw.y + (1 - progress) * 3, 6, 18);
        DrawUtils.drawText(ctx, label, sw.x + sw.width / 2, sw.y + 31, {
            color: PALETTE.TEXT_PRIMARY,
            font: "bold 11px system-ui, sans-serif",
            align: "center",
        });
        ctx.restore();
    }

    _renderPlate(ctx, plate, label) {
        const progress = plate.progress ?? Number(plate.activated);
        ctx.save();
        if (progress > 0.05) {
            ctx.shadowColor = "#4ade80";
            ctx.shadowBlur = 5 + Math.sin(this.time * 7) * 2;
        }
        ctx.fillStyle = progress > 0.05 ? "rgba(74, 222, 128, 0.35)" : "rgba(230, 184, 76, 0.2)";
        ctx.fillRect(plate.x - 4, plate.y - 5 + progress * 2, plate.width + 8, plate.height + 10);
        ctx.fillStyle = progress > 0.05 ? "#4ade80" : PALETTE.ACCENT_GOLD;
        ctx.fillRect(plate.x, plate.y + progress * 2, plate.width, plate.height);
        DrawUtils.drawText(ctx, label, plate.x + plate.width / 2, plate.y - 8, {
            color: progress > 0.5 ? "#4ade80" : PALETTE.TEXT_PRIMARY,
            font: "bold 10px system-ui, sans-serif",
            align: "center",
        });
        ctx.restore();
    }

    _renderDoor(ctx, door, label) {
        const isOpen = door.openProgress >= 0.92;
        const eased = door.openProgress * door.openProgress * (3 - 2 * door.openProgress);
        const offset = eased * (door.height - 8);
        ctx.save();
        if (isOpen) {
            ctx.shadowColor = "#4ade80";
            ctx.shadowBlur = 8;
        }
        DrawUtils.drawRect(
            ctx,
            door.x,
            door.y - offset,
            door.width,
            door.height,
            isOpen ? "#2e5a44" : "#4a252c",
            isOpen ? "#4ade80" : PALETTE.ACCENT_CRIMSON,
            2
        );
        ctx.restore();
        DrawUtils.drawText(ctx, isOpen ? "OPEN" : `LOCK ${label}`, door.x + door.width / 2, door.y - 8, {
            color: isOpen ? "#4ade80" : PALETTE.ACCENT_CRIMSON,
            font: "bold 10px system-ui, sans-serif",
            align: "center",
        });
    }

    _renderExit(ctx) {
        const ready = this._allObjectivesComplete() && this.gateB.openProgress >= 0.92;
        ctx.save();
        if (ready) {
            ctx.shadowColor = "#4ade80";
            ctx.shadowBlur = 8 + Math.sin(this.time * 5) * 3;
        }
        DrawUtils.drawRect(
            ctx,
            this.exit.x,
            this.exit.y,
            this.exit.width,
            this.exit.height,
            ready ? "#24523d" : "#37232f",
            ready ? "#4ade80" : PALETTE.ACCENT_CRIMSON,
            2
        );
        ctx.restore();
        DrawUtils.drawText(ctx, "EXIT", this.exit.x + this.exit.width / 2, this.exit.y + 24, {
            color: ready ? "#4ade80" : PALETTE.TEXT_PRIMARY,
            font: "bold 10px system-ui, sans-serif",
            align: "center",
        });
    }
}
