// مجسم الـ V60 ثلاثي الأبعاد في أول الموقع (نفس مجسم التجربة)
// يلف بهدوء لحاله، ويتبع الماوس، وتسحبه بالماوس عشان تلفّه، وبالجوال يتحرك مع حركة الجوال
// ضغطة عليه: تفك القطع، وضغطة ثانية: ترجعها
// عشان ما يثقّل: يرسم بس وهو ظاهر في الشاشة، وبدقة أقل في الجوال
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeV60, MAT } from "./models.js";
import { makePedestal } from "./effects.js";

const box = document.querySelector(".hero-3d");
if (box) {
  const STATIC = /[?&]static\b/.test(location.search);
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: STATIC });
  renderer.setPixelRatio(Math.min(devicePixelRatio, FINE ? 2 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  box.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x2a1b12, .7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(.4, 1, .8); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xf0a53c, 1.3); rim.position.set(-1, .5, -1.5); scene.add(rim);

  const camera = new THREE.PerspectiveCamera(28, 1, .1, 50);
  camera.position.set(0, 1.0, 4.9); camera.lookAt(0, .74, 0);      // بعيد كفاية يبان المجسم كامل حتى لو انفكت قطعه

  const stage = new THREE.Group(); scene.add(stage);
  const spin = new THREE.Group(); stage.add(spin);
  const v60 = makeV60(); spin.add(v60);
  const glow = makePedestal(); glow.scale.setScalar(.9); glow.position.y = -.01; stage.add(glow);

  // النكهة تلوّن القطع: القمع، والإبريق، والقهوة، والحلقة اللي تحتها
  const BASE = Object.fromEntries(Object.entries(MAT).map(([k, m]) => [k, m.color.getHex()]));
  const SMOKE = MAT.smoke.opacity;
  const paint = (theme) => {
    const c = theme?.model || {};
    for (const k in BASE) MAT[k].color.setHex(c[k] ?? BASE[k]);
    MAT.smoke.opacity = theme?.solid ? 1 : SMOKE;
    MAT.smoke.emissive.copy(MAT.smoke.color); MAT.smoke.emissiveIntensity = theme?.solid ? .42 : 0;   // السيراميك الفاتح ما يطلع رمادي في الظل
    const ring = c.ring ?? 0xf0a53c; rim.color.setHex(ring);
    glow.traverse((o) => { if (o.material && o.material.color.getHex() !== 0) o.material.color.setHex(ring); });
  };
  paint(window.siteFlavor);
  addEventListener("flavor-change", (e) => { paint(e.detail); renderer.render(scene, camera); });

  const resize = () => { const w = box.clientWidth, h = box.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(box); resize();

  // الحالة: لف تلقائي + الماوس/الجوال + السحب + فك القطع
  let rotY = -.5, velY = 0, tiltX = 0, tiltTX = 0, aimY = 0, aimTY = 0, ex = 0, exT = 0, dragging = false, lastX = 0, moved = 0;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  if (FINE) {
    addEventListener("pointermove", (e) => {
      const r = box.getBoundingClientRect();
      if (dragging) { const dx = e.clientX - lastX; lastX = e.clientX; velY = dx * .012; rotY += dx * .012; moved += Math.abs(dx); return; }
      const inHero = e.clientY < r.bottom + 120;
      aimTY = inHero ? clamp((e.clientX - (r.left + r.width / 2)) / (r.width * .9), -1, 1) * .55 : 0;
      tiltTX = inHero ? clamp((e.clientY - (r.top + r.height / 2)) / r.height, -1, 1) * .12 : 0;
    }, { passive: true });
    box.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; moved = 0; box.setPointerCapture(e.pointerId); box.classList.add("grabbing"); });
    const up = () => { if (!dragging) return; dragging = false; box.classList.remove("grabbing"); if (moved < 6) { exT = exT ? 0 : 1; dispatchEvent(new CustomEvent("v60-toggle", { detail: !!exT })); } };
    box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);
  } else {
    // الجوال: لمسة تفك القطع، والمجسم يتحرك مع ميلان الجوال
    box.addEventListener("click", () => { exT = exT ? 0 : 1; dispatchEvent(new CustomEvent("v60-toggle", { detail: !!exT })); });
    let b0 = null;
    addEventListener("deviceorientation", (e) => {
      if (e.beta == null) return; if (b0 === null) b0 = e.beta; b0 += (e.beta - b0) * .02;
      aimTY = clamp((e.gamma || 0) / 30, -1, 1) * .6; tiltTX = clamp((e.beta - b0) / 25, -1, 1) * .12;
    });
  }

  let on = false, raf = 0, last = performance.now(), t = 0;
  const minGap = FINE ? 0 : 1000 / 30 - 2;                                     // الجوال: ٣٠ إطار بالثانية تكفي
  const frame = (now) => {
    if (now - last < minGap) { raf = on && !document.hidden ? requestAnimationFrame(frame) : 0; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (!dragging) { velY *= Math.pow(.05, dt); rotY += velY + (REDUCE ? 0 : dt * .28); }
    aimY += (aimTY - aimY) * Math.min(1, dt * 3); tiltX += (tiltTX - tiltX) * Math.min(1, dt * 3);
    ex += (exT - ex) * Math.min(1, dt * 3.2);
    spin.rotation.y = rotY + aimY;
    stage.rotation.x = tiltX;
    stage.position.y = REDUCE ? 0 : Math.sin(t * 1.2) * .025;                   // يطفو بهدوء
    v60.userData.tick(REDUCE ? 0 : t, dt, ex);
    glow.userData.tick(t, 1);
    renderer.render(scene, camera);
    raf = on && !document.hidden ? requestAnimationFrame(frame) : 0;
  };
  const start = () => { if (!raf && on && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; start(); }, { rootMargin: "60px" }).observe(box);
  document.addEventListener("visibilitychange", start);

  if (STATIC) { t = 4; v60.userData.tick(4, .016, 0); glow.userData.tick(4, 1); spin.rotation.y = -.5; renderer.render(scene, camera); }
  requestAnimationFrame(() => box.classList.add("ready"));
}
