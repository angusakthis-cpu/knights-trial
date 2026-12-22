/**
 * Reusable Canvas 2D drawing and sprite rendering utilities.
 */
export const DrawUtils = {
    clearCanvas(ctx, width, height) {
        ctx.clearRect(0, 0, width, height);
    },

    drawRect(ctx, x, y, width, height, fillStyle = null, strokeStyle = null, lineWidth = 1) {
        if (fillStyle) {
            ctx.fillStyle = fillStyle;
            ctx.fillRect(x, y, width, height);
        }
        if (strokeStyle) {
            ctx.strokeStyle = strokeStyle;
            ctx.lineWidth = lineWidth;
            ctx.strokeRect(x, y, width, height);
        }
    },

    drawText(ctx, text, x, y, options = {}) {
        const {
            color = "#f0f2f8",
            font = "16px system-ui, sans-serif",
            align = "left",
            baseline = "alphabetic",
        } = options;

        ctx.fillStyle = color;
        ctx.font = font;
        ctx.textAlign = align;
        ctx.textBaseline = baseline;
        ctx.fillText(text, x, y);
    },

    /**
     * Render a sprite or sprite-sheet frame with optional horizontal flip.
     */
    drawSprite(ctx, image, sx, sy, sw, sh, dx, dy, dw = sw, dh = sh, flipX = false) {
        if (!image) return;

        ctx.save();
        if (flipX) {
            ctx.translate(dx + dw, dy);
            ctx.scale(-1, 1);
            ctx.drawImage(image, sx, sy, sw, sh, 0, 0, dw, dh);
        } else {
            ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
        }
        ctx.restore();
    },
};
