/**
 * Delta-time countdown used by timed trials.
 */
export class CountdownTimer {
    constructor(durationSeconds) {
        if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
            throw new RangeError("Countdown duration must be a positive finite number.");
        }

        this.durationSeconds = durationSeconds;
        this.remainingSeconds = durationSeconds;
        this.isRunning = false;
    }

    start() {
        this.remainingSeconds = this.durationSeconds;
        this.isRunning = true;
    }

    pause() {
        this.isRunning = false;
    }

    resume() {
        if (this.remainingSeconds > 0) {
            this.isRunning = true;
        }
    }

    stop() {
        this.isRunning = false;
    }

    /**
     * Advance the countdown by elapsed game time.
     * @param {number} dt
     * @returns {boolean} True only on the frame the countdown expires.
     */
    update(dt) {
        if (!Number.isFinite(dt) || dt < 0) {
            throw new RangeError("Countdown delta must be a finite non-negative number.");
        }
        if (!this.isRunning || dt === 0) return false;

        this.remainingSeconds = Math.max(0, this.remainingSeconds - dt);
        if (this.remainingSeconds === 0) {
            this.isRunning = false;
            return true;
        }
        return false;
    }

    format() {
        const totalSeconds = Math.ceil(this.remainingSeconds);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = String(totalSeconds % 60).padStart(2, "0");
        return `${String(minutes).padStart(2, "0")}:${seconds}`;
    }
}
