import { Game } from "./core/Game.js";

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
    game.init();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
} else {
    bootstrap();
}
