// Keeps the picture smooth. Given the time each frame took, it gives up a little resolution first, then a quality step,
// and takes resolution back once there has been room for a while. io: { quality, auto, dyn, busy, setDyn(k), lower(steps), cost() in ms }
export class Governor {
  constructor(io) { this.io = io; this.calm = this.held = this.since = this.fps = this.cap = this.asked = this.prev = 0; this.clear(); }
  clear() { this.sum = 0; this.t = []; }
  frame(raw) {
    const was = this.prev; this.prev = raw; if (raw > 3 && was < 1) return this.clear(); // one huge gap: the tab was hidden or the computer slept. Two in a row: a very slow machine
    this.sum += raw; this.t.push(raw); this.since += raw; this.asked -= raw; if (this.sum < 0.75 || this.t.length < (this.sum > 1.2 ? 4 : 8)) return;
    const io = this.io, t = this.t.sort((a, b) => a - b); t.length -= Math.ceil(t.length * 0.1); // the longest frames are hitches, such as a shader compiling, and say nothing about the picture
    const avg = t.reduce((a, b) => a + b, 0) / t.length, steady = t.at(-1) < avg * 1.25 && t[0] > avg * 0.75; this.fps = 1 / avg; this.clear(); if (io.busy || this.since < 2) return;
    const k = io.dyn, can = io.auto && io.quality > 0, floor = can ? 0.72 : 0.5; if (this.cap && avg < this.cap * 0.85) this.cap = 0; const goal = Math.max(1 / 50, this.cap * 1.15);
    if (avg > goal) {
      // Browsers saving power hold the page at 30 frames a second. A lighter picture cannot help then, so check what a frame really costs before giving anything up
      if (steady && avg < 1 / 18 && this.asked <= 0) { this.asked = 20; const ms = io.cost(); this.since = 1; if (ms < avg * 450) { this.cap = avg; this.calm = this.held = 0; return; } }
      this.calm = 0; if (can && avg > 1 / 22) { io.lower(avg > 1 / 9 ? 2 : 1); this.since = 0; this.held = 40; } // far too slow for resolution alone
      else if (k > floor + 0.03) { io.setDyn(Math.max(floor, k * Math.max(0.75, Math.sqrt(1 / 58 / avg)))); this.held = Math.min(40, this.held + 8); this.since = 1; }
      else if (can && avg > 1 / 46) { io.lower(1); io.setDyn(0.9); this.since = 0; this.held = 40; }
    } else if (avg < Math.max(1 / 56, this.cap * 1.08) && k < 1 && ++this.calm > 8 + this.held) { this.calm = 0; const up = Math.min(1, k * 1.12), ms = io.cost(); if (ms * (up / k) ** 2 < 880 * Math.max(1 / 60, this.cap)) io.setDyn(up); else this.held = 40; } // only when it will fit, or the picture would pulse
  }
}
