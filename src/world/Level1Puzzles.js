import { PALETTE } from "../config/constants.js";
import { Collision } from "../engine/Collision.js";
import { DrawUtils } from "../engine/DrawUtils.js";

/**
 * Manages Level 1 Training Grounds interactive puzzles:
 * 1. Stone Switch -> Training Gate
 * 2. Movable Crate + Pressure Plate -> Locked Door
 * 3. Ordered Rune Sequence -> Final Training Exit
 */
export class Level1Puzzles {
    constructor() {
        this.reset();
    }

    reset() {
        this.time = 0;
        this.switch1 = { x: 150, y: 394, width: 22, height: 36, activated: false, progress: 0 };
        this.gate1 = { x: 280, y: 340, width: 20, height: 90, openProgress: 0 };

        this.crate = { x: 360, y: 394, width: 34, height: 36 };
        this.plate = { x: 470, y: 424, width: 46, height: 6, activated: false, progress: 0 };
        this.door2 = { x: 560, y: 340, width: 20, height: 90, openProgress: 0 };

        this.seqA = { x: 640, y: 394, width: 22, height: 36, activated: false, progress: 0 };
        this.seqB = { x: 720, y: 394, width: 22, height: 36, activated: false, progress: 0 };
        this.exitDoor = { x: 840, y: 340, width: 34, height: 90, openProgress: 0 };

        this.completed = false;
        this.hintText = "Press E near switches to activate mechanisms";
    }

    getActiveSolids() {
        const solids = [];
        if (this.gate1.openProgress < 0.85) solids.push(this.gate1);
        if (this.door2.openProgress < 0.85) solids.push(this.door2);
        return solids;
    }

    getCompletedCount() {
        let count = 0;
        if (this.switch1.activated) count++;
        if (this.plate.activated) count++;
        if (this.seqA.activated && this.seqB.activated) count++;
        return count;
    }

    handleInteract(knight, combatCleared = true, onComplete = null) {
        if (this.completed) return;
        const kBox = knight.getBounds();

        // Puzzle 1 switch
        if (!this.switch1.activated && this._isNear(kBox, this.switch1)) {
            this.switch1.activated = true;
            this.hintText = "Training Gate opened! Push the crate onto the glowing plate.";
            return;
        }

        // Puzzle 3 sequence: A then B
        if (this._isNear(kBox, this.seqA) && !this.seqA.activated) {
            this.seqA.activated = true;
            this.hintText = "Rune I lit! Now activate Rune II.";
            return;
        }

        if (this._isNear(kBox, this.seqB) && !this.seqB.activated) {
            if (this.seqA.activated) {
                this.seqB.activated = true;
                this.hintText = combatCleared
                    ? "Final Training Exit unlocked! Press E at the exit."
                    : "Exit unlocked! Defeat the Training Guard before exiting.";
            } else {
                this.hintText = "Wrong order! Activate Rune I before Rune II.";
            }
            return;
        }

        // Final Exit
        if (this.seqA.activated && this.seqB.activated && this._isNear(kBox, this.exitDoor)) {
            if (!this.switch1.activated || !this.plate.activated) {
                this.hintText = "Activate the switch and pressure plate before exiting!";
                return;
            }
            if (!combatCleared) {
                this.hintText = "Defeat the Training Guard before exiting!";
                return;
            }
            this.completed = true;
            this.hintText = "Training Grounds Complete!";
            knight.triggerVictory();
            if (typeof onComplete === "function") {
                onComplete();
            }
        }
    }

    update(dt, knight, worldWidth) {
        this.time += dt;
        // Pushable crate interaction
        const kBox = knight.getBounds();
        if (Collision.intersects(kBox, this.crate)) {
            const pushDir = knight.x < this.crate.x + this.crate.width / 2 ? 1 : -1;
            this.crate.x += pushDir * 110 * dt;
            this.crate.x = Math.min(Math.max(this.crate.x, 310), 520);
        }

        // Pressure plate detection
        this.plate.activated =
            Collision.intersects(this.crate, this.plate) || Collision.intersects(kBox, this.plate);
        this.plate.progress = this._stepDoor(this.plate.progress, this.plate.activated, dt * 3);
        for (const sw of [this.switch1, this.seqA, this.seqB]) {
            sw.progress = this._stepDoor(sw.progress, sw.activated, dt * 3);
        }

        // Animate doors smoothly
        this.gate1.openProgress = this._stepDoor(this.gate1.openProgress, this.switch1.activated, dt);
        this.door2.openProgress = this._stepDoor(this.door2.openProgress, this.plate.activated, dt);
        const exitOpen = this.seqA.activated && this.seqB.activated;
        this.exitDoor.openProgress = this._stepDoor(this.exitDoor.openProgress, exitOpen, dt);
    }

    _stepDoor(current, isOpen, dt) {
        const target = isOpen ? 1 : 0;
        const speed = 2.2 * dt;
        if (current < target) return Math.min(1, current + speed);
        if (current > target) return Math.max(0, current - speed);
        return current;
    }

    _isNear(a, b) {
        const expanded = { x: b.x - 18, y: b.y - 10, width: b.width + 36, height: b.height + 20 };
        return Collision.intersects(a, expanded);
    }

    render(ctx, knight) {
        // Switches
        this._renderSwitch(ctx, this.switch1, "I");
        this._renderSwitch(ctx, this.seqA, "A");
        this._renderSwitch(ctx, this.seqB, "B");

        // Pressure plate
        const plateY = this.plate.y + this.plate.progress * 2;
        ctx.save();
        if (this.plate.progress > 0) {
            ctx.shadowColor = "#4ade80";
            ctx.shadowBlur = 5 + Math.sin(this.time * 7) * 2;
        }
        ctx.fillStyle = this.plate.progress > 0.05 ? "#4ade80" : PALETTE.ACCENT_GOLD;
        ctx.fillRect(this.plate.x, plateY, this.plate.width, this.plate.height);
        ctx.restore();

        // Movable crate
        DrawUtils.drawRect(ctx, this.crate.x, this.crate.y, this.crate.width, this.crate.height, "#4a3b2c", PALETTE.ACCENT_GOLD, 1.5);

        // Doors
        this._renderDoor(ctx, this.gate1, "#3b4259");
        this._renderDoor(ctx, this.door2, "#3b4259");
        this._renderDoor(ctx, this.exitDoor, this.seqA.activated && this.seqB.activated ? "#2e5a44" : "#4a252c");

        // Nearby [E] prompt
        const kBox = knight.getBounds();
        const interactables = [];
        if (!this.switch1.activated) interactables.push(this.switch1);
        if (!this.seqA.activated) interactables.push(this.seqA);
        if (!this.seqB.activated) interactables.push(this.seqB);
        if (this.seqA.activated && this.seqB.activated) interactables.push(this.exitDoor);
        for (const obj of interactables) {
            if (this._isNear(kBox, obj)) {
                const promptX = obj.x + obj.width / 2;
                const promptY = obj.y - 14 + Math.sin(this.time * 5) * 2;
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
        const leverX = sw.x + 4 + progress * 8;
        const leverY = sw.y + (1 - progress) * 3;
        ctx.fillRect(leverX, leverY, 6, 18);
        DrawUtils.drawText(ctx, label, sw.x + sw.width / 2, sw.y + 30, {
            color: PALETTE.TEXT_PRIMARY,
            font: "bold 11px system-ui, sans-serif",
            align: "center",
        });
        ctx.restore();
    }

    _renderDoor(ctx, door, color) {
        const eased = door.openProgress * door.openProgress * (3 - 2 * door.openProgress);
        const offset = eased * (door.height - 10);
        ctx.save();
        if (door.openProgress >= 0.85) {
            ctx.shadowColor = "#4ade80";
            ctx.shadowBlur = 8;
        }
        DrawUtils.drawRect(
            ctx,
            door.x,
            door.y - offset,
            door.width,
            door.height,
            color,
            PALETTE.ACCENT_GOLD,
            1.5
        );
        ctx.restore();
    }
}
