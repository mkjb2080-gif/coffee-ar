// التأثيرات: جزيئات (بخار، لمعة، تفل قهوة)، تموّجات، ومنصة مضيئة
import * as THREE from "three";

// نسيج دائري ناعم للجزيئات
const texCache = {};
export function softTexture(kind = "soft") {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (kind === "spark") { g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.25, "rgba(255,220,160,.9)"); g.addColorStop(1, "rgba(240,165,60,0)"); }
  else if (kind === "dot") { g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.6, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); }
  else { g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.4, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); }
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (texCache[kind] = new THREE.CanvasTexture(c));
}

// مجموعة جزيئات مبنية على Sprites (تتأثر بحجم المجسم، فتكبر وتصغر معه)
export class Particles {
  constructor(parent, count, { kind = "soft", color = 0xffffff, additive = false } = {}) {
    this.items = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: softTexture(kind), color, transparent: true, depthWrite: false,
                                             blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(mat); s.visible = false; s.renderOrder = 5; parent.add(s);
      this.items.push({ s, life: 0, max: 1, vel: new THREE.Vector3(), size: .05, op: 1, grow: 0, gravity: 0, drag: 0 });
    }
  }
  spawn(pos, vel, { life = 1, size = .05, op = 1, grow = 0, gravity = 0, drag = 0 } = {}) {
    const p = this.items.find(p => p.life <= 0); if (!p) return;
    Object.assign(p, { life, max: life, size, op, grow, gravity, drag });
    p.s.position.copy(pos); p.vel.copy(vel); p.s.visible = true;
  }
  update(dt) {
    for (const p of this.items) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      p.vel.y -= p.gravity * dt; if (p.drag) p.vel.multiplyScalar(1 - p.drag * dt);
      p.s.position.addScaledVector(p.vel, dt);
      const k = p.life / p.max;                                   // ١ → ٠
      p.s.material.opacity = p.op * Math.min(1, k * 2.5) * Math.min(1, (1 - k) * 8 + .2);
      p.s.scale.setScalar(p.size * (1 + p.grow * (1 - k)));
    }
  }
  clear() { this.items.forEach(p => { p.life = 0; p.s.visible = false; }); }
}

// تموّجات على سطح القهوة
export class Ripples {
  constructor(parent, count = 4) {
    this.items = [];
    const geo = new THREE.RingGeometry(.8, 1, 40); geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd9a46a, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false; m.renderOrder = 4; parent.add(m); this.items.push({ m, t: 1 });
    }
  }
  spawn(pos, maxR = .2) { const r = this.items.find(r => r.t >= 1) || this.items[0]; r.t = 0; r.maxR = maxR; r.m.position.copy(pos); r.m.visible = true; }
  update(dt) {
    for (const r of this.items) {
      if (r.t >= 1) continue;
      r.t = Math.min(1, r.t + dt / .9);
      const e = 1 - Math.pow(1 - r.t, 3);
      r.m.scale.setScalar(.01 + e * r.maxR); r.m.material.opacity = .8 * (1 - r.t);
      if (r.t >= 1) r.m.visible = false;
    }
  }
}

// منصة مضيئة تحت المجسم: حلقة برتقالية + نقاط تدور + توهج
export function makePedestal(color = 0xf0a53c) {             // اللون الافتراضي = برتقالي الـ V60
  const g = new THREE.Group();
  const amber = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .95 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .007, 8, 96), amber); ring.rotation.x = Math.PI / 2; g.add(ring);
  const dots = new THREE.Group();
  const dotGeo = new THREE.SphereGeometry(.012, 8, 6);
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, d = new THREE.Mesh(dotGeo, amber);
    d.position.set(Math.cos(a) * .7, 0, Math.sin(a) * .7); d.scale.setScalar(i % 3 === 0 ? 1.6 : .8); dots.add(d); }
  g.add(dots);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({ map: softTexture("soft"), color, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -.005; g.add(glow);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(.5, 48),
    new THREE.MeshBasicMaterial({ map: softTexture("soft"), color: 0x000000, transparent: true, opacity: .5, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = .002; g.add(shade);
  g.userData.tick = (t, k) => {
    dots.rotation.y = -t * .35; ring.rotation.z = t * .2;
    amber.opacity = .55 + .4 * k; glow.material.opacity = (.25 + .12 * Math.sin(t * 2.2)) * k;
    shade.material.opacity = .5 * k;
  };
  return g;
}
