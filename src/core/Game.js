import { GAME_CONFIG, GAME_STATES, LEVELS, PALETTE } from "../config/constants.js";
import { Camera } from "../engine/Camera.js";
import { Collision } from "../engine/Collision.js";
import { DrawUtils } from "../engine/DrawUtils.js";
import { Knight } from "../entities/Knight.js";
import { Environment } from "../world/Environment.js";

/**
 * Centralized game initialization and lifecycle controller.
 */
export class Game {
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
        if (!(canvas instanceof HTMLCanvasElement)) {
            throw new Error("Game requires a valid HTMLCanvasElement.");
        }

        this.canvas = canvas;
        this.ctx = canvas.getContext("2d");
        if (!this.ctx) {
            throw new Error("Failed to acquire 2D rendering context.");
        }

        this.state = GAME_STATES.BOOT;
        this.selectedLevel = LEVELS[0];
        this.onStateChange = null;
        this.camera = new Camera(GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);
        this.environment = new Environment();
        this.knight = new Knight(GAME_CONFIG.WIDTH / 2, 430);
        this.debugCollisions = false;

        this.solids = [
            { x: 240, y: 360, width: 120, height: 20, type: "platform" },
            { x: 600, y: 315, width: 130, height: 20, type: "moving", baseX: 600, range: 60, speed: 1.4 },
            { x: 740, y: 352, width: 28, height: 78, type: "wall" },
        ];
        this.enemy = { x: 380, y: 392, width: 26, height: 38, hp: 60, maxHp: 60, hitFlash: 0, alive: true };
        this.elapsed = 0;
        this.isRunning = false;
        this.lastTimestamp = 0;
        this.rafId = null;
        this.keys = new Set();

        this._loop = this._loop.bind(this);
        this._handleKeyDown = this._handleKeyDown.bind(this);
        this._handleKeyUp = this._handleKeyUp.bind(this);
        this._handleResize = this._handleResize.bind(this);
    }

    /**
     * Initialize canvas dimensions, input listeners, and enter the title state.
     */
    init() {
        this._configureCanvas();
        this._bindEvents();
        this._setState(GAME_STATES.TITLE);
        this.start();
    }

    /**
     * Select a trial level by ID.
     * @param {number} levelId
     */
    setLevel(levelId) {
        const found = LEVELS.find((lvl) => lvl.id === levelId);
        if (found) {
            this.selectedLevel = found;
        }
    }

    /**
     * Transition into active gameplay.
     */
    startGame() {
        this._setState(GAME_STATES.PLAYING);
    }

    /**
     * Return to the title landing screen.
     */
    returnToTitle() {
        this._setState(GAME_STATES.TITLE);
    }

    _setState(nextState) {
        this.state = nextState;
        if (typeof this.onStateChange === "function") {
            this.onStateChange(nextState);
        }
    }

    _configureCanvas() {
        this.canvas.width = GAME_CONFIG.WIDTH;
        this.canvas.height = GAME_CONFIG.HEIGHT;
        this.ctx.imageSmoothingEnabled = false;
    }

    _bindEvents() {
        window.addEventListener("keydown", this._handleKeyDown);
        window.addEventListener("keyup", this._handleKeyUp);
        window.addEventListener("resize", this._handleResize);
    }

    _handleResize() {
        this._configureCanvas();
    }

    _handleKeyDown(event) {
        this.keys.add(event.code);

        if (this.state === GAME_STATES.TITLE && (event.code === "Space" || event.code === "Enter")) {
            this.startGame();
        } else if (this.state === GAME_STATES.PLAYING) {
            if (event.code === "Escape" || event.code === "KeyP") {
                this._setState(GAME_STATES.PAUSED);
            } else if (event.code === "Enter" || event.code === "KeyJ") {
                this.knight.triggerAttack();
            } else if (event.code === "KeyH") {
                this.knight.triggerDamage();
            } else if (event.code === "KeyV") {
                this.knight.triggerVictory();
            } else if (event.code === "KeyB") {
                this.debugCollisions = !this.debugCollisions;
            }
        } else if (this.state === GAME_STATES.PAUSED && (event.code === "Escape" || event.code === "KeyP")) {
            this._setState(GAME_STATES.PLAYING);
        }
    }

    _handleKeyUp(event) {
        this.keys.delete(event.code);
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.lastTimestamp = performance.now();
        this.rafId = requestAnimationFrame(this._loop);
    }

    stop() {
        this.isRunning = false;
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }

    destroy() {
        this.stop();
        window.removeEventListener("keydown", this._handleKeyDown);
        window.removeEventListener("keyup", this._handleKeyUp);
        window.removeEventListener("resize", this._handleResize);
    }

    _loop(timestamp) {
        if (!this.isRunning) return;

        const rawDt = (timestamp - this.lastTimestamp) / 1000;
        const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.MAX_DELTA_TIME);
        this.lastTimestamp = timestamp;

        this.update(dt);
        this.render();

        this.rafId = requestAnimationFrame(this._loop);
    }

    /**
     * Update active game state.
     * @param {number} dt - Delta time in seconds.
     */
    update(dt) {
        this.elapsed += dt;
        this.environment.update(dt);

        for (const solid of this.solids) {
            if (solid.type === "moving") {
                solid.x = solid.baseX + Math.sin(this.elapsed * solid.speed) * solid.range;
            }
        }

        if (this.enemy.hitFlash > 0) {
            this.enemy.hitFlash = Math.max(0, this.enemy.hitFlash - dt);
        }

        if (this.state === GAME_STATES.PLAYING) {
            this.knight.update(dt, this.keys, GAME_CONFIG.WIDTH, this.solids);

            if (this.enemy.alive) {
                const attackBox = this.knight.getAttackBounds();
                if (attackBox && !this.knight.hasHitThisSwing && Collision.intersects(attackBox, this.enemy)) {
                    this.knight.hasHitThisSwing = true;
                    this.enemy.hp = Math.max(0, this.enemy.hp - 20);
                    this.enemy.hitFlash = 0.18;
                    if (this.enemy.hp === 0) {
                        this.enemy.alive = false;
                        this.knight.triggerVictory();
                    }
                } else if (Collision.intersects(this.knight.getBounds(), this.enemy)) {
                    this.knight.triggerDamage(15);
                    if (this.knight.hp <= 0) {
                        this._setState(GAME_STATES.GAME_OVER);
                    }
                }
            }
        }
    }

    /**
     * Render the current frame to the canvas.
     */
    render() {
        const { ctx } = this;
        const { WIDTH, HEIGHT } = GAME_CONFIG;

        DrawUtils.clearCanvas(ctx, WIDTH, HEIGHT);
        this.camera.applyTransform(ctx);
        this.environment.render(ctx);
        if (this.state !== GAME_STATES.TITLE) {
            for (const solid of this.solids) {
                DrawUtils.drawRect(ctx, solid.x, solid.y, solid.width, solid.height, "#25293d", PALETTE.ACCENT_GOLD, 1);
            }
            if (this.enemy.alive) {
                const enemyColor = this.enemy.hitFlash > 0 ? "#ffffff" : PALETTE.ACCENT_CRIMSON;
                DrawUtils.drawRect(ctx, this.enemy.x, this.enemy.y, this.enemy.width, this.enemy.height, enemyColor, "#f0f2f8", 1);
            }
            this.knight.render(ctx);

            if (this.debugCollisions) {
                Collision.drawDebugBox(ctx, this.knight.getBounds(), "#4ade80");
                const atk = this.knight.getAttackBounds();
                if (atk) Collision.drawDebugBox(ctx, atk, "#38bdf8");
                if (this.enemy.alive) Collision.drawDebugBox(ctx, this.enemy, "#f87171");
                for (const solid of this.solids) {
                    Collision.drawDebugBox(ctx, solid, "#facc15");
                }
            }
        }
        this.camera.resetTransform(ctx);

        if (this.state === GAME_STATES.TITLE) {
            this._renderCenteredText(ctx, WIDTH, HEIGHT, GAME_CONFIG.TITLE, "Press SPACE or ENTER to begin");
        } else if (this.state === GAME_STATES.PLAYING) {
            const levelLabel = `${this.selectedLevel.roman}. ${this.selectedLevel.name}`;
            DrawUtils.drawText(ctx, `${levelLabel}  |  HP: ${this.knight.hp}/${this.knight.maxHp}`, 20, 28, {
                color: PALETTE.ACCENT_GOLD,
                font: "bold 16px system-ui, sans-serif",
            });
        } else if (this.state === GAME_STATES.PAUSED) {
            this._renderCenteredText(ctx, WIDTH, HEIGHT, "Paused", "Press ESC or P to resume");
        } else if (this.state === GAME_STATES.GAME_OVER) {
            this._renderCenteredText(ctx, WIDTH, HEIGHT, "Fallen in Trial", "Press SPACE or ENTER to retry");
        }
    }

    _renderBackgroundGrid(ctx, width, height) {
        const step = 48;
        ctx.strokeStyle = PALETTE.GRID_LINE;
        ctx.lineWidth = 1;
        ctx.beginPath();

        for (let x = step; x < width; x += step) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
        }
        for (let y = step; y < height; y += step) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
        }

        ctx.stroke();
    }

    _renderCenteredText(ctx, width, height, heading, subtitle) {
        DrawUtils.drawText(ctx, heading, width / 2, height / 2 - 20, {
            color: PALETTE.ACCENT_GOLD,
            font: "bold 42px system-ui, sans-serif",
            align: "center",
            baseline: "middle",
        });

        DrawUtils.drawText(ctx, subtitle, width / 2, height / 2 + 28, {
            color: PALETTE.TEXT_MUTED,
            font: "18px system-ui, sans-serif",
            align: "center",
            baseline: "middle",
        });
    }
}
