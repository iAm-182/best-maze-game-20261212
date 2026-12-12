// Particle bursts for pickups, traps and the finish celebration.

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  burst(x, y, colors, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = (0.4 + Math.random() * 0.6) * (speed || 3);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 1.2,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.9,
        size: 2 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 2.2,
      });
    }
  }

  confetti(x, y) {
    this.burst(x, y, ["#ffd94d", "#5df2a6", "#57b7ff", "#ff7ad9", "#ffffff"], 90, 5.5);
  }

  update(dt) {
    for (const p of this.particles) {
      p.life += dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.maxLife);
  }

  draw(ctx, worldToScreen, tile) {
    for (const p of this.particles) {
      const s = worldToScreen(p.x, p.y);
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(s.x - p.size / 2, s.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    this.particles = [];
  }
}
