const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startOverlay = document.getElementById("start-overlay");
const startBtn = document.getElementById("start-btn");

const GROUND_Y = canvas.height - 80;

class Player {
    constructor(x, groundY) {
        this.width = 44;
        this.height = 44;
        this.x = x;
        this.y = groundY - this.height;
        this.color = "#00f0ff";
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

let lastTime = 0;
let gameState = "menu"; // "menu" | "playing"

startBtn.addEventListener("click", () => {
    gameState = "playing";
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

    // Phase 2: Gameplay entities will be added in upcoming phases.
    void deltaTime;
}

/**
 * Render the current frame to the 2D canvas.
 */
function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    ctx.fillStyle = "#111622";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ground line
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(canvas.width, GROUND_Y);
    ctx.stroke();

    // Player character
    player.draw(ctx);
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
