/**
 * Reusable game configuration constants for G0436 Knight's Trial.
 */

export const GAME_CONFIG = Object.freeze({
    TITLE: "Knight's Trial",
    CODE: "G0436",
    WIDTH: 960,
    HEIGHT: 540,
    TARGET_FPS: 60,
    MAX_DELTA_TIME: 0.05, // Clamp dt to 50ms to prevent physics spikes
    LEVEL2_TIMER_SECONDS: 180,
    LEVEL2_TIMER_WARNING_SECONDS: 30,
});

export const GAME_STATES = Object.freeze({
    BOOT: "BOOT",
    MAIN_MENU: "MAIN_MENU",
    TITLE: "MAIN_MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
    VICTORY: "VICTORY",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
});

export const PALETTE = Object.freeze({
    BACKGROUND: "#161824",
    GRID_LINE: "#1f2335",
    TEXT_PRIMARY: "#f0f2f8",
    TEXT_MUTED: "#8f96b3",
    ACCENT_GOLD: "#e6b84c",
    ACCENT_CRIMSON: "#d94a56",
    ACCENT_STEEL: "#5c7cfa",
});

export const INPUT_KEYS = Object.freeze({
    UP: ["ArrowUp", "KeyW"],
    DOWN: ["ArrowDown", "KeyS"],
    LEFT: ["ArrowLeft", "KeyA"],
    RIGHT: ["ArrowRight", "KeyD"],
    ACTION: ["Space", "Enter"],
    PAUSE: ["Escape", "KeyP"],
});

export const LEVELS = Object.freeze([
    {
        id: 1,
        roman: "I",
        name: "Courtyard of Ashes",
        difficulty: "Squire",
        description: "Prove your mettle among fallen battlements.",
    },
    {
        id: 2,
        roman: "II",
        name: "Iron Keep",
        difficulty: "Knight",
        description: "Navigate the fortified halls of the vanguard.",
    },
    {
        id: 3,
        roman: "III",
        name: "Sanctum of the Crown",
        difficulty: "Champion",
        description: "Face the final ordeal in the royal vault.",
    },
]);
