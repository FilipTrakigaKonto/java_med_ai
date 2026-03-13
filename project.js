const canvas = document.getElementById('ProjectCanvas');
const ctx = canvas.getContext('2d');
const menu = document.getElementById('menu');
const oneBtn = document.getElementById('onePlayer');
const twoBtn = document.getElementById('twoPlayer');

const size = 20;
const cols = Math.floor(canvas.width / size);
const rows = Math.floor(canvas.height / size);
const baseInterval = 120;
const baseFoodCount = 3;
const twoPlayerFoodCount = 6;

let players = 1;
let foodCount = baseFoodCount;
let foods = [];
let snakes = [];
let paused = true;
let inMenu = true;
let totalEaten = 0;
let intervalId = null;

function rand(n) {
    return Math.floor(Math.random() * n);
}

function isOccupied(x, y) {
    return (
        foods.some((f) => f.x === x && f.y === y) || snakes.some((s) => s.alive && s.body.some((b) => b.x === x && b.y === y))
    );
}

function randomEmptyCell() {
    let p;
    do {
        p = { x: rand(cols), y: rand(rows) };
    } while (isOccupied(p.x, p.y));
    return p;
}

function ensureFoodCount() {
    while (foods.length < foodCount) {
        foods.push(randomEmptyCell());
    }
}

function currentInterval() {
    return baseInterval * Math.pow(0.99, totalEaten);
}

function loop() {
    if (!paused && !inMenu) {
        step();
    }
    draw();
}

function restartTimer() {
    if (intervalId) {
        clearInterval(intervalId);
    }
    intervalId = setInterval(loop, currentInterval());
}

function buildBody(head, dir) {
    return [
        { x: head.x, y: head.y },
        { x: head.x - dir.x, y: head.y - dir.y },
        { x: head.x - dir.x * 2, y: head.y - dir.y * 2 }
    ];
}

function canPlaceSnake(head, dir) {
    const segments = buildBody(head, dir);
    return segments.every(
        (s) =>
            s.x >= 0 &&
            s.x < cols &&
            s.y >= 0 &&
            s.y < rows &&
            !isOccupied(s.x, s.y)
    );
}

function respawnSnake(index) {
    const s = snakes[index];
    if (!s) return false;
    const dir = index === 1 ? { x: -1, y: 0 } : { x: 1, y: 0 };

    for (let tries = 0; tries < 500; tries++) {
        const head = { x: rand(cols), y: rand(rows) };
        if (canPlaceSnake(head, dir)) {
            s.body = buildBody(head, dir);
            s.dir = dir;
            s.alive = true;
            return true;
        }
    }

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const head = { x, y };
            if (canPlaceSnake(head, dir)) {
                s.body = buildBody(head, dir);
                s.dir = dir;
                s.alive = true;
                return true;
            }
        }
    }

    return false;
}

function makeSnake(x, y, dir, hue) {
    return {
        body: buildBody({ x, y }, dir),
        dir,
        hue,
        score: 0,
        alive: true
    };
}

function initGame() {
    foodCount = players === 2 ? twoPlayerFoodCount : baseFoodCount;
    foods = [];
    totalEaten = 0;

    const midY = Math.floor(rows / 2);
    if (players === 1) {
        snakes = [makeSnake(Math.floor(cols / 2), midY, { x: 1, y: 0 }, 120)];
    } else {
        snakes = [
            makeSnake(Math.floor(cols * 0.25), midY, { x: 1, y: 0 }, 120),
            makeSnake(Math.floor(cols * 0.75), midY, { x: -1, y: 0 }, 200)
        ];
    }

    ensureFoodCount();
    paused = false;
    restartTimer();
}

function startGame(count) {
    players = count;
    inMenu = false;
    menu.classList.add('hidden');
    initGame();
}

function setDir(index, x, y) {
    const s = snakes[index];
    if (!s || !s.alive) return;
    if (s.body.length > 1 && s.dir.x === -x && s.dir.y === -y) return;
    s.dir = { x, y };
}

oneBtn.addEventListener('click', () => startGame(1));
twoBtn.addEventListener('click', () => startGame(2));

document.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'ArrowUp') setDir(0, 0, -1);
    if (code === 'ArrowDown') setDir(0, 0, 1);
    if (code === 'ArrowLeft') setDir(0, -1, 0);
    if (code === 'ArrowRight') setDir(0, 1, 0);
    if (code === 'KeyW') setDir(1, 0, -1);
    if (code === 'KeyS') setDir(1, 0, 1);
    if (code === 'KeyA') setDir(1, -1, 0);
    if (code === 'KeyD') setDir(1, 1, 0);
});

canvas.addEventListener('pointerdown', () => {
    if (inMenu || !paused) return;
    const alive = snakes.filter((s) => s.alive).length;
    if (alive === 0) {
        initGame();
    } else {
        paused = false;
    }
});

function step() {
    const nexts = snakes.map((s) =>
        s.alive ? { x: s.body[0].x + s.dir.x, y: s.body[0].y + s.dir.y } : null
    );

    const willEat = snakes.map((s, i) =>
        s.alive && foods.some((f) => f.x === nexts[i].x && f.y === nexts[i].y)
    );

    const bodies = snakes.map((s, i) => {
        if (!s.alive) return [];
        return willEat[i] ? s.body : s.body.slice(0, -1);
    });

    const deaths = snakes.map(() => false);
    const killers = snakes.map(() => null);

    if (players === 2 && snakes[0]?.alive && snakes[1]?.alive) {
        const a = nexts[0];
        const b = nexts[1];
        if (a.x === b.x && a.y === b.y) {
            deaths[0] = true;
            deaths[1] = true;
        }
    }

    snakes.forEach((s, i) => {
        if (!s.alive || deaths[i]) return;
        const n = nexts[i];
        if (n.x < 0 || n.x >= cols || n.y < 0 || n.y >= rows) {
            deaths[i] = true;
            return;
        }
        for (let j = 0; j < snakes.length; j++) {
            const body = bodies[j];
            if (body.some((seg) => seg.x === n.x && seg.y === n.y)) {
                deaths[i] = true;
                if (j !== i) killers[i] = j;
                break;
            }
        }
    });

    snakes.forEach((s, i) => {
        if (!s.alive || deaths[i]) return;
        s.body.unshift(nexts[i]);
        if (willEat[i]) {
            s.score += 1;
            foods = foods.filter((f) => !(f.x === nexts[i].x && f.y === nexts[i].y));
        } else {
            s.body.pop();
        }
    });

    const eatenCount = willEat.filter(Boolean).length;
    if (eatenCount > 0) {
        totalEaten += eatenCount;
        restartTimer();
    }

    let anyDeath = false;
    deaths.forEach((dead, i) => {
        if (!dead || !snakes[i].alive) return;
        anyDeath = true;
        const deadSnake = snakes[i];
        const killer = killers[i];
        if (killer !== null && snakes[killer].alive) {
            const add = deadSnake.body.length;
            const tail = snakes[killer].body[snakes[killer].body.length - 1];
            for (let k = 0; k < add; k++) {
                snakes[killer].body.push({ x: tail.x, y: tail.y });
            }
        }
        deadSnake.alive = false;
        deadSnake.body = [];
        deadSnake.score = 0;
        if (players === 2) {
            respawnSnake(i);
        }
    });

    ensureFoodCount();
    if (players === 1) {
        if (anyDeath) paused = true;
    } else {
        paused = false;
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= cols; x++) {
        const px = x * size + 0.5;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, rows * size);
        ctx.stroke();
    }
    for (let y = 0; y <= rows; y++) {
        const py = y * size + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(cols * size, py);
        ctx.stroke();
    }

    foods.forEach((f) => {
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(f.x * size, f.y * size, size - 1, size - 1);
    });

    snakes.forEach((s) => {
        if (!s.alive) return;
        s.hue = (s.hue + 0.6) % 360;
        ctx.fillStyle = `hsl(${s.hue}, 70%, 45%)`;
        s.body.forEach((b) => {
            ctx.fillRect(b.x * size, b.y * size, size - 1, size - 1);
        });
    });

    ctx.fillStyle = '#111';
    ctx.font = '16px sans-serif';
    if (players === 1) {
        ctx.fillText(`Score: ${snakes[0]?.score ?? 0}`, 8, 18);
    } else {
        ctx.fillText(
            `P1: ${snakes[0]?.score ?? 0}  P2: ${snakes[1]?.score ?? 0}`,
            8,
            18
        );
    }

    if (paused && !inMenu) {
        const alive = snakes.filter((s) => s.alive).length;
        ctx.fillText(alive ? 'Tap to continue' : 'Tap to restart', 8, 38);
    }
}

restartTimer();
