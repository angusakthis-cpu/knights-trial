import { GAME_CONFIG, PALETTE } from "../config/constants.js";
import { DrawUtils } from "../engine/DrawUtils.js";

/**
 * Renders the Level 2 Ancient Castle interior with gothic arches,
 * stone pillars, banners, animated torches, and purple/blue atmospheric lighting.
 */
export class Level2Castle {
    constructor() {
        this.width = GAME_CONFIG.WIDTH;
        this.height = GAME_CONFIG.HEIGHT;
        this.time = 0;

        this.solids = [
            { x: 180, y: 355, width: 140, height: 18, type: "castle_platform" },
            { x: 410, y: 295, width: 150, height: 18, type: "castle_platform" },
            { x: 650, y: 355, width: 140, height: 18, type: "castle_platform" },
        ];

        this.particles = Array.from({ length: 36 }, (_, i) => ({
            x: (i * 149) % this.width,
            y: (i * 83) % this.height,
            vy: -5 - (i % 4) * 3,
            vx: ((i % 5) - 2) * 3,
            size: 1 + (i % 2),
            phase: i * 0.6,
        }));
    }

    getSolids() {
        return this.solids;
    }

    update(dt) {
        this.time += dt;
        for (const p of this.particles) {
            p.x += (p.vx + Math.sin(this.time + p.phase) * 4) * dt;
            p.y += p.vy * dt;
            if (p.y < -6) {
                p.y = this.height + 6;
                p.x = (p.x + 97) % this.width;
            }
            if (p.x < 0) p.x = this.width;
            if (p.x > this.width) p.x = 0;
        }
    }

    render(ctx) {
        this._renderBackdrop(ctx);
        this._renderWindows(ctx);
        this._renderPillarsAndBanners(ctx);
        this._renderTorches(ctx);
        this._renderFloorAndPlatforms(ctx);
        this._renderParticles(ctx);
    }

    _renderBackdrop(ctx) {
        const grad = ctx.createLinearGradient(0, 0, 0, this.height);
        grad.addColorStop(0, "#0b0914");
        grad.addColorStop(0.55, "#151226");
        grad.addColorStop(1, "#1e1a33");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Subtle stone masonry lines
        ctx.strokeStyle = "rgba(62, 56, 94, 0.25)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let y = 48; y < 430; y += 48) {
            ctx.moveTo(0, y);
            ctx.lineTo(this.width, y);
        }
        ctx.stroke();
    }

    _renderWindows(ctx) {
        const positions = [210, 480, 750];
        for (const wx of positions) {
            // Distant kingdom twilight glow
            ctx.fillStyle = "#19203d";
            ctx.beginPath();
            ctx.arc(wx, 150, 32, Math.PI, 0);
            ctx.lineTo(wx + 32, 240);
            ctx.lineTo(wx - 32, 240);
            ctx.closePath();
            ctx.fill();

            // Window frame
            ctx.strokeStyle = "#2d2847";
            ctx.lineWidth = 3;
            ctx.stroke();

            // Moonlight shaft
            const shaft = ctx.createLinearGradient(wx, 150, wx, 430);
            shaft.addColorStop(0, "rgba(120, 145, 230, 0.14)");
            shaft.addColorStop(1, "rgba(120, 145, 230, 0)");
            ctx.fillStyle = shaft;
            ctx.beginPath();
            ctx.moveTo(wx - 28, 240);
            ctx.lineTo(wx + 28, 240);
            ctx.lineTo(wx + 68, 430);
            ctx.lineTo(wx - 68, 430);
            ctx.closePath();
            ctx.fill();
        }
    }

    _renderPillarsAndBanners(ctx) {
        const pillars = [95, 345, 615, 865];
        for (const px of pillars) {
            ctx.fillStyle = "#1a172b";
            ctx.fillRect(px - 18, 40, 36, 390);
            ctx.fillStyle = "#282340";
            ctx.fillRect(px - 24, 40, 48, 16);
            ctx.fillRect(px - 24, 414, 48, 16);
        }

        // Medieval banners
        const banners = [145, 410, 550, 815];
        for (const bx of banners) {
            ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
            ctx.beginPath();
            ctx.moveTo(bx - 12, 95);
            ctx.lineTo(bx + 12, 95);
            ctx.lineTo(bx + 12, 185);
            ctx.lineTo(bx, 200);
            ctx.lineTo(bx - 12, 185);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = PALETTE.ACCENT_GOLD;
            ctx.lineWidth = 1.5;
            ctx.stroke();
        }
    }

    _renderTorches(ctx) {
        const torches = [95, 345, 615, 865];
        for (const tx of torches) {
            const flicker = 0.85 + 0.15 * Math.sin(this.time * 10 + tx);
            const glow = ctx.createRadialGradient(tx, 230, 4, tx, 230, 85 * flicker);
            glow.addColorStop(0, "rgba(230, 184, 76, 0.36)");
            glow.addColorStop(0.5, "rgba(184, 50, 62, 0.14)");
            glow.addColorStop(1, "rgba(184, 50, 62, 0)");
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(tx, 230, 85 * flicker, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#3a3454";
            ctx.fillRect(tx - 3, 234, 6, 18);
            ctx.fillStyle = PALETTE.ACCENT_GOLD;
            ctx.beginPath();
            ctx.arc(tx, 229, 5 * flicker, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _renderFloorAndPlatforms(ctx) {
        ctx.fillStyle = "#171426";
        ctx.fillRect(0, 430, this.width, this.height - 430);
        ctx.strokeStyle = "#342e52";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 430);
        ctx.lineTo(this.width, 430);
        ctx.stroke();

        for (const s of this.solids) {
            DrawUtils.drawRect(ctx, s.x, s.y, s.width, s.height, "#25203d", PALETTE.ACCENT_GOLD, 1.5);
        }
    }

    _renderParticles(ctx) {
        for (const p of this.particles) {
            const alpha = (0.25 + 0.25 * Math.sin(this.time * 2 + p.phase)).toFixed(2);
            ctx.fillStyle = `rgba(180, 195, 245, ${alpha})`;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        }
    }
}
