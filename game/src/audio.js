// Tiny WebAudio sound effects, synthesized in code so the game ships no audio files.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, duration, type, volume, slideTo) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  step() { this.blip(220 + Math.random() * 40, 0.05, "triangle", 0.04); }
  bump() { this.blip(110, 0.08, "square", 0.05); }
  star() { this.blip(880, 0.16, "sine", 0.12, 1320); }
  key() { this.blip(660, 0.12, "triangle", 0.12, 990); }
  door() { this.blip(330, 0.25, "sawtooth", 0.07, 165); }
  trap() { this.blip(180, 0.3, "sawtooth", 0.14, 60); }
  caught() { this.blip(520, 0.4, "square", 0.1, 130); }
  checkpoint() { this.blip(523, 0.18, "sine", 0.1, 784); }
  portal() { this.blip(392, 0.3, "sine", 0.12, 1175); }
  lever() { this.blip(240, 0.22, "square", 0.09, 480); setTimeout(() => this.blip(880, 0.18, "triangle", 0.1), 120); }
  oil() { this.blip(523, 0.16, "sine", 0.11, 1047); }
  oilLow() { this.blip(330, 0.25, "triangle", 0.1, 220); }
  flare() { this.blip(784, 0.22, "triangle", 0.12, 1568); }
  deadEnd() { this.blip(196, 0.16, "triangle", 0.08, 147); }
  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.28, "triangle", 0.13), i * 110));
  }
  click() { this.blip(440, 0.06, "sine", 0.08); }
}
