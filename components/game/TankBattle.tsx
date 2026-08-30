"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

interface Tank {
  id: number;
  x: number;
  y: number;
  bodyAngle: number;
  turretAngle: number;
  color: string;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  wanderX: number;
  wanderY: number;
  flash: number;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerId: number;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  color: string;
}

interface Explosion {
  x: number;
  y: number;
  age: number;
  duration: number;
  particles: Particle[];
}

const COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4"];
const TANK_RADIUS = 24;
const TANK_SPEED = 55;
const BULLET_SPEED = 260;
const MAX_TANKS = 5;

let uid = 0;
function nextId() {
  uid += 1;
  return uid;
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function dist(x1: number, y1: number, x2: number, y2: number) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function normalizeAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function spawnTank(w: number, h: number): Tank {
  const margin = TANK_RADIUS * 2;
  const x = rand(margin, w - margin);
  const y = rand(margin, h - margin);
  return {
    id: nextId(),
    x,
    y,
    bodyAngle: rand(0, Math.PI * 2),
    turretAngle: rand(0, Math.PI * 2),
    color: COLORS[Math.floor(rand(0, COLORS.length))],
    hp: 3,
    maxHp: 3,
    fireCooldown: rand(0.3, 1.5),
    wanderX: x,
    wanderY: y,
    flash: 0,
  };
}

function spawnExplosion(x: number, y: number): Explosion {
  const particles: Particle[] = [];
  const count = 16 + Math.floor(rand(0, 8));
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(60, 220);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: rand(2, 5),
      age: 0,
      life: rand(0.4, 0.8),
      color: Math.random() > 0.5 ? "#f97316" : "#facc15",
    });
  }
  return { x, y, age: 0, duration: 0.6, particles };
}

export default function TankBattle() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tanksRef = useRef<Tank[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const explosionsRef = useRef<Explosion[]>([]);
  const respawnQueueRef = useRef<number[]>([]);
  const sizeRef = useRef({ w: 0, h: 0 });
  const rafRef = useRef<number>(0);
  const lastTsRef = useRef<number>(0);
  const [kills, setKills] = useState(0);
  const killsRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maybeCtx = canvas.getContext("2d");
    if (!maybeCtx) return;
    const ctx: CanvasRenderingContext2D = maybeCtx;

    function resize() {
      const c = canvasRef.current;
      if (!c) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      const context = c.getContext("2d");
      if (context) context.setTransform(dpr, 0, 0, dpr, 0, 0);
      sizeRef.current = { w, h };
    }
    resize();
    window.addEventListener("resize", resize);

    tanksRef.current = Array.from({ length: MAX_TANKS }, () =>
      spawnTank(sizeRef.current.w, sizeRef.current.h)
    );

    function explode(tank: Tank) {
      explosionsRef.current.push(spawnExplosion(tank.x, tank.y));
      tanksRef.current = tanksRef.current.filter((t) => t.id !== tank.id);
      respawnQueueRef.current.push(1 + rand(0.4, 1.2));
      killsRef.current += 1;
      setKills(killsRef.current);
      if (navigator.vibrate) navigator.vibrate(35);
    }

    function handlePointerDown(e: PointerEvent) {
      const c = canvasRef.current;
      if (!c) return;
      const rect = c.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      let closest: Tank | null = null;
      let closestDist = Infinity;
      for (const tank of tanksRef.current) {
        const d = dist(px, py, tank.x, tank.y);
        if (d <= TANK_RADIUS + 14 && d < closestDist) {
          closest = tank;
          closestDist = d;
        }
      }
      if (closest) explode(closest);
    }
    canvas.addEventListener("pointerdown", handlePointerDown);

    function tick(ts: number) {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const dt = Math.min((ts - lastTsRef.current) / 1000, 0.05);
      lastTsRef.current = ts;
      const { w, h } = sizeRef.current;
      const tanks = tanksRef.current;

      for (let i = respawnQueueRef.current.length - 1; i >= 0; i--) {
        respawnQueueRef.current[i] -= dt;
        if (respawnQueueRef.current[i] <= 0 && tanksRef.current.length < MAX_TANKS) {
          respawnQueueRef.current.splice(i, 1);
          tanksRef.current.push(spawnTank(w, h));
        }
      }

      for (const tank of tanks) {
        if (dist(tank.x, tank.y, tank.wanderX, tank.wanderY) < 20) {
          tank.wanderX = rand(TANK_RADIUS * 2, w - TANK_RADIUS * 2);
          tank.wanderY = rand(TANK_RADIUS * 2, h - TANK_RADIUS * 2);
        }
        const moveAngle = Math.atan2(tank.wanderY - tank.y, tank.wanderX - tank.x);
        const angleDiff = normalizeAngle(moveAngle - tank.bodyAngle);
        tank.bodyAngle += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), dt * 3);
        tank.x += Math.cos(tank.bodyAngle) * TANK_SPEED * dt;
        tank.y += Math.sin(tank.bodyAngle) * TANK_SPEED * dt;
        tank.x = Math.max(TANK_RADIUS, Math.min(w - TANK_RADIUS, tank.x));
        tank.y = Math.max(TANK_RADIUS, Math.min(h - TANK_RADIUS, tank.y));

        let target: Tank | null = null;
        let targetDist = Infinity;
        for (const other of tanks) {
          if (other.id === tank.id) continue;
          const d = dist(tank.x, tank.y, other.x, other.y);
          if (d < targetDist) {
            targetDist = d;
            target = other;
          }
        }

        if (target) {
          const aimAngle = Math.atan2(target.y - tank.y, target.x - tank.x);
          const turretDiff = normalizeAngle(aimAngle - tank.turretAngle);
          tank.turretAngle += Math.sign(turretDiff) * Math.min(Math.abs(turretDiff), dt * 5);
          tank.fireCooldown -= dt;
          if (
            tank.fireCooldown <= 0 &&
            Math.abs(normalizeAngle(aimAngle - tank.turretAngle)) < 0.12 &&
            targetDist < Math.max(w, h)
          ) {
            const spread = rand(-0.05, 0.05);
            const fireAngle = tank.turretAngle + spread;
            bulletsRef.current.push({
              x: tank.x + Math.cos(fireAngle) * (TANK_RADIUS + 6),
              y: tank.y + Math.sin(fireAngle) * (TANK_RADIUS + 6),
              vx: Math.cos(fireAngle) * BULLET_SPEED,
              vy: Math.sin(fireAngle) * BULLET_SPEED,
              ownerId: tank.id,
              life: 2,
            });
            tank.fireCooldown = rand(1, 2.2);
          }
        }

        if (tank.flash > 0) tank.flash -= dt * 4;
      }

      const bullets = bulletsRef.current;
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.x < 0 || b.x > w || b.y < 0 || b.y > h || b.life <= 0) {
          bullets.splice(i, 1);
          continue;
        }
        for (const tank of tanksRef.current) {
          if (tank.id === b.ownerId) continue;
          if (dist(b.x, b.y, tank.x, tank.y) < TANK_RADIUS) {
            bullets.splice(i, 1);
            tank.hp -= 1;
            tank.flash = 1;
            if (tank.hp <= 0) explode(tank);
            break;
          }
        }
      }

      const explosions = explosionsRef.current;
      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.age += dt;
        for (const p of ex.particles) {
          p.age += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.94;
          p.vy *= 0.94;
        }
        if (ex.age >= ex.duration) explosions.splice(i, 1);
      }

      draw(ctx, w, h);
      rafRef.current = requestAnimationFrame(tick);
    }

    function draw(ctx: CanvasRenderingContext2D, w: number, h: number) {
      ctx.fillStyle = "#0b1220";
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      ctx.lineWidth = 1;
      const grid = 48;
      for (let x = 0; x < w; x += grid) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += grid) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      for (const b of bulletsRef.current) {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const tank of tanksRef.current) {
        ctx.save();
        ctx.translate(tank.x, tank.y);
        ctx.rotate(tank.bodyAngle);
        ctx.fillStyle = tank.flash > 0 ? "#ffffff" : tank.color;
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.lineWidth = 2;
        const r = TANK_RADIUS;
        ctx.beginPath();
        ctx.roundRect(-r, -r * 0.72, r * 2, r * 1.44, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(-r, -r * 0.9, r * 2, 5);
        ctx.fillRect(-r, r * 0.85, r * 2, 5);
        ctx.restore();

        ctx.save();
        ctx.translate(tank.x, tank.y);
        ctx.rotate(tank.turretAngle);
        ctx.fillStyle = tank.color;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.35)";
        ctx.stroke();
        ctx.fillRect(0, -3, r * 1.3, 6);
        ctx.restore();

        const barW = r * 1.8;
        const hpRatio = Math.max(tank.hp, 0) / tank.maxHp;
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fillRect(tank.x - barW / 2, tank.y - r * 1.5, barW, 5);
        ctx.fillStyle = hpRatio > 0.5 ? "#4ade80" : hpRatio > 0.25 ? "#facc15" : "#f87171";
        ctx.fillRect(tank.x - barW / 2, tank.y - r * 1.5, barW * hpRatio, 5);
      }

      for (const ex of explosionsRef.current) {
        const t = ex.age / ex.duration;
        ctx.fillStyle = `rgba(251, 191, 36, ${Math.max(0, 0.5 - t * 0.5)})`;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, 10 + t * 60, 0, Math.PI * 2);
        ctx.fill();
        for (const p of ex.particles) {
          const alpha = Math.max(0, 1 - p.age / p.life);
          if (alpha <= 0) continue;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0b1220] touch-none overscroll-none select-none">
      <canvas ref={canvasRef} className="block touch-none" />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4">
        <Link
          href="/"
          className="pointer-events-auto rounded-full bg-black/40 px-3 py-1.5 text-sm text-white backdrop-blur-sm active:bg-black/60"
        >
          ← Articta
        </Link>
        <div className="pointer-events-auto rounded-full bg-black/40 px-3 py-1.5 text-sm text-white backdrop-blur-sm">
          💥 Взорвано: {kills}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-center text-xs text-white/50">
        Танки стреляют друг в друга сами. Нажми на танк, чтобы взорвать его.
      </div>
    </div>
  );
}
