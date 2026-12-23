// منطق التجربة: مسح الميدالية ← الطاولة تطلع منها ← تبقى ثابتة قدامك مع حركة الجوال
import * as THREE from "three";
import { MindARThree } from "./lib/mindar/mindar-image-three.prod.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeV60, makeScale, makeBrush, makeBean, makeTable } from "./models.js?v=202612232006";
import { Particles, makePedestal } from "./effects.js";
import SFX from "./sound.js";

const $ = (id) => document.getElementById(id);
const P = window.POINTS;
const AR_DIGITS = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const easeInOut = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch {} };

// ENV: المشهد شغال مع الكاميرا (camera) أو بدونها (nocam) — لابتوب أو جهاز بدون كاميرا
const ENV = { mode:null, renderer:null, scene:null, camera:null };
const isWide = () => matchMedia("(min-width: 900px)").matches;          // لابتوب أو آيباد بالعرض: البطاقة لوحة جانبية
const finePointer = matchMedia("(pointer: fine)").matches;              // ماوس
// phase: idle → scan → fly → world
// level: new (أول مرة) | pro (عنده خبرة) — guide: رقم خطوة التحضير المفتوحة
const state = { visited:new Set(), active:null, tab:0, tabs:[], phase:"idle", overlayOff:false, started:false, level:null, guide:null, guideDone:false };
const G = window.GUIDE;

// ================= الشاشات =================
// بدون سؤال الخبرة: الكل يبدأ بخطوات التحضير، ويقدر يسكّرها متى ما بغى
$("b-begin").onclick = () => { SFX.unlock(); state.level = "new"; state.guideDone = false; $("s-start").hidden = true; $("s-how").hidden = false; };
const moreOpen = (on) => { $("how-more").hidden = !on; $("b-more").setAttribute("aria-expanded", on); };
$("b-more").onclick = () => moreOpen($("how-more").hidden);
if (isWide() && finePointer) moreOpen(true);                       // لابتوب: خيار «بدون كاميرا» ظاهر من البداية
$("b-back").onclick  = () => { $("s-how").hidden = true; $("s-start").hidden = false; };
// صوت ضغطة خفيف لكل الأزرار
document.addEventListener("click", (e) => { if (e.target.closest?.("button")) SFX.tap(); }, true);
// ملاحظة: خاصية hidden ما تشتغل على صور SVG، فنستخدم toggleAttribute
const showIcon = (id, on) => $(id).toggleAttribute("hidden", !on);
const syncSoundBtn = () => { showIcon("ic-snd", !SFX.muted); showIcon("ic-mute", SFX.muted);
  $("b-sound").setAttribute("aria-pressed", SFX.muted); $("b-sound").setAttribute("aria-label", SFX.muted ? "تشغيل الصوت" : "كتم الصوت"); };
$("b-sound").onclick = () => { SFX.unlock(); SFX.setMuted(!SFX.muted); if (SFX.muted) SFX.pour(false); syncSoundBtn(); };
syncSoundBtn();
$("b-camera").onclick = () => { askGyro(); startCamera(); };   // إذن الحساس لازم يكون مع ضغطة المستخدم (آيفون)

// ================= النقاط والشريط =================
const hsEls = P.map((p, i) => {
  const b = document.createElement("button");
  b.className = "hs" + (p.side === "left" ? " left" : ""); b.hidden = true; b.setAttribute("aria-label", p.label);
  b.innerHTML = `<span class="dot"></span><span class="lbl">${p.label}</span>`;
  b.onclick = () => openPoint(i);
  $("hotspots").appendChild(b); return b;
});
const barEls = P.map((p, i) => {
  const b = document.createElement("button"); b.onclick = () => openPoint(i);
  $("bar").appendChild(b); return b;
});
// زر «الخطوات» آخر الشريط: يفتح خطوات تحضير الـ V60
const stepsBtn = document.createElement("button"); stepsBtn.className = "steps";
stepsBtn.onclick = () => { if (state.guide !== null) closeGuide(); else openGuide(0); };
$("bar").appendChild(stepsBtn);
function renderBar() {
  stepsBtn.classList.toggle("visited", state.guideDone);
  stepsBtn.innerHTML = state.guideDone ? "✓ الخطوات" : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>الخطوات`;
  barEls.forEach((b, i) => {
    const v = state.visited.has(i);
    b.classList.toggle("visited", v);
    b.textContent = `${v ? "✓ " : ""}${P[i].label}`;
  });
  hsEls.forEach((h, i) => { h.classList.toggle("visited", state.visited.has(i) && state.active !== i); h.classList.toggle("active", state.active === i); });
}

// ================= البطاقة =================
// يبدّل كلام البطاقة وهي مفتوحة: الكلام الجديد يدخل بنعومة، وطول البطاقة يتغيّر بهدوء بدل ما ينط
const calmMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
function swapSheet(fill) {
  const sh = $("sheet"), was = sh.classList.contains("open") && !sh.classList.contains("peek") ? sh.offsetHeight : 0;
  sh.getAnimations().forEach(a => a.id === "h" && a.cancel());
  document.body.classList.toggle("guiding", state.guide !== null);
  fill();
  sh.classList.add("open"); setPeek(false);
  if (!was || calmMotion) return;
  const now = sh.offsetHeight;
  if (!isWide() && now !== was) sh.animate([{ height:was + "px" }, { height:now + "px" }], { duration:320, easing:"cubic-bezier(.2,.8,.2,1)", id:"h" });
  [sh.querySelector(".sh-head > div"), $("sh-body")].forEach((el, i) =>
    el.animate([{ opacity:0, transform:"translateY(10px)" }, { opacity:1, transform:"none" }], { duration:320, delay:i * 50, fill:"backwards", easing:"cubic-bezier(.2,.8,.2,1)" }));
}
const leavePoint = () => { if (state.guide === null && state.active !== null) state.visited.add(state.active); };
function openPoint(i) {
  if (state.phase !== "world" || (state.active === i && state.guide === null)) return;
  leavePoint();
  if (state.guide !== null) { stopTimer(); state.guide = null; }
  state.active = i; swapSheet(() => fillPoint(i));
  $("done").hidden = true; hideTips();
  document.body.classList.add("sheet-open"); focus(i);
  renderBar(); SFX.open();
}
function fillPoint(i) {
  const p = P[i];
  $("sh-eyebrow").textContent = p.eyebrow; $("sh-title").textContent = p.title; $("sh-sub").textContent = p.sub;
  $("sh-tabs").innerHTML = ""; $("sh-tabs").hidden = true; $("sh-prev").hidden = true;
  // معلومات عامة بنقاط قصيرة (بدل التبويبات)
  $("sh-body").innerHTML = `<div class="info-h">معلومات عامة</div><ul class="info">${p.info.map(x => `<li><i></i><span>${x}</span></li>`).join("")}</ul>`;
  const lastLeft = P.every((_, k) => k === i || state.visited.has(k));
  $("sh-next").textContent = lastLeft ? "إنهاء الجولة" : "الأداة اللي بعدها";
}
function closeSheet() {
  if ($("sheet").classList.contains("open")) SFX.close();
  leavePoint();
  state.active = null; $("sheet").classList.remove("open", "peek"); renderBar();
  document.body.classList.remove("sheet-open"); focus(null);
}
$("sh-close").onclick = () => closeAny();
function closeAny() { if (state.guide !== null) closeGuide(); else closeSheet(); }
$("sh-next").onclick = () => {
  if (state.guide !== null) { nextGuide(1); return; }
  const cur = state.active, left = (k) => k !== cur && !state.visited.has(k);
  const next = P.findIndex((_, k) => k > cur && left(k)), any = next >= 0 ? next : P.findIndex((_, k) => left(k));
  if (any >= 0) { openPoint(any); return; }                        // ننتقل على طول والبطاقة مفتوحة
  closeSheet(); celebrate("خلصت الجولة! تعرّفت على كل الأدوات ٣/٣");
};
$("sh-prev").onclick = () => nextGuide(-1);
function celebrate(msg) {
  $("done").textContent = msg; $("done").hidden = false;
  burst(new THREE.Vector3(0, .3, 0), 40); buzz(20); SFX.done();
  setTimeout(() => $("done").hidden = true, 3800);
}

// ================= خطوات التحضير (للمبتدئ) =================
let timerId = null;
function stopTimer() { clearInterval(timerId); timerId = null; }
function openGuide(k) {
  if (state.phase !== "world") return;
  stopTimer(); leavePoint();
  const st = G[k], changed = state.active !== st.focus;
  state.guide = k; state.active = st.focus;
  swapSheet(() => fillGuide(k, st));
  $("done").hidden = true; hideTips();
  document.body.classList.add("sheet-open");
  if (changed) focus(st.focus); else { IX.explodeTo = 0; setExplodeBtn(); }
  renderBar(); SFX.open();
}
function fillGuide(k, st) {
  $("sh-eyebrow").textContent = "حضّر أول V60 لك";
  $("sh-title").textContent = st.title;
  $("sh-sub").textContent = `الخطوة ${AR_DIGITS(k + 1)} من ${AR_DIGITS(G.length)}`;
  $("sh-tabs").hidden = false;
  $("sh-tabs").innerHTML = `<div class="g-progress">${G.map((_, j) => `<i class="${j < k ? "done" : j === k ? "on" : ""}"></i>`).join("")}</div>`;
  $("sh-body").innerHTML = `<p>${st.text}</p>` +
    (st.timer ? `<div class="g-timer"><button id="g-start">ابدأ العدّاد</button><b id="g-left">${AR_DIGITS(st.timer)}</b></div>` : "");
  $("sh-next").textContent = k === G.length - 1 ? "بالعافية! استكشف الأدوات" : "الخطوة الجاية";
  $("sh-prev").hidden = k === 0;
  if (st.timer) $("g-start").onclick = () => {
    let left = st.timer; $("g-start").disabled = true;
    W3.slots[st.focus].model.userData.setScene?.(st.scene, true);   // الصبّة تبدأ مع العدّاد
    timerId = setInterval(() => {
      left--; $("g-left").textContent = AR_DIGITS(Math.max(0, left)); SFX.tick();
      if (left <= 0) { stopTimer(); SFX.beep(); buzz(30); $("g-start").textContent = "✓ خلص الوقت، كمّل"; }
    }, 1000);
  };
}
function nextGuide(d) {
  const k = state.guide + d;
  if (k >= G.length) { state.guideDone = true; closeGuide(); celebrate("بالعافية! حضّرت أول V60 لك. استكشف الأدوات بنفسك"); return; }
  if (k >= 0) openGuide(k);
}
function closeGuide() {
  stopTimer(); state.guide = null; state.active = null;
  $("sheet").classList.remove("open", "peek"); document.body.classList.remove("sheet-open");
  focus(null); renderBar(); SFX.close();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) SFX.pour(false); else resumeAfterSleep(); });
window.addEventListener("pageshow", () => resumeAfterSleep());
window.addEventListener("focus", () => resumeAfterSleep());
// لما يتقفل الجوال، المتصفح يوقف الكاميرا (وأحياناً يمسح الرسم)، فتصير الشاشة بنية. هنا نرجّعها بدون تحديث الصفحة
let resuming = false;
async function resumeAfterSleep() {
  if (resuming || document.hidden || ENV.mode !== "camera" || !mindar?.video) return;
  resuming = true;
  try {
    const v = mindar.video, tracks = v.srcObject?.getVideoTracks?.() || [];
    const dead = !tracks.length || tracks.some(t => t.readyState === "ended" || t.muted);
    if (dead) {
      tracks.forEach(t => t.stop());
      const stream = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:"environment" } });
      v.srcObject = stream;
      await new Promise(r => v.readyState >= 1 ? r() : v.addEventListener("loadedmetadata", r, { once:true }));
      window.dispatchEvent(new Event("resize"));      // لو تغيّر مقاس الصورة، المكتبة ترتّب نفسها
    }
    await v.play().catch(() => {});
    if (state.phase === "scan") { mindar.controller.stopProcessVideo(); mindar.controller.processVideo(v); }
  } catch (e) { console.warn("resume", e); }
  finally { resuming = false; }
}
// لو المتصفح مسح الرسم ثلاثي الأبعاد وهو مقفول وما رجّعه، نعيد تحميل الصفحة بدل ما تبقى بنية
document.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  setTimeout(() => { if (ENV.renderer?.getContext?.().isContextLost?.()) location.reload(); }, 2500);
}, true);
// سحب البطاقة بالإصبع (جوال): لتحت تصغر ثم تتسكر، ولفوق تكبر. والضغط على الخط يبقى يشتغل
const DRAG = { id:null, y0:0, base:0, y:0, on:false, lastY:0, lastT:0, v:0, ended:-1e9 };
const PEEK_H = () => $("sheet").offsetHeight - 128 - (parseFloat(getComputedStyle($("sheet")).paddingBottom) - 20);
const dragStart = (e) => {
  if (isWide() || DRAG.id !== null || e.button > 0 || e.target.closest("#sh-close")) return;
  Object.assign(DRAG, { id:e.pointerId, y0:e.clientY, base:$("sheet").classList.contains("peek") ? PEEK_H() : 0, on:false, lastY:e.clientY, lastT:e.timeStamp, v:0 });
};
[$("sh-handle"), document.querySelector(".sh-head")].forEach(el => el.addEventListener("pointerdown", dragStart));
$("sheet").addEventListener("pointermove", (e) => {
  if (e.pointerId !== DRAG.id) return;
  const d = e.clientY - DRAG.y0, sh = $("sheet");
  if (!DRAG.on) { if (Math.abs(d) < 6) return; DRAG.on = true; sh.setPointerCapture(e.pointerId); sh.style.transition = "none"; }
  DRAG.v = (e.clientY - DRAG.lastY) / Math.max(1, e.timeStamp - DRAG.lastT); DRAG.lastY = e.clientY; DRAG.lastT = e.timeStamp;
  DRAG.y = DRAG.base + d; if (DRAG.y < 0) DRAG.y *= .2;              // مقاومة خفيفة لو سحبها فوق حدّها
  sh.style.transform = `translateY(${DRAG.y}px)`;
});
const dragEnd = (e) => {
  if (e.pointerId !== DRAG.id) return;
  DRAG.id = null; if (!DRAG.on) return;
  const sh = $("sheet"), peekY = PEEK_H(), wasPeek = DRAG.base > 0, y = DRAG.y;
  const v = e.timeStamp - DRAG.lastT > 80 ? 0 : DRAG.v;                // وقف قبل ما يرفع إصبعه: ما نحسبها رمية
  DRAG.on = false; DRAG.ended = performance.now();
  sh.style.transition = ""; void sh.offsetHeight; sh.style.transform = "";
  if (e.type === "pointercancel") return;
  if (wasPeek ? (y > peekY + 45 || v > .5) : y > peekY + 60) closeAny();
  else if (wasPeek) setPeek(!(y < peekY - 45 || v < -.4));
  else setPeek(y > peekY * .4 || v > .5);
};
$("sheet").addEventListener("pointerup", dragEnd); $("sheet").addEventListener("pointercancel", dragEnd);
$("sh-handle").onclick = () => { if (performance.now() - DRAG.ended > 300) setPeek(!$("sheet").classList.contains("peek")); };
function setPeek(peek) {
  $("sheet").classList.toggle("peek", peek);
  $("sh-handle").setAttribute("aria-expanded", !peek); $("sh-handle").setAttribute("aria-label", peek ? "تكبير البطاقة" : "تصغير البطاقة");
}

// ================= العين وإعادة البدء والتثبيت =================
$("b-eye").onclick = () => {
  state.overlayOff = !state.overlayOff;
  document.body.classList.toggle("overlay-off", state.overlayOff);
  $("b-eye").setAttribute("aria-pressed", state.overlayOff);
  showIcon("ic-eye", !state.overlayOff); showIcon("ic-eye-off", state.overlayOff);
  $("real").hidden = !state.overlayOff;
  if (state.overlayOff) { closeAny(); SFX.pour(false); $("scan").hidden = true; hideTips(); } else updateUI();
};
$("b-restart").onclick = () => {
  stopTimer(); SFX.pour(false); state.guide = null; state.level = null; state.guideDone = false;
  state.visited.clear(); state.active = null; $("sheet").classList.remove("open", "peek");
  document.body.classList.remove("sheet-open"); focus(null);
  if (state.overlayOff) $("b-eye").click();
  $("done").hidden = true; hideTips(); renderBar();
  setPhase("idle");
  $("s-start").hidden = false;
};
$("b-recenter").onclick = () => { recenter(); buzz(10); };
// ================= تلميحات وقت الحاجة =================
// بعد ما تطلع الطاولة: «اضغط على أي أداة» وتبقى لين يضغط. ولو طلعت الطاولة من الشاشة: نذكّره بزر «رجّع الطاولة»
let lostT = 0;
function hideTips() { $("tapme").hidden = true; $("lost").hidden = true; $("b-recenter").classList.remove("call"); lostT = 0; }
function checkLost(away, now) {
  if (!away) { if (!$("lost").hidden) { $("lost").hidden = true; $("b-recenter").classList.remove("call"); } lostT = 0; return; }
  if (!lostT) lostT = now;
  if (now - lostT > 1500 && $("lost").hidden) { $("tapme").hidden = true; $("lost").hidden = false; $("b-recenter").classList.add("call"); }
}
// المسح طوّل؟ نعطيه نصيحة وطريق ثاني
let helpId = 0;
function armScanHelp(on) {
  clearTimeout(helpId); $("scan").classList.remove("help");
  if (on) helpId = setTimeout(() => { if (state.phase === "scan") $("scan").classList.add("help"); }, 8000);
}
$("b-skip").onclick = () => { if (state.phase === "scan") launchFromCard(false); };

function updateUI() {
  const world = state.phase === "world";
  document.body.classList.toggle("world", world);
  $("scan").hidden = state.phase !== "scan" || state.overlayOff;
  $("bar").hidden = !world;
  if (!world) hsEls.forEach(h => h.hidden = true);
}

// ================= حساس الحركة (الطاولة تثبت مكانها لما تلف الجوال) =================
const GYRO = { ok:false, a:0, b:0, g:0, ref:null, now:new THREE.Quaternion() };
function askGyro() {
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === "function") DOE.requestPermission().catch(() => {});
}
window.addEventListener("deviceorientation", (e) => {
  if (e.alpha === null && e.beta === null) return;
  GYRO.ok = true; GYRO.a = e.alpha || 0; GYRO.b = e.beta || 0; GYRO.g = e.gamma || 0;
});
const _zee = new THREE.Vector3(0, 0, 1), _eul = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5));
function deviceQuat(out) {
  const d = THREE.MathUtils.DEG2RAD, orient = (screen.orientation?.angle ?? window.orientation ?? 0) * d;
  _eul.set(GYRO.b * d, GYRO.a * d, -GYRO.g * d, "YXZ");
  out.setFromEuler(_eul); out.multiply(_q1); out.multiply(_q0.setFromAxisAngle(_zee, -orient));
  return out;
}
function recenter() {
  if (GYRO.ok) GYRO.ref = deviceQuat(new THREE.Quaternion());
  TX.yaw = 0; TX.vyaw = 0; TX.zoom = 1;
}

// ================= المشهد ثلاثي الأبعاد =================
const MODEL_S = [.48, .42, .46];
const FOCUS_S = [1.12, 1.5, 1.3];                                 // حجم كل أداة لما تختارها
const SLOT_POS = [[-.36, -.07], [.1, .1], [.45, -.07]];          // أماكن الأدوات على الطاولة (x, z)
const W3 = { pivot:null, world:null, table:null, slots:[], beans:[], sparks:null, pedestal:null, labels:[],
             base:{ pos:new THREE.Vector3(), quat:new THREE.Quaternion(), scale:1 }, from:null, flyT:0, landT:-1e9,
             lift:0, focusT:0 };
const TX = { yaw:0, vyaw:0, zoom:1 };                               // تدوير وتكبير الطاولة كاملة
const IX = { yaw:0, pitch:0, zoom:1, vyaw:0, vpitch:0, resetting:false, explode:0, explodeTo:0, bounceT:-1e9, hinted:false, hintT:0 };
const PTR = { map:new Map(), pinch0:1, zoom0:1, downT:0, moved:0, lastTap:0, lastTouch:-1e9, downX:0, downY:0 };

function build3D(scene, renderer) {
  W3.beans = []; W3.labels = [];
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a1b12, .7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(.4, 1, .8); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xf0a53c, 1.1); rim.position.set(-1, .5, -1.5); scene.add(rim);

  W3.pivot = new THREE.Group(); scene.add(W3.pivot);               // يلف عكس الجوال
  W3.world = new THREE.Group(); W3.pivot.add(W3.world);           // مكان الطاولة قدام الكاميرا
  W3.table = new THREE.Group(); W3.world.add(W3.table);           // تلف باللمس
  W3.world.visible = false;

  const board = makeTable(); W3.table.add(board);
  const glow = makePedestal(); glow.scale.set(1.25, 1, .8); glow.position.y = -.02; W3.table.add(glow); W3.tableGlow = glow;
  const top = board.userData.top;

  const factories = [makeV60, makeScale, makeBrush];
  W3.slots = factories.map((mk, i) => {
    const slot = new THREE.Group(); slot.position.set(SLOT_POS[i][0], top, SLOT_POS[i][1]); W3.table.add(slot);
    const holder = new THREE.Group(); slot.add(holder);           // يتحرك لما تختار الأداة
    const spin = new THREE.Group(); holder.add(spin);              // يلف باللمس وقت التركيز
    const model = mk(); model.scale.setScalar(MODEL_S[i]); spin.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const tip = new THREE.Object3D(); tip.position.set(0, box.max.y + .06, 0); spin.add(tip);   // مكان النقطة
    return { slot, holder, spin, model, tip, s:1, explode:0 };
  });
  // أصوات الأدوات: تشتغل بس للأداة المفتوحة
  W3.slots[0].model.userData.onDrip = () => { if (state.active === 0 && !state.overlayOff) SFX.drip(); };
  W3.slots[1].model.userData.onFull = () => { if (state.active === 1 && !state.overlayOff) SFX.beep(); };
  W3.pedestal = makePedestal(); W3.pedestal.visible = false;
  W3.sparks = new Particles(W3.table, 48, { kind:"spark", color:0xffd9a0, additive:true });

  // حبوب بن تطفو حول الطاولة
  for (let i = 0; i < 16; i++) {
    const b = makeBean(), a = i / 16 * Math.PI * 2 + Math.random() * .3;
    b.userData = { x:Math.cos(a) * (.72 + Math.random() * .08), z:Math.sin(a) * (.46 + Math.random() * .06), y:.12 + Math.random() * .3,
                   s:.032 + Math.random() * .02, ph:Math.random() * 6.28, sp:.4 + Math.random() * .6, rx:Math.random() * 6, ry:Math.random() * 6 };
    W3.table.add(b); W3.beans.push(b);
  }
}

// مكان الطاولة الافتراضي: قدام الكاميرا، تحت النص شوي، مايلة عشان تشوف سطحها
function defaultPlacement(camera, out) {
  const D = 1600, h = 2 * D * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), w = h * camera.aspect;
  const unit = Math.min(w * .82, h * .6) / 1.3;                 // عرض اللوح = ١.٣ وحدة
  out.pos.set(0, -h * .08, -D); out.quat.setFromEuler(new THREE.Euler(.52, 0, 0)); out.scale = unit;
  out.h = h; out.w = w;
  return out;
}

// الطاولة تطلع من الميدالية (أو من نص الشاشة لو رفع صورة) وتطير لمكانها
const TARGETS_SRC = window.TARGETS_URL || "./targets.mind";      // نسخة المعاينة تحمّله من ملف JS بدل .mind
let mindar, anchor;
function launchFromCard(fromCard = true) {
  const camera = ENV.camera;
  defaultPlacement(camera, W3.base);
  if (fromCard) {
    anchor.group.updateWorldMatrix(true, false);
    const m = anchor.group.matrixWorld, p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));   // سطح الطاولة على وجه الميدالية
    W3.from = { pos:p, quat:q, scale:s.x / 1.3 };
  } else {
    W3.from = { pos:W3.base.pos.clone().multiplyScalar(.6), quat:W3.base.quat.clone(), scale:W3.base.scale * .04 };
  }
  W3.flyT = performance.now();
  recenter(); W3.pivot.quaternion.identity();
  W3.world.visible = true;
  burst(new THREE.Vector3(0, .1, 0), 30);
  buzz(15); SFX.launch();
  setPhase("fly");
}

function setPhase(ph) {
  state.phase = ph; armScanHelp(ph === "scan");
  if (ph === "scan" && ENV.mode === "camera") {
    W3.world.visible = false; W3.from = null;
    anchor.visible = false;                                         // عشان التعرّف الجاي يطلق الطاولة من جديد
    mindar.controller.processVideo(mindar.video);
  }
  if ((ph === "fly" || ph === "idle") && ENV.mode === "camera") mindar.controller.stopProcessVideo();   // نوقف التتبع: يريّح الجوال
  if (ph === "idle" && W3.world) W3.world.visible = false;
  if (ph === "world") {
    W3.landT = performance.now();
    $("tapme-far").hidden = ENV.mode !== "camera";
    if (!state.overlayOff && !state.visited.size) $("tapme").hidden = false;
  }
  updateUI();
}

function focus(i) {
  W3.focusT = performance.now();
  $("partlabels").innerHTML = ""; W3.labels = [];
  IX.explode = 0; IX.explodeTo = 0; setExplodeBtn();
  if (i === null || i === undefined) { $("hint3d").classList.remove("show"); W3.pedestal.visible = false; return; }
  IX.yaw = -1.6; IX.pitch = 0; IX.zoom = 1; IX.vyaw = IX.vpitch = 0; IX.resetting = true;
  const sl = W3.slots[i];
  // تبديل من أداة لأداة: الجديدة تدخل من الجنب بعد ما تبدأ القديمة تصغر
  const swap = W3.slots.some((o, k) => k !== i && o.s > 1.05);
  W3.enterAt = swap ? performance.now() + 130 : 0;
  if (swap) { sl.s = 0; sl.holder.position.set(.45 - SLOT_POS[i][0], .04, .18 - SLOT_POS[i][1]); }
  sl.spin.add(W3.pedestal); W3.pedestal.visible = true; W3.pedestal.scale.setScalar(.01);
  burst(new THREE.Vector3(0, .25, .12), 26); SFX.sparkle();
  W3.labels = (sl.model.userData.parts || []).map(p => {
    const el = document.createElement("div"); el.className = "plabel"; el.innerHTML = `<i></i>${p.label}`;
    $("partlabels").appendChild(el); return { el, obj:p.obj, at:new THREE.Vector3(...p.at) };
  });
  if (!IX.hinted && state.guide === null) { IX.hinted = true; $("hint3d").classList.add("show"); clearTimeout(IX.hintT); IX.hintT = setTimeout(hideHint, 5000); }
}
function hideHint() { $("hint3d").classList.remove("show"); }
function burst(at, n = 26) {
  if (!W3.sparks) return;
  for (let k = 0; k < n; k++) {
    const d = new THREE.Vector3(Math.random() - .5, Math.random() * .8 + .1, Math.random() - .5).normalize();
    W3.sparks.spawn(at.clone(), d.multiplyScalar(.3 + Math.random() * .35),
                    { life:.7 + Math.random() * .5, size:.03 + Math.random() * .03, op:1, gravity:.35, drag:1.6 });
  }
}
function setExplodeBtn() {
  const on = IX.explodeTo === 1;
  $("b-explode").setAttribute("aria-pressed", on);
  $("b-explode").querySelector("span").textContent = on ? "ركّب القطع" : "فكّ القطع";
}
// فك القطع أو تركيبها. على الجوال البطاقة تصغر وقت الفك عشان تبان القطع وأسماؤها، وترجع بعد التركيب
function setExplode(on) {
  if (on !== (IX.explodeTo === 1) && !isWide()) setPeek(on);
  IX.explodeTo = on ? 1 : 0; setExplodeBtn();
}
function resetView() { IX.resetting = true; IX.vyaw = IX.vpitch = 0; setExplode(false); buzz(12); }
$("b-explode").onclick = () => { setExplode(!IX.explodeTo); buzz(10); SFX.swish(); };
$("b-reset3d").onclick = resetView;

// ================= اللمس =================
// بدون اختيار: إصبع = تلف الطاولة، إصبعين = تكبير، ضغطة على أداة = تفتحها
// مع اختيار أداة: إصبع = تلف الأداة، إصبعين = تكبير، ضغطة = لمعة، ضغطتين = رجوع للوضع
const grab = $("grab");
const pinchDist = () => { const [a, b] = [...PTR.map.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
grab.addEventListener("pointerdown", (e) => {
  grab.setPointerCapture(e.pointerId);
  PTR.map.set(e.pointerId, { x:e.clientX, y:e.clientY }); PTR.lastTouch = performance.now();
  if (PTR.map.size === 1) { PTR.downT = performance.now(); PTR.moved = 0; PTR.downX = e.clientX; PTR.downY = e.clientY; IX.vyaw = IX.vpitch = TX.vyaw = 0; IX.resetting = false; }
  if (PTR.map.size === 2) { PTR.pinch0 = pinchDist(); PTR.zoom0 = state.active !== null ? IX.zoom : TX.zoom; }
  if (state.active !== null) { IX.hinted = true; hideHint(); }
});
grab.addEventListener("pointermove", (e) => {
  const p = PTR.map.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; PTR.lastTouch = performance.now();
  if (PTR.map.size === 1) {
    PTR.moved += Math.abs(dx) + Math.abs(dy);
    if (state.active !== null) { IX.yaw += dx * .012; IX.pitch = clamp(IX.pitch + dy * .008, -.6, .7); IX.vyaw = dx * .012; IX.vpitch = dy * .008; }
    else { TX.yaw += dx * .01; TX.vyaw = dx * .01; }
  } else if (PTR.map.size === 2) {
    PTR.moved += 99;
    const z = clamp(PTR.zoom0 * pinchDist() / PTR.pinch0, .6, 2.2);
    if (state.active !== null) IX.zoom = z; else TX.zoom = clamp(z, .6, 1.8);
  }
});
const ptrUp = (e) => {
  if (!PTR.map.delete(e.pointerId)) return;
  const now = performance.now();
  if (PTR.map.size === 1) { IX.vyaw = IX.vpitch = TX.vyaw = 0; }
  if (PTR.map.size === 0 && PTR.moved < 8 && now - PTR.downT < 300) {
    if (state.active !== null) {
      if (now - PTR.lastTap < 320) { resetView(); PTR.lastTap = 0; }
      else { PTR.lastTap = now; IX.bounceT = now; burst(new THREE.Vector3(0, .25, .12), 18); buzz(8); SFX.sparkle(); }
    } else { const hit = pickTool(e.clientX, e.clientY); if (hit !== null) openPoint(hit); }
  }
};
grab.addEventListener("pointerup", ptrUp); grab.addEventListener("pointercancel", ptrUp);
grab.addEventListener("wheel", (e) => {
  e.preventDefault(); const f = Math.exp(-e.deltaY * .0015); PTR.lastTouch = performance.now();
  if (state.active !== null) { IX.zoom = clamp(IX.zoom * f, .6, 2.2); IX.hinted = true; hideHint(); } else TX.zoom = clamp(TX.zoom * f, .6, 1.8);
}, { passive:false });

// الضغط على مجسم أداة يفتحها
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickTool(cx, cy) {
  const r = ENV.renderer.domElement.getBoundingClientRect();
  ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, ENV.camera);
  let best = null, bestD = Infinity;
  W3.slots.forEach((sl, i) => { const h = ray.intersectObject(sl.model, true)[0]; if (h && h.distance < bestD) { bestD = h.distance; best = i; } });
  return best;
}

// ================= كل إطار =================
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), gyroQ = new THREE.Quaternion();
function tick(t, dt, now) {
  if (!W3.world) return;
  const show = !state.overlayOff;
  W3.pivot.visible = show;

  // ١) الحساس: الطاولة تلف عكس الجوال فتبان ثابتة في الغرفة
  if (GYRO.ok && GYRO.ref && state.phase !== "scan") {
    deviceQuat(gyroQ);
    tmpQ.copy(GYRO.ref).invert().multiply(gyroQ).invert();
    W3.pivot.quaternion.slerp(tmpQ, .35);
  } else W3.pivot.quaternion.slerp(tmpQ.identity(), .2);

  // ٢) الطيران من الميدالية لمكان الطاولة
  const b = W3.base;
  if (state.phase === "fly" || state.phase === "world") {
    const k = clamp((now - W3.flyT) / 1100, 0, 1), e = easeInOut(k);
    const wide = isWide();
    const lift = (state.active !== null && !wide ? ($("sheet").classList.contains("peek") ? .02 : state.guide !== null ? .19 : .17) : 0) * b.h;
    W3.lift += (lift - W3.lift) * Math.min(1, dt * 4);
    // الشاشة العريضة: البطاقة على اليمين، فالمشهد ينزاح لنص المساحة الباقية
    const shift = state.active !== null && wide ? -($("sheet").offsetWidth / 2) / innerWidth * b.w : 0;
    W3.shift = (W3.shift || 0) + (shift - (W3.shift || 0)) * Math.min(1, dt * 4);
    if (W3.from) {
      W3.world.position.lerpVectors(W3.from.pos, b.pos, e); W3.world.position.y += W3.lift; W3.world.position.x += W3.shift;
      W3.world.quaternion.slerpQuaternions(W3.from.quat, b.quat, e);
      const sc = W3.from.scale + (b.scale - W3.from.scale) * easeOutBack(k);
      W3.world.scale.setScalar(sc * TX.zoom);
    }
    if (k >= 1 && state.phase === "fly") setPhase("world");
  }

  // ٣) تدوير الطاولة باللمس + استمرار بعد ما تشيل إصبعك
  if (PTR.map.size === 0 || state.active !== null) { TX.yaw += TX.vyaw; TX.vyaw *= .92; }
  if (state.active !== null) TX.yaw += -TX.yaw * Math.min(1, dt * 3);     // لما تختار أداة، الطاولة ترجع لوضعها
  W3.table.rotation.y = TX.yaw;

  // ٤) الحبوب تنطلق من نص الطاولة بعد الهبوط
  const since = (now - W3.flyT) / 1000 - .5;
  W3.beans.forEach((bn, i) => { const u = bn.userData, k = clamp((since - i * .04) / .9, 0, 1), e = easeOutBack(k);
    bn.position.set((u.x + Math.sin(t * u.sp + u.ph) * .02) * e, u.y * e + Math.sin(t * u.sp * 1.3 + u.ph) * .03, (u.z + Math.cos(t * u.sp * .8 + u.ph) * .02) * e);
    bn.scale.setScalar(u.s * Math.min(1, k * 1.6)); bn.rotation.set(u.rx + t * u.sp * .6, u.ry + t * u.sp * .4, 0); });
  W3.tableGlow.userData.tick(t, clamp((now - W3.flyT) / 1100, 0, 1));

  // ٥) الأدوات: المختارة تطلع لقدام وتكبر، الباقي يختفي
  if (PTR.map.size === 0 && state.active !== null) {
    if (IX.resetting) { IX.yaw += -IX.yaw * .1; IX.pitch += -IX.pitch * .12; IX.zoom += (1 - IX.zoom) * .12;
      if (Math.abs(IX.yaw) < .002 && Math.abs(IX.pitch) < .002) { IX.resetting = false; PTR.lastTouch = now; } }
    else { IX.yaw += IX.vyaw; IX.pitch = clamp(IX.pitch + IX.vpitch, -.6, .7); IX.vyaw *= .93; IX.vpitch *= .82;
      if (now - PTR.lastTouch > 3000) { IX.yaw += dt * .35; IX.pitch += -IX.pitch * .02; } }
  }
  IX.explode += (IX.explodeTo - IX.explode) * Math.min(1, dt * 5);
  const peek = $("sheet").classList.contains("peek");
  const bt = now - IX.bounceT, bounce = 1 + .1 * Math.exp(-bt / 160) * Math.sin(bt / 38);
  W3.slots.forEach((sl, i) => {
    const focused = state.active === i, other = state.active !== null && !focused;
    const targetS = focused ? FOCUS_S[i] * (peek ? 1.38 : 1) * (i === 1 && state.guide !== null && !isWide() ? .86 : 1) * (isWide() ? 1.3 : 1) * (1 - .3 * IX.explode) * IX.zoom * bounce : other ? 0 : 1;
    if (!(focused && now < W3.enterAt)) sl.s += (targetS - sl.s) * Math.min(1, dt * (other ? 10 : 7));
    // مشهد خطوة التحضير؛ والأداة اللي قبلها تبقى على مشهدها لين تختفي
    if (focused) sl.model.userData.setScene?.(state.guide !== null ? G[state.guide].scene || null : null);
    else if (!other || sl.s < .05) sl.model.userData.setScene?.(null);
    sl.holder.scale.setScalar(Math.max(.0001, sl.s));
    sl.holder.visible = sl.s > .01;
    const tx = focused ? -SLOT_POS[i][0] : 0, tz = focused ? .18 - SLOT_POS[i][1] : 0, ty = focused ? .04 : 0;
    sl.holder.position.x += (tx - sl.holder.position.x) * Math.min(1, dt * 6);
    sl.holder.position.y += (ty - sl.holder.position.y) * Math.min(1, dt * 6);
    sl.holder.position.z += (tz - sl.holder.position.z) * Math.min(1, dt * 6);
    if (focused) sl.spin.rotation.set(IX.pitch, IX.yaw, 0);
    else sl.spin.rotation.set(sl.spin.rotation.x * .9, sl.spin.rotation.y * .9, 0);
    sl.explode += ((focused ? IX.explode : 0) - sl.explode) * Math.min(1, dt * 8);
    if (sl.holder.visible) sl.model.userData.tick?.(t, dt, sl.explode);
  });
  if (W3.pedestal.visible) { const k = clamp((now - W3.focusT) / 600, 0, 1);
    W3.pedestal.scale.setScalar(.42 * k); W3.pedestal.position.y = -.002; W3.pedestal.userData.tick(t, k); }
  W3.sparks.update(dt);
  // صوت الصب، وصوت الكنس مع كل حركة فرشاة
  const act = W3.slots[state.active];
  SFX.pour(state.phase === "world" && !state.overlayOff && !!act?.model.userData.pouring && act.s > .5);
  const sw = W3.slots[2].model.userData.sweep || 0;
  if (state.active === 2 && !state.overlayOff && Math.sign(sw) !== Math.sign(W3.lastSweep || 0)) SFX.swish();
  W3.lastSweep = sw;
}

// النقاط وأسماء القطع على الشاشة
const pv = new THREE.Vector3();
function project(obj, local, camera, r) {
  pv.copy(local); obj.localToWorld(pv); pv.project(camera);
  return { x:r.left + (pv.x + 1) / 2 * r.width, y:r.top + (1 - pv.y) / 2 * r.height, inFront:pv.z < 1 && Math.abs(pv.x) < 1.15 && Math.abs(pv.y) < 1.15 };
}
const ZERO = new THREE.Vector3();
function placeOverlay(camera, r) {
  const world = state.phase === "world" && !state.overlayOff;
  hsEls.forEach((el, i) => {
    const sl = W3.slots[i];
    if (!world || state.active !== null || sl.s < .6) { el.hidden = true; return; }
    const s = project(sl.tip, ZERO, camera, r);
    el.hidden = !s.inFront;
    el.style.transform = `translate(${s.x}px, ${s.y}px)`;
  });
  const free = world && state.active === null;
  checkLost(free && hsEls.every(el => el.hidden) && W3.slots.every(sl => sl.s > .6), performance.now());
  const showL = IX.explode > .55 && state.active !== null && world;
  W3.labels.forEach(l => { l.el.style.opacity = showL ? clamp((IX.explode - .55) / .35, 0, 1) : 0; if (!showL) l.y = undefined; });
  if (showL) placeLabels(camera, r);
}
// أسماء القطع: داخل الشاشة، تحت الأزرار وفوق البطاقة، وما يركب اسم على اسم
function placeLabels(camera, r) {
  const GAP = 6, wide = isWide(), sheet = $("sheet").getBoundingClientRect();
  const minY = $("b-sound").getBoundingClientRect().bottom + GAP;
  const maxX = (wide ? sheet.left : innerWidth) - GAP, maxY = (wide ? innerHeight : sheet.top) - GAP;
  const ls = W3.labels.map(l => {
    const s = project(l.obj, l.at, camera, r), w = l.el.offsetWidth, h = l.el.offsetHeight;
    return { l, w, h, x:clamp(s.x, GAP + w / 2, maxX - w / 2), y:clamp(s.y, minY + h / 2, maxY - h / 2) };
  }).sort((a, b) => a.y - b.y);
  const hit = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + GAP && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + GAP;
  // ننزّل الاسم تحت اللي قبله، ولو طلعوا عن المساحة نرفعهم من تحت
  ls.forEach((a, i) => { for (let j = 0; j < i; j++) if (hit(a, ls[j])) a.y = ls[j].y + (a.h + ls[j].h) / 2 + GAP; });
  for (let i = ls.length - 1; i >= 0; i--) {
    ls[i].y = Math.min(ls[i].y, maxY - ls[i].h / 2);
    for (let j = i + 1; j < ls.length; j++) if (hit(ls[i], ls[j])) ls[i].y = ls[j].y - (ls[i].h + ls[j].h) / 2 - GAP;
  }
  ls.forEach(({ l, x, y }) => {
    l.y = l.y === undefined ? y : l.y + (y - l.y) * .25;          // ينتقل بهدوء بدل ما ينط
    l.el.style.transform = `translate(${x}px, ${l.y}px) translate(-50%, -50%)`;
  });
}

// ================= الكاميرا والتتبع =================
function runLoop() {
  const { renderer, scene, camera } = ENV, clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    tick(clock.elapsedTime, dt, performance.now());
    renderer.render(scene, camera);
    placeOverlay(camera, renderer.domElement.getBoundingClientRect());
  });
  window.addEventListener("resize", () => {
    if (ENV.renderer !== renderer) return;                        // وضع قديم انقفل
    if (ENV.mode === "nocam") { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); }
    if (state.phase === "world" || state.phase === "fly") defaultPlacement(camera, W3.base);
  });
}
function showUI() {
  state.started = true; $("s-how").hidden = true; $("s-start").hidden = true; $("ui").hidden = false; renderBar();
  $("b-camera").disabled = false; $("b-camera").textContent = "فتح الكاميرا";
}

async function startCamera() {
  if (state.started && ENV.mode === "camera") { $("s-how").hidden = true; setPhase("scan"); return true; }
  if (state.started) stopNoCam();                                 // كان بدون كاميرا: نقفله ونفتح الكاميرا من جديد
  $("b-camera").disabled = true; $("b-camera").textContent = "جاري التشغيل…"; $("cam-err").textContent = "";
  mindar = new MindARThree({ container:$("ar"), imageTargetSrc:TARGETS_SRC, maxTrack:1, uiScanning:"no", uiLoading:"no",
                             filterMinCF:0.0001, filterBeta:0.001 });
  const { renderer, scene, camera } = mindar;
  anchor = mindar.addAnchor(0);
  anchor.onTargetFound = () => { if (state.phase === "scan") launchFromCard(); };
  build3D(scene, renderer);
  try { await mindar.start(); }
  catch (e) {
    console.error(e);
    // ننظف اللي سوّته المكتبة عشان نقدر نشغّل بدون كاميرا
    try { renderer.setAnimationLoop(null); renderer.domElement.remove(); mindar.cssRenderer?.domElement.remove(); mindar.video?.remove(); renderer.dispose(); } catch {}
    mindar = null; anchor = null;
    $("b-camera").disabled = false; $("b-camera").textContent = "فتح الكاميرا";
    $("cam-err").textContent = "الكاميرا ما اشتغلت. اسمح للمتصفح يستخدمها وجرّب مرة ثانية، أو شغّلها بدون كاميرا.";
    moreOpen(true);
    return false;
  }
  Object.assign(ENV, { mode:"camera", renderer, scene, camera });
  showUI(); setPhase("scan"); runLoop();
  return true;
}

// ================= بدون كاميرا (لابتوب) =================
const REAL_TEXT = $("real").textContent;
// نفس التجربة بالضبط، بس الخلفية تصميم بدل الكاميرا، والطاولة تطلع على طول
function startNoCam(launch = true) {
  if (state.started) { $("s-how").hidden = true; if (launch) launchFromCard(false); return; }
  const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
  renderer.domElement.className = "nocam-canvas"; $("ar").appendChild(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 10, 100000);
  Object.assign(ENV, { mode:"nocam", renderer, scene, camera });
  document.body.classList.add("nocam");
  $("b-recenter").querySelector("span").textContent = "رجّع الطاولة";
  $("real").textContent = "أخفيت الطبقة الرقمية";
  build3D(scene, renderer);
  showUI(); setPhase("idle"); runLoop();
  if (launch) launchFromCard(false);
}
// يقفل وضع «بدون كاميرا» عشان نقدر نفتح الكاميرا بدون تحديث الصفحة
function stopNoCam() {
  const { renderer } = ENV;
  renderer.setAnimationLoop(null); renderer.domElement.remove(); renderer.dispose();
  Object.assign(ENV, { mode:null, renderer:null, scene:null, camera:null });
  document.body.classList.remove("nocam");
  $("real").textContent = REAL_TEXT; $("ui").hidden = true;
  W3.world = null; W3.from = null; state.started = false;
}
$("b-nocam").onclick = () => startNoCam(true);

// ================= الكيبورد (لابتوب) =================
addEventListener("keydown", (e) => {
  if (state.phase !== "world" || e.target.closest?.("input, textarea")) return;
  const focused = state.active !== null;
  if (e.key === "Escape" && focused) { closeAny(); return; }
  const step = { ArrowLeft:-.06, ArrowRight:.06 }[e.key];
  if (step) { e.preventDefault(); if (focused) IX.vyaw = step; else TX.vyaw = step; PTR.lastTouch = performance.now(); }
  if (e.key === "ArrowUp" || e.key === "ArrowDown") { if (focused) { e.preventDefault(); IX.vpitch = e.key === "ArrowUp" ? -.04 : .04; PTR.lastTouch = performance.now(); } }
  if (e.key === "+" || e.key === "=" || e.key === "-") {
    const f = e.key === "-" ? 1 / 1.12 : 1.12;
    if (focused) IX.zoom = clamp(IX.zoom * f, .6, 2.2); else TX.zoom = clamp(TX.zoom * f, .6, 1.8);
  }
});
if (finePointer) $("hint3d").lastChild.textContent = " اسحب بالماوس لتدوير المجسم، والعجلة للتكبير";

// ================= رفع صورة التجربة بدل المسح =================
// يقبل: صورة الميدالية (تتعرف عليها مكتبة التتبع) أو صورة الباركود (يقرأ الرابط)
const fileIn = $("file");
const pickImage = () => { askGyro(); fileIn.value = ""; fileIn.click(); };
$("b-upload").onclick = pickImage;
$("b-upload2").onclick = pickImage;
fileIn.onchange = async () => {
  const f = fileIn.files?.[0]; if (!f) return;
  if (!state.started && !(await startCamera())) startNoCam(false);          // ما فيه كاميرا؟ نكمل بدونها
  $("s-how").hidden = true; $("s-start").hidden = true;
  if (ENV.mode === "camera" && state.phase !== "scan") setPhase("scan");
  $("bad").hidden = true; $("checking").hidden = false; armScanHelp(false);
  if (ENV.mode === "camera") { mindar.controller.stopProcessVideo(); await new Promise(r => setTimeout(r, 200)); }   // نخلي آخر دورة تتبع تخلص قبل الفحص
  let ok = false;
  try { const img = await loadImage(f); ok = isOurQR(img) || await matchesCard(img); } catch (e) { console.error(e); }
  $("checking").hidden = true;
  if (ok) { if (state.active !== null) closeSheet(); launchFromCard(false); return; }
  $("bad").hidden = false; setTimeout(() => $("bad").hidden = true, 4500); buzz(40); SFX.wrong();
  if (ENV.mode === "camera" && state.phase === "scan") { anchor.visible = false; mindar.controller.processVideo(mindar.video); armScanHelp(true); }
  if (ENV.mode === "nocam" && state.phase === "idle") setTimeout(() => { $("s-how").hidden = false; }, 1800);
};
function loadImage(file) {
  return new Promise((res, rej) => { const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = rej; im.src = url; });
}
function isOurQR(img) {
  if (typeof jsQR !== "function") return false;
  for (const size of [900, 500]) {
    const k = Math.min(1, size / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d");
    x.drawImage(img, 0, 0, w, h);
    const q = jsQR(x.getImageData(0, 0, w, h).data, w, h);
    if (q) { try { const u = new URL(q.data); return u.host === location.host || u.pathname.endsWith("/ar.html"); } catch { return false; } }
  }
  return false;
}
// بدون كاميرا نسوي أداة تعرّف لحالها بنفس ملف التتبع
let soloCtrl = null;
async function verifier() {
  if (ENV.mode === "camera") return mindar.controller;
  if (!soloCtrl) {
    const { Controller } = await import("./lib/mindar/mindar-image.prod.js");
    soloCtrl = new Controller({ inputWidth:640, inputHeight:480, maxTrack:1 });
    await soloCtrl.addImageTargets(TARGETS_SRC);
  }
  return soloCtrl;
}
async function matchesCard(img) {
  const ctrl = await verifier(), W = ctrl.inputWidth, H = ctrl.inputHeight, crop = ctrl.cropDetector.cropSize;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  for (const fill of [.95, .7, 1.3]) {                         // يجرب أكثر من حجم (صورة مقصوصة أو فيها حواف)
    x.fillStyle = "#808080"; x.fillRect(0, 0, W, H);
    const k = Math.min(crop / img.width, crop / img.height) * fill, w = img.width * k, h = img.height * k;
    x.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    const { featurePoints } = await ctrl.detect(c);
    const { modelViewTransform } = await ctrl.match(featurePoints, 0);
    if (modelViewTransform) return true;
  }
  return false;
}
renderBar();
