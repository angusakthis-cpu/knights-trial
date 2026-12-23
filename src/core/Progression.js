const STORAGE_KEY = "g0436_knights_trial_progress";

/**
 * Manages level unlocking, score, and localStorage persistence.
 */
export class Progression {
    constructor() {
        this.unlockedLevel = 1;
        this.score = 0;
        this.completedLevels = [];
        this.load();
    }

    load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const data = JSON.parse(raw);
            if (typeof data.unlockedLevel === "number") {
                this.unlockedLevel = Math.max(1, data.unlockedLevel);
            }
            if (typeof data.score === "number") {
                this.score = Math.max(0, data.score);
            }
            if (Array.isArray(data.completedLevels)) {
                this.completedLevels = data.completedLevels;
            }
        } catch {
            // Ignore malformed storage
        }
    }

    save() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    unlockedLevel: this.unlockedLevel,
                    score: this.score,
                    completedLevels: this.completedLevels,
                })
            );
        } catch {
            // Ignore storage quota errors
        }
    }

    isLevelUnlocked(levelId) {
        return levelId <= this.unlockedLevel;
    }

    isLevelCompleted(levelId) {
        return this.completedLevels.includes(levelId);
    }

    addScore(points) {
        if (!Number.isSafeInteger(points) || points < 0) {
            throw new RangeError("Score points must be a non-negative safe integer.");
        }
        if (points === 0) return;

        this.score += points;
        this.save();
    }

    /**
     * Record level completion, award points once, and unlock the next level.
     * @returns {{ newlyCompleted: boolean, unlockedNext: boolean }}
     */
    completeLevel(levelId, points = 300) {
        const alreadyCompleted = this.isLevelCompleted(levelId);
        let unlockedNext = false;

        if (!alreadyCompleted) {
            this.completedLevels.push(levelId);
            this.score += points;
        }

        if (this.unlockedLevel < levelId + 1) {
            this.unlockedLevel = levelId + 1;
            unlockedNext = true;
        }

        this.save();
        return { newlyCompleted: !alreadyCompleted, unlockedNext };
    }
}
