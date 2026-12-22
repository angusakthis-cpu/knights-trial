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
        this.switch1 = { x: 150, y: 394, width: 22, height: 36, activated: false };
        this.gate1 = { x: 280, y: 340, width: 20, height: 90, openProgress: 0 };

        this.crate = { x: 360, y: 394, width: 34, height: 36 };
        this.plate = { x: 470, y: 424, width: 46, height: 6, activated: false };
        this.door2 = { x: 560, y: 340, width: 20, height: 90, openProgress: 0 };

        this.seqA = { x: 640, y: 394, width: 22, height: 36, activated: false };
        this.seqB = { x: 720, y: 394, width: 22, height: 36, activated: false };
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
        ctx.fillStyle = this.plate.activated ? "#4ade80" : PALETTE.ACCENT_GOLD;
        ctx.fillRect(this.plate.x, this.plate.y, this.plate.width, this.plate.height);

        // Movable crate
        DrawUtils.drawRect(ctx, this.crate.x, this.crate.y, this.crate.width, this.crate.height, "#4a3b2c", PALETTE.ACCENT_GOLD, 1.5);

        // Doors
        this._renderDoor(ctx, this.gate1, "#3b4259");
        this._renderDoor(ctx, this.door2, "#3b4259");
        this._renderDoor(ctx, this.exitDoor, this.seqA.activated && this.seqB.activated ? "#2e5a44" : "#4a252c");

        // Nearby [E] prompt
        const kBox = knight.getBounds();
        const interactables = [this.switch1, this.seqA, this.seqB, this.exitDoor];
        for (const obj of interactables) {
            if (this._isNear(kBox, obj)) {
                DrawUtils.drawText(ctx, "[E]", obj.x + obj.width / 2, obj.y - 14, {
                    color: PALETTE.ACCENT_GOLD,
                    font: "bold 13px system-ui, sans-serif",
                    align: "center",
                });
                break;
            }
        }

        // Objective & instruction HUD
        DrawUtils.drawText(ctx, `Puzzles: ${this.getCompletedCount()}/3`, 940, 28, {
            color: PALETTE.ACCENT_GOLD,
            font: "bold 15px system-ui, sans-serif",
            align: "right",
        });
        DrawUtils.drawText(ctx, this.hintText, 480, 56, {
            color: PALETTE.TEXT_PRIMARY,
            font: "14px system-ui, sans-serif",
            align: "center",
        });
    }

    _renderSwitch(ctx, sw, label) {
        ctx.fillStyle = "#2b2f44";
        ctx.fillRect(sw.x, sw.y + 16, sw.width, 20);
        ctx.fillStyle = sw.activated ? "#4ade80" : PALETTE.ACCENT_CRIMSON;
        const leverX = sw.activated ? sw.x + 12 : sw.x + 4;
        ctx.fillRect(leverX, sw.y, 6, 18);
        DrawUtils.drawText(ctx, label, sw.x + sw.width / 2, sw.y + 30, {
            color: PALETTE.TEXT_PRIMARY,
            font: "bold 11px system-ui, sans-serif",
            align: "center",
        });
    }

    _renderDoor(ctx, door, color) {
        const offset = door.openProgress * (door.height - 10);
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
    }
}
