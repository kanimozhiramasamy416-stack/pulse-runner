const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startOverlay = document.getElementById("start-overlay");
const startBtn = document.getElementById("start-btn");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");
const soundBtn = document.getElementById("sound-btn");
const touchLeft = document.getElementById("touch-left");
const touchRight = document.getElementById("touch-right");
const touchJump = document.getElementById("touch-jump");

class SoundManager {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.bgmInterval = null;
        this.bgmStep = 0;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    playTone(freq, duration, type = "sine", volume = 0.12) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(volume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playJump() {
        this.playTone(420, 0.12, "triangle", 0.12);
    }

    playCollect() {
        this.playTone(660, 0.09, "sine", 0.12);
        setTimeout(() => this.playTone(880, 0.12, "sine", 0.12), 60);
    }

    playSwitch() {
        this.playTone(520, 0.14, "square", 0.08);
    }

    playHit() {
        this.playTone(150, 0.22, "sawtooth", 0.14);
    }

    playWin() {
        [523, 659, 784, 1046].forEach((freq, idx) => {
            setTimeout(() => this.playTone(freq, 0.18, "triangle", 0.12), idx * 90);
        });
    }

    startBGM() {
        this.init();
        if (this.bgmInterval) return;
        const notes = [110, 110, 146, 130, 110, 110, 164, 146];
        this.bgmInterval = setInterval(() => {
            if (!this.enabled || gameState !== "playing") return;
            const freq = notes[this.bgmStep % notes.length];
            this.playTone(freq, 0.18, "triangle", 0.045);
            this.bgmStep += 1;
        }, 260);
    }

    toggle() {
        this.enabled = !this.enabled;
        soundBtn.textContent = this.enabled ? "Sound: ON" : "Sound: OFF";
        soundBtn.classList.toggle("muted", !this.enabled);
    }
}

const sound = new SoundManager();

const GROUND_Y = canvas.height - 80;

class Player {
    constructor(x, groundY) {
        this.width = 44;
        this.height = 44;
        this.groundY = groundY;
        this.x = x;
        this.y = groundY - this.height;
        this.vx = 0;
        this.vy = 0;
        this.speed = 320;
        this.jumpForce = -620;
        this.gravity = 1600;
        this.isGrounded = true;
        this.color = "#00f0ff";
        this.trail = [];
        this.animTime = 0;
    }

    reset(x) {
        this.x = x;
        this.y = this.groundY - this.height;
        this.vx = 0;
        this.vy = 0;
        this.isGrounded = true;
        this.trail = [];
    }

    /**
     * Update player position based on keyboard input and pulse state.
     * @param {number} deltaTime
     * @param {Set<string>} activeKeys
     * @param {boolean} canMove
     */
    update(deltaTime, activeKeys, canMove) {
        if (!canMove) {
            this.vx = 0;
            return;
        }

        // Horizontal movement
        let moveDir = 0;
        if (activeKeys.has("ArrowLeft") || activeKeys.has("KeyA")) {
            moveDir -= 1;
        }
        if (activeKeys.has("ArrowRight") || activeKeys.has("KeyD")) {
            moveDir += 1;
        }
        this.vx = moveDir * this.speed;
        this.x += this.vx * deltaTime;

        // Keep player inside the game area
        this.x = Math.max(0, Math.min(canvas.width - this.width, this.x));

        // Jump
        if (
            this.isGrounded &&
            (activeKeys.has("Space") || activeKeys.has("ArrowUp") || activeKeys.has("KeyW"))
        ) {
            this.vy = this.jumpForce;
            this.isGrounded = false;
            sound.playJump();
        }

        // Gravity & ground collision
        this.vy += this.gravity * deltaTime;
        this.y += this.vy * deltaTime;

        if (this.y >= this.groundY - this.height) {
            this.y = this.groundY - this.height;
            this.vy = 0;
            this.isGrounded = true;
        }

        // Update motion trail
        this.animTime += deltaTime;
        if (Math.abs(this.vx) > 10 || !this.isGrounded) {
            this.trail.push({ x: this.x, y: this.y, alpha: 0.45 });
            if (this.trail.length > 6) {
                this.trail.shift();
            }
        }
        for (const t of this.trail) {
            t.alpha -= deltaTime * 2.2;
        }
        this.trail = this.trail.filter((t) => t.alpha > 0);
    }

    /**
     * Draw the player character on the 2D canvas.
     * @param {CanvasRenderingContext2D} context
     */
    draw(context) {
        context.save();

        // Motion trail
        for (const t of this.trail) {
            context.fillStyle = `rgba(0, 240, 255, ${t.alpha * 0.45})`;
            context.beginPath();
            context.roundRect(t.x, t.y, this.width, this.height, 8);
            context.fill();
        }

        // Subtle squash/stretch based on vertical velocity
        const stretchY = this.isGrounded ? 1 : Math.max(0.88, Math.min(1.12, 1 - this.vy * 0.00018));
        const stretchX = 2 - stretchY;
        const drawW = this.width * stretchX;
        const drawH = this.height * stretchY;
        const drawX = this.x + (this.width - drawW) / 2;
        const drawY = this.y + (this.height - drawH);

        // Neon glow
        context.shadowColor = "rgba(0, 240, 255, 0.7)";
        context.shadowBlur = 16;

        // Main body
        context.fillStyle = this.color;
        context.beginPath();
        context.roundRect(drawX, drawY, drawW, drawH, 8);
        context.fill();

        // Visor / eye facing right
        context.shadowBlur = 0;
        context.fillStyle = "#0b0e14";
        context.beginPath();
        context.roundRect(drawX + drawW * 0.5, drawY + drawH * 0.22, drawW * 0.36, drawH * 0.22, 4);
        context.fill();

        context.restore();
    }
}

const player = new Player(120, GROUND_Y);

class PulseSystem {
    constructor() {
        this.safeDuration = 4.0;
        this.dangerDuration = 1.8;
        this.state = "safe"; // "safe" | "danger"
        this.timer = this.safeDuration;
        this.pulsePhase = 0;
        this.dynamicMode = false;
        this.cycleCount = 0;
        this.shockwaveRadius = 0;
        this.shockwaveAlpha = 0;
        this.shockwaveColor = "#00ff9d";
    }

    reset() {
        this.state = "safe";
        this.timer = this.safeDuration;
        this.pulsePhase = 0;
        this.cycleCount = 0;
        this.shockwaveRadius = 0;
        this.shockwaveAlpha = 0;
    }

    /**
     * Advance the pulse timer and toggle between safe and danger periods.
     * @param {number} deltaTime
     */
    update(deltaTime) {
        this.timer -= deltaTime;
        this.pulsePhase += deltaTime * (this.state === "danger" ? 8 : 3);

        if (this.shockwaveAlpha > 0) {
            this.shockwaveRadius += deltaTime * 680;
            this.shockwaveAlpha = Math.max(0, this.shockwaveAlpha - deltaTime * 1.4);
        }

        if (this.timer <= 0) {
            if (this.state === "safe") {
                this.state = "danger";
                this.timer = this.dangerDuration;
                this.shockwaveColor = "#ff2e63";
            } else {
                this.state = "safe";
                this.cycleCount += 1;
                if (this.dynamicMode) {
                    // Gradually tighten safe window and extend danger window
                    this.safeDuration = Math.max(1.4, 2.6 - this.cycleCount * 0.25);
                    this.dangerDuration = Math.min(2.4, 1.6 + this.cycleCount * 0.15);
                }
                this.timer = this.safeDuration;
                this.shockwaveColor = "#00ff9d";
            }
            this.shockwaveRadius = 10;
            this.shockwaveAlpha = 0.6;
        }
    }

    get isDanger() {
        return this.state === "danger";
    }

    get duration() {
        return this.isDanger ? this.dangerDuration : this.safeDuration;
    }

    get progress() {
        return Math.max(0, Math.min(1, this.timer / this.duration));
    }

    /**
     * Draw clear visual indicators for safe and dangerous pulse periods.
     * @param {CanvasRenderingContext2D} context
     */
    draw(context) {
        const isDanger = this.isDanger;
        const accentColor = isDanger ? "#ff2e63" : "#00ff9d";
        const label = isDanger ? "DANGER PULSE" : "SAFE PULSE";

        context.save();

        // Expanding shockwave ring on pulse transition
        if (this.shockwaveAlpha > 0) {
            context.strokeStyle = this.shockwaveColor;
            context.globalAlpha = this.shockwaveAlpha;
            context.lineWidth = 4;
            context.beginPath();
            context.arc(canvas.width / 2, canvas.height / 2, this.shockwaveRadius, 0, Math.PI * 2);
            context.stroke();
            context.globalAlpha = 1;
        }

        // Subtle screen-edge pulse glow during danger
        if (isDanger) {
            const alpha = 0.14 + 0.08 * Math.sin(this.pulsePhase);
            context.strokeStyle = `rgba(255, 46, 99, ${alpha + 0.25})`;
            context.lineWidth = 10;
            context.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
        }

        // Top-center status pill
        const pillWidth = 240;
        const pillHeight = 46;
        const pillX = (canvas.width - pillWidth) / 2;
        const pillY = 18;

        context.fillStyle = "rgba(17, 22, 34, 0.88)";
        context.strokeStyle = accentColor;
        context.lineWidth = 2;
        context.beginPath();
        context.roundRect(pillX, pillY, pillWidth, pillHeight, 23);
        context.fill();
        context.stroke();

        // Status dot
        context.fillStyle = accentColor;
        context.shadowColor = accentColor;
        context.shadowBlur = 10;
        context.beginPath();
        context.arc(pillX + 24, pillY + pillHeight / 2, 6, 0, Math.PI * 2);
        context.fill();
        context.shadowBlur = 0;

        // Status text
        context.fillStyle = "#e6edf3";
        context.font = "bold 14px system-ui, sans-serif";
        context.textAlign = "left";
        context.textBaseline = "middle";
        context.fillText(label, pillX + 40, pillY + 17);

        // Countdown timer bar inside pill
        const barX = pillX + 40;
        const barY = pillY + 30;
        const barWidth = pillWidth - 60;
        const barHeight = 5;

        context.fillStyle = "rgba(255, 255, 255, 0.12)";
        context.beginPath();
        context.roundRect(barX, barY, barWidth, barHeight, 3);
        context.fill();

        context.fillStyle = accentColor;
        context.beginPath();
        context.roundRect(barX, barY, barWidth * this.progress, barHeight, 3);
        context.fill();

        context.restore();
    }
}

const pulseSystem = new PulseSystem();
const activeKeys = new Set();

class Obstacle {
    constructor({
        x,
        y = null,
        width = 36,
        height = 42,
        type = "block",
        moveRange = 0,
        moveSpeed = 0,
        moveAxis = "x",
        movePhase = 0,
    }) {
        this.baseX = x;
        this.x = x;
        this.width = width;
        this.height = height;
        this.baseY = y !== null ? y : GROUND_Y - height;
        this.y = this.baseY;
        this.type = type; // "block" | "spike" | "floating" | "moving"
        this.moveRange = moveRange;
        this.moveSpeed = moveSpeed;
        this.moveAxis = moveAxis; // "x" | "y" | "diagonal"
        this.movePhase = movePhase;
        this.moveTime = movePhase;
        this.passed = false;
    }

    update(deltaTime) {
        if (this.type === "moving" && this.moveRange > 0) {
            this.moveTime += deltaTime * this.moveSpeed;
            if (this.moveAxis === "y") {
                this.y = this.baseY + Math.sin(this.moveTime) * this.moveRange;
            } else if (this.moveAxis === "diagonal") {
                this.x = this.baseX + Math.sin(this.moveTime) * this.moveRange;
                this.y = this.baseY + Math.cos(this.moveTime) * (this.moveRange * 0.6);
            } else {
                this.x = this.baseX + Math.sin(this.moveTime) * this.moveRange;
            }
        }
    }

    reset() {
        this.x = this.baseX;
        this.y = this.baseY;
        this.moveTime = this.movePhase;
        this.passed = false;
    }

    draw(context) {
        context.save();

        if (this.type === "spike") {
            context.fillStyle = "#ff2e63";
            context.shadowColor = "rgba(255, 46, 99, 0.65)";
            context.shadowBlur = 12;
            context.beginPath();
            context.moveTo(this.x, this.y + this.height);
            context.lineTo(this.x + this.width / 2, this.y);
            context.lineTo(this.x + this.width, this.y + this.height);
            context.closePath();
            context.fill();
        } else if (this.type === "floating") {
            context.fillStyle = "#b5179e";
            context.shadowColor = "rgba(181, 23, 158, 0.65)";
            context.shadowBlur = 14;
            context.beginPath();
            context.roundRect(this.x, this.y, this.width, this.height, 8);
            context.fill();
        } else if (this.type === "moving") {
            context.fillStyle = "#ffd166";
            context.shadowColor = "rgba(255, 209, 102, 0.65)";
            context.shadowBlur = 14;
            context.beginPath();
            context.roundRect(this.x, this.y, this.width, this.height, 6);
            context.fill();
        } else {
            context.fillStyle = "#ff9f1c";
            context.shadowColor = "rgba(255, 159, 28, 0.55)";
            context.shadowBlur = 12;
            context.beginPath();
            context.roundRect(this.x, this.y, this.width, this.height, 6);
            context.fill();
        }

        context.restore();
    }
}

class Goal {
    constructor(x) {
        this.width = 40;
        this.height = 72;
        this.x = x;
        this.y = GROUND_Y - this.height;
    }

    draw(context) {
        context.save();
        context.fillStyle = "rgba(0, 255, 157, 0.2)";
        context.strokeStyle = "#00ff9d";
        context.lineWidth = 3;
        context.shadowColor = "rgba(0, 255, 157, 0.6)";
        context.shadowBlur = 16;
        context.beginPath();
        context.roundRect(this.x, this.y, this.width, this.height, 8);
        context.fill();
        context.stroke();

        context.shadowBlur = 0;
        context.fillStyle = "#00ff9d";
        context.font = "bold 12px system-ui, sans-serif";
        context.textAlign = "center";
        context.fillText("GOAL", this.x + this.width / 2, this.y - 10);
        context.restore();
    }
}

class Switch {
    constructor(x, targetGateId) {
        this.width = 32;
        this.height = 18;
        this.x = x;
        this.y = GROUND_Y - this.height;
        this.targetGateId = targetGateId;
        this.activated = false;
    }

    reset() {
        this.activated = false;
    }

    draw(context) {
        context.save();
        const color = this.activated ? "#00ff9d" : "#00b8ff";
        context.fillStyle = color;
        context.shadowColor = color;
        context.shadowBlur = 12;
        context.beginPath();
        context.roundRect(this.x, this.y, this.width, this.height, 4);
        context.fill();

        context.shadowBlur = 0;
        context.fillStyle = "#e6edf3";
        context.font = "bold 11px system-ui, sans-serif";
        context.textAlign = "center";
        context.fillText(this.activated ? "ON" : "SWITCH", this.x + this.width / 2, this.y - 8);
        context.restore();
    }
}

class Gate {
    constructor(id, x, objectiveType = "switch", requiredScore = 0, label = "") {
        this.id = id;
        this.x = x;
        this.width = 18;
        this.height = 140;
        this.y = GROUND_Y - this.height;
        this.objectiveType = objectiveType; // "switch" | "collect_all" | "score"
        this.requiredScore = requiredScore;
        this.label = label;
        this.isOpen = false;
    }

    reset() {
        this.isOpen = false;
    }

    draw(context) {
        if (this.isOpen) {
            return;
        }
        context.save();
        const isSpecial = this.objectiveType !== "switch";
        const strokeColor = isSpecial ? "#ffd166" : "#ff2e63";
        const fillColor = isSpecial ? "rgba(255, 209, 102, 0.25)" : "rgba(255, 46, 99, 0.35)";

        context.fillStyle = fillColor;
        context.strokeStyle = strokeColor;
        context.lineWidth = 3;
        context.shadowColor = strokeColor;
        context.shadowBlur = 14;
        context.beginPath();
        context.roundRect(this.x, this.y, this.width, this.height, 4);
        context.fill();
        context.stroke();

        if (this.label) {
            context.shadowBlur = 0;
            context.fillStyle = strokeColor;
            context.font = "bold 11px system-ui, sans-serif";
            context.textAlign = "center";
            context.fillText(this.label, this.x + this.width / 2, this.y - 10);
        }

        context.restore();
    }
}

const level1Obstacles = [
    new Obstacle({ x: 240, width: 36, height: 42, type: "block" }),
    new Obstacle({ x: 400, width: 36, height: 44, type: "spike" }),
    new Obstacle({ x: 540, y: GROUND_Y - 105, width: 54, height: 24, type: "floating" }),
    new Obstacle({ x: 700, width: 34, height: 40, type: "moving", moveRange: 45, moveSpeed: 2.5 }),
];
const level1Goal = new Goal(860);

const level2Obstacles = [
    new Obstacle({ x: 260, width: 34, height: 44, type: "spike" }),
    new Obstacle({ x: 480, y: GROUND_Y - 105, width: 54, height: 24, type: "floating" }),
    new Obstacle({ x: 660, width: 34, height: 40, type: "moving", moveRange: 40, moveSpeed: 2.8 }),
];
const level2Switches = [
    new Switch(180, "gate1"),
    new Switch(560, "gate2"),
];
const level2Gates = [
    new Gate("gate1", 390),
    new Gate("gate2", 790),
];
const level2Goal = new Goal(860);

const level3Obstacles = [
    new Obstacle({ x: 230, width: 34, height: 42, type: "moving", moveRange: 50, moveSpeed: 3.0, moveAxis: "x" }),
    new Obstacle({ x: 390, y: GROUND_Y - 90, width: 36, height: 36, type: "moving", moveRange: 50, moveSpeed: 3.2, moveAxis: "y" }),
    new Obstacle({ x: 550, y: GROUND_Y - 80, width: 34, height: 34, type: "moving", moveRange: 55, moveSpeed: 2.8, moveAxis: "diagonal", movePhase: 1.2 }),
    new Obstacle({ x: 720, width: 34, height: 44, type: "moving", moveRange: 55, moveSpeed: 3.5, moveAxis: "x", movePhase: Math.PI }),
];
const level3Goal = new Goal(860);

const level4Obstacles = [
    new Obstacle({ x: 200, width: 32, height: 44, type: "spike" }),
    new Obstacle({ x: 330, width: 34, height: 40, type: "moving", moveRange: 55, moveSpeed: 3.6, moveAxis: "x" }),
    new Obstacle({ x: 480, y: GROUND_Y - 105, width: 54, height: 24, type: "floating" }),
    new Obstacle({ x: 580, y: GROUND_Y - 85, width: 34, height: 34, type: "moving", moveRange: 50, moveSpeed: 3.4, moveAxis: "y" }),
    new Obstacle({ x: 730, y: GROUND_Y - 75, width: 34, height: 34, type: "moving", moveRange: 50, moveSpeed: 3.8, moveAxis: "diagonal", movePhase: 0.8 }),
];
const level4Goal = new Goal(860);

class Reward {
    constructor(x, y, type = "coin") {
        this.x = x;
        this.baseY = y;
        this.y = y;
        this.width = 22;
        this.height = 22;
        this.type = type; // "coin" | "star"
        this.value = type === "star" ? 150 : 100;
        this.collected = false;
        this.bobTime = x * 0.02;
    }

    update(deltaTime) {
        if (this.collected) {
            return;
        }
        this.bobTime += deltaTime * 4;
        this.y = this.baseY + Math.sin(this.bobTime) * 4;
    }

    reset() {
        this.collected = false;
        this.y = this.baseY;
    }

    draw(context) {
        if (this.collected) {
            return;
        }
        context.save();
        const cx = this.x + this.width / 2;
        const cy = this.y + this.height / 2;

        if (this.type === "star") {
            context.fillStyle = "#00f0ff";
            context.shadowColor = "rgba(0, 240, 255, 0.8)";
            context.shadowBlur = 12;
            context.beginPath();
            for (let i = 0; i < 5; i++) {
                const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
                const innerAngle = outerAngle + Math.PI / 5;
                const ox = cx + Math.cos(outerAngle) * 11;
                const oy = cy + Math.sin(outerAngle) * 11;
                const ix = cx + Math.cos(innerAngle) * 5;
                const iy = cy + Math.sin(innerAngle) * 5;
                if (i === 0) context.moveTo(ox, oy);
                else context.lineTo(ox, oy);
                context.lineTo(ix, iy);
            }
            context.closePath();
            context.fill();
        } else {
            context.fillStyle = "#ffd166";
            context.shadowColor = "rgba(255, 209, 102, 0.8)";
            context.shadowBlur = 12;
            context.beginPath();
            context.arc(cx, cy, 10, 0, Math.PI * 2);
            context.fill();

            context.shadowBlur = 0;
            context.fillStyle = "#0b0e14";
            context.font = "bold 11px system-ui, sans-serif";
            context.textAlign = "center";
            context.textBaseline = "middle";
            context.fillText("$", cx, cy + 1);
        }

        context.restore();
    }
}

const level1Rewards = [
    new Reward(180, GROUND_Y - 34, "coin"),
    new Reward(340, GROUND_Y - 90, "coin"),
    new Reward(620, GROUND_Y - 34, "star"),
];

const level2Rewards = [
    new Reward(320, GROUND_Y - 90, "coin"),
    new Reward(495, GROUND_Y - 34, "coin"),
    new Reward(720, GROUND_Y - 95, "star"),
];

const level3Rewards = [
    new Reward(160, GROUND_Y - 34, "coin"),
    new Reward(320, GROUND_Y - 95, "star"),
    new Reward(630, GROUND_Y - 34, "coin"),
    new Reward(790, GROUND_Y - 90, "star"),
];

const level4Rewards = [
    new Reward(140, GROUND_Y - 34, "coin"),
    new Reward(265, GROUND_Y - 95, "star"),
    new Reward(500, GROUND_Y - 34, "coin"),
    new Reward(660, GROUND_Y - 95, "star"),
];

let currentLevel = 1;
const LEVEL_TIME_LIMIT = 45;
const MAX_ENERGY = 100;

let score = 0;
let totalScore = 0;
let energy = MAX_ENERGY;
let timeRemaining = LEVEL_TIME_LIMIT;
let gameOverReason = "You hit an obstacle!";
let statusMessage = "";
let statusTimer = 0;

function rectsOverlap(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

const level3SpecialGates = [
    new Gate("l3_collect", 815, "collect_all", 0, "COLLECT ALL"),
];

const level4SpecialGates = [
    new Gate("l4_score", 815, "score", 300, "SCORE 300+"),
];

const level5Obstacles = [
    new Obstacle({ x: 250, width: 32, height: 42, type: "moving", moveRange: 40, moveSpeed: 3.4, moveAxis: "x" }),
    new Obstacle({ x: 430, y: GROUND_Y - 85, width: 34, height: 34, type: "moving", moveRange: 48, moveSpeed: 3.5, moveAxis: "y" }),
    new Obstacle({ x: 560, width: 32, height: 44, type: "spike" }),
    new Obstacle({ x: 690, y: GROUND_Y - 80, width: 34, height: 34, type: "moving", moveRange: 50, moveSpeed: 3.8, moveAxis: "diagonal", movePhase: 1.0 }),
];
const level5Switches = [
    new Switch(160, "l5_gate1"),
];
const level5Gates = [
    new Gate("l5_gate1", 355),
    new Gate("l5_collect", 820, "collect_all", 0, "COLLECT ALL"),
];
const level5Rewards = [
    new Reward(210, GROUND_Y - 90, "coin"),
    new Reward(480, GROUND_Y - 34, "star"),
    new Reward(630, GROUND_Y - 95, "coin"),
    new Reward(770, GROUND_Y - 34, "star"),
];
const level5Goal = new Goal(870);

function getActiveSwitches() {
    if (currentLevel === 2) return level2Switches;
    if (currentLevel === 5) return level5Switches;
    return [];
}

function getActiveGates() {
    if (currentLevel === 2) return level2Gates;
    if (currentLevel === 3) return level3SpecialGates;
    if (currentLevel === 4) return level4SpecialGates;
    if (currentLevel === 5) return level5Gates;
    return [];
}

function getActiveObstacles() {
    if (currentLevel === 1) return level1Obstacles;
    if (currentLevel === 2) return level2Obstacles;
    if (currentLevel === 3) return level3Obstacles;
    if (currentLevel === 4) return level4Obstacles;
    return level5Obstacles;
}

function getActiveGoal() {
    if (currentLevel === 1) return level1Goal;
    if (currentLevel === 2) return level2Goal;
    if (currentLevel === 3) return level3Goal;
    if (currentLevel === 4) return level4Goal;
    return level5Goal;
}

function getActiveRewards() {
    if (currentLevel === 1) return level1Rewards;
    if (currentLevel === 2) return level2Rewards;
    if (currentLevel === 3) return level3Rewards;
    if (currentLevel === 4) return level4Rewards;
    return level5Rewards;
}

function resetLevel() {
    gameState = "playing";
    player.reset(60);
    pulseSystem.dynamicMode = currentLevel >= 4;
    if (currentLevel === 1) {
        pulseSystem.safeDuration = 4.0;
        pulseSystem.dangerDuration = 1.8;
    } else if (currentLevel === 2) {
        pulseSystem.safeDuration = 3.2;
        pulseSystem.dangerDuration = 2.0;
    } else if (currentLevel === 3) {
        pulseSystem.safeDuration = 2.8;
        pulseSystem.dangerDuration = 2.0;
    } else if (currentLevel === 4) {
        pulseSystem.safeDuration = 2.6;
        pulseSystem.dangerDuration = 1.6;
    } else {
        pulseSystem.safeDuration = 2.4;
        pulseSystem.dangerDuration = 1.7;
    }
    pulseSystem.reset();

    for (const obstacle of getActiveObstacles()) {
        obstacle.reset();
    }
    for (const reward of getActiveRewards()) {
        reward.reset();
    }
    for (const sw of getActiveSwitches()) {
        sw.reset();
    }
    for (const gate of getActiveGates()) {
        gate.reset();
    }

    score = 0;
    energy = MAX_ENERGY;
    timeRemaining = LEVEL_TIME_LIMIT;
    gameOverReason = "You hit an obstacle!";
    statusMessage = "";
    statusTimer = 0;
}

function advanceToNextLevel() {
    if (currentLevel < 5) {
        totalScore += score;
        currentLevel += 1;
        resetLevel();
    }
}

window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) {
        event.preventDefault();
    }
    if (event.code === "KeyR" && (gameState === "won" || gameState === "gameover")) {
        if (gameState === "won" && currentLevel === 5) {
            totalScore = 0;
            currentLevel = 1;
        }
        resetLevel();
    }
    if (
        (event.code === "KeyN" || event.code === "Enter" || event.code === "Space") &&
        gameState === "won" &&
        currentLevel < 5
    ) {
        advanceToNextLevel();
    }
    activeKeys.add(event.code);
});

canvas.addEventListener("click", () => {
    if (gameState === "won" && currentLevel < 5) {
        advanceToNextLevel();
    }
});

window.addEventListener("keyup", (event) => {
    activeKeys.delete(event.code);
});

let lastTime = 0;
let gameState = "menu"; // "menu" | "playing" | "won" | "gameover"

startBtn.addEventListener("click", () => {
    sound.startBGM();
    resetLevel();
    startOverlay.classList.add("hidden");
});

pauseBtn.addEventListener("click", () => {
    if (gameState === "playing") {
        gameState = "paused";
        pauseBtn.textContent = "Resume";
    } else if (gameState === "paused") {
        gameState = "playing";
        pauseBtn.textContent = "Pause";
    }
});

restartBtn.addEventListener("click", () => {
    if (gameState === "menu") return;
    pauseBtn.textContent = "Pause";
    resetLevel();
});

soundBtn.addEventListener("click", () => {
    sound.init();
    sound.toggle();
});

function bindTouchButton(btn, keyCode) {
    if (!btn) return;
    const press = (e) => {
        e.preventDefault();
        activeKeys.add(keyCode);
    };
    const release = (e) => {
        e.preventDefault();
        activeKeys.delete(keyCode);
    };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
}

bindTouchButton(touchLeft, "ArrowLeft");
bindTouchButton(touchRight, "ArrowRight");
bindTouchButton(touchJump, "Space");

/**
 * Update game state for the current frame.
 * @param {number} deltaTime - Time elapsed since the last frame in seconds.
 */
function update(deltaTime) {
    if (gameState !== "playing") {
        return;
    }

    if (statusTimer > 0) {
        statusTimer -= deltaTime;
        if (statusTimer <= 0) {
            statusMessage = "";
        }
    }

    // Countdown timer
    timeRemaining -= deltaTime;
    if (timeRemaining <= 0) {
        timeRemaining = 0;
        gameOverReason = "Time's up!";
        gameState = "gameover";
        return;
    }

    pulseSystem.update(deltaTime);
    player.update(deltaTime, activeKeys, !pulseSystem.isDanger);

    // Mistake: trying to move during DANGER PULSE drains energy
    const tryingToMove =
        activeKeys.has("ArrowLeft") ||
        activeKeys.has("ArrowRight") ||
        activeKeys.has("ArrowUp") ||
        activeKeys.has("KeyA") ||
        activeKeys.has("KeyD") ||
        activeKeys.has("KeyW") ||
        activeKeys.has("Space");

    if (pulseSystem.isDanger && tryingToMove) {
        energy = Math.max(0, energy - 25 * deltaTime);
        statusMessage = "Don't move during DANGER PULSE! -Energy";
        statusTimer = 0.6;
        if (energy <= 0) {
            gameOverReason = "Out of energy!";
            gameState = "gameover";
            return;
        }
    }

    const obstacles = getActiveObstacles();
    const goal = getActiveGoal();

    for (const obstacle of obstacles) {
        obstacle.update(deltaTime);

        // Award points when player clears an obstacle
        if (!obstacle.passed && player.x > obstacle.x + obstacle.width) {
            obstacle.passed = true;
            score += 50;
        }
    }

    // Check switch activation
    for (const sw of getActiveSwitches()) {
        if (!sw.activated && rectsOverlap(player, sw)) {
            sw.activated = true;
            score += 75;
            sound.playSwitch();
            const gate = getActiveGates().find((g) => g.id === sw.targetGateId);
            if (gate) {
                gate.isOpen = true;
            }
            statusMessage = "Switch activated! Path opened.";
            statusTimer = 1.8;
        }
    }

    // Check special objective gates & block player if closed
    const activeRewards = getActiveRewards();
    const allRewardsCollected = activeRewards.every((r) => r.collected);

    for (const gate of getActiveGates()) {
        if (!gate.isOpen) {
            if (gate.objectiveType === "collect_all" && allRewardsCollected) {
                gate.isOpen = true;
                statusMessage = "All rewards collected! Special Gate opened!";
                statusTimer = 2.0;
            } else if (gate.objectiveType === "score" && score >= gate.requiredScore) {
                gate.isOpen = true;
                statusMessage = `Score ${gate.requiredScore}+ reached! Special Gate opened!`;
                statusTimer = 2.0;
            }
        }

        if (!gate.isOpen && rectsOverlap(player, gate)) {
            player.x = gate.x - player.width;
            statusMessage =
                gate.objectiveType === "switch"
                    ? "Path locked! Activate the switch first."
                    : `Special Gate locked! Objective: ${gate.label}`;
            statusTimer = 1.5;
        }
    }

    // Collect rewards
    for (const reward of getActiveRewards()) {
        reward.update(deltaTime);
        if (!reward.collected && rectsOverlap(player, reward)) {
            reward.collected = true;
            score += reward.value;
            sound.playCollect();
            statusMessage = `+${reward.value} ${reward.type === "star" ? "Star" : "Coin"}!`;
            statusTimer = 1.2;
        }
    }

    // Check obstacle collisions — reduce energy on mistake
    for (const obstacle of obstacles) {
        if (rectsOverlap(player, obstacle)) {
            sound.playHit();
            energy = Math.max(0, energy - 35);
            if (energy <= 0) {
                gameOverReason = "Out of energy!";
                gameState = "gameover";
            } else {
                player.reset(60);
                statusMessage = "Hit an obstacle! -35 Energy";
                statusTimer = 1.8;
            }
            break;
        }
    }

    // Check goal reached
    if (rectsOverlap(player, goal)) {
        score += 200 + Math.ceil(timeRemaining) * 10;
        sound.playWin();
        gameState = "won";
    }
}

/**
 * Render the current frame to the 2D canvas.
 */
function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    ctx.fillStyle = "#111622";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle animated neon grid
    ctx.save();
    ctx.strokeStyle = pulseSystem.isDanger
        ? "rgba(255, 46, 99, 0.06)"
        : "rgba(0, 240, 255, 0.05)";
    ctx.lineWidth = 1;
    const gridSize = 48;
    for (let gx = 0; gx < canvas.width; gx += gridSize) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, GROUND_Y);
        ctx.stroke();
    }
    for (let gy = 0; gy < GROUND_Y; gy += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(canvas.width, gy);
        ctx.stroke();
    }
    ctx.restore();

    // Ground line (shifts color with pulse state)
    ctx.strokeStyle = pulseSystem.isDanger ? "#ff2e63" : "#00f0ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(canvas.width, GROUND_Y);
    ctx.stroke();

    // Level obstacles, rewards, switches/gates (Level 2), and goal
    for (const obstacle of getActiveObstacles()) {
        obstacle.draw(ctx);
    }
    for (const reward of getActiveRewards()) {
        reward.draw(ctx);
    }
    for (const sw of getActiveSwitches()) {
        sw.draw(ctx);
    }
    for (const gate of getActiveGates()) {
        gate.draw(ctx);
    }
    getActiveGoal().draw(ctx);

    // Player character
    player.draw(ctx);

    // Pulse system indicators
    pulseSystem.draw(ctx);

    // Beginner-friendly rule hint
    ctx.fillStyle = "#8b949e";
    ctx.font = "14px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const levelHint =
        currentLevel === 1
            ? "Level 1: Move & Jump on SAFE PULSE. Reach the GOAL!"
            : currentLevel === 2
                ? "Level 2: Activate SWITCHES to open locked paths!"
                : currentLevel === 3
                    ? "Level 3: Dodge multi-directional moving obstacles!"
                    : currentLevel === 4
                        ? "Level 4: Faster, shifting pulse patterns! Stay sharp!"
                        : "Level 5 (FINAL): Switches, moving obstacles & all rewards!";
    ctx.fillText(levelHint, 24, 34);

    // Score, Energy & Countdown Timer HUD (top-right)
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillStyle = "#00f0ff";
    ctx.fillText(`SCORE: ${score}`, canvas.width - 140, 34);

    ctx.fillStyle = timeRemaining <= 10 ? "#ff2e63" : "#e6edf3";
    ctx.fillText(`TIME: ${Math.ceil(timeRemaining)}s`, canvas.width - 24, 34);

    // Energy bar (top-left, below level hint)
    const energyBarX = 24;
    const energyBarY = 56;
    const energyBarWidth = 180;
    const energyBarHeight = 12;
    const energyRatio = Math.max(0, Math.min(1, energy / MAX_ENERGY));
    const energyColor =
        energyRatio > 0.5 ? "#00ff9d" : energyRatio > 0.25 ? "#ffd166" : "#ff2e63";

    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.roundRect(energyBarX, energyBarY, energyBarWidth, energyBarHeight, 6);
    ctx.fill();

    ctx.fillStyle = energyColor;
    ctx.beginPath();
    ctx.roundRect(energyBarX, energyBarY, energyBarWidth * energyRatio, energyBarHeight, 6);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.fillStyle = "#e6edf3";
    ctx.fillText(`ENERGY: ${Math.ceil(energy)}%`, energyBarX + energyBarWidth + 10, energyBarY + 6);

    // Temporary feedback message
    if (statusMessage) {
        ctx.fillStyle = "#ff9f1c";
        ctx.font = "bold 18px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(statusMessage, canvas.width / 2, 92);
    }

    // Paused banner
    if (gameState === "paused") {
        ctx.fillStyle = "rgba(11, 14, 20, 0.72)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#00f0ff";
        ctx.font = "bold 36px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2);
    }

    // Game over banner
    if (gameState === "gameover") {
        ctx.fillStyle = "rgba(11, 14, 20, 0.82)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#ff2e63";
        ctx.font = "bold 36px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 20);

        ctx.fillStyle = "#e6edf3";
        ctx.font = "16px system-ui, sans-serif";
        ctx.fillText(`${gameOverReason} Final Score: ${score} — Press R to Retry`, canvas.width / 2, canvas.height / 2 + 22);
    }

    // Level complete banner
    if (gameState === "won") {
        ctx.fillStyle = "rgba(11, 14, 20, 0.78)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#00ff9d";
        ctx.font = "bold 36px system-ui, sans-serif";
        ctx.textAlign = "center";
        const winTitle = currentLevel < 5 ? `LEVEL ${currentLevel} COMPLETE!` : "ALL 5 LEVELS COMPLETE!";
        ctx.fillText(winTitle, canvas.width / 2, canvas.height / 2 - 20);

        ctx.fillStyle = "#e6edf3";
        ctx.font = "18px system-ui, sans-serif";
        const winPrompt =
            currentLevel < 5
                ? `Level Score: ${score} — Press N, Enter, or Click for Level ${currentLevel + 1}`
                : `Total Score: ${totalScore + score} — Press R to Play Again from Level 1`;
        ctx.fillText(winPrompt, canvas.width / 2, canvas.height / 2 + 22);
    }
}

/**
 * Main game loop powered by requestAnimationFrame.
 * @param {number} timestamp - High-resolution timestamp from the browser.
 */
function gameLoop(timestamp) {
    const deltaTime = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;

    update(deltaTime);
    render();

    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
