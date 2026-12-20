// الأصوات: كلها مولّدة بالكود (Web Audio)، ما فيه ملفات صوت
// تشتغل بعد أول ضغطة من المستخدم (شرط المتصفحات)، وفيه كتم يُحفظ في الجهاز
const SFX = {
  ctx: null, master: null, noise: null, pourGain: null,
  muted: localStorage.getItem("coffee-ar-muted") === "1",

  unlock() {                                  // نناديها مع أول ضغطة
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : .55; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  },
  setMuted(m) {
    this.muted = m; localStorage.setItem("coffee-ar-muted", m ? "1" : "0");
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : .55, this.ctx.currentTime, .05);
  },
  ok() { return this.ctx && !this.muted && this.ctx.state === "running"; },

  // نغمة قصيرة
  tone(freq, dur = .12, { type = "sine", vol = .3, at = 0, slide = 0 } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + .02);
  },
  // نفَس ضجيج مفلتر (هوا، كنس، صب)
  hiss(dur = .3, { freq = 1200, q = .8, vol = .25, at = 0, sweep = 0, type = "bandpass" } = {}) {
    if (!this.ok()) return;
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .05);
  },

  // ---------- أصوات التجربة ----------
  tap()    { this.tone(1400, .05, { vol:.12, type:"triangle" }); },
  open()   { this.tone(660, .14, { vol:.16 }); this.tone(990, .2, { vol:.13, at:.07 }); },
  close()  { this.tone(880, .1, { vol:.1, slide:.6 }); },
  sparkle(){ [1568, 2093, 2637].forEach((f, i) => this.tone(f, .25, { vol:.07, at:i * .05 })); },
  launch() {                                   // الطاولة تطلع من الميدالية
    this.hiss(.9, { freq:300, sweep:6, vol:.22 });
    this.tone(220, .7, { vol:.12, slide:2.2, type:"triangle" });
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .45, { vol:.08, at:.55 + i * .07 }));
  },
  drip()   { this.tone(1100 + Math.random() * 500, .09, { vol:.1, slide:.45 }); },
  beep()   { this.tone(2000, .09, { vol:.12, type:"square" }); this.tone(2000, .09, { vol:.12, type:"square", at:.14 }); },
  swish()  { this.hiss(.22, { freq:2500, sweep:.5, vol:.1, q:1.4 }); },
  done()   { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .5, { vol:.1, at:i * .09, type:"triangle" })); },
  tick()   { this.tone(1800, .03, { vol:.06, type:"square" }); },
  wrong()  { this.tone(240, .18, { vol:.14, type:"sawtooth" }); this.tone(180, .25, { vol:.12, type:"sawtooth", at:.12 }); },

  // ---------- أصوات القهوة التركية ----------
  clink()  { this.tone(2637, .35, { vol:.08 }); this.tone(3520, .25, { vol:.05, at:.01 }); this.tone(1760, .4, { vol:.04, at:.02 }); },
  grind()  { this.hiss(.16, { freq:3200, q:2.5, vol:.09, sweep:.7 }); this.tone(90, .08, { vol:.06, type:"square" }); },
  pop()    { this.tone(520, .07, { vol:.1, slide:1.8 }); },
  // غليان: فقاعات صغيرة متقطعة ما دام شغال
  boil(on) {
    if (on && this.ok()) { const now = performance.now();
      if (!this._lastBub || now - this._lastBub > 70 + Math.random() * 120) { this._lastBub = now;
        this.tone(300 + Math.random() * 500, .05, { vol:.04 + Math.random() * .03, slide:1.6 }); } }
  },
  stopLoops() { this.pour(false); },

  // صب ماء متواصل (يشتغل ويطفي)
  pour(on) {
    if (!this.ctx) return;
    if (on && !this.pourGain && this.ok()) {
      const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.frequency.value = 900; f.Q.value = .6;
      g.gain.value = 0; g.gain.setTargetAtTime(.07, this.ctx.currentTime, .15);
      s.connect(f).connect(g).connect(this.master); s.start();
      this.pourGain = g; this.pourSrc = s;
    } else if (!on && this.pourGain) {
      const g = this.pourGain, s = this.pourSrc; this.pourGain = null;
      g.gain.setTargetAtTime(0, this.ctx.currentTime, .1); setTimeout(() => s.stop(), 500);
    }
  },
};
export default SFX;
