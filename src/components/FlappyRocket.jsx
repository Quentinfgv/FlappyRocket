import { useEffect, useRef, useState } from "react";
import "./FlappyRocket.css";

const W = 480, H = 520;
const GRAVITY = 0.35, THRUST = -7;
const ROCKET_X = 80, ROCKET_W = 44, ROCKET_H = 22;
const GAP = 160, ASTEROID_W = 52, BASE_SPEED = 3;

const rand = (min, max) => Math.random() * (max - min) + min;

const makeStars = () =>
    Array.from({ length: 120 }, () => ({
        x: rand(0, W), y: rand(0, H),
        r: rand(0.4, 1.8), a: rand(0.3, 1),
    }));

const makePair = (x) => {
    const gapY = rand(GAP / 2 + 30, H - GAP / 2 - 30);
    const pts = (n) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return { x: Math.cos(a) * (0.7 + Math.random() * 0.5), y: Math.sin(a) * (0.7 + Math.random() * 0.5) };
    });
    return [
        { x, y: 0, h: gapY - GAP / 2, pts: pts(9), rot: 0, rotSpeed: rand(-0.01, 0.01), passed: false },
        { x, y: gapY + GAP / 2, h: H - (gapY + GAP / 2), pts: pts(9), rot: 0, rotSpeed: rand(-0.01, 0.01), passed: false },
    ];
};

function drawBg(ctx, stars) {
    ctx.fillStyle = "#000010";
    ctx.fillRect(0, 0, W, H);
    stars.forEach(s => {
        ctx.globalAlpha = s.a;
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}

function drawRocket(ctx, y, vy, flash) {
    ctx.save();
    ctx.translate(ROCKET_X + ROCKET_W / 2, y + ROCKET_H / 2);
    ctx.rotate(Math.max(-0.5, Math.min(0.5, vy * 0.04)));
    if (flash) ctx.globalAlpha = 0.4;

    // Flamme
    const fl = 18 + Math.random() * 10;
    const g = ctx.createLinearGradient(-ROCKET_W / 2 - fl, 0, -ROCKET_W / 2, 0);
    g.addColorStop(0, "rgba(255,80,0,0)");
    g.addColorStop(1, "rgba(255,200,50,0.9)");
    ctx.beginPath();
    ctx.ellipse(-ROCKET_W / 2 - fl / 2, 0, fl / 2, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    // Corps
    const bg = ctx.createLinearGradient(0, -ROCKET_H / 2, 0, ROCKET_H / 2);
    bg.addColorStop(0, "#d0dff5");
    bg.addColorStop(1, "#4a6a99");
    ctx.beginPath();
    ctx.ellipse(0, 0, ROCKET_W / 2, ROCKET_H / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();

    // Nez
    ctx.beginPath();
    ctx.moveTo(ROCKET_W / 2, 0);
    ctx.lineTo(ROCKET_W / 2 + 14, -4);
    ctx.lineTo(ROCKET_W / 2 + 14, 4);
    ctx.closePath();
    ctx.fillStyle = "#e84433";
    ctx.fill();

    // Ailerons
    [-1, 1].forEach(s => {
        ctx.beginPath();
        ctx.moveTo(-ROCKET_W / 2 + 6, s * ROCKET_H / 2);
        ctx.lineTo(-ROCKET_W / 2 - 8, s * (ROCKET_H / 2 + 9));
        ctx.lineTo(-ROCKET_W / 2 + 10, s * ROCKET_H / 2);
        ctx.closePath();
        ctx.fillStyle = "#3355aa";
        ctx.fill();
    });

    ctx.globalAlpha = 1;
    ctx.restore();
}

function drawAsteroid(ctx, a) {
    ctx.save();
    ctx.translate(a.x + ASTEROID_W / 2, a.y + a.h / 2);
    ctx.rotate(a.rot);
    const r = Math.min(ASTEROID_W, a.h) / 2;
    ctx.beginPath();
    a.pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x * r, p.y * r) : ctx.lineTo(p.x * r, p.y * r));
    ctx.closePath();
    const rg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    rg.addColorStop(0, "#998877");
    rg.addColorStop(1, "#332211");
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.restore();
}

export default function FlappyRocket() {
    const canvasRef = useRef(null);
    const game = useRef(null);
    const raf = useRef(null);
    const [phase, setPhase] = useState("idle");
    const [score, setScore] = useState(0);
    const [best, setBest] = useState(0);

    const newGame = () => {
        game.current = {
            y: H / 2 - ROCKET_H / 2, vy: 0,
            asteroids: [], spawnTimer: 0, spawnInterval: 90,
            score: 0, invincible: 0, stars: makeStars(),
        };
        setScore(0);
        setPhase("playing");
    };

    const tap = () => {
        if (phase === "playing") game.current.vy = THRUST;
        else newGame();
    };

    useEffect(() => {
        if (phase !== "playing") return;
        const ctx = canvasRef.current.getContext("2d");

        const loop = () => {
            const g = game.current;

            // Physique
            g.vy += GRAVITY;
            g.y += g.vy;
            if (g.invincible > 0) g.invincible--;

            // Spawn astéroïdes
            if (++g.spawnTimer >= g.spawnInterval) {
                g.asteroids.push(...makePair(W + ASTEROID_W));
                g.spawnTimer = 0;
                g.spawnInterval = Math.max(60, 90 - g.score * 1.5);
            }

            // Déplacement
            const speed = BASE_SPEED + g.score * 0.12;
            g.asteroids.forEach(a => { a.x -= speed; a.rot += a.rotSpeed; });

            // Score
            g.asteroids.forEach(a => {
                if (!a.passed && a.x + ASTEROID_W < ROCKET_X && a.y === 0) {
                    a.passed = true;
                    g.score++;
                    setScore(g.score);
                }
            });

            // Nettoyage
            g.asteroids = g.asteroids.filter(a => a.x + ASTEROID_W > -10);

            // Collision
            let hit = g.y < -ROCKET_H || g.y > H;
            if (!hit && g.invincible === 0) {
                for (const a of g.asteroids) {
                    const dx = (ROCKET_X + ROCKET_W / 2) - (a.x + ASTEROID_W / 2);
                    const dy = (g.y + ROCKET_H / 2) - (a.y + a.h / 2);
                    if (Math.hypot(dx, dy) < Math.min(ASTEROID_W, a.h) / 2 * 0.75 + 10) {
                        hit = true; break;
                    }
                }
            }

            if (hit) {
                setBest(b => Math.max(b, g.score));
                setPhase("dead");
                return;
            }

            // Dessin
            drawBg(ctx, g.stars);
            g.asteroids.forEach(a => drawAsteroid(ctx, a));
            drawRocket(ctx, g.y, g.vy, g.invincible > 0 && Math.floor(g.invincible / 5) % 2 === 0);

            // Score HUD
            ctx.font = "bold 22px 'Courier New'";
            ctx.fillStyle = "#fff";
            ctx.textAlign = "center";
            ctx.fillText(String(g.score).padStart(3, "0"), W / 2, 36);

            raf.current = requestAnimationFrame(loop);
        };

        raf.current = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf.current);
    }, [phase]);

    useEffect(() => {
        const onKey = (e) => { if (e.code === "Space") { e.preventDefault(); tap(); } };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [phase]);

    return (
        <div className="game-wrapper" onClick={tap}>
            <div className="game-canvas-container">
                <canvas ref={canvasRef} width={W} height={H} className="game-canvas" />

                {phase === "idle" && (
                    <div className="overlay">
                        <div className="overlay-title">🚀 FLAPPY ROCKET</div>
                        <div className="overlay-subtitle">Esquive les astéroïdes</div>
                        <div className="overlay-btn">CLIQUE ou ESPACE</div>
                    </div>
                )}

                {phase === "dead" && (
                    <div className="overlay">
                        <div className="overlay-title crash">CRASH !</div>
                        <div className="overlay-score">Score : {score}</div>
                        <div className="overlay-best">Meilleur : {best}</div>
                        <div className="overlay-btn">REJOUER</div>
                    </div>
                )}
            </div>
            <div className="game-hint">ESPACE / CLIC / TAP — pour propulser</div>
        </div>
    );
}
