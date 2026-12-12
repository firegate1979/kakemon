/**
 * 自作の Canvas 2D 粒子（星・メダル・紙ふぶき・光の輪）。
 * 座標はステージ座標（よこむき 1024×768 / たてむき 540×高さ）。粒子がいない間は描画ループを止める。
 */
import { STAGE_H, STAGE_W } from '../layout/stage';

export { STAGE_H, STAGE_W };

type Kind = 'star' | 'spark' | 'medal' | 'confetti' | 'ring' | 'heart';

interface Particle {
  kind: Kind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
  delay: number;
  size: number;
  rot: number;
  spin: number;
  color: string;
  /** メダル: 出発点・曲がり角・行き先 */
  sx?: number;
  sy?: number;
  cx?: number;
  cy?: number;
  tx?: number;
  ty?: number;
  onArrive?: () => void;
}

const STAR_COLORS = ['#fff7ae', '#ffd23f', '#ffffff', '#ffb347', '#9be7ff'];
const HEART_COLORS = ['#ff6f91', '#ff9ec4', '#7bd86a', '#a8f08a', '#ffffff'];
const CONFETTI_COLORS = ['#ff5d8f', '#ffd23f', '#4dc3ff', '#7bd86a', '#c07bff', '#ff9f43'];

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function heartPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.15, r * 0.2, -r * 1.15, -r * 0.85, 0, -r * 0.32);
  ctx.bezierCurveTo(r * 1.15, -r * 0.85, r * 1.15, r * 0.2, 0, r * 0.9);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(rad) * rr;
    const py = Math.sin(rad) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class ParticleSystem {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private w = STAGE_W;
  private h = STAGE_H;
  private particles: Particle[] = [];
  private raf = 0;
  private last = 0;
  /** えんしゅつ ひかえめ: 粒の数をへらす */
  reduced = false;

  constructor(canvas: HTMLCanvasElement, w = STAGE_W, h = STAGE_H) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d canvas is not available');
    this.canvas = canvas;
    this.ctx = ctx;
    this.resize(w, h);
  }

  /** ステージの大きさ（向き）が変わったら、キャンバスを作りなおす。 */
  resize(w: number, h: number) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.particles = [];
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  private count(n: number): number {
    return this.reduced ? Math.max(3, Math.round(n * 0.35)) : n;
  }

  private add(p: Partial<Particle> & Pick<Particle, 'kind' | 'x' | 'y'>) {
    this.particles.push({
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 0,
      age: 0,
      life: 0.8,
      delay: 0,
      size: 10,
      rot: 0,
      spin: 0,
      color: '#fff',
      ...p,
    });
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  /** 星がはじける。 */
  stars(x: number, y: number, count = 16, power = 1, colors: string[] = STAR_COLORS) {
    const n = this.count(count);
    for (let i = 0; i < n; i++) {
      const ang = rand(0, Math.PI * 2);
      const speed = rand(220, 560) * power;
      this.add({
        kind: 'star',
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 120,
        gravity: 900,
        drag: 1.6,
        life: rand(0.55, 0.95),
        size: rand(8, 17) * Math.min(1.4, power),
        rot: rand(0, Math.PI),
        spin: rand(-8, 8),
        color: colors[i % colors.length],
      });
    }
    const sparks = this.count(Math.round(count * 0.8));
    for (let i = 0; i < sparks; i++) {
      const ang = rand(0, Math.PI * 2);
      const speed = rand(300, 760) * power;
      this.add({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        drag: 3.2,
        life: rand(0.25, 0.5),
        size: rand(3, 6),
        rot: ang,
        color: '#ffffff',
      });
    }
  }

  /** 光の輪がひろがる。 */
  ring(x: number, y: number, color = '#ffffff', size = 150) {
    this.add({ kind: 'ring', x, y, life: 0.42, size, color });
  }

  /** ハートが ふわっと のぼる（かいふくスキル）。 */
  hearts(x: number, y: number, count = 14) {
    const n = this.count(count);
    for (let i = 0; i < n; i++) {
      this.add({
        kind: 'heart',
        x: x + rand(-48, 48),
        y: y + rand(-18, 22),
        vx: rand(-55, 55),
        vy: rand(-220, -110),
        gravity: -40,
        drag: 1.1,
        life: rand(0.75, 1.15),
        delay: rand(0, 0.16),
        size: rand(10, 17),
        rot: rand(-0.28, 0.28),
        spin: rand(-1.5, 1.5),
        color: HEART_COLORS[i % HEART_COLORS.length],
      });
    }
  }

  /** メダルが とびだして カウンターへ すいこまれる。 */
  medals(x: number, y: number, count: number, tx: number, ty: number, onArrive?: () => void) {
    const shown = Math.min(count, this.reduced ? 3 : 8);
    for (let i = 0; i < shown; i++) {
      const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      const dist = rand(70, 150);
      this.add({
        kind: 'medal',
        x,
        y,
        sx: x,
        sy: y,
        cx: x + Math.cos(ang) * dist * 1.6,
        cy: y + Math.sin(ang) * dist * 1.9,
        tx,
        ty,
        life: rand(0.5, 0.62),
        delay: i * 0.035,
        size: 15,
        rot: rand(0, Math.PI * 2),
        spin: rand(6, 12),
        color: '#ffd23f',
        onArrive: i === shown - 1 ? onArrive : undefined,
      });
    }
    if (shown === 0) onArrive?.();
  }

  /** 紙ふぶき（クリア・しんか・NEW!）。 */
  confetti(count = 70, originY = -20) {
    const n = this.count(count);
    for (let i = 0; i < n; i++) {
      this.add({
        kind: 'confetti',
        x: rand(0, this.w),
        y: originY - rand(0, 160),
        vx: rand(-70, 70),
        vy: rand(180, 380),
        gravity: 160,
        life: rand(1.6, 2.6),
        delay: rand(0, 0.5),
        size: rand(8, 15),
        rot: rand(0, Math.PI * 2),
        spin: rand(-9, 9),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      });
    }
  }

  /** 下から上へ ふきあがる キラキラ（しんか・ガチャ）。 */
  fountain(x: number, y: number, count = 30, colors: string[] = STAR_COLORS) {
    const n = this.count(count);
    for (let i = 0; i < n; i++) {
      this.add({
        kind: 'star',
        x: x + rand(-40, 40),
        y,
        vx: rand(-260, 260),
        vy: rand(-820, -380),
        gravity: 1000,
        drag: 0.6,
        life: rand(0.8, 1.4),
        delay: rand(0, 0.25),
        size: rand(8, 18),
        rot: rand(0, Math.PI),
        spin: rand(-8, 8),
        color: colors[i % colors.length],
      });
    }
  }

  clear() {
    this.particles = [];
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.particles = [];
  }

  private tick = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);

    const alive: Particle[] = [];
    for (const p of this.particles) {
      if (p.delay > 0) {
        p.delay -= dt;
        alive.push(p);
        continue;
      }
      p.age += dt;
      const t = Math.min(1, p.age / p.life);
      if (p.kind === 'medal') {
        // 2次ベジェで「ぽーん → しゅっ」と吸いこまれる
        const e = t * t * (3 - 2 * t);
        const u = 1 - e;
        p.x = u * u * p.sx! + 2 * u * e * p.cx! + e * e * p.tx!;
        p.y = u * u * p.sy! + 2 * u * e * p.cy! + e * e * p.ty!;
      } else {
        p.vy += p.gravity * dt;
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.rot += p.spin * dt;
      this.drawParticle(p, t);
      if (t < 1) alive.push(p);
      else p.onArrive?.();
    }
    this.particles = alive;
    this.raf = alive.length > 0 ? requestAnimationFrame(this.tick) : 0;
    if (!this.raf) ctx.clearRect(0, 0, this.w, this.h);
  };

  private drawParticle(p: Particle, t: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p.x, p.y);
    switch (p.kind) {
      case 'star': {
        const s = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.6) / 0.4);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, s + 0.2);
        starPath(ctx, p.size * Math.max(0.05, s));
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(120, 70, 0, 0.55)';
        ctx.stroke();
        break;
      }
      case 'spark': {
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 3, -p.size / 2, p.size * 6, p.size);
        break;
      }
      case 'medal': {
        const squash = Math.abs(Math.cos(p.rot));
        ctx.scale(Math.max(0.25, squash), 1);
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fillStyle = '#ffd23f';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#b97a00';
        ctx.stroke();
        starPath(ctx, p.size * 0.55);
        ctx.fillStyle = '#fff6c2';
        ctx.fill();
        break;
      }
      case 'confetti': {
        ctx.rotate(p.rot);
        ctx.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1;
        ctx.scale(1, Math.cos(p.rot * 1.7));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size / 1.5);
        break;
      }
      case 'ring': {
        const e = 1 - (1 - t) * (1 - t);
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.25 + e * 0.75), 0, Math.PI * 2);
        ctx.lineWidth = 14 * (1 - t) + 2;
        ctx.strokeStyle = p.color;
        ctx.stroke();
        break;
      }
      case 'heart': {
        const s = t < 0.18 ? t / 0.18 : 1 - Math.max(0, (t - 0.65) / 0.35);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, s + 0.15);
        heartPath(ctx, p.size * Math.max(0.1, s));
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#241445';
        ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }
}

/** 画面のどこからでも呼べる粒子の窓口（FxCanvas がセットする）。 */
let system: ParticleSystem | null = null;

export function setParticleSystem(s: ParticleSystem | null) {
  system = s;
}

export function fx(): ParticleSystem | null {
  return system;
}
