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
     * Check an axis-aligned box against a rotated rectangle using separating axes.
     * @param {{x: number, y: number, width: number, height: number}} box
     * @param {number} centerX
     * @param {number} centerY
     * @param {number} width
     * @param {number} height
     * @param {number} angle
     */
    intersectsRotatedRect(box, centerX, centerY, width, height, angle) {
        const halfWidth = width / 2;
        const halfHeight = height / 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const axes = [
            [1, 0],
            [0, 1],
            [cos, sin],
            [-sin, cos],
        ];
        const corners = [
            [box.x, box.y],
            [box.x + box.width, box.y],
            [box.x + box.width, box.y + box.height],
            [box.x, box.y + box.height],
        ];

        for (const [axisX, axisY] of axes) {
            const boxProjections = corners.map(([x, y]) => x * axisX + y * axisY);
            const boxMin = Math.min(...boxProjections);
            const boxMax = Math.max(...boxProjections);
            const centerProjection = centerX * axisX + centerY * axisY;
            const radius =
                halfWidth * Math.abs(cos * axisX + sin * axisY) +
                halfHeight * Math.abs(-sin * axisX + cos * axisY);

            if (boxMax < centerProjection - radius || boxMin > centerProjection + radius) {
                return false;
            }
        }

        return true;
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
