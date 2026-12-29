const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startOverlay = document.getElementById("start-overlay");
const startBtn = document.getElementById("start-btn");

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
    }

    reset(x) {
        this.x = x;
        this.y = this.groundY - this.height;
        this.vx = 0;
        this.vy = 0;
        this.isGrounded = true;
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
        }

        // Gravity & ground collision
        this.vy += this.gravity * deltaTime;
        this.y += this.vy * deltaTime;

        if (this.y >= this.groundY - this.height) {
            this.y = this.groundY - this.height;
            this.vy = 0;
            this.isGrounded = true;
        }
    }

    /**
     * Draw the player character on the 2D canvas.
     * @param {CanvasRenderingContext2D} context
     */
    draw(context) {
        context.save();

        // Neon glow
        context.shadowColor = "rgba(0, 240, 255, 0.7)";
        context.shadowBlur = 16;

        // Main body
        context.fillStyle = this.color;
        context.beginPath();
        context.roundRect(this.x, this.y, this.width, this.height, 8);
        context.fill();

        // Visor / eye facing right
        context.shadowBlur = 0;
        context.fillStyle = "#0b0e14";
        context.beginPath();
        context.roundRect(this.x + 22, this.y + 10, 16, 10, 4);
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
    }

    reset() {
        this.state = "safe";
        this.timer = this.safeDuration;
        this.pulsePhase = 0;
    }

    /**
     * Advance the pulse timer and toggle between safe and danger periods.
     * @param {number} deltaTime
     */
    update(deltaTime) {
        this.timer -= deltaTime;
        this.pulsePhase += deltaTime * (this.state === "danger" ? 8 : 3);

        if (this.timer <= 0) {
            if (this.state === "safe") {
                this.state = "danger";
                this.timer = this.dangerDuration;
            } else {
                this.state = "safe";
                this.timer = this.safeDuration;
            }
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
    constructor(x, width, height) {
        this.x = x;
        this.width = width;
        this.height = height;
        this.y = GROUND_Y - height;
    }

    draw(context) {
        context.save();
        context.fillStyle = "#ff9f1c";
        context.shadowColor = "rgba(255, 159, 28, 0.55)";
        context.shadowBlur = 12;
        context.beginPath();
        context.roundRect(this.x, this.y, this.width, this.height, 6);
        context.fill();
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

const level1Obstacles = [
    new Obstacle(280, 36, 42),
    new Obstacle(500, 42, 54),
    new Obstacle(710, 36, 42),
];
const level1Goal = new Goal(860);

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

window.addEventListener("keydown", (event) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) {
        event.preventDefault();
    }
    if (event.code === "KeyR" && gameState === "won") {
        gameState = "playing";
        player.reset(60);
        pulseSystem.reset();
        statusMessage = "";
    }
    activeKeys.add(event.code);
});

window.addEventListener("keyup", (event) => {
    activeKeys.delete(event.code);
});

let lastTime = 0;
let gameState = "menu"; // "menu" | "playing" | "won"

startBtn.addEventListener("click", () => {
    gameState = "playing";
    player.reset(60);
    pulseSystem.reset();
    statusMessage = "";
    statusTimer = 0;
    startOverlay.classList.add("hidden");
});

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

    pulseSystem.update(deltaTime);
    player.update(deltaTime, activeKeys, !pulseSystem.isDanger);

    // Check obstacle collisions
    for (const obstacle of level1Obstacles) {
        if (rectsOverlap(player, obstacle)) {
            player.reset(60);
            statusMessage = "Hit an obstacle! Try again.";
            statusTimer = 2.0;
            break;
        }
    }

    // Check goal reached
    if (rectsOverlap(player, level1Goal)) {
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

    // Ground line (shifts color with pulse state)
    ctx.strokeStyle = pulseSystem.isDanger ? "#ff2e63" : "#00f0ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(canvas.width, GROUND_Y);
    ctx.stroke();

    // Level 1 obstacles and goal
    for (const obstacle of level1Obstacles) {
        obstacle.draw(ctx);
    }
    level1Goal.draw(ctx);

    // Player character
    player.draw(ctx);

    // Pulse system indicators
    pulseSystem.draw(ctx);

    // Beginner-friendly rule hint
    ctx.fillStyle = "#8b949e";
    ctx.font = "14px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Level 1: Move & Jump on SAFE PULSE. Reach the GOAL!", 24, 34);

    // Temporary feedback message
    if (statusMessage) {
        ctx.fillStyle = "#ff9f1c";
        ctx.font = "bold 18px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(statusMessage, canvas.width / 2, 92);
    }

    // Level complete banner
    if (gameState === "won") {
        ctx.fillStyle = "rgba(11, 14, 20, 0.78)";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#00ff9d";
        ctx.font = "bold 36px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("LEVEL 1 COMPLETE!", canvas.width / 2, canvas.height / 2 - 16);

        ctx.fillStyle = "#e6edf3";
        ctx.font = "16px system-ui, sans-serif";
        ctx.fillText("Press R to Play Again", canvas.width / 2, canvas.height / 2 + 24);
    }
}

/**
 * Main game loop powered by requestAnimationFrame.
 * @param {number} timestamp - High-resolution timestamp from the browser.
 */
function gameLoop(timestamp) {
    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    update(deltaTime);
    render();

    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
