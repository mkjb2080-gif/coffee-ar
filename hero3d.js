// مجسم الـ V60 ثلاثي الأبعاد في أول الموقع (نفس مجسم التجربة)
// تسحبه عشان تلفّه، وضغطة عليه تفك القطع، وضغطة ثانية ترجعها
// عشان ما يثقّل: صورة ثابتة، وما يرسم إلا وأنت تلمسه لين يهدأ
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeV60 } from "./models.js?v=202612232200";
import { makePedestal } from "./effects.js";

const box = document.querySelector(".hero-3d");
if (box) {
  const STATIC = /[?&]static\b/.test(location.search);
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: STATIC });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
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
  const v60 = makeV60({ steam: false }); spin.add(v60);
  const glow = makePedestal(); glow.scale.setScalar(.9); glow.position.y = -.01; stage.add(glow);

  // وضعية ثابتة: الإبريق يصب، والقهوة نازلة في السيرفر
  const POSE = 4.3;
  let rotY = -.5, velY = 0, ex = 0, exT = 0, dragging = false, lastX = 0, moved = 0, raf = 0, last = 0, seen = false;
  const draw = (dt) => {
    spin.rotation.y = rotY;
    stage.scale.setScalar(1 - .2 * ex); stage.position.y = .12 * ex;             // وهو مفكوك يصغر شوي عشان ما ينقص منه شي عند الأطراف
    v60.userData.tick(POSE, dt, ex); glow.userData.tick(POSE, 1);
    renderer.render(scene, camera);
  };

  // يشتغل بس وقت اللمس: لين تخلص اللفّة وتوصل القطع مكانها، وبعدها يوقف تماماً
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!dragging) { velY *= Math.pow(.02, dt); rotY += velY * dt * 60; }
    ex += (exT - ex) * (REDUCE ? 1 : Math.min(1, dt * 4.5));
    const rest = !dragging && Math.abs(velY) < .0005 && Math.abs(exT - ex) < .002;
    if (rest) { velY = 0; ex = exT; }
    draw(dt);
    raf = rest || document.hidden ? 0 : requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  const resize = () => {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    draw(seen ? 0 : 1); seen = true;                                             // أول رسمة: الإبريق يكون مايل جاهز
  };
  new ResizeObserver(resize).observe(box); resize();

  box.addEventListener("pointerdown", (e) => { dragging = true; lastX = e.clientX; moved = 0; velY = 0; box.setPointerCapture(e.pointerId); box.classList.add("grabbing"); });
  box.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX; velY = dx * .012; rotY += velY; moved += Math.abs(dx); wake();
  }, { passive: true });
  const drop = () => { dragging = false; box.classList.remove("grabbing"); wake(); };
  box.addEventListener("pointerup", () => {
    if (!dragging) return; drop();
    if (moved < 6) { velY = 0; exT = exT ? 0 : 1; dispatchEvent(new CustomEvent("v60-toggle", { detail: !!exT })); }
  });
  box.addEventListener("pointercancel", () => { if (dragging) drop(); });           // الجوال: نزل بالصفحة بدل ما يلف
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });

  requestAnimationFrame(() => box.classList.add("ready"));
}
