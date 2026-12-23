import { GAME_STATES, LEVELS } from "./config/constants.js";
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
function setupUI(game) {
    const landingScreen = document.getElementById("landing-screen");
    const victoryScreen = document.getElementById("victory-screen");
    const victoryScore = document.getElementById("victory-score");
    const victoryTitle = document.getElementById("victory-title");
    const victoryCombat = document.getElementById("victory-combat");
    const victoryPuzzles = document.getElementById("victory-puzzles");
    const victoryUnlockNote = document.getElementById("victory-unlock-note");
    const continueLevel2Btn = document.getElementById("btn-continue-level2");
    const victoryMenuBtn = document.getElementById("btn-victory-menu");
    const startBtn = document.getElementById("btn-start-game");
    const howToPlayBtn = document.getElementById("btn-how-to-play");
    const modal = document.getElementById("how-to-play-modal");
    const closeModalBtn = document.getElementById("btn-close-modal");

    setupLevelSelection(game);

    game.onStateChange = (state) => {
        if (landingScreen) {
            landingScreen.classList.toggle("hidden", state !== GAME_STATES.TITLE);
            if (state === GAME_STATES.TITLE) {
                renderLevelCards(game);
            }
        }
        if (victoryScreen) {
            const isVictory = state === GAME_STATES.VICTORY;
            victoryScreen.classList.toggle("hidden", !isVictory);
            if (isVictory) {
                const isLevel2 = game.selectedLevel.id === 2;
                if (victoryScore) victoryScore.textContent = String(game.progression.score);
                if (victoryTitle) victoryTitle.textContent = `LEVEL ${game.selectedLevel.id} COMPLETED`;
                if (victoryCombat) victoryCombat.textContent = isLevel2 ? "2 / 2" : "1 / 1";
                if (victoryPuzzles) victoryPuzzles.textContent = isLevel2 ? "6 / 6" : "3 / 3";
                if (victoryUnlockNote) {
                    victoryUnlockNote.textContent = isLevel2
                        ? "Both combat waves and all castle objectives cleared!"
                        : "Level 2: Iron Keep Unlocked!";
                }
                if (continueLevel2Btn) continueLevel2Btn.hidden = isLevel2;
            }
        }
    };

    if (continueLevel2Btn) {
        continueLevel2Btn.addEventListener("click", () => {
            if (game.setLevel(2)) {
                game.startGame();
            }
        });
    }

    if (victoryMenuBtn) {
        victoryMenuBtn.addEventListener("click", () => game.returnToTitle());
    }

    if (startBtn) {
        startBtn.addEventListener("click", () => game.startGame());
    }

    if (howToPlayBtn && modal) {
        howToPlayBtn.addEventListener("click", () => modal.classList.remove("hidden"));
    }

    if (closeModalBtn && modal) {
        closeModalBtn.addEventListener("click", () => modal.classList.add("hidden"));
    }

    if (modal) {
        modal.addEventListener("click", (event) => {
            if (event.target === modal) {
                modal.classList.add("hidden");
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
    setupUI(game);
    game.init();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
} else {
    bootstrap();
}
