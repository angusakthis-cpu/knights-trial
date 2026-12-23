import { GAME_STATES } from "../config/constants.js";

const SOUND_GROUPS = Object.freeze({
    attack: "sword",
    "enemy-hit": "impact",
    damage: "damage",
    shield: "shield",
    block: "block",
    puzzle: "puzzle",
    door: "door",
    victory: "victory",
    "game-over": "game-over",
});

/**
 * Generates lightweight fantasy ambience and effects with the Web Audio API.
 */
export class AudioManager {
    constructor() {
        this.context = null;
        this.masterGain = null;
        this.ambienceGain = null;
        this.ambienceSources = [];
        this.ambienceNodes = [];
        this.ambienceStarted = false;
        this.enabled = false;
        this.paused = false;
        this.volume = 0.4;
        this.suspendTimeout = null;
        this.lastPlayed = new Map();
        this.statusMessage = "Sound is off.";
        this.onStatusChange = null;
    }

    async setEnabled(enabled) {
        if (!enabled) {
            this.enabled = false;
            this._clearSuspendTimeout();
            this._stopAmbience();
            this._updateStatus("Sound is off.");
            await this._suspendContext();
            return false;
        }

        if (this.enabled) return true;

        try {
            if (!this.context) {
                const AudioContextClass = window.AudioContext || window.webkitAudioContext;
                if (!AudioContextClass) {
                    throw new Error("This browser does not support Web Audio.");
                }

                this.context = new AudioContextClass();
                this.masterGain = this.context.createGain();
                this.masterGain.gain.value = this.volume;
                this.masterGain.connect(this.context.destination);
            }

            await this.context.resume();
            this.enabled = true;
            if (this.paused) {
                await this._suspendContext();
                this._updateStatus("Sound is enabled and paused with the trial.");
            } else {
                this._startAmbience();
                this._updateStatus("Sound is on.");
            }
            return true;
        } catch (error) {
            this.enabled = false;
            this._stopAmbience();
            await this._suspendContext();
            this._updateStatus(`Audio unavailable: ${error.message}`);
            return false;
        }
    }

    async destroy() {
        this.enabled = false;
        this._clearSuspendTimeout();
        this._stopAmbience();
        if (this.context && this.context.state !== "closed") {
            try {
                await this.context.close();
            } catch (error) {
                this._updateStatus(`Audio could not close: ${error.message}`);
            }
        }
        this.context = null;
        this.masterGain = null;
    }

    setVolume(value) {
        if (!Number.isFinite(value)) return;
        this.volume = Math.max(0, Math.min(1, value));
        if (this.masterGain && this.context) {
            this.masterGain.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.04);
        }
        this._notifyStatus();
    }

    handleGameState(state) {
        if (state === GAME_STATES.PAUSED) {
            this.paused = true;
            this._clearSuspendTimeout();
            this._updateStatus(this.enabled ? "Sound is paused with the trial." : "Sound is off.");
            void this._suspendContext();
            return;
        }

        if (state === GAME_STATES.MAIN_MENU || state === GAME_STATES.PLAYING) {
            this.paused = false;
            this._clearSuspendTimeout();
            if (this.enabled) {
                void this._resumeContext().then((resumed) => {
                    if (!resumed) return;
                    try {
                        this._startAmbience();
                        this._updateStatus("Sound is on.");
                    } catch (error) {
                        this.enabled = false;
                        this._stopAmbience();
                        void this._suspendContext();
                        this._updateStatus(`Audio unavailable: ${error.message}`);
                    }
                });
            }
            return;
        }

        this.paused = false;
        this._setAmbienceLevel(0);
        this._clearSuspendTimeout();
        if (this.enabled) {
            this.suspendTimeout = window.setTimeout(() => {
                this.suspendTimeout = null;
                void this._suspendContext();
            }, 1200);
        }
    }

    play(eventName) {
        const group = SOUND_GROUPS[eventName];
        if (
            !group ||
            !this.enabled ||
            this.paused ||
            !this.context ||
            this.context.state !== "running"
        ) {
            return false;
        }

        const now = this.context.currentTime;
        if (now - (this.lastPlayed.get(group) ?? -Infinity) < 0.055) return false;
        this.lastPlayed.set(group, now);

        switch (group) {
            case "sword":
                this._playTone(260, { type: "sawtooth", endFrequency: 115, duration: 0.14, volume: 0.055 });
                break;
            case "impact":
                this._playTone(155, { type: "triangle", endFrequency: 72, duration: 0.12, volume: 0.075 });
                break;
            case "damage":
                this._playTone(115, { type: "sawtooth", endFrequency: 58, duration: 0.17, volume: 0.065 });
                break;
            case "shield":
                this._playTone(690, { type: "sine", duration: 0.11, volume: 0.045 });
                this._playTone(930, { type: "sine", startDelay: 0.025, duration: 0.13, volume: 0.035 });
                break;
            case "block":
                this._playTone(510, { type: "triangle", endFrequency: 760, duration: 0.1, volume: 0.05 });
                break;
            case "puzzle":
                [392, 523, 659].forEach((frequency, index) => {
                    this._playTone(frequency, {
                        type: "sine",
                        startDelay: index * 0.09,
                        duration: 0.2,
                        volume: 0.045,
                    });
                });
                break;
            case "door":
                this._playTone(105, { type: "sawtooth", endFrequency: 58, duration: 0.42, volume: 0.045 });
                break;
            case "victory":
                [523, 659, 784].forEach((frequency, index) => {
                    this._playTone(frequency, {
                        type: "triangle",
                        startDelay: index * 0.16,
                        duration: 0.38,
                        volume: 0.055,
                    });
                });
                break;
            case "game-over":
                [294, 220, 147].forEach((frequency, index) => {
                    this._playTone(frequency, {
                        type: "sine",
                        startDelay: index * 0.2,
                        duration: 0.32,
                        volume: 0.055,
                    });
                });
                break;
        }
        return true;
    }

    _startAmbience() {
        if (!this.enabled || this.paused || !this.context) return;
        if (this.ambienceStarted) {
            this._setAmbienceLevel(1);
            return;
        }

        this.ambienceGain = this.context.createGain();
        this.ambienceGain.gain.value = 0.0001;
        this.ambienceGain.connect(this.masterGain);
        const notes = [
            { frequency: 55, volume: 0.055 },
            { frequency: 82.41, volume: 0.03 },
            { frequency: 110, volume: 0.018 },
        ];

        for (const note of notes) {
            const oscillator = this.context.createOscillator();
            const gain = this.context.createGain();
            oscillator.type = "sine";
            oscillator.frequency.value = note.frequency;
            gain.gain.value = note.volume;
            oscillator.connect(gain);
            gain.connect(this.ambienceGain);
            oscillator.start();
            this.ambienceSources.push(oscillator);
            this.ambienceNodes.push(gain);
        }

        const windBuffer = this.context.createBuffer(
            1,
            this.context.sampleRate,
            this.context.sampleRate
        );
        const windData = windBuffer.getChannelData(0);
        for (let i = 0; i < windData.length; i++) {
            windData[i] = (Math.random() * 2 - 1) * 0.18;
        }
        const wind = this.context.createBufferSource();
        const filter = this.context.createBiquadFilter();
        const windGain = this.context.createGain();
        wind.buffer = windBuffer;
        wind.loop = true;
        filter.type = "lowpass";
        filter.frequency.value = 360;
        windGain.gain.value = 0.045;
        wind.connect(filter);
        filter.connect(windGain);
        windGain.connect(this.ambienceGain);
        wind.start();
        this.ambienceSources.push(wind);
        this.ambienceNodes.push(filter, windGain);

        this.ambienceStarted = true;
        this._setAmbienceLevel(1);
    }

    _setAmbienceLevel(level) {
        if (!this.ambienceGain || !this.context) return;
        this.ambienceGain.gain.setTargetAtTime(
            level,
            this.context.currentTime,
            level > 0 ? 0.25 : 0.08
        );
    }

    _stopAmbience() {
        if (!this.ambienceStarted) return;
        for (const source of this.ambienceSources) {
            source.stop();
            source.disconnect();
        }
        for (const node of this.ambienceNodes) node.disconnect();
        if (this.ambienceGain) this.ambienceGain.disconnect();
        this.ambienceSources = [];
        this.ambienceNodes = [];
        this.ambienceGain = null;
        this.ambienceStarted = false;
    }

    _playTone(frequency, options = {}) {
        const start = this.context.currentTime + (options.startDelay || 0);
        const duration = options.duration || 0.12;
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type = options.type || "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        if (options.endFrequency) {
            oscillator.frequency.exponentialRampToValueAtTime(options.endFrequency, start + duration);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(options.volume || 0.04, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        oscillator.connect(gain);
        gain.connect(this.masterGain);
        oscillator.onended = () => {
            oscillator.disconnect();
            gain.disconnect();
        };
        oscillator.start(start);
        oscillator.stop(start + duration + 0.02);
    }

    async _resumeContext() {
        if (!this.context || !this.enabled) return false;
        if (this.context.state === "running") return true;
        try {
            await this.context.resume();
            return this.context.state === "running";
        } catch (error) {
            this._updateStatus(`Audio could not resume: ${error.message}`);
            return false;
        }
    }

    async _suspendContext() {
        if (!this.context || this.context.state !== "running") return;
        try {
            await this.context.suspend();
        } catch (error) {
            this._updateStatus(`Audio could not pause: ${error.message}`);
        }
    }

    _clearSuspendTimeout() {
        if (this.suspendTimeout !== null) {
            window.clearTimeout(this.suspendTimeout);
            this.suspendTimeout = null;
        }
    }

    _updateStatus(message) {
        this.statusMessage = message;
        this._notifyStatus();
    }

    _notifyStatus() {
        if (typeof this.onStatusChange === "function") {
            this.onStatusChange({
                enabled: this.enabled,
                volume: this.volume,
                message: this.statusMessage,
            });
        }
    }
}
