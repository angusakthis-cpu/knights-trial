import { GAME_CONFIG, GAME_STATES, LEVELS } from "./config/constants.js";
import { AudioManager } from "./core/AudioManager.js";
import { Game } from "./core/Game.js";

/**
 * Render level selection cards and bind click handlers.
 * @param {Game} game
 */
function renderLevelCards(game) {
    const container = document.getElementById("level-cards");
    if (!container) return;
    container.innerHTML = "";

    LEVELS.forEach((level) => {
        const unlocked = game.progression.isLevelUnlocked(level.id);
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        if (!unlocked) card.classList.add("locked");
        card.dataset.levelId = String(level.id);
        card.setAttribute("role", "radio");
        const isSelected = level.id === game.selectedLevel.id;
        card.setAttribute("aria-checked", String(isSelected));
        card.disabled = !unlocked;
        if (isSelected) {
            card.classList.add("selected");
        }

        card.innerHTML = `
            <div class="level-card-header">
                <span>TRIAL ${level.roman}</span>
                <span>${unlocked ? level.difficulty : "LOCKED"}</span>
            </div>
            <div class="level-card-title">${level.name}</div>
            <p class="level-card-desc">${level.description}</p>
        `;

        card.addEventListener("click", () => {
            if (game.inputBlocked) return;
            if (!game.setLevel(level.id)) return;
            container.querySelectorAll(".level-card").forEach((el) => {
                const active = el === card;
                el.classList.toggle("selected", active);
                el.setAttribute("aria-checked", String(active));
            });
        });

        container.appendChild(card);
    });
}

function setupLevelSelection(game) {
    renderLevelCards(game);
}

/**
 * Wire UI buttons and state synchronization to the Game instance.
 * @param {Game} game
 */
function setupUI(game, audioManager) {
    const landingScreen = document.getElementById("landing-screen");
    const gameHud = document.getElementById("game-hud");
    const pauseScreen = document.getElementById("pause-screen");
    const gameOverScreen = document.getElementById("game-over-screen");
    const levelCompleteScreen = document.getElementById("level-complete-screen");
    const victoryScreen = document.getElementById("victory-screen");
    const gameOverTitle = document.getElementById("game-over-title");
    const gameOverReason = document.getElementById("game-over-reason");
    const gameOverScore = document.getElementById("game-over-score");
    const levelCompleteScore = document.getElementById("level-complete-score");
    const levelCompleteCombat = document.getElementById("level-complete-combat");
    const levelCompletePuzzles = document.getElementById("level-complete-puzzles");
    const victoryScore = document.getElementById("victory-score");
    const victoryTitle = document.getElementById("victory-title");
    const victoryCombat = document.getElementById("victory-combat");
    const victoryPuzzles = document.getElementById("victory-puzzles");
    const victoryUnlockNote = document.getElementById("victory-unlock-note");
    const continueLevel2Btn = document.getElementById("btn-continue-level2");
    const victoryMenuBtn = document.getElementById("btn-victory-menu");
    const pauseResumeBtn = document.getElementById("btn-pause-resume");
    const pauseRestartBtn = document.getElementById("btn-pause-restart");
    const pauseMenuBtn = document.getElementById("btn-pause-menu");
    const gameOverRestartBtn = document.getElementById("btn-gameover-restart");
    const gameOverMenuBtn = document.getElementById("btn-gameover-menu");
    const levelCompleteReplayBtn = document.getElementById("btn-levelcomplete-replay");
    const levelCompleteMenuBtn = document.getElementById("btn-levelcomplete-menu");
    const victoryReplayBtn = document.getElementById("btn-victory-replay");
    const startBtn = document.getElementById("btn-start-game");
    const howToPlayBtn = document.getElementById("btn-how-to-play");
    const modal = document.getElementById("how-to-play-modal");
    const closeModalBtn = document.getElementById("btn-close-modal");
    const audioToggles = document.querySelectorAll("[data-audio-toggle]");
    const audioVolumes = document.querySelectorAll("[data-audio-volume]");
    const audioStatuses = document.querySelectorAll("[data-audio-status]");
    const health = document.getElementById("hud-health-value");
    const healthTrack = document.getElementById("hud-health-track");
    const healthFill = document.getElementById("hud-health-fill");
    const healthPanel = document.querySelector(".hud-health");
    const lowHealth = document.getElementById("hud-low-health");
    const score = document.getElementById("hud-score-value");
    const level = document.getElementById("hud-level-value");
    const timerPanel = document.getElementById("hud-timer-panel");
    const timer = document.getElementById("hud-timer-value");
    const lowTime = document.getElementById("hud-low-time");
    const combat = document.getElementById("hud-combat-value");
    const puzzles = document.getElementById("hud-puzzle-value");
    const objectiveState = document.getElementById("hud-objective-state");
    const objectiveMessage = document.getElementById("hud-objective-message");
    let previousHealth = null;
    let damageFlashTimeout = null;

    const setText = (element, value) => {
        if (element && element.textContent !== value) element.textContent = value;
    };
    const setClass = (element, className, enabled) => {
        if (element && element.classList.contains(className) !== enabled) {
            element.classList.toggle(className, enabled);
        }
    };

    const renderAudioStatus = ({ enabled, volume, message }) => {
        audioToggles.forEach((button) => {
            button.textContent = enabled ? "Mute Sound" : "Enable Sound";
            button.setAttribute("aria-pressed", String(enabled));
        });
        audioVolumes.forEach((input) => {
            if (document.activeElement !== input) input.value = String(volume);
        });
        audioStatuses.forEach((status) => {
            status.textContent = message;
        });
    };

    audioManager.onStatusChange = renderAudioStatus;
    renderAudioStatus({
        enabled: audioManager.enabled,
        volume: audioManager.volume,
        message: audioManager.statusMessage,
    });

    audioToggles.forEach((button) => {
        button.addEventListener("click", () => {
            void audioManager.setEnabled(!audioManager.enabled);
        });
    });
    audioVolumes.forEach((input) => {
        input.addEventListener("input", () => audioManager.setVolume(Number(input.value)));
    });

    const renderHud = (snapshot) => {
        if (!gameHud || !snapshot) return;

        const isVisible = [
            GAME_STATES.PLAYING,
            GAME_STATES.PAUSED,
        ].includes(snapshot.state);
        setClass(gameHud, "hidden", !isVisible);
        if (gameHud.dataset.state !== snapshot.state.toLowerCase()) {
            gameHud.dataset.state = snapshot.state.toLowerCase();
        }

        const healthPercent = Math.max(0, Math.min(100, (snapshot.health / snapshot.maxHealth) * 100));
        setText(health, `${snapshot.health} / ${snapshot.maxHealth}`);
        if (healthFill && healthFill.style.width !== `${healthPercent}%`) {
            healthFill.style.width = `${healthPercent}%`;
        }
        if (healthTrack) {
            if (healthTrack.getAttribute("aria-valuemax") !== String(snapshot.maxHealth)) {
                healthTrack.setAttribute("aria-valuemax", String(snapshot.maxHealth));
            }
            if (healthTrack.getAttribute("aria-valuenow") !== String(snapshot.health)) {
                healthTrack.setAttribute("aria-valuenow", String(snapshot.health));
            }
        }

        const isLowHealth = healthPercent <= 30;
        setClass(healthPanel, "low", isLowHealth);
        setClass(lowHealth, "hidden", !isLowHealth);
        if (previousHealth !== null && snapshot.health < previousHealth && gameHud) {
            gameHud.classList.remove("damage-flash");
            gameHud.classList.add("damage-flash");
            if (damageFlashTimeout !== null) window.clearTimeout(damageFlashTimeout);
            damageFlashTimeout = window.setTimeout(() => {
                gameHud.classList.remove("damage-flash");
                damageFlashTimeout = null;
            }, 320);
        }
        previousHealth = snapshot.health;

        setText(score, String(snapshot.score));
        setText(level, `LEVEL ${snapshot.levelRoman} · ${snapshot.levelName}`);
        if (timerPanel && timer) {
            const hasTimer = snapshot.timerText !== null;
            setClass(timerPanel, "hidden", !hasTimer);
            setClass(
                timerPanel,
                "warning",
                hasTimer && snapshot.timerRemaining <= GAME_CONFIG.LEVEL2_TIMER_WARNING_SECONDS
            );
            setText(timer, snapshot.timerText || "");
        }
        if (lowTime) {
            setClass(
                lowTime,
                "hidden",
                snapshot.timerRemaining === null ||
                    snapshot.timerRemaining > GAME_CONFIG.LEVEL2_TIMER_WARNING_SECONDS
            );
        }

        setText(combat, `${snapshot.combatCompleted} / ${snapshot.combatTotal}`);
        setText(puzzles, `${snapshot.puzzleCompleted} / ${snapshot.puzzleTotal}`);
        if (objectiveState) {
            setText(
                objectiveState,
                snapshot.objectivesComplete ? "ALL OBJECTIVES COMPLETE" : "OBJECTIVES IN PROGRESS"
            );
            setClass(objectiveState, "complete", snapshot.objectivesComplete);
        }
        setText(objectiveMessage, snapshot.objectiveMessage);
    };

    setupLevelSelection(game);

    game.onHudUpdate = renderHud;
    game.onAudioEvent = (eventName) => audioManager.play(eventName);
    game.onStateChange = (state) => {
        audioManager.handleGameState(state);
        if (landingScreen) {
            landingScreen.classList.toggle("hidden", state !== GAME_STATES.MAIN_MENU);
            if (state === GAME_STATES.MAIN_MENU) {
                renderLevelCards(game);
            }
        }
        if (pauseScreen) pauseScreen.classList.toggle("hidden", state !== GAME_STATES.PAUSED);
        if (gameOverScreen) {
            const isGameOver = state === GAME_STATES.GAME_OVER;
            gameOverScreen.classList.toggle("hidden", !isGameOver);
            if (isGameOver) {
                if (gameOverTitle) {
                    gameOverTitle.textContent = game.gameOverReason === "timeout"
                        ? "Time Has Run Out"
                        : "Fallen in the Trial";
                }
                if (gameOverReason) {
                    gameOverReason.textContent = game.gameOverReason === "timeout"
                        ? "The sands of the hourglass have run dry."
                        : "Your strength has been spent.";
                }
                if (gameOverScore) gameOverScore.textContent = String(game.progression.score);
            }
        }
        if (levelCompleteScreen) {
            const isLevelComplete = state === GAME_STATES.LEVEL_COMPLETE;
            levelCompleteScreen.classList.toggle("hidden", !isLevelComplete);
            if (isLevelComplete) {
                const snapshot = game.getHudSnapshot();
                if (levelCompleteScore) levelCompleteScore.textContent = String(snapshot.score);
                if (levelCompleteCombat) {
                    levelCompleteCombat.textContent = `${snapshot.combatCompleted} / ${snapshot.combatTotal}`;
                }
                if (levelCompletePuzzles) {
                    levelCompletePuzzles.textContent = `${snapshot.puzzleCompleted} / ${snapshot.puzzleTotal}`;
                }
            }
        }
        if (victoryScreen) {
            const isVictory = state === GAME_STATES.VICTORY;
            victoryScreen.classList.toggle("hidden", !isVictory);
            if (isVictory) {
                const snapshot = game.getHudSnapshot();
                if (victoryScore) victoryScore.textContent = String(snapshot.score);
                if (victoryTitle) victoryTitle.textContent = `LEVEL ${game.selectedLevel.id} VICTORY`;
                if (victoryCombat) {
                    victoryCombat.textContent = `${snapshot.combatCompleted} / ${snapshot.combatTotal}`;
                }
                if (victoryPuzzles) {
                    victoryPuzzles.textContent = `${snapshot.puzzleCompleted} / ${snapshot.puzzleTotal}`;
                }
                if (victoryUnlockNote) {
                    victoryUnlockNote.textContent = game.lastCompletionResult && game.lastCompletionResult.unlockedNext
                        ? `${snapshot.levelName} conquered. The next trial is unlocked!`
                        : `All required objectives for ${snapshot.levelName} are complete.`;
                }
            }
        }
        if (modal) modal.classList.add("hidden");
        game.inputBlocked = false;
        const activeDialog = [pauseScreen, gameOverScreen, levelCompleteScreen, victoryScreen]
            .find((screen) => screen && !screen.classList.contains("hidden"));
        if (activeDialog) {
            const firstButton = activeDialog.querySelector("button:not([hidden]):not(:disabled)");
            if (firstButton) firstButton.focus();
        } else if (state === GAME_STATES.PLAYING) {
            game.canvas.focus();
        } else if (state === GAME_STATES.MAIN_MENU && startBtn) {
            startBtn.focus();
        }
        renderHud(game.getHudSnapshot());
    };

    if (continueLevel2Btn) {
        continueLevel2Btn.addEventListener("click", () => {
            if (game.setLevel(2)) {
                game.startGame();
            }
        });
    }

    if (victoryMenuBtn) {
        victoryMenuBtn.addEventListener("click", () => game.returnToMainMenu());
    }

    if (pauseResumeBtn) {
        pauseResumeBtn.addEventListener("click", () => game.resumeGame());
    }

    if (pauseRestartBtn) {
        pauseRestartBtn.addEventListener("click", () => game.restartLevel());
    }

    if (pauseMenuBtn) {
        pauseMenuBtn.addEventListener("click", () => game.returnToMainMenu());
    }

    if (gameOverRestartBtn) {
        gameOverRestartBtn.addEventListener("click", () => game.restartLevel());
    }

    if (gameOverMenuBtn) {
        gameOverMenuBtn.addEventListener("click", () => game.returnToMainMenu());
    }

    if (levelCompleteReplayBtn) {
        levelCompleteReplayBtn.addEventListener("click", () => game.restartLevel());
    }

    if (levelCompleteMenuBtn) {
        levelCompleteMenuBtn.addEventListener("click", () => game.returnToMainMenu());
    }

    if (victoryReplayBtn) {
        victoryReplayBtn.addEventListener("click", () => game.restartLevel());
    }

    if (startBtn) {
        startBtn.addEventListener("click", () => {
            if (!game.inputBlocked) game.startGame();
        });
    }

    if (howToPlayBtn && modal) {
        howToPlayBtn.addEventListener("click", () => {
            if (game.inputBlocked) return;
            game.inputBlocked = true;
            modal.classList.remove("hidden");
            if (closeModalBtn) {
                window.setTimeout(() => {
                    if (!modal.classList.contains("hidden")) closeModalBtn.focus();
                }, 0);
            }
        });
    }

    if (closeModalBtn && modal) {
        const closeHowToPlay = () => {
            modal.classList.add("hidden");
            game.inputBlocked = false;
            if (howToPlayBtn) howToPlayBtn.focus();
        };
        closeModalBtn.addEventListener("click", closeHowToPlay);
        document.addEventListener("keydown", (event) => {
            if (event.code === "Escape" && !modal.classList.contains("hidden")) {
                event.preventDefault();
                closeHowToPlay();
            }
        });
    }

    if (modal) {
        modal.addEventListener("click", (event) => {
            if (event.target === modal) {
                if (closeModalBtn) closeModalBtn.click();
                else {
                    modal.classList.add("hidden");
                    game.inputBlocked = false;
                }
            }
        });
    }
}

/**
 * Application entry point.
 */
function bootstrap() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
        console.error("Could not find #game-canvas element.");
        return;
    }

    const game = new Game(canvas);
    const audioManager = new AudioManager();
    setupUI(game, audioManager);
    window.addEventListener("pagehide", () => {
        void audioManager.destroy();
    }, { once: true });
    game.init();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
} else {
    bootstrap();
}
