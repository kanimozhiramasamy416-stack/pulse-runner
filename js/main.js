const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startOverlay = document.getElementById("start-overlay");
const startBtn = document.getElementById("start-btn");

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
    const groundY = canvas.height - 80;
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(canvas.width, groundY);
    ctx.stroke();

    if (gameState === "playing") {
        ctx.fillStyle = "#8b949e";
        ctx.font = "18px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Game Area Ready", canvas.width / 2, canvas.height / 2);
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
