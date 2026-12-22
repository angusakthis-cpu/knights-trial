/**
 * Reusable AABB collision detection, resolution, and debug rendering utilities.
 */
export const Collision = {
    /**
     * Check if two axis-aligned bounding boxes overlap.
     * @param {{x: number, y: number, width: number, height: number}} a
     * @param {{x: number, y: number, width: number, height: number}} b
     */
    intersects(a, b) {
        return (
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y
        );
    },

    /**
     * Resolve horizontal overlap between a moving entity and a solid AABB.
     * @param {object} entity - Entity with x, vx, and getBounds()
     * @param {{x: number, y: number, width: number, height: number}} solid
     */
    resolveHorizontal(entity, solid) {
        const box = entity.getBounds();
        if (!this.intersects(box, solid)) return false;

        const overlapLeft = box.x + box.width - solid.x;
        const overlapRight = solid.x + solid.width - box.x;

        if (overlapLeft < overlapRight) {
            entity.x -= overlapLeft;
        } else {
            entity.x += overlapRight;
        }
        entity.vx = 0;
        return true;
    },

    /**
     * Resolve vertical overlap between a moving entity and a solid AABB.
     * @param {object} entity - Entity with y, vy, isGrounded, and getBounds()
     * @param {{x: number, y: number, width: number, height: number}} solid
     */
    resolveVertical(entity, solid) {
        const box = entity.getBounds();
        if (!this.intersects(box, solid)) return false;

        const overlapTop = box.y + box.height - solid.y;
        const overlapBottom = solid.y + solid.height - box.y;

        if (overlapTop < overlapBottom && entity.vy >= 0) {
            entity.y -= overlapTop;
            entity.vy = 0;
            entity.isGrounded = true;
        } else if (overlapBottom <= overlapTop && entity.vy < 0) {
            entity.y += overlapBottom;
            entity.vy = 0;
        }
        return true;
    },

    /**
     * Render a wireframe bounding box for collision debugging.
     */
    drawDebugBox(ctx, box, color = "#4ade80") {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height));
        ctx.restore();
    },
};
