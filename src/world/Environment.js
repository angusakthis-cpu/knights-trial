import { GAME_CONFIG, PALETTE } from "../config/constants.js";

/**
 * Renders a layered dark medieval fantasy kingdom environment.
 * Precomputes static geometry and particle pools for 60 FPS performance.
 */
export class Environment {
    constructor() {
        this.width = GAME_CONFIG.WIDTH;
        this.height = GAME_CONFIG.HEIGHT;
        this.time = 0;

        this.stars = this._createStars(48);
        this.particles = this._createDustParticles(42);
        this.fogBands = [
            { y: 310, speed: 8, offset: 0, alpha: 0.14, height: 65 },
            { y: 380, speed: -12, offset: 220, alpha: 0.18, height: 80 },
            { y: 445, speed: 15, offset: 480, alpha: 0.22, height: 95 },
        ];
    }

    _createStars(count) {
        const stars = [];
        for (let i = 0; i < count; i++) {
            stars.push({
                x: ((i * 197 + 43) % this.width),
                y: ((i * 89 + 17) % (this.height * 0.48)),
                radius: i % 5 === 0 ? 1.6 : 1,
                phase: i * 0.7,
            });
        }
        return stars;
    }

    _createDustParticles(count) {
        const particles = [];
        for (let i = 0; i < count; i++) {
            particles.push({
                x: (i * 137) % this.width,
                y: (i * 97) % this.height,
                vx: ((i % 7) - 3) * 4,
                vy: -6 - (i % 5) * 3,
                size: 1 + (i % 3) * 0.7,
                alpha: 0.2 + (i % 4) * 0.12,
                phase: i * 0.5,
                isEmber: i % 6 === 0,
            });
        }
        return particles;
    }

    /**
     * Advance environmental animations (fog, particles, torch flicker).
     * @param {number} dt
     */
    update(dt) {
        this.time += dt;

        for (const band of this.fogBands) {
            band.offset = (band.offset + band.speed * dt + this.width) % this.width;
        }

        for (const p of this.particles) {
            p.x += (p.vx + Math.sin(this.time * 0.8 + p.phase) * 5) * dt;
            p.y += p.vy * dt;

            if (p.y < -8) {
                p.y = this.height + 8;
                p.x = (p.x + 113) % this.width;
            }
            if (p.x < -8) p.x = this.width + 8;
            if (p.x > this.width + 8) p.x = -8;
        }
    }

    /**
     * Render all environment layers back-to-front.
     * @param {CanvasRenderingContext2D} ctx
     */
    render(ctx) {
        this._renderSkyAndMoon(ctx);
        this._renderMountainLayer(ctx, 270, 55, "#15192b", 0.011, 0.4);
        this._renderMountainLayer(ctx, 315, 48, "#111423", 0.015, 1.8);
        this._renderDistantCastle(ctx);
        this._renderMountainLayer(ctx, 365, 34, "#0d101c", 0.02, 3.1);
        this._renderFogLayer(ctx, this.fogBands[0]);
        this._renderStoneStructures(ctx);
        this._renderFogLayer(ctx, this.fogBands[1]);
        this._renderGroundAndDecorations(ctx);
        this._renderFogLayer(ctx, this.fogBands[2]);
        this._renderParticles(ctx);
    }

    _renderSkyAndMoon(ctx) {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, this.height * 0.72);
        skyGrad.addColorStop(0, "#080910");
        skyGrad.addColorStop(0.55, "#121524");
        skyGrad.addColorStop(1, "#1c2036");
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Twinkling stars
        for (const star of this.stars) {
            const twinkle = 0.35 + 0.45 * Math.sin(this.time * 1.4 + star.phase);
            ctx.fillStyle = `rgba(232, 223, 200, ${twinkle.toFixed(2)})`;
            ctx.fillRect(star.x, star.y, star.radius, star.radius);
        }

        // Moon & atmospheric halo
        const moonX = this.width * 0.76;
        const moonY = 98;
        const halo = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 130);
        halo.addColorStop(0, "rgba(220, 228, 248, 0.24)");
        halo.addColorStop(0.5, "rgba(130, 150, 200, 0.08)");
        halo.addColorStop(1, "rgba(130, 150, 200, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 130, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#e6e9f2";
        ctx.beginPath();
        ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
        ctx.fill();
    }

    _renderMountainLayer(ctx, baseY, amplitude, color, freq, phase) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, this.height);

        for (let x = 0; x <= this.width; x += 24) {
            const y =
                baseY -
                Math.sin(x * freq + phase) * amplitude -
                Math.cos(x * freq * 2.3 + phase) * (amplitude * 0.4);
            ctx.lineTo(x, y);
        }

        ctx.lineTo(this.width, this.height);
        ctx.closePath();
        ctx.fill();
    }

    _renderDistantCastle(ctx) {
        const cx = 630;
        const baseY = 335;

        ctx.fillStyle = "#0b0d17";
        // Main keep & curtain walls
        ctx.fillRect(cx - 80, baseY - 68, 160, 68);
        ctx.fillRect(cx - 32, baseY - 118, 64, 118);

        // Flanking towers & spires
        const towers = [
            { x: cx - 92, w: 26, h: 92 },
            { x: cx + 66, w: 26, h: 92 },
            { x: cx - 12, w: 24, h: 142 },
        ];

        for (const t of towers) {
            ctx.fillRect(t.x, baseY - t.h, t.w, t.h);
            ctx.beginPath();
            ctx.moveTo(t.x - 3, baseY - t.h);
            ctx.lineTo(t.x + t.w / 2, baseY - t.h - 26);
            ctx.lineTo(t.x + t.w + 3, baseY - t.h);
            ctx.closePath();
            ctx.fill();
        }

        // Distant warm castle windows
        ctx.fillStyle = PALETTE.ACCENT_GOLD;
        const windows = [
            [cx - 4, baseY - 105],
            [cx - 18, baseY - 82],
            [cx + 12, baseY - 82],
            [cx - 82, baseY - 66],
            [cx + 76, baseY - 66],
        ];
        for (const [wx, wy] of windows) {
            ctx.fillRect(wx, wy, 4, 7);
        }
    }

    _renderStoneStructures(ctx) {
        const groundY = 430;

        // Left ruined stone archway
        ctx.fillStyle = "#191c2b";
        ctx.fillRect(72, groundY - 140, 28, 140);
        ctx.fillRect(172, groundY - 125, 28, 125);
        ctx.fillRect(66, groundY - 148, 140, 20);

        // Stone block highlights
        ctx.strokeStyle = "#292e44";
        ctx.lineWidth = 1;
        ctx.strokeRect(72, groundY - 140, 28, 140);
        ctx.strokeRect(172, groundY - 125, 28, 125);

        // Right weathered parapet wall with crenellations
        ctx.fillStyle = "#171a28";
        ctx.fillRect(740, groundY - 78, 220, 78);
        for (let x = 746; x < 950; x += 36) {
            ctx.fillRect(x, groundY - 96, 22, 18);
        }
    }

    _renderGroundAndDecorations(ctx) {
        const groundY = 430;

        // Stone courtyard floor
        const floorGrad = ctx.createLinearGradient(0, groundY, 0, this.height);
        floorGrad.addColorStop(0, "#1c2030");
        floorGrad.addColorStop(1, "#0b0c13");
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, groundY, this.width, this.height - groundY);

        // Flagstone seams
        ctx.strokeStyle = "#282d42";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(this.width, groundY);
        for (let y = groundY + 26; y < this.height; y += 28) {
            ctx.moveTo(0, y);
            ctx.lineTo(this.width, y);
        }
        ctx.stroke();

        // Flickering torchlight braziers
        this._renderBrazier(ctx, 136, groundY - 6);
        this._renderBrazier(ctx, 820, groundY - 6);
    }

    _renderBrazier(ctx, x, y) {
        const flicker = 0.85 + 0.15 * Math.sin(this.time * 9 + x);
        const glowRadius = 68 * flicker;

        const glow = ctx.createRadialGradient(x, y - 16, 4, x, y - 16, glowRadius);
        glow.addColorStop(0, "rgba(230, 184, 76, 0.42)");
        glow.addColorStop(0.5, "rgba(217, 74, 86, 0.16)");
        glow.addColorStop(1, "rgba(217, 74, 86, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y - 16, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Iron stand & bowl
        ctx.fillStyle = "#2b2f44";
        ctx.fillRect(x - 4, y - 14, 8, 20);
        ctx.fillRect(x - 10, y - 18, 20, 6);

        // Layered flame with a warm core.
        ctx.save();
        ctx.translate(x, y - 22);
        ctx.scale(0.8 + flicker * 0.25, flicker);
        ctx.fillStyle = PALETTE.ACCENT_CRIMSON;
        ctx.beginPath();
        ctx.moveTo(0, 7);
        ctx.quadraticCurveTo(-9, -2, -1, -14);
        ctx.quadraticCurveTo(0, -9, 5, -15);
        ctx.quadraticCurveTo(12, -3, 0, 7);
        ctx.fill();
        ctx.fillStyle = PALETTE.ACCENT_GOLD;
        ctx.beginPath();
        ctx.moveTo(0, 6);
        ctx.quadraticCurveTo(-5, 0, 0, -8);
        ctx.quadraticCurveTo(7, 0, 0, 6);
        ctx.fill();
        ctx.restore();
    }

    _renderFogLayer(ctx, band) {
        const grad = ctx.createLinearGradient(0, band.y, 0, band.y + band.height);
        grad.addColorStop(0, "rgba(28, 34, 54, 0)");
        grad.addColorStop(0.5, `rgba(140, 156, 196, ${band.alpha})`);
        grad.addColorStop(1, "rgba(28, 34, 54, 0)");

        ctx.fillStyle = grad;
        ctx.fillRect(0, band.y, this.width, band.height);
    }

    _renderParticles(ctx) {
        for (const p of this.particles) {
            const pulse = 0.6 + 0.4 * Math.sin(this.time * 2.2 + p.phase);
            const alpha = (p.alpha * pulse).toFixed(2);
            ctx.fillStyle = p.isEmber
                ? `rgba(230, 184, 76, ${alpha})`
                : `rgba(210, 220, 245, ${alpha})`;
            ctx.fillRect(p.x, p.y, p.size, p.size);
        }
    }
}
