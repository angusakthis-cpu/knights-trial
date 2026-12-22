import { GAME_CONFIG } from "../config/constants.js";

/**
 * Manages viewport dimensions, camera position, zoom, and world-space transforms.
 */
export class Camera {
    constructor(
        viewportWidth = GAME_CONFIG.WIDTH,
        viewportHeight = GAME_CONFIG.HEIGHT,
        worldWidth = GAME_CONFIG.WIDTH,
        worldHeight = GAME_CONFIG.HEIGHT
    ) {
        this.x = 0;
        this.y = 0;
        this.zoom = 1;
        this.viewportWidth = viewportWidth;
        this.viewportHeight = viewportHeight;
        this.worldWidth = worldWidth;
        this.worldHeight = worldHeight;
    }

    /**
     * Smoothly follow a world-space target and clamp within world bounds.
     * @param {number} targetX
     * @param {number} targetY
     * @param {number} dt
     * @param {number} smoothing
     */
    follow(targetX, targetY, dt, smoothing = 8) {
        const desiredX = targetX - this.viewportWidth / (2 * this.zoom);
        const desiredY = targetY - this.viewportHeight / (2 * this.zoom);
        const factor = 1 - Math.exp(-smoothing * dt);

        this.x += (desiredX - this.x) * factor;
        this.y += (desiredY - this.y) * factor;
        this.clamp();
    }

    clamp() {
        const maxX = Math.max(0, this.worldWidth - this.viewportWidth / this.zoom);
        const maxY = Math.max(0, this.worldHeight - this.viewportHeight / this.zoom);
        this.x = Math.min(Math.max(this.x, 0), maxX);
        this.y = Math.min(Math.max(this.y, 0), maxY);
    }

    /**
     * Apply camera transform to the 2D rendering context.
     * @param {CanvasRenderingContext2D} ctx
     */
    applyTransform(ctx) {
        ctx.save();
        ctx.scale(this.zoom, this.zoom);
        ctx.translate(-Math.round(this.x), -Math.round(this.y));
    }

    /**
     * Restore context transform after world-space rendering.
     * @param {CanvasRenderingContext2D} ctx
     */
    resetTransform(ctx) {
        ctx.restore();
    }
}
