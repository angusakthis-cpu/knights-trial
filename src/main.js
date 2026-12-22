import { GAME_STATES, LEVELS } from "./config/constants.js";
import { Game } from "./core/Game.js";

/**
 * Render level selection cards and bind click handlers.
 * @param {Game} game
 */
function setupLevelSelection(game) {
    const container = document.getElementById("level-cards");
    if (!container) return;

    LEVELS.forEach((level) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "level-card";
        card.dataset.levelId = String(level.id);
        card.setAttribute("role", "radio");
        const isSelected = level.id === game.selectedLevel.id;
        card.setAttribute("aria-checked", String(isSelected));
        if (isSelected) {
            card.classList.add("selected");
        }

        card.innerHTML = `
            <div class="level-card-header">
                <span>TRIAL ${level.roman}</span>
                <span>${level.difficulty}</span>
            </div>
            <div class="level-card-title">${level.name}</div>
            <p class="level-card-desc">${level.description}</p>
        `;

        card.addEventListener("click", () => {
            game.setLevel(level.id);
            container.querySelectorAll(".level-card").forEach((el) => {
                const active = el === card;
                el.classList.toggle("selected", active);
                el.setAttribute("aria-checked", String(active));
            });
        });

        container.appendChild(card);
    });
}

/**
 * Wire UI buttons and state synchronization to the Game instance.
 * @param {Game} game
 */
function setupUI(game) {
    const landingScreen = document.getElementById("landing-screen");
    const startBtn = document.getElementById("btn-start-game");
    const howToPlayBtn = document.getElementById("btn-how-to-play");
    const modal = document.getElementById("how-to-play-modal");
    const closeModalBtn = document.getElementById("btn-close-modal");

    setupLevelSelection(game);

    game.onStateChange = (state) => {
        if (landingScreen) {
            landingScreen.classList.toggle("hidden", state !== GAME_STATES.TITLE);
        }
    };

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
