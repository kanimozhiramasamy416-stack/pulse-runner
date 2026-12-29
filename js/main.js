const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

let lastTime = 0;

/**
 * Update game state for the current frame.
 * @param {number} deltaTime - Time elapsed since the last frame in seconds.
 */
function update(deltaTime) {
    // Phase 1: Game logic will be added in upcoming phases.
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

    // Placeholder title
    ctx.fillStyle = "#00f0ff";
    ctx.font = "bold 42px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PULSE RUNNER", canvas.width / 2, canvas.height / 2 - 20);

    ctx.fillStyle = "#8b949e";
    ctx.font = "18px system-ui, sans-serif";
    ctx.fillText("Phase 1: Project Setup Complete", canvas.width / 2, canvas.height / 2 + 24);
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
