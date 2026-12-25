// الحركة والتفاعل في موقع المشروع (GSAP)
// كل شي ظاهر من الأساس: لو ما اشتغل هذا الملف، الصفحة تبقى كاملة وواضحة
(() => {
  if (!window.gsap || /[?&]static\b/.test(location.search)) return;   // نسخة الـ PDF بدون حركة
  gsap.registerPlugin(ScrollTrigger);

  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const AR = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const EASE = "expo.out";
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // ---------- البطاقات: نلف محتواها في طبقة داخلية عشان تميل هي، والبطاقة نفسها ثابتة تحت الماوس ----------
  const TILT = [[".try .card, .lim .card, .feat", 14, 12], [".stack > .st", 12, 10], [".swatch-panel", 5, 4], [".type-card", 3, 3], [".code-box", 3, 2.5], [".credit .card", 8, 7], [".pr-card", 8, 6]];
  TILT.forEach(([sel, ax, ay]) => $$(sel).forEach((el) => {
    const inner = document.createElement("div");
    inner.className = el.className + " tilt-in";
    while (el.firstChild) inner.appendChild(el.firstChild);
    el.className = "tilt"; el.dataset.ax = ax; el.dataset.ay = ay; el.appendChild(inner);
  }));
  // اسمك: كل كلمة لحالها عشان تطلع وحدة ورا الثانية
  $$(".author b").forEach((b) => { b.innerHTML = b.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(" "); });
  // الأزرار: المحتوى يتحرك (المغناطيس)، والزر ثابت
  $$(".btn").forEach((b) => { const m = document.createElement("span"); m.className = "mag"; while (b.firstChild) m.appendChild(b.firstChild); b.appendChild(m); });

  // ---------- عدّاد الأرقام: كل خانة شريط من ٠ لـ ٩ يلفّ لفّتين ويوقف على رقمه (منقول من Ticker في animata) ----------
  // الرقم الأصلي يبقى مكانه شفاف: يحجز نفس المساحة ويقراه قارئ الشاشة، والبكرات فوقه للعين بس
  const TURNS = 2, CELLS = (TURNS + 1) * 10 + 1;                     // خانة زيادة تحت الأخير عشان الارتداد البسيط ما يبين فراغ
  const bezier = (x1, y1, x2, y2) => (x) => {                          // نفس منحنى الكود الأصلي: بداية سريعة وتباطؤ طويل
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    const at = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; if (at(x1, x2, t) < x) lo = t; else hi = t; }
    return at(y1, y2, t);
  };
  const REEL_EASE = bezier(.12, .7, .2, 1.03);
  const ticker = (el) => {
    const text = el.textContent, value = text.match(/^[٠-٩٬]+/)[0], tl = gsap.timeline();
    const tick = document.createElement("span"); tick.className = "tick"; tick.dataset.value = text;
    tick.innerHTML = `<span class="tick-text">${text}</span><span class="tick-row" aria-hidden="true"><span class="reels">` + [...value].map((ch) => ch === "٬" ? `<span>${ch}</span>`
      : `<span class="reel" data-d="${"٠١٢٣٤٥٦٧٨٩".indexOf(ch)}"><u>${ch}</u><span class="strip">${Array.from({ length: CELLS }, (_, i) => `<i>${AR(i % 10)}</i>`).join("")}</span></span>`).join("") + `</span><span>${text.slice(value.length)}</span></span>`;
    el.replaceChildren(tick);
    tick.querySelectorAll(".reel").forEach((reel, i) => {
      const strip = reel.lastChild, size = reel.firstChild, o = { n: 0 }, end = TURNS * 10 + +reel.dataset.d, dur = 1.1 + i * .16;
      let last = 0, lastT = 0, pad = 0;
      const roll = (n) => { strip.style.transform = `translateY(${-n / CELLS * 100}%)`; };
      roll(end);                                                         // وهو واقف يعرض الرقم الصحيح
      tl.fromTo(o, { n: 0 }, { n: end, duration: dur, ease: REEL_EASE, onUpdate() {
        const t = this.time(); if (t < lastT || !lastT) pad = Math.max(0, parseFloat(getComputedStyle(reel).fontSize) * .5 - size.offsetWidth) / 2;
        const dt = Math.abs(t - lastT), v = dt ? Math.abs(o.n - last) * reel.offsetHeight / dt : 0; last = o.n; lastT = t;
        const blur = t >= dur ? 0 : Math.min(v / 900, 2.5);             // السريع يتمغّش، ويصفى لما يهدأ
        roll(o.n);
        reel.style.paddingInline = pad * (1 - gsap.parseEase("sine.inOut")(gsap.utils.clamp(0, 1, (t / dur - .3) / .5))) + "px";   // الصفر والواحد أنحف: الخانة توسع وقت اللف وتضيق لما توقف
        strip.style.filter = blur > .08 ? `blur(${blur.toFixed(2)}px)` : "";
      } }, 0);
    });
    return tl;
  };

  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- الأصوات: هادية، مقفلة من البداية، وتشتغل بس مع اللي تسويه ----------
  const SND = (() => {
    let ctx = null, master = null, noise = null, on = localStorage.getItem("site-sound") === "on";
    const btn = $("#snd-btn");
    const ac = () => {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); master = ctx.createGain(); master.gain.value = .2; master.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    };
    const env = (g, t, a, peak, dur) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); };
    const tone = (f1, f2, dur, type = "sine", vol = .4, delay = 0) => {
      const c = ac(); if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur * .8);
      env(g, t, .008, vol, dur); o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
    };
    const hiss = (freq, q, dur, vol, sweep) => {
      const c = ac(); if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise; f.type = "bandpass"; f.frequency.setValueAtTime(freq, t); f.Q.value = q; if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
      env(g, t, dur * .3, vol, dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
    };
    const NOTES = [523.3, 587.3, 659.3, 784, 880, 987.8, 1046.5];                 // نغمة لكل مرحلة (تكتمل وأنت تنزل)
    let lastSlosh = 0;
    const api = {
      get on() { return on; },
      drop() { if (on) { tone(1100, 340, .16, "sine", .35); tone(2200, 900, .05, "sine", .08); } },
      stage(i) { if (on) { const n = NOTES[i % NOTES.length]; tone(n, 0, .9, "triangle", .16); tone(n * 1.5, 0, .7, "sine", .07, .09); } },
      slosh(e) { const now = performance.now(); if (!on || now - lastSlosh < 160) return; lastSlosh = now; hiss(500 + Math.random() * 250, 1.2, .32, Math.min(.22, .04 + e * .008), 260); },
      whoosh(up) { if (on) hiss(up ? 380 : 1400, .9, .45, .2, up ? 1600 : 360); },
    };
    const sync = () => { if (!btn) return; btn.setAttribute("aria-pressed", on); btn.setAttribute("aria-label", on ? "كتم الأصوات" : "تشغيل الأصوات"); btn.title = btn.getAttribute("aria-label"); };
    btn?.addEventListener("click", (e) => { e.stopPropagation(); on = !on; localStorage.setItem("site-sound", on ? "on" : "off"); sync(); if (on) { ac(); tone(784, 0, .5, "triangle", .14); tone(1175, 0, .6, "sine", .08, .08); } });
    sync();
    addEventListener("pointerdown", (e) => { if (!e.target.closest?.("#snd-btn")) api.drop(); }, { passive: true });
    addEventListener("v60-toggle", (e) => api.whoosh(e.detail));
    return api;
  })();
  const visible = (el, cb) => new IntersectionObserver(([e]) => cb(e.isIntersecting), { rootMargin:"80px" }).observe(el);

  // ---------- حبوب قهوة صغيرة تطفو في الأقسام البنية (على الأطراف، خفيفة) ----------
  const BEAN = '<svg viewBox="0 0 24 24"><g transform="rotate(28 12 12)"><ellipse cx="12" cy="12" rx="6.4" ry="9.4" fill="currentColor"/><path d="M14.6 4.6c-3.4 2.6-.9 5.6-2.6 7.6s-3 2.4-2.6 7.2" fill="none" stroke="#1B120D" stroke-width="1.5" stroke-linecap="round"/></g></svg>';
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const beanSets = [];
  const sprinkle = (sec, n) => {
    if (!sec) return; sec.classList.add("has-beans");
    const box = document.createElement("div"); box.className = "beans"; box.setAttribute("aria-hidden", "true");
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : 0, x = side ? 84 + rnd() * 13 : 1 + rnd() * 13;      // على الأطراف بعيد عن الكلام
      box.insertAdjacentHTML("beforeend", `<i class="bn" style="--x:${x.toFixed(1)}%;--y:${(6 + rnd() * 84).toFixed(1)}%">` + BEAN.replace("<svg ", `<svg style="--s:${Math.round(13 + rnd() * 15)}px;--o:${(.16 + rnd() * .16).toFixed(2)};--d:${(4.5 + rnd() * 4).toFixed(1)}s;--dl:${(-rnd() * 6).toFixed(1)}s;--a:${Math.round(5 + rnd() * 8)}px;--r:${Math.round(6 + rnd() * 14)}deg;${rnd() > .6 ? '--c:#C98A4B;' : ''}" `) + "</i>");
    }
    sec.prepend(box);
    const set = { sec, on: false, beans: [...box.children].map((el) => ({ el, mx: 0, my: 0, sy: 0, depth: .45 + rnd() * .9,
      x: gsap.quickTo(el, "x", { duration: 1.6, ease: "power3" }), y: gsap.quickTo(el, "y", { duration: 1.6, ease: "power3" }), r: gsap.quickTo(el, "rotation", { duration: 1.8, ease: "power3" }) })) };
    visible(sec, (on) => { set.on = on; box.classList.toggle("paused", !on); });       // برا الشاشة توقف
    beanSets.push(set);
  };
  sprinkle($("#why"), 11); sprinkle($("#limits"), 9); sprinkle($("#try"), 13); sprinkle($("#features"), 11); sprinkle($("#identity"), 15); sprinkle($(".credit"), 11);
  // الحبوب تبعد عن الماوس بهدوء كأنها طافية على قهوة، وترجع مكانها؛ والضغطة تبعدها أكثر (قطرة)
  const place = (b) => { b.x(b.mx); b.y(b.my + b.sy); };                // دفعة الماوس + لحاق التمرير
  const pushBeans = (set, cx, cy, R, force) => set.beans.forEach((b) => {
    const r = b.el.getBoundingClientRect(), bx = r.left + r.width / 2 - (gsap.getProperty(b.el, "x") || 0), by = r.top + r.height / 2 - (gsap.getProperty(b.el, "y") || 0);
    const dx = bx - cx, dy = by - cy, d = Math.hypot(dx, dy);
    if (d < R) { const k = (1 - d / R) ** 2 * force; b.mx = dx / (d || 1) * k; b.my = dy / (d || 1) * k; } else { b.mx = 0; b.my = 0; }
    place(b);
  });
  const calm = (set) => set.beans.forEach((b) => { b.mx = 0; b.my = 0; place(b); });
  if (!REDUCE) beanSets.forEach((set) => {
    let raf = 0, ev = null;
    set.sec.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; ev = e; if (!raf) raf = requestAnimationFrame(() => { raf = 0; pushBeans(set, ev.clientX, ev.clientY, 140, 34); }); });
    set.sec.addEventListener("pointerleave", () => calm(set));
    set.sec.addEventListener("pointerdown", (e) => { pushBeans(set, e.clientX, e.clientY, 260, 70); setTimeout(() => calm(set), 650); });
  });
  // التمرير: الحبوب تتأخر شوي وتميل كأنها طافية، كل وحدة حسب عمقها، وترجع مكانها لما توقف
  if (!REDUCE) {
    let lastY = scrollY, lastT = performance.now(), stop = 0;
    addEventListener("scroll", () => {
      const now = performance.now(), vel = (scrollY - lastY) / Math.max(8, now - lastT) * 16; lastY = scrollY; lastT = now;
      beanSets.forEach((set) => { if (!set.on) return; set.beans.forEach((b) => {
        b.sy = gsap.utils.clamp(-55, 55, vel * b.depth * 2.2); b.r(gsap.utils.clamp(-28, 28, vel * b.depth * 1.1)); place(b); }); });
      clearTimeout(stop); stop = setTimeout(() => beanSets.forEach((set) => set.beans.forEach((b) => { b.sy = 0; b.r(0); place(b); })), 140);
    }, { passive: true });
  }

  // ---------- أمواج الحليب: سطح سائل يتموج في مكانه، ويتحرك أكثر مع الماوس ----------
  // نقاط على عرض الموجة، كل نقطة مربوطة بجيرانها (مثل سطح سائل)، والماوس يدفعها، وترجع تهدأ لحالها
  const waves = $$("svg.wave").map((svg) => {
    svg.querySelectorAll("animate").forEach((a) => a.remove());
    const paths = [...svg.querySelectorAll("path")], N = 44;
    const layers = paths.map((p, li) => ({ p, base: li ? 46 : 32, amp: li ? [5, 3.5] : [7, 4.5], ph: li ? [1.3, 4.1] : [0, 2.2], w: li ? [1.1, .7] : [.8, .55], h: new Float32Array(N + 1), v: new Float32Array(N + 1), gain: li ? 1 : .6 }));
    return { svg, layers, N, on: false, top: svg.classList.contains("wave-top") };
  });
  const tech = $("#tech");
  const STEP = 1 / 60;
  let acc = 0, hover = 0, hoverT = 0, wt = 0, wRaf = 0, lastT = 0, lastScroll = scrollY, tilt = 0, tiltT = 0;   // tilt: ميلان الجوال
  const drawWave = (W) => W.layers.forEach((L) => {
    const pts = [];
    for (let i = 0; i <= W.N; i++) {
      const u = i / W.N, x = u * 1440;
      // موجتين واقفتين: تطلع وتنزل في مكانها (ما تمشي)
      const idle = L.amp[0] * Math.sin(u * Math.PI * 3 + L.ph[0]) * Math.sin(wt * L.w[0]) + L.amp[1] * Math.sin(u * Math.PI * 5 + L.ph[1]) * Math.sin(wt * L.w[1] + 1.7);
      const lean = (W.top ? -1 : 1) * (u - .5) * tilt * (L.gain === 1 ? 1 : .75);   // الحليب يميل مع الجوال
      pts.push([x, L.base + idle * (1 + hover * .5) + L.h[i] + lean]);
    }
    let d = `M0,${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {                          // منحنى ناعم يمر بكل النقاط
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    L.p.setAttribute("d", d + " L1440,70 L0,70 Z");
  });
  const stepWaves = (now) => {
    const dt = Math.min(.05, (now - (lastT || now)) / 1000); lastT = now;
    hover += ((hoverT) - hover) * Math.min(1, dt * 3);                     // يسرع شوي ويهدأ بنعومة
    tilt += (tiltT - tilt) * Math.min(1, dt * 2.2);
    wt += dt * (1 + hover * .8);
    // الجوال واللابتوب: لما تنزل بسرعة الحليب يتموج شوي (موجة عريضة وناعمة)
    const sv = Math.max(-40, Math.min(40, scrollY - lastScroll)); lastScroll = scrollY;
    // حسبة السطح بخطوات ثابتة (٦٠ بالثانية) مهما كانت سرعة الجهاز: لو كبرت الخطوة على جهاز بطيء تنفلت الموجة وتصير رجّة ما توقف
    acc = Math.min(acc + dt, STEP * 4); let n = 0; while (acc >= STEP) { acc -= STEP; n++; }
    waves.forEach((W) => {
      if (!W.on) return;
      W.layers.forEach((L) => {
        if (Math.abs(sv) > 2) for (let i = 0; i <= W.N; i++) L.v[i] += Math.sin(i / W.N * Math.PI * 4 + wt * 1.5) * sv * .008 * L.gain;
        for (let k = 0; k < n; k++) {
          for (let it = 0; it < 2; it++) for (let i = 0; i <= W.N; i++) {
            const l = L.h[i - 1] ?? L.h[i], r = L.h[i + 1] ?? L.h[i];
            L.v[i] += (l + r - 2 * L.h[i]) * .28 - L.h[i] * .03 - L.v[i] * .045;
          }
          for (let i = 0; i <= W.N; i++) { L.h[i] += L.v[i] * .5; if (Math.abs(L.h[i]) > 20) { L.h[i] = Math.sign(L.h[i]) * 20; L.v[i] = 0; } }
        }
      });
      drawWave(W);
    });
    wRaf = waves.some((W) => W.on) ? requestAnimationFrame(stepWaves) : 0;
  };
  if (!REDUCE && waves.length) {
    waves.forEach((W) => visible(W.svg, (on) => { W.on = on;
      if (on) W.layers.forEach((L) => { L.h.fill(0); L.v.fill(0); });     // ترجع للشاشة: تبدأ هادية
      if (on && !wRaf) { lastT = 0; acc = 0; lastScroll = scrollY; wRaf = requestAnimationFrame(stepWaves); } }));
    // الماوس قريب من الحليب: يدفع السطح عند مكانه، وكل ما كان أسرع كانت التموجة أكبر
    let px = null, py = null;
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const vx = px === null ? 0 : e.clientX - px, vy = py === null ? 0 : e.clientY - py; px = e.clientX; py = e.clientY;
      const tr = tech.getBoundingClientRect(); hoverT = e.clientY > tr.top - 90 && e.clientY < tr.bottom + 90 ? 1 : 0;
      waves.forEach((W) => {
        if (!W.on) return; const r = W.svg.getBoundingClientRect();
        if (e.clientY < r.top - 60 || e.clientY > r.bottom + 60) return;
        const c = (e.clientX - r.left) / r.width * W.N, sp = Math.min(30, Math.hypot(vx, vy)), dir = W.top ? 1 : -1;
        W.layers.forEach((L) => { for (let i = Math.max(0, Math.floor(c - 4)); i <= Math.min(W.N, Math.ceil(c + 4)); i++) L.v[i] += dir * Math.exp(-((i - c) ** 2) / 5) * sp * .06 * L.gain; });
        if (sp > 8) SND.slosh(sp);
      });
    }, { passive: true });

    // الجوال: الحليب يميل مع ميلان الجوال، ولو ميّلته بسرعة يترجرج
    let g0 = null;
    addEventListener("deviceorientation", (e) => {
      if (e.gamma == null) return;
      if (g0 === null) g0 = e.gamma;
      g0 += (e.gamma - g0) * .01;                                                 // الوضع اللي تمسك فيه الجوال يصير «المستوي»
      const nt = Math.max(-1, Math.min(1, (e.gamma - g0) / 30)) * 16, change = nt - tiltT; tiltT = nt;
      if (Math.abs(change) > .4) waves.forEach((W) => W.on && W.layers.forEach((L) => {
        for (let i = 0; i <= W.N; i++) L.v[i] += Math.sin(i / W.N * Math.PI * 2 + wt) * change * .35 * L.gain;
      }));
      hoverT = Math.abs(change) > .6 ? 1 : hoverT * .98;
    });
    // الجوال: تمرّر إصبعك فوق الحليب يتموج تحت إصبعك
    let tx = null, ty = null;
    addEventListener("touchmove", (e) => {
      const t = e.touches[0]; if (!t) return;
      const vx = tx === null ? 0 : t.clientX - tx, vy = ty === null ? 0 : t.clientY - ty; tx = t.clientX; ty = t.clientY;
      waves.forEach((W) => {
        if (!W.on) return; const r = W.svg.getBoundingClientRect();
        if (t.clientY < r.top - 70 || t.clientY > r.bottom + 70) return;
        const c = (t.clientX - r.left) / r.width * W.N, sp = Math.min(30, Math.hypot(vx, vy)), dir = W.top ? 1 : -1;
        W.layers.forEach((L) => { for (let i = Math.max(0, Math.floor(c - 4)); i <= Math.min(W.N, Math.ceil(c + 4)); i++) L.v[i] += dir * Math.exp(-((i - c) ** 2) / 5) * sp * .08 * L.gain; });
        if (sp > 8) SND.slosh(sp);
      });
    }, { passive: true });
    addEventListener("touchend", () => { tx = ty = null; }, { passive: true });
  }

  // ---------- شعار V60 فوق: كوب يتعبّى قهوة كل ما نزلت في الصفحة ----------
  const logo = $(".logo b");
  if (logo) {
    logo.classList.add("cupfill"); logo.innerHTML = `<span>${logo.textContent}</span><i class="lf" aria-hidden="true"><span>${logo.textContent}</span></i>`;
    const setFill = () => { const max = document.documentElement.scrollHeight - innerHeight; logo.style.setProperty("--p", (.22 + .78 * Math.min(1, Math.max(0, scrollY / (max || 1)))).toFixed(3)); };
    setFill(); addEventListener("scroll", setFill, { passive: true }); addEventListener("resize", setFill);
  }

  // ---------- رحلة «من الحبّة للكوب»: حبّة تمشي معك وتتحول مع كل قسم ----------
  (() => {
    const STAGES = [[".hero", "bean", "حبّة البن"], ["#why", "ground", "الطحن"], ["#features", "drop", "التقطير"],
                    ["#identity", "cup", "في الكوب"], ["#code", "steam", "جاهزة"], ["#try", "steam", "بالعافية"]].filter(([s]) => $(s));
    const IC = {
      bean: '<g transform="rotate(28 12 12)"><ellipse cx="12" cy="12" rx="6.6" ry="9.6" fill="#F0A53C"/><path d="M14.7 4.4c-3.5 2.7-.9 5.8-2.7 7.8s-3.1 2.5-2.7 7.4" fill="none" stroke="#1B120D" stroke-width="1.6" stroke-linecap="round"/></g>',
      ground: '<g fill="#F0A53C"><circle cx="12" cy="16.5" r="2.4"/><circle cx="7.6" cy="17.6" r="1.9"/><circle cx="16.4" cy="17.5" r="2"/><circle cx="9.8" cy="13.4" r="1.7"/><circle cx="14.4" cy="13.3" r="1.6"/><circle cx="12" cy="10.4" r="1.3"/><circle cx="5" cy="19.6" r="1.1"/><circle cx="19.2" cy="19.8" r="1.2"/><circle cx="17.4" cy="8.6" r=".9" opacity=".7"/><circle cx="6.8" cy="9.4" r=".8" opacity=".7"/></g>',
      drop: '<path d="M12 2.8c3.6 4.8 6.2 8.3 6.2 11.4a6.2 6.2 0 0 1-12.4 0c0-3.1 2.6-6.6 6.2-11.4z" fill="#F0A53C"/><path d="M9.3 14.6a2.8 2.8 0 0 0 2.6 2.7" fill="none" stroke="#F6EEE2" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>',
      cup: '<path d="M5 9h12v6.2A4.8 4.8 0 0 1 12.2 20h-2.4A4.8 4.8 0 0 1 5 15.2z" fill="#F6EEE2"/><path d="M6 12.6h10v2.6A3.8 3.8 0 0 1 12.2 19h-2.4A3.8 3.8 0 0 1 6 15.2z" fill="#F0A53C"/><path d="M17 10.6h1.3a2.6 2.6 0 0 1 0 5.2H17" fill="none" stroke="#F6EEE2" stroke-width="1.6"/>',
      steam: '<path d="M5 11h12v4.6A4.4 4.4 0 0 1 12.6 20h-3.2A4.4 4.4 0 0 1 5 15.6z" fill="#F0A53C"/><path d="M17 12.4h1.3a2.5 2.5 0 0 1 0 5H17" fill="none" stroke="#F0A53C" stroke-width="1.6"/><path class="st" d="M9 8.6c-1.2-1.4 1.2-2.4 0-4M13 8.6c-1.2-1.4 1.2-2.4 0-4" fill="none" stroke="#F6EEE2" stroke-width="1.5" stroke-linecap="round"/>'
    };
    const kinds = [...new Set(STAGES.map((s) => s[1]))];
    const el = document.createElement("div"); el.className = "journey"; el.setAttribute("aria-hidden", "true");
    let rail = "M12,0"; for (let y = 0; y < 1000; y += 50) rail += ` C${y % 100 ? 6 : 18},${y + 16} ${y % 100 ? 6 : 18},${y + 34} 12,${y + 50}`;
    el.innerHTML = `<svg class="j-rail" viewBox="0 0 24 1000" preserveAspectRatio="none"><path class="j-track" d="${rail}" vector-effect="non-scaling-stroke"/></svg><svg class="j-rail j-rail-fill" viewBox="0 0 24 1000" preserveAspectRatio="none"><path class="j-fill" d="${rail}" vector-effect="non-scaling-stroke"/></svg>
      <button class="j-dot" type="button" tabindex="-1"><svg class="j-ic" viewBox="0 0 24 24">${kinds.map((k) => `<g data-k="${k}">${IC[k]}</g>`).join("")}</svg><span class="j-label"></span></button>`;
    document.body.appendChild(el);
    const dot = el.querySelector(".j-dot"), label = el.querySelector(".j-label"), groups = Object.fromEntries(kinds.map((k) => [k, el.querySelector(`[data-k="${k}"]`)]));
    gsap.set(Object.values(groups), { autoAlpha: 0, scale: .3, transformOrigin: "50% 50%" });
    let cur = -1, hideT = 0, shown = null;
    const show = (i) => {
      const [, k, name] = STAGES[i];
      if (k !== shown) {
        if (shown) gsap.to(groups[shown], { autoAlpha: 0, scale: .3, rotation: -50, duration: REDUCE ? 0 : .35, ease: "power2.in" });
        gsap.fromTo(groups[k], { autoAlpha: 0, scale: .3, rotation: 50 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: REDUCE ? 0 : .7, ease: "back.out(2)", delay: shown && !REDUCE ? .2 : 0 });
        shown = k;
      }
      label.textContent = name; el.classList.add("talk"); clearTimeout(hideT);
      hideT = setTimeout(() => el.classList.remove("talk"), 1800);
    };
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight, p = Math.min(1, Math.max(0, scrollY / (max || 1)));
      el.style.setProperty("--p", p.toFixed(4));
      if (shown === "bean" && !REDUCE) gsap.set(groups.bean, { rotation: p * 900 });      // الحبّة تدور وأنت تنزل
      let i = 0; STAGES.forEach(([s], k) => { if ($(s).getBoundingClientRect().top < innerHeight * .55) i = k; });
      if (i !== cur) { const first = cur === -1; cur = i; show(i); if (first) { clearTimeout(hideT); el.classList.remove("talk"); } else SND.stage(i); }
    };
    addEventListener("scroll", update, { passive: true }); addEventListener("resize", update); update();
    // ضغطة على الحبّة: تروح للقسم اللي بعده
    dot.addEventListener("click", () => { const n = STAGES[Math.min(STAGES.length - 1, cur + 1)]; const t = $(n[0]); if (t) t.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth" }); });
  })();

  const mm = gsap.matchMedia();
  mm.add({ motion: "(prefers-reduced-motion: no-preference)", reduce: "(prefers-reduced-motion: reduce)" }, (ctx) => {
    const { reduce } = ctx.conditions;

    // كل حركة دخول تتكرر: تشتغل كل ما دخل العنصر الشاشة (من تحت أو من فوق)،
    // وترجع لوضعها الأول بهدوء لما يطلع العنصر من الشاشة كامل (عشان ما يختفي قدامك)
    const replay = (trigger, anim, start = "top 88%", end = "bottom 12%") => {
      if (reduce) { anim.progress(1); return; }                               // تقليل الحركة: المحتوى ظاهر دايماً بدون إخفاء ورجوع
      anim.pause(0);
      ScrollTrigger.create({ trigger, start, end, onEnter: () => anim.restart(), onEnterBack: () => anim.restart() });
      ScrollTrigger.create({ trigger, start: "top bottom", end: "bottom top", onLeave: () => anim.pause(0), onLeaveBack: () => anim.pause(0) });
    };
    addEventListener("focusin", (e) => {
      for (let el = e.target; el && el !== document.body; el = el.parentElement)
        if (el.style.opacity !== "" && +el.style.opacity < 1) gsap.to(el, { opacity: 1, duration: .25, overwrite: "auto" });
    });
    const TL = () => gsap.timeline({ paused: true, defaults: { ease: EASE } });
    const Y = (v) => reduce ? 0 : v;

    // ---------- اللحظة الأساسية: العنوان يطلع من البخار ----------
    if (!reduce) {
      gsap.from(".hero-bg", { scale: 1.18, duration: 2.2, ease: "power2.out" });
      gsap.from(".steam", { opacity: 0, duration: 1.5, delay: 1 });
      ScrollTrigger.create({ trigger: ".hero", start: "top top", end: "bottom top",
        onToggle: (st) => $(".hero .steam").classList.toggle("paused", !st.isActive) });
    }
    const hero = TL();
    if (reduce) hero.from(".hero-text > *", { opacity: 0, duration: .4, stagger: .06 });
    else hero.from(".hero .eyebrow", { opacity: 0, y: 12, duration: .7 }, .15)
      .from(".hero h1 .w", { opacity: 0, y: 46, filter: "blur(14px)", duration: 1.1, stagger: .16 }, .25)
      .from(".hero-text > p", { opacity: 0, y: 18, filter: "blur(6px)", duration: .8 }, .7)
      .from(".hero .actions .btn", { opacity: 0, y: 16, duration: .7, stagger: .08 }, .85);
    replay(".hero", hero, "top 95%", "bottom 30%");

    // ---------- العناوين: تنكشف من اليمين لليسار مثل اتجاه القراءة ----------
    $$(".sec-h").forEach((h) => {
      const t = TL().from(h, { clipPath: reduce ? "inset(0 0 0 0%)" : "inset(0 0 0 100%)", opacity: reduce ? 0 : 1, y: Y(10), duration: reduce ? .4 : .9 });
      const p = h.nextElementSibling;
      if (p && p.classList.contains("sec-p")) t.from(p, { opacity: 0, y: Y(12), duration: .7 }, .15);
      replay(h, t, "top 90%", "bottom 8%");
    });

    // ---------- القوائم: البطاقات تطلع وحدة ورا الثانية ----------
    [[".try", ".try > .tilt"], [".why", ".why > .tilt"], [".cmp", ".cmp tbody tr"], [".lim", ".lim > .tilt"], [".feats", ".feats > .tilt"], [".stack", ".stack > .tilt"], [".steps", ".steps li"]].forEach(([box, items]) => {
      if (!$(box)) return;
      replay(box, TL().fromTo(items, { opacity: 0, y: Y(28), rotationX: reduce ? 0 : -8, transformOrigin: "50% 0%" },
        { opacity: 1, y: 0, rotationX: 0, duration: .8, stagger: { each: .08, amount: .4 } }), "top 90%", "bottom 10%");
    });
    replay(".codes", TL().from(".codes figure", { opacity: 0, scale: reduce ? 1 : .9, duration: .7, ease: "back.out(1.4)", stagger: .12 }));
    $$(".dl-row, .tips").forEach((el) => replay(el, TL().from(el.children, { opacity: 0, y: Y(14), duration: .6, stagger: .08 }), "top 95%", "bottom 5%"));

    // الكوب: الألوان تنصبّ طبقة فوق طبقة من تحت
    const pour = TL();
    if (reduce) pour.from(".cup-stage > *", { opacity: 0, duration: .4 });
    else pour.from(".cup, .saucer", { opacity: 0, y: 24, duration: .7 })
      .from(".cup .layer", { scaleY: 0, duration: .7, stagger: { each: .2, from: "end" }, ease: "power3.out" }, "-=.3")
      .from(".drop", { opacity: 0, scale: 0, rotation: -120, duration: .7, ease: "back.out(2)", clearProps: "transform" }, "-=.2")
      .from(".swatch-panel", { opacity: 0, y: 30, duration: .8 }, .2);
    replay(".ident", pour, "top 85%", "bottom 15%");
    const type = TL().from(".type-card", { opacity: 0, y: Y(30), duration: .8 });
    if (!reduce) type.from(".abc span", { opacity: 0, y: 14, duration: .5, ease: "back.out(2)", stagger: { each: .025 } }, .3);
    replay(".type-card", type);

    // مراحل العمل: الخط يتعبّى مع النزول، وكل مرحلة تنور لما توصلها، والبطاقات تجي من جنب الخط
    const pr = $(".pr");
    if (pr) {
      pr.classList.add("pr-anim");
      ScrollTrigger.create({ trigger: pr, start: "top 70%", end: "bottom 55%", scrub: reduce ? true : .6,
        onUpdate: (st) => pr.style.setProperty("--fill", st.progress.toFixed(3)) });
      pr.style.setProperty("--fill", 0);
      $$(".pr-step").forEach((st, i) => {
        ScrollTrigger.create({ trigger: st, start: "top 62%", end: "bottom top", onToggle: (t) => st.classList.toggle("lit", t.isActive || t.progress > 0) ,
          onLeaveBack: () => st.classList.remove("lit"), onEnter: () => st.classList.add("lit"), onEnterBack: () => st.classList.add("lit") });
        const card = st.lastElementChild, wide = innerWidth > 860, side = wide ? (i % 2 ? -1 : 1) : 0;
        replay(st, TL().from(st.querySelector(".pr-node"), { scale: reduce ? 1 : .4, opacity: 0, duration: .5, ease: "back.out(2)" })
          .from(card, { opacity: 0, x: reduce ? 0 : side * 40, y: reduce || side ? 0 : 24, duration: .8 }, .1)
          .add(reduce ? [] : ticker(st.querySelector(".pr-n")), .1), "top 85%", "bottom 15%");
      });
    }
    replay(".code-box", TL().from(".code-box", { opacity: 0, y: Y(30), duration: .8 }));
    const about = TL().from(".credit .card", { opacity: 0, scale: reduce ? 1 : .96, duration: .8 })
      .from(".author .rule", { scaleX: 0, duration: reduce ? .3 : 1.1 }, .3)
      .from(".author > span", { opacity: 0, y: Y(8), duration: .5 }, .8)
      .from(".author b .w", { opacity: 0, y: Y(18), filter: reduce ? "none" : "blur(8px)", duration: .8, stagger: .14 }, 1);
    replay(".credit", about, "top 85%", "bottom 15%");

    // ---------- الأرقام: بكرات تلفّ مثل ماكينة الأرقام، وتوقف وحدة ورا الثانية ----------
    if (!reduce) {
      const count = TL();
      $$(".nums b[data-to]").forEach((b) => count.add(ticker(b), 0));
      replay(".nums", count, "top 92%", "bottom 8%");
    }

    // ---------- بطاقات تميل مع الماوس ----------
    if (finePointer && !reduce) {
      $$(".tilt").forEach((card) => {
        const inner = card.firstElementChild;
        const rx = gsap.quickTo(inner, "rotationX", { duration: .6, ease: "power3" }), ry = gsap.quickTo(inner, "rotationY", { duration: .6, ease: "power3" });
        card.addEventListener("pointermove", (e) => {
          const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
          if (card.contains(document.activeElement) && document.activeElement.isContentEditable) { rx(0); ry(0); return; }   // وقت الكتابة في الخط ما تميل
          ry((px - .5) * +card.dataset.ax); rx((.5 - py) * +card.dataset.ay);
          inner.style.setProperty("--mx", px * 100 + "%"); inner.style.setProperty("--my", py * 100 + "%");
        });
        card.addEventListener("pointerleave", () => { rx(0); ry(0); });
      });
      // الأزرار المغناطيسية
      $$(".btn").forEach((b) => {
        const m = b.firstElementChild, mx = gsap.quickTo(m, "x", { duration: .5, ease: "power3" }), my = gsap.quickTo(m, "y", { duration: .5, ease: "power3" });
        b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * .22); my((e.clientY - r.top - r.height / 2) * .3); });
        b.addEventListener("pointerleave", () => { mx(0); my(0); });
      });
      // الكوب يلف شوي مع الماوس
      const cup = $(".cup-stage");
      if (cup) {
        gsap.set(cup, { transformPerspective:900 });
        const cy = gsap.quickTo(cup, "rotationY", { duration:.9, ease:"power3" }), cx = gsap.quickTo(cup, "rotationX", { duration:.9, ease:"power3" });
        const cl = gsap.utils.clamp(-.5, .5);
        $(".ident").addEventListener("pointermove", (e) => { const r = cup.getBoundingClientRect(); cy(cl((e.clientX - r.left) / r.width - .5) * 22); cx(cl(.5 - (e.clientY - r.top) / r.height) * 10); });
        $(".ident").addEventListener("pointerleave", () => { cy(0); cx(0); });
      }
      // الخلفية تتحرك شوي مع الماوس (عمق)
      const hx = gsap.quickTo(".hero-bg", "x", { duration: 1.2, ease: "power2" }), hy = gsap.quickTo(".hero-bg", "y", { duration: 1.2, ease: "power2" });
      $(".hero").addEventListener("pointermove", (e) => { hx((e.clientX / innerWidth - .5) * -24); hy((e.clientY / innerHeight - .5) * -16); });
    }

    // ---------- الجوال: البطاقات تميل وتلمع مع حركة الجوال ----------
    if (!finePointer && !reduce && "DeviceOrientationEvent" in window) {
      const cl = gsap.utils.clamp(-1, 1);
      const cards = $$(".tilt").map((card) => { const inner = card.firstElementChild;
        return { card, inner, rx: gsap.quickTo(inner, "rotationX", { duration: .8, ease: "power2" }), ry: gsap.quickTo(inner, "rotationY", { duration: .8, ease: "power2" }) }; });
      const hx = gsap.quickTo(".hero-bg", "x", { duration: 1.2, ease: "power2" }), hy = gsap.quickTo(".hero-bg", "y", { duration: 1.2, ease: "power2" });
      const cup = $(".cup-stage"); if (cup) gsap.set(cup, { transformPerspective: 900 });
      const cy = cup ? gsap.quickTo(cup, "rotationY", { duration: 1, ease: "power2" }) : () => {};
      const io = new IntersectionObserver((es) => es.forEach((en) => { const c = cards.find((x) => x.card === en.target); if (c) c.on = en.isIntersecting; }));
      cards.forEach((c) => io.observe(c.card));
      let b0 = null, last = 0;
      const onTilt = (e) => {
        if (e.beta == null) return;
        const now = performance.now(); if (now - last < 33) return; last = now;      // ٣٠ مرة بالثانية تكفي
        if (b0 === null) b0 = e.beta;
        b0 += (e.beta - b0) * .02;                       // الوضع اللي تمسك فيه الجوال يصير هو «المستوي» مع الوقت
        const gx = cl((e.gamma || 0) / 25), gy = cl((e.beta - b0) / 20);
        document.documentElement.classList.add("gyro");
        for (const c of cards) {
          if (!c.on) continue;
          c.ry(gx * +c.card.dataset.ax * .7); c.rx(-gy * +c.card.dataset.ay * .7);
          c.inner.style.setProperty("--mx", 50 + gx * 45 + "%"); c.inner.style.setProperty("--my", 50 + gy * 45 + "%");
        }
        hx(gx * -20); hy(gy * -12); cy(gx * 18);
      };
      addEventListener("deviceorientation", onTilt);                                // أندرويد: يشتغل على طول
      if (typeof DeviceOrientationEvent.requestPermission === "function")           // آيفون: يطلب الإذن مع أول لمسة
        addEventListener("touchend", () => DeviceOrientationEvent.requestPermission().catch(() => {}), { once: true });
    }

    return () => $$(".tick").forEach((t) => t.replaceWith(t.dataset.value));
  });

  // ---------- الأكواد: تبديل ناعم، والأسطر تنكتب سطر سطر ----------
  const baseShow = window.show;
  if (typeof baseShow === "function") {
    window.show = function (i) {
      baseShow(i);
      const code = $("#code-view");
      code.innerHTML = code.innerHTML.split("\n").map((l) => `<span class="ln">${l}</span>`).join("");
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.fromTo("#code-desc", { opacity: 0 }, { opacity: 1, duration: .35 });
      gsap.fromTo($$("#code-view .ln"), { opacity: 0, x: reduce ? 0 : -10 }, { opacity: 1, x: 0, duration: .35, ease: "power2.out", stagger: { amount: reduce ? 0 : .45 } });
    };
    // مؤشر برتقالي يتزحلق للتبويب المختار
    const tabs = $("#code-tabs"), ind = document.createElement("i");
    ind.className = "tab-ind"; tabs.prepend(ind); tabs.classList.add("has-ind");
    const moveInd = (instant) => { const b = tabs.querySelector('button[aria-selected="true"]'); if (!b) return;
      gsap.to(ind, { x: b.offsetLeft, y: b.offsetTop, width: b.offsetWidth, duration: instant || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : .5, ease: "expo.out" }); };
    const show2 = window.show;
    window.show = function (i) { show2(i); moveInd(); };
    addEventListener("resize", () => moveInd(true));
    // نعيد ربط التبويبات بالنسخة الجديدة
    $$("#code-tabs button").forEach((b, k) => { b.onclick = () => window.show(k); });
    window.show(0); moveInd(true);
  }

  // ---------- مؤشر الماوس: حبّة قهوة وحلقة ----------
  if (finePointer) {
    const bean = $("#cur-bean"), ring = $("#cur-ring"), root = document.documentElement;
    root.classList.add("cur-on");
    const bx = gsap.quickTo(bean, "x", { duration: .12, ease: "power3" }), by = gsap.quickTo(bean, "y", { duration: .12, ease: "power3" });
    const rx = gsap.quickTo(ring, "x", { duration: .45, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: .45, ease: "power3" });
    let lastX = 0, rot = 0;
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      root.classList.remove("cur-out");
      bx(e.clientX); by(e.clientY); rx(e.clientX); ry(e.clientY);
      rot += (e.clientX - lastX) * .6; lastX = e.clientX;                     // الحبة تدور مع الحركة
      gsap.to(bean, { rotation: rot, duration: .4, ease: "power2", overwrite: "auto" });
      const t = e.target.closest ? e.target : null;
      ring.classList.toggle("hot", !!(t && t.closest("a, button")));
      ring.classList.toggle("on-light", !!(t && t.closest(".light")));
    }, { passive: true });
    document.addEventListener("pointerleave", () => root.classList.add("cur-out"));
    // الضغطة: قطرة قهوة تنتشر
    addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      gsap.fromTo(bean, { scale: .7 }, { scale: 1, duration: .45, ease: "back.out(3)" });
      const d = document.createElement("div"); d.className = "cur-drop"; document.body.appendChild(d);
      gsap.set(d, { x: e.clientX, y: e.clientY });
      gsap.fromTo(d, { scale: 1, autoAlpha: .9 }, { scale: 5, autoAlpha: 0, duration: .6, ease: "power2.out", onComplete: () => d.remove() });
    });
  }

  addEventListener("load", () => ScrollTrigger.refresh());
})();
