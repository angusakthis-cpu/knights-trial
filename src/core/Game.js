import { GAME_CONFIG, GAME_STATES, LEVELS, PALETTE } from "../config/constants.js";
import { Progression } from "./Progression.js";
import { CountdownTimer } from "./CountdownTimer.js";
import { Camera } from "../engine/Camera.js";
import { Collision } from "../engine/Collision.js";
import { DrawUtils } from "../engine/DrawUtils.js";
import { Enemy, ENEMY_TYPES } from "../entities/Enemy.js";
import { Knight } from "../entities/Knight.js";
import { Environment } from "../world/Environment.js";
import { Level1Puzzles } from "../world/Level1Puzzles.js";
import { Level2Castle } from "../world/Level2Castle.js";
import { Level2Trials } from "../world/Level2Trials.js";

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
        this.progression = new Progression();
        this.levelScoreCheckpoint = this.progression.score;
        this.selectedLevel = LEVELS[0];
        this.level2Timer = new CountdownTimer(GAME_CONFIG.LEVEL2_TIMER_SECONDS);
        this.gameOverReason = null;
        this.onStateChange = null;
        this.onHudUpdate = null;
        this.rewardedScoreEvents = new Set();
        this.rewardedScoreEventsCheckpoint = new Set(this.rewardedScoreEvents);
        this.completedPuzzleObjectives = new Set();
        this.visualEffects = [];
        this.camera = new Camera(GAME_CONFIG.WIDTH, GAME_CONFIG.HEIGHT);
        this.environment = new Environment();
        this.level2Castle = new Level2Castle();
        this.level2Trials = new Level2Trials();
        this.knight = new Knight(GAME_CONFIG.WIDTH / 2, 430);
        this.onAudioEvent = null;
        this.knight.onCombatEvent = (type) => this._handleKnightCombatEvent(type);
        this.debugCollisions = false;

        this.solids = [
            { x: 240, y: 360, width: 120, height: 20, type: "platform" },
            { x: 600, y: 315, width: 130, height: 20, type: "moving", baseX: 600, range: 60, speed: 1.4 },
            { x: 740, y: 352, width: 28, height: 78, type: "wall" },
        ];
        this.enemies = [];
        this.level1Puzzles = new Level1Puzzles();
        this.elapsed = 0;
        this.isRunning = false;
        this.lastTimestamp = 0;
        this.rafId = null;
        this.keys = new Set();
        this.eventsBound = false;
        this.inputBlocked = false;

        this._loop = this._loop.bind(this);
        this._handleKeyDown = this._handleKeyDown.bind(this);
        this._handleKeyUp = this._handleKeyUp.bind(this);
        this._handleResize = this._handleResize.bind(this);
    }

    /**
     * Initialize canvas dimensions, input listeners, and enter the main menu.
     */
    init() {
        this._configureCanvas();
        this._bindEvents();
        this._setState(GAME_STATES.MAIN_MENU);
        this.start();
    }

    /**
     * Select a trial level by ID.
     * @param {number} levelId
     */
    setLevel(levelId) {
        if (![GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_COMPLETE].includes(this.state)) return false;
        if (!this.progression.isLevelUnlocked(levelId)) return false;
        const found = LEVELS.find((lvl) => lvl.id === levelId);
        if (found) {
            this.selectedLevel = found;
            return true;
        }
        return false;
    }

    /**
     * Transition into active gameplay.
     */
    startGame() {
        if (![GAME_STATES.MAIN_MENU, GAME_STATES.LEVEL_COMPLETE].includes(this.state)) return false;
        this._beginLevel();
        return true;
    }

    restartLevel() {
        if (![GAME_STATES.PLAYING, GAME_STATES.PAUSED, GAME_STATES.GAME_OVER, GAME_STATES.LEVEL_COMPLETE, GAME_STATES.VICTORY].includes(this.state)) {
            return false;
        }
        const wasPlaying = this.state === GAME_STATES.PLAYING;
        this.progression.score = this.levelScoreCheckpoint;
        this.progression.save();
        this.rewardedScoreEvents = new Set(this.rewardedScoreEventsCheckpoint);
        this._beginLevel(true);
        if (wasPlaying) this._notifyHudUpdate();
        return true;
    }

    resumeGame() {
        return this.state === GAME_STATES.PAUSED && this._setState(GAME_STATES.PLAYING);
    }

    _beginLevel(preserveScoreCheckpoint = false) {
        if (!preserveScoreCheckpoint) {
            this.levelScoreCheckpoint = this.progression.score;
            this.rewardedScoreEventsCheckpoint = new Set(this.rewardedScoreEvents);
        }
        this.gameOverReason = null;
        this.completedPuzzleObjectives.clear();
        this.knight.hp = this.knight.maxHp;
        this.knight.x = 90;
        this.knight.y = this.knight.groundY;
        this.knight.vx = 0;
        this.knight.vy = 0;
        this.knight.isGrounded = true;
        this.knight.isBlocking = false;
        this.knight.facing = 1;
        this.knight.animTime = 0;
        this.knight.stateTimer = 0;
        this.knight.invulnTimer = 0;
        this.knight.attackCooldownTimer = 0;
        this.knight.hasHitThisSwing = false;
        this.knight.swingParticles = [];
        this.knight.setState("IDLE");
        this.elapsed = 0;
        this.visualEffects = [];
        for (const solid of this.solids) {
            if (solid.type === "moving") solid.x = solid.baseX;
        }
        this.level1Puzzles.reset();
        this.level2Castle.reset();
        this.level2Trials.reset();
        if (this.selectedLevel.id === 1) {
            this.level2Timer.stop();
        } else if (this.selectedLevel.id === 2) {
            this.level2Timer.start();
        } else {
            this.level2Timer.stop();
        }
        this.keys.clear();
        this._spawnEnemies();
        this._setState(GAME_STATES.PLAYING);
    }

    completeCurrentLevel() {
        if (this.state !== GAME_STATES.PLAYING || !this.getHudSnapshot().objectivesComplete) return false;
        const result = this.progression.completeLevel(this.selectedLevel.id, 300);
        this.lastCompletionResult = result;
        this.levelScoreCheckpoint = this.progression.score;
        this.rewardedScoreEventsCheckpoint = new Set(this.rewardedScoreEvents);
        this.knight.triggerVictory();
        this._spawnRing(this.knight.x, this.knight.y - 36, PALETTE.ACCENT_GOLD, 38);
        const nextState = this.selectedLevel.id === 1 ? GAME_STATES.LEVEL_COMPLETE : GAME_STATES.VICTORY;
        return this._setState(nextState);
    }

    _spawnEnemies() {
        const levelId = this.selectedLevel.id;
        if (levelId === 2) {
            this.enemies = this.level2Trials.createWave(1);
            this._assignEnemyRewardIds(levelId, 1);
            return;
        }

        this.enemies = [new Enemy(340, 430, ENEMY_TYPES.GUARD, 110)];
        if (levelId >= 2) {
            this.enemies.push(new Enemy(650, 430, ENEMY_TYPES.ARMORED_KNIGHT, 90));
        }
        if (levelId >= 3) {
            this.enemies.push(new Enemy(820, 430, ENEMY_TYPES.DARK_WARRIOR, 120));
        }
        this._assignEnemyRewardIds(levelId, 0);
    }

    _assignEnemyRewardIds(levelId, wave) {
        this.enemies.forEach((enemy, index) => {
            enemy.scoreRewardId = `level-${levelId}-wave-${wave}-enemy-${index}`;
        });
    }

    _awardScore(eventId, points) {
        if (!eventId || this.rewardedScoreEvents.has(eventId)) return false;
        this.rewardedScoreEvents.add(eventId);
        this.progression.addScore(points);
        return true;
    }

    _awardCompletedPuzzleObjectives() {
        if (this.selectedLevel.id === 1) {
            const puzzles = this.level1Puzzles;
            if (puzzles.switch1.activated) this._completePuzzleObjective("level-1-puzzle-switch");
            if (puzzles.plate.activated) this._completePuzzleObjective("level-1-puzzle-plate");
            if (puzzles.seqA.activated && puzzles.seqB.activated) {
                this._completePuzzleObjective("level-1-puzzle-runes");
            }
        } else if (this.selectedLevel.id === 2) {
            const trials = this.level2Trials;
            if (trials.switchA.activated) this._completePuzzleObjective("level-2-puzzle-switch-a");
            if (trials.plateA.activated) this._completePuzzleObjective("level-2-puzzle-plate-a");
            if (trials.switchB.activated) this._completePuzzleObjective("level-2-puzzle-switch-b");
            if (trials.plateB.activated) this._completePuzzleObjective("level-2-puzzle-plate-b");
        }
    }

    _completePuzzleObjective(eventId) {
        if (this.completedPuzzleObjectives.has(eventId)) return false;
        this.completedPuzzleObjectives.add(eventId);
        this._awardScore(eventId, 50);
        const target = this._getPuzzleTarget(eventId);
        if (target) {
            const x = target.x + target.width / 2;
            const y = target.y + target.height / 2;
            this._spawnRing(x, y, "#4ade80", 28);
            this._spawnBurst(x, y, "#a7f3d0", 7, 42, 0.28);
        }
        this._emitAudioEvent("puzzle");
        return true;
    }

    _getPuzzleTarget(eventId) {
        const targets = {
            "level-1-puzzle-switch": this.level1Puzzles.switch1,
            "level-1-puzzle-plate": this.level1Puzzles.plate,
            "level-1-puzzle-runes": this.level1Puzzles.seqB,
            "level-2-puzzle-switch-a": this.level2Trials.switchA,
            "level-2-puzzle-plate-a": this.level2Trials.plateA,
            "level-2-puzzle-switch-b": this.level2Trials.switchB,
            "level-2-puzzle-plate-b": this.level2Trials.plateB,
        };
        return targets[eventId] || null;
    }

    _handleKnightCombatEvent(type) {
        this._emitAudioEvent(type);
        if (type === "attack") {
            this._spawnBurst(
                this.knight.x + this.knight.facing * 28,
                this.knight.y - 44,
                "#b9f4ff",
                4,
                38,
                0.16
            );
        } else if (type === "damage") {
            this._spawnBurst(this.knight.x, this.knight.y - 38, PALETTE.ACCENT_CRIMSON, 9, 72, 0.3);
        } else if (type === "shield" || type === "block") {
            const x = this.knight.x + this.knight.facing * 22;
            this._spawnRing(x, this.knight.y - 40, type === "block" ? "#7cf2ff" : PALETTE.ACCENT_GOLD, 22);
            if (type === "block") this._spawnBurst(x, this.knight.y - 40, "#b9f4ff", 6, 54, 0.22);
        } else if (type === "land") {
            this._spawnBurst(this.knight.x, this.knight.y - 2, "#aeb5c8", 5, 28, 0.24);
        }
    }

    _emitAudioEvent(type) {
        if (typeof this.onAudioEvent === "function") this.onAudioEvent(type);
    }

    _spawnBurst(x, y, color, count, speed, life) {
        const capacity = 96;
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const velocity = speed * (0.55 + ((i % 3) * 0.2));
            this.visualEffects.push({
                x,
                y,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity,
                gravity: 80,
                size: i % 3 === 0 ? 3 : 2,
                color,
                life,
                maxLife: life,
                shape: "spark",
            });
        }
        if (this.visualEffects.length > capacity) {
            this.visualEffects.splice(0, this.visualEffects.length - capacity);
        }
    }

    _spawnRing(x, y, color, radius) {
        this.visualEffects.push({
            x,
            y,
            radius: 3,
            maxRadius: radius,
            color,
            life: 0.32,
            maxLife: 0.32,
            shape: "ring",
        });
        if (this.visualEffects.length > 96) this.visualEffects.shift();
    }

    _updateVisualEffects(dt) {
        for (let i = this.visualEffects.length - 1; i >= 0; i--) {
            const effect = this.visualEffects[i];
            effect.life -= dt;
            if (effect.life <= 0) {
                this.visualEffects.splice(i, 1);
                continue;
            }
            if (effect.shape === "ring") {
                const progress = 1 - effect.life / effect.maxLife;
                effect.radius = 3 + (effect.maxRadius - 3) * progress;
            } else {
                effect.x += effect.vx * dt;
                effect.y += effect.vy * dt;
                effect.vy += effect.gravity * dt;
            }
        }
    }

    _renderVisualEffects(ctx) {
        ctx.save();
        for (const effect of this.visualEffects) {
            const alpha = Math.max(0, effect.life / effect.maxLife);
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = effect.color;
            ctx.fillStyle = effect.color;
            if (effect.shape === "ring") {
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(effect.x, effect.y, effect.radius, 0, Math.PI * 2);
                ctx.stroke();
            } else {
                ctx.lineWidth = Math.max(1, effect.size * alpha);
                ctx.beginPath();
                ctx.moveTo(effect.x, effect.y);
                ctx.lineTo(effect.x - effect.vx * 0.035, effect.y - effect.vy * 0.035);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    _notifyDoorUnlocked(door) {
        this._emitAudioEvent("door");
        this._spawnRing(door.x + door.width / 2, door.y + door.height / 2, PALETTE.ACCENT_GOLD, 34);
    }

    getHudSnapshot() {
        const levelId = this.selectedLevel.id;
        let combatCompleted = 0;
        let combatTotal = 1;
        let puzzleCompleted = 0;
        let puzzleTotal = 0;
        let objectiveMessage = "";

        if (levelId === 1) {
            combatCompleted = this.enemies.length === 0 ? 1 : 0;
            puzzleCompleted = this._getPuzzleRewardCount(levelId);
            puzzleTotal = 3;
            objectiveMessage = this.level1Puzzles.hintText;
        } else if (levelId === 2) {
            const trials = this.level2Trials;
            combatCompleted = Number(trials.waveOneCleared) + Number(trials.waveTwoCleared);
            combatTotal = 2;
            puzzleCompleted = this._getPuzzleRewardCount(levelId);
            puzzleTotal = 4;
            objectiveMessage = trials.message;
        } else {
            combatTotal = levelId;
            combatCompleted = Math.max(0, combatTotal - this.enemies.filter((enemy) => enemy.isAlive).length);
        }

        return {
            state: this.state,
            health: this.knight.hp,
            maxHealth: this.knight.maxHp,
            score: this.progression.score,
            levelNumber: levelId,
            levelRoman: this.selectedLevel.roman,
            levelName: this.selectedLevel.name,
            timerText: levelId === 2 ? this.level2Timer.format() : null,
            timerRemaining: levelId === 2 ? this.level2Timer.remainingSeconds : null,
            combatCompleted,
            combatTotal,
            puzzleCompleted,
            puzzleTotal,
            objectivesComplete: combatCompleted >= combatTotal && puzzleCompleted >= puzzleTotal,
            objectiveMessage,
        };
    }

    _getPuzzleRewardCount(levelId) {
        const prefix = `level-${levelId}-puzzle-`;
        let count = 0;
        for (const eventId of this.completedPuzzleObjectives) {
            if (eventId.startsWith(prefix)) count++;
        }
        return count;
    }

    _notifyHudUpdate() {
        if (typeof this.onHudUpdate === "function") {
            this.onHudUpdate(this.getHudSnapshot());
        }
    }

    /**
     * Return to the title landing screen.
     */
    returnToTitle() {
        return this.returnToMainMenu();
    }

    returnToMainMenu() {
        return this._setState(GAME_STATES.MAIN_MENU);
    }

    _setState(nextState) {
        const previousState = this.state;
        const transitions = {
            [GAME_STATES.BOOT]: [GAME_STATES.MAIN_MENU],
            [GAME_STATES.MAIN_MENU]: [GAME_STATES.PLAYING],
            [GAME_STATES.PLAYING]: [
                GAME_STATES.PAUSED,
                GAME_STATES.GAME_OVER,
                GAME_STATES.LEVEL_COMPLETE,
                GAME_STATES.VICTORY,
            ],
            [GAME_STATES.PAUSED]: [GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU],
            [GAME_STATES.GAME_OVER]: [GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU],
            [GAME_STATES.LEVEL_COMPLETE]: [GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU],
            [GAME_STATES.VICTORY]: [GAME_STATES.PLAYING, GAME_STATES.MAIN_MENU],
        };
        if (nextState === previousState || !transitions[previousState] || !transitions[previousState].includes(nextState)) {
            return false;
        }

        this.state = nextState;
        this.keys.clear();
        if (nextState === GAME_STATES.GAME_OVER) this._emitAudioEvent("game-over");
        if (nextState === GAME_STATES.VICTORY || nextState === GAME_STATES.LEVEL_COMPLETE) {
            this._emitAudioEvent("victory");
        }
        if (this.selectedLevel.id === 2) {
            if (nextState === GAME_STATES.PAUSED) {
                this.level2Timer.pause();
            } else if (nextState === GAME_STATES.PLAYING && previousState === GAME_STATES.PAUSED) {
                this.level2Timer.resume();
            } else if (
                nextState === GAME_STATES.MAIN_MENU ||
                nextState === GAME_STATES.VICTORY ||
                nextState === GAME_STATES.GAME_OVER ||
                nextState === GAME_STATES.LEVEL_COMPLETE
            ) {
                this.level2Timer.stop();
            }
        }
        if (typeof this.onStateChange === "function") {
            this.onStateChange(nextState);
        }
        this._notifyHudUpdate();
        return true;
    }

    _configureCanvas() {
        this.canvas.width = GAME_CONFIG.WIDTH;
        this.canvas.height = GAME_CONFIG.HEIGHT;
        this.ctx.imageSmoothingEnabled = false;
    }

    _bindEvents() {
        if (this.eventsBound) return;
        window.addEventListener("keydown", this._handleKeyDown);
        window.addEventListener("keyup", this._handleKeyUp);
        window.addEventListener("resize", this._handleResize);
        this.eventsBound = true;
    }

    _handleResize() {
        this._configureCanvas();
    }

    _handleKeyDown(event) {
        if (event.repeat || this.inputBlocked) return;
        const targetInUi = event.target instanceof Element &&
            event.target.closest("#ui-overlay button, #ui-overlay [role='dialog']");
        if (targetInUi && !(this.state === GAME_STATES.PAUSED && ["Escape", "KeyP"].includes(event.code))) return;
        const handledKeys = [
            "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS",
            "Space", "Enter", "Escape", "KeyP", "KeyJ", "KeyH", "KeyV", "KeyE", "KeyB", "KeyK",
            "ShiftLeft", "ShiftRight",
        ];
        if (handledKeys.includes(event.code)) event.preventDefault();

        if (this.state === GAME_STATES.MAIN_MENU && (event.code === "Space" || event.code === "Enter")) {
            this.startGame();
        } else if (this.state === GAME_STATES.GAME_OVER && (event.code === "Space" || event.code === "Enter")) {
            this.restartLevel();
        } else if (this.state === GAME_STATES.PLAYING) {
            if (event.code === "Escape" || event.code === "KeyP") {
                this._setState(GAME_STATES.PAUSED);
            } else if (event.code === "Enter" || event.code === "KeyJ") {
                this.knight.triggerAttack();
            } else if (event.code === "KeyH") {
                this.knight.triggerDamage();
            } else if (event.code === "KeyV") {
                this.knight.triggerVictory();
            } else if (event.code === "KeyE" && this.selectedLevel.id === 1) {
                const combatCleared = this.enemies.length === 0;
                this.level1Puzzles.handleInteract(this.knight, combatCleared, () => {
                    this.completeCurrentLevel();
                });
                this._awardCompletedPuzzleObjectives();
            } else if (event.code === "KeyE" && this.selectedLevel.id === 2) {
                const result = this.level2Trials.handleInteract(this.knight);
                if (result.spawnWave) {
                    this.enemies = this.level2Trials.createWave(result.spawnWave);
                    this._assignEnemyRewardIds(this.selectedLevel.id, result.spawnWave);
                }
                if (result.completed) {
                    this.completeCurrentLevel();
                }
                this._awardCompletedPuzzleObjectives();
            } else if (event.code === "KeyB") {
                this.debugCollisions = !this.debugCollisions;
            }
        } else if (this.state === GAME_STATES.PAUSED && (event.code === "Escape" || event.code === "KeyP")) {
            this._setState(GAME_STATES.PLAYING);
        }
        if (
            this.state === GAME_STATES.PLAYING &&
            ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS", "ShiftLeft", "ShiftRight", "KeyK"].includes(event.code)
        ) {
            this.keys.add(event.code);
        }
        this._notifyHudUpdate();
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
        this.level2Timer.stop();
        if (this.eventsBound) {
            window.removeEventListener("keydown", this._handleKeyDown);
            window.removeEventListener("keyup", this._handleKeyUp);
            window.removeEventListener("resize", this._handleResize);
            this.eventsBound = false;
        }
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
        if (this.state === GAME_STATES.PAUSED) return;
        if ([
            GAME_STATES.GAME_OVER,
            GAME_STATES.VICTORY,
            GAME_STATES.LEVEL_COMPLETE,
        ].includes(this.state)) {
            this.knight.updateAnimation(dt);
            this._updateVisualEffects(dt);
            return;
        }

        this.elapsed += dt;
        if (
            this.selectedLevel.id === 2 &&
            this.state === GAME_STATES.PLAYING &&
            this.level2Timer.update(dt)
        ) {
            this.gameOverReason = "timeout";
            this._setState(GAME_STATES.GAME_OVER);
            return;
        }

        if (this.selectedLevel.id === 2 && this.state !== GAME_STATES.MAIN_MENU) {
            if (this.state === GAME_STATES.PLAYING) {
                this.level2Castle.update(dt, this.knight);
            }
        } else {
            this.environment.update(dt);
        }

        for (const solid of this.solids) {
            if (solid.type === "moving") {
                solid.x = solid.baseX + Math.sin(this.elapsed * solid.speed) * solid.range;
            }
        }

        if (this.state === GAME_STATES.PLAYING) {
            let activeSolids = this.selectedLevel.id === 2 ? this.level2Castle.getSolids() : this.solids;
            if (this.selectedLevel.id === 2) {
                activeSolids = [...activeSolids, ...this.level2Trials.getSolids()];
            }
            if (this.selectedLevel.id === 1) {
                const doorsBefore = [
                    this.level1Puzzles.gate1.openProgress >= 0.85,
                    this.level1Puzzles.door2.openProgress >= 0.85,
                    this.level1Puzzles.exitDoor.openProgress >= 0.85,
                ];
                this.level1Puzzles.update(dt, this.knight, GAME_CONFIG.WIDTH);
                activeSolids = [...this.solids, ...this.level1Puzzles.getActiveSolids()];
                this._awardCompletedPuzzleObjectives();
                const doors = [
                    this.level1Puzzles.gate1,
                    this.level1Puzzles.door2,
                    this.level1Puzzles.exitDoor,
                ];
                doors.forEach((door, index) => {
                    if (!doorsBefore[index] && door.openProgress >= 0.85) this._notifyDoorUnlocked(door);
                });
            }
            if (this.selectedLevel.id === 2) {
                const platform = this.level2Castle.movingPlatform;
                const bounds = this.knight.getBounds();
                const wasStandingOnPlatform =
                    this.knight.isGrounded &&
                    Math.abs(bounds.y + bounds.height - platform.y) < 2 &&
                    bounds.x < platform.previousX + platform.width &&
                    bounds.x + bounds.width > platform.previousX;
                if (wasStandingOnPlatform) {
                    this.knight.x += platform.deltaX;
                }
            }
            this.knight.update(dt, this.keys, GAME_CONFIG.WIDTH, activeSolids);
            const attackBox = this.knight.getAttackBounds();

            for (let i = this.enemies.length - 1; i >= 0; i--) {
                const enemy = this.enemies[i];
                enemy.update(dt, this.knight, GAME_CONFIG.WIDTH);

                if (enemy.isAlive && attackBox && !this.knight.hasHitThisSwing && Collision.intersects(attackBox, enemy.getBounds())) {
                    this.knight.hasHitThisSwing = true;
                    if (enemy.takeDamage(20)) {
                        this._emitAudioEvent("enemy-hit");
                        this._spawnBurst(enemy.x, enemy.y - 34, "#ffd27a", 7, 62, 0.26);
                        this._spawnRing(enemy.x, enemy.y - 34, "#ffd27a", 18);
                        if (enemy.state === "DEFEATED") {
                            this._spawnRing(enemy.x, enemy.y - 30, PALETTE.ACCENT_GOLD, 30);
                            this._awardScore(
                                enemy.scoreRewardId,
                                typeof enemy.type.scoreValue === "number" ? enemy.type.scoreValue : 100
                            );
                        }
                    }
                }

                if (enemy.readyForRemoval) {
                    this.enemies.splice(i, 1);
                }
            }

            if (this.selectedLevel.id === 2) {
                if (this.enemies.length === 0) {
                    this.level2Trials.markWaveCleared();
                }
                const gateAWasOpen = this.level2Trials.gateA.openProgress >= 0.92;
                const gateBWasOpen = this.level2Trials.gateB.openProgress >= 0.92;
                this.level2Trials.update(dt, this.knight);
                if (!gateAWasOpen && this.level2Trials.gateA.openProgress >= 0.92) {
                    this._notifyDoorUnlocked(this.level2Trials.gateA);
                }
                if (!gateBWasOpen && this.level2Trials.gateB.openProgress >= 0.92) {
                    this._notifyDoorUnlocked(this.level2Trials.gateB);
                }
                this._awardCompletedPuzzleObjectives();
            }

            if (this.knight.hp <= 0) {
                this.gameOverReason = "defeated";
                this._setState(GAME_STATES.GAME_OVER);
            }
        }
        this._updateVisualEffects(dt);
        this._notifyHudUpdate();
    }

    /**
     * Render the current frame to the canvas.
     */
    render() {
        const { ctx } = this;
        const { WIDTH, HEIGHT } = GAME_CONFIG;

        DrawUtils.clearCanvas(ctx, WIDTH, HEIGHT);
        this.camera.applyTransform(ctx);
        if (this.selectedLevel.id === 2 && this.state !== GAME_STATES.MAIN_MENU) {
            this.level2Castle.render(ctx);
        } else {
            this.environment.render(ctx);
        }
        if (this.state !== GAME_STATES.MAIN_MENU) {
            if (this.selectedLevel.id === 1) {
                this.level1Puzzles.render(ctx, this.knight);
            } else if (this.selectedLevel.id === 2) {
                this.level2Trials.render(ctx, this.knight);
            }
            if (this.selectedLevel.id === 1) {
                for (const solid of this.solids) {
                    DrawUtils.drawRect(ctx, solid.x, solid.y, solid.width, solid.height, "#25293d", PALETTE.ACCENT_GOLD, 1);
                }
            }
            for (const enemy of this.enemies) {
                enemy.render(ctx);
            }
            this.knight.render(ctx);
            this._renderVisualEffects(ctx);

            if (this.debugCollisions) {
                Collision.drawDebugBox(ctx, this.knight.getBounds(), "#4ade80");
                const atk = this.knight.getAttackBounds();
                if (atk) Collision.drawDebugBox(ctx, atk, "#38bdf8");
                for (const enemy of this.enemies) {
                    if (enemy.isAlive) Collision.drawDebugBox(ctx, enemy.getBounds(), "#f87171");
                }
                const activeSolids = this.selectedLevel.id === 2
                    ? [...this.level2Castle.getSolids(), ...this.level2Trials.getSolids()]
                    : this.solids;
                for (const solid of activeSolids) {
                    Collision.drawDebugBox(ctx, solid, "#facc15");
                }
            }
        }
        this.camera.resetTransform(ctx);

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
}
