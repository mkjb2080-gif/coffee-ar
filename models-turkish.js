// مجسمات القهوة التركية — صينية نحاس، جزوة على رمل حار، طاحونة نحاسية، فنجان مع ماء وراحة
// نفس نظام models.js: userData.tick(t, dt, explode) و userData.parts للقطع اللي تنفك
import * as THREE from "three";
import { MAT, makeBean } from "./models.js";
import { Particles } from "./effects.js";

export { makeBean };
const V2 = (x, y) => new THREE.Vector2(x, y);
const lathe = (pts, mat, seg = 64) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg), mat);
const tube = (pts, r, mat, seg = 48) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 12), mat);
const easeInOut = (k) => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function applyExplode(parts, f) {
  const e = easeInOut(f);
  parts.forEach(p => { p.base ??= p.obj.position.clone();
    p.obj.position.set(p.base.x + p.offset[0] * e, p.base.y + p.offset[1] * e, p.base.z + p.offset[2] * e); });
}

// نقوش منقوشة (للنحاس والفنجان) مرسومة على canvas
function pattern(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// نجمة ثمانية (زخرفة شائعة في الفن العثماني)
function star8(x, cx, cy, r) {
  x.beginPath();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = i % 2 ? r * .55 : r; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath();
}

const T = {
  copper:  new THREE.MeshStandardMaterial({ color:0xb8673a, metalness:.88, roughness:.28 }),
  copperIn:new THREE.MeshStandardMaterial({ color:0x5e2e16, metalness:.6, roughness:.45, side:THREE.BackSide }),
  brass:   new THREE.MeshStandardMaterial({ color:0xc9a14a, metalness:.9, roughness:.28 }),
  wood:    new THREE.MeshStandardMaterial({ color:0x4a2a18, roughness:.55 }),
  sand:    new THREE.MeshStandardMaterial({ color:0xd9b47c, roughness:1, emissive:0x7a2a00, emissiveIntensity:.0 }),
  foam:    new THREE.MeshStandardMaterial({ color:0xa8774a, roughness:.85 }),
  powder:  new THREE.MeshStandardMaterial({ color:0x3d2416, roughness:1 }),
  lokum:   new THREE.MeshStandardMaterial({ color:0xe9a6b8, roughness:.75 }),
  sugar:   new THREE.MeshStandardMaterial({ color:0xf7eef0, roughness:1, transparent:true, opacity:.55 }),
  plate:   new THREE.MeshStandardMaterial({ color:0xf8f4ee, roughness:.3 }),
  surface: new THREE.MeshStandardMaterial({ color:0x5a3420, roughness:.7 }),           // وجه القهوة التركي الغامق
  water:   new THREE.MeshPhysicalMaterial({ color:0xdcebf5, transparent:true, opacity:.28, roughness:.02 }),
};
// نقش النحاس المحفور
const engraved = pattern(1024, 256, (x, w, h) => {
  x.fillStyle = "#b8673a"; x.fillRect(0, 0, w, h);
  x.strokeStyle = "rgba(70,30,10,.55)"; x.lineWidth = 3;
  [24, 40, h - 40, h - 24].forEach(y => { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); });
  for (let i = 0; i < 16; i++) { star8(x, i * 64 + 32, h / 2, 34); x.stroke(); x.beginPath(); x.arc(i * 64 + 32, h / 2, 10, 0, 7); x.stroke(); }
});
const brassEngraved = pattern(1024, 256, (x, w, h) => {
  x.fillStyle = "#c9a14a"; x.fillRect(0, 0, w, h);
  x.strokeStyle = "rgba(80,55,10,.6)"; x.lineWidth = 3;
  for (let y = 18; y < h; y += 46) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); }
  for (let r = 0; r < 5; r++) for (let i = 0; i < 20; i++) { const cx = i * 51 + (r % 2) * 25, cy = 41 + r * 46; star8(x, cx, cy, 13); x.stroke(); }
});
// نقش الفنجان: حزام فيروزي وخطوط ذهبية (مستوحى من بلاط إزنيق)
const porcelain = pattern(1024, 256, (x, w, h) => {
  x.fillStyle = "#f8f4ee"; x.fillRect(0, 0, w, h);
  x.fillStyle = "#1f8a8a"; x.fillRect(0, h * .34, w, h * .32);
  x.fillStyle = "#c9a14a"; x.fillRect(0, h * .3, w, 6); x.fillRect(0, h * .68, w, 6);
  x.fillStyle = "#f8f4ee";
  for (let i = 0; i < 14; i++) { star8(x, i * 73 + 36, h / 2, 24); x.fill(); }
  x.fillStyle = "#b8323a";
  for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(i * 73 + 36, h / 2, 8, 0, 7); x.fill(); }
});
T.copperEng = new THREE.MeshStandardMaterial({ map:engraved, metalness:.85, roughness:.32 });
T.brassEng  = new THREE.MeshStandardMaterial({ map:brassEngraved, metalness:.85, roughness:.3 });
T.porcelain = new THREE.MeshStandardMaterial({ map:porcelain, roughness:.25, metalness:0 });

// ---------- الصينية النحاسية (بدل طاولة الـ V60) ----------
export function makeTray() {
  const g = new THREE.Group();
  g.add(lathe([[0,0],[.7,0],[.74,.025],[.77,.06],[.755,.068],[.715,.036],[0,.036]], T.copper, 96));
  const top = pattern(1024, 1024, (x, w) => {           // نقش دائري على وجه الصينية
    const c = w / 2; x.fillStyle = "#b8673a"; x.fillRect(0, 0, w, w);
    x.strokeStyle = "rgba(70,30,10,.5)"; x.lineWidth = 4;
    [470, 440, 300, 270, 120].forEach(r => { x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; star8(x, c + Math.cos(a) * 370, c + Math.sin(a) * 370, 40); x.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; star8(x, c + Math.cos(a) * 200, c + Math.sin(a) * 200, 34); x.stroke(); }
    star8(x, c, c, 90); x.stroke();
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(.7, 96), new THREE.MeshStandardMaterial({ map:top, metalness:.85, roughness:.3 }));
  face.rotation.x = -Math.PI / 2; face.position.y = .037; g.add(face);
  g.userData.top = .04;
  return g;
}

// ---------- الجزوة على رمل حار (الوش يرتفع) ----------
export function makeCezve() {
  const g = new THREE.Group();
  // صحن الرمل
  const pan = new THREE.Group(); g.add(pan);
  pan.add(lathe([[0,0],[.3,0],[.34,.02],[.36,.11],[.345,.115],[.32,.03],[0,.03]], T.brass));
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(.33, .31, .07, 48), T.sand); sand.position.y = .065; pan.add(sand);

  // الجزوة نفسها
  const pot = new THREE.Group(); pot.position.y = .07; g.add(pot);
  const prof = [[0,0],[.18,0],[.215,.03],[.225,.12],[.2,.26],[.15,.36],[.142,.4],[.165,.46],[.185,.49],[.178,.5]];
  pot.add(lathe(prof, T.copperEng));
  pot.add(lathe(prof.map(([x, y]) => [x * .96, y]), T.copperIn));
  const neckRing = new THREE.Mesh(new THREE.TorusGeometry(.15, .012, 10, 48), T.brass); neckRing.rotation.x = Math.PI / 2; neckRing.position.y = .38; pot.add(neckRing);
  // القهوة والوش
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .01, 40), MAT.coffee); coffee.position.y = .3; pot.add(coffee);
  const foam = lathe([[0,.035],[.1,.03],[.15,.012],[.155,0],[0,0]], T.foam); foam.position.y = .3; pot.add(foam);

  // اليد الطويلة (للخلف يسار)
  const handle = new THREE.Group(); g.add(handle);
  handle.add(tube([[-.16,.42,0],[-.38,.5,0],[-.62,.58,0]], .016, T.brass));
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.032, .028, .3, 20), T.wood);
  grip.position.set(-.74, .62, 0); grip.rotation.z = Math.PI / 2 - .34; handle.add(grip);

  const steam = new Particles(g, 14, { kind:"soft", color:0xffffff });
  const bubbles = new Particles(g, 16, { kind:"dot", color:0xd7a873 });
  const parts = [
    { obj:pot,    offset:[0,.34,0],    label:"الجزوة",   at:[.24,.2,0] },
    { obj:handle, offset:[-.22,.2,0],  label:"اليد",     at:[-.74,.62,0] },
    { obj:pan,    offset:[0,-.06,0],   label:"الرمل الحار", at:[.34,.08,0] },
  ];
  let acc = 0, popped = false;
  g.userData = { parts, tiltX:0,
    tick(t, dt, ex) {
      applyExplode(parts, ex);
      // دورة ٨ ثواني: الوش يرتفع لين الرقبة، وبعدين تنشال وترجع
      const cyc = (t % 8) / 8, rise = cyc < .7 ? easeInOut(cyc / .7) : 1 - (cyc - .7) / .3;
      foam.position.y = .3 + rise * .12; foam.scale.setScalar(1 - rise * .08); foam.scale.y = 1 + rise * 1.4;
      coffee.position.y = .3 + rise * .06;
      sand.material.emissiveIntensity = .25 + .15 * Math.sin(t * 3);               // الرمل يتوهّج حرارة
      g.userData.boiling = ex < .05 && cyc > .15 && cyc < .7;
      if (rise > .97 && !popped) { popped = true; g.userData.onPop?.(); } if (rise < .5) popped = false;
      acc += dt;
      if (ex < .05 && acc > .12) { acc = 0;
        const a = Math.random() * 6.28, r = Math.random() * .12, y = .07 + foam.position.y + .04 * (1 + rise);
        if (g.userData.boiling) bubbles.spawn(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), new THREE.Vector3(0, .12, 0), { life:.35, size:.025, op:.9 });
        steam.spawn(new THREE.Vector3(Math.cos(a) * r * .6, .62, Math.sin(a) * r * .6), new THREE.Vector3((Math.random() - .5) * .04, .18, 0), { life:2.2, size:.14, op:.28 * (.4 + rise), grow:1.6 });
      }
      steam.update(dt); bubbles.update(dt);
    } };
  return g;
}

// ---------- الطاحونة التركية النحاسية (اليد تلف) ----------
export function makeGrinder() {
  const g = new THREE.Group();
  const bottom = new THREE.Group(); g.add(bottom);
  bottom.add(lathe([[0,0],[.12,0],[.13,.015],[.13,.22],[.128,.23],[0,.23]], T.brassEng));
  const seam = new THREE.Mesh(new THREE.TorusGeometry(.131, .008, 8, 48), T.copper); seam.rotation.x = Math.PI / 2; seam.position.y = .225; bottom.add(seam);
  const body = new THREE.Group(); g.add(body);
  body.add(lathe([[0,.23],[.128,.23],[.13,.24],[.13,.66],[.14,.68],[.14,.7],[.12,.72],[0,.72]], T.brassEng));
  const crank = new THREE.Group(); crank.position.y = .72; g.add(crank);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .12, 12), T.brass); shaft.position.y = .06; crank.add(shaft);
  const nut = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12), T.brass); nut.position.y = .13; crank.add(nut);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(.32, .018, .03), T.brass); arm.position.set(.15, .12, 0); crank.add(arm);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(.028, .032, .11, 16), T.wood); knob.position.set(.3, .19, 0); crank.add(knob);
  // كومة بن ناعم جنبها
  const pile = new THREE.Mesh(new THREE.ConeGeometry(.11, .07, 32), T.powder); pile.position.set(.26, .035, .1); g.add(pile);
  const dust = new Particles(g, 20, { kind:"dot", color:0x4a2c1a });
  const parts = [
    { obj:crank,  offset:[0,.32,0],  label:"اليد",        at:[.3,.24,0] },
    { obj:body,   offset:[0,.14,0],  label:"حجر الطحن",   at:[-.14,.45,0] },
    { obj:bottom, offset:[0,-.04,0], label:"علبة البن",   at:[-.14,.12,0] },
  ];
  let acc = 0;
  g.userData = { parts, tiltX:0,
    tick(t, dt, ex) {
      applyExplode(parts, ex);
      crank.rotation.y = -t * 2.6 * (1 - ex * .8);
      g.userData.crank = crank.rotation.y;
      acc += dt;
      if (ex < .05 && acc > .15) { acc = 0;
        dust.spawn(new THREE.Vector3(.26 + (Math.random() - .5) * .06, .14, .1 + (Math.random() - .5) * .06), new THREE.Vector3(0, -.05, 0), { life:.9, size:.018, op:1, gravity:.6 }); }
      dust.update(dt);
    } };
  return g;
}

// ---------- الفنجان + كاسة ماء + راحة ----------
export function makeFincan() {
  const g = new THREE.Group();
  const saucer = new THREE.Group(); g.add(saucer);
  saucer.add(lathe([[0,0],[.18,0],[.25,.025],[.27,.04],[.255,.045],[.2,.03],[0,.025]], T.porcelain));
  const cup = new THREE.Group(); cup.position.y = .03; g.add(cup);
  cup.add(lathe([[0,0],[.09,0],[.11,.02],[.125,.12],[.135,.24],[.14,.26],[.13,.26],[.12,.23],[.11,.12],[0,.03]], T.porcelain));
  cup.add(tube([[.128,.2,0],[.19,.2,0],[.19,.1,0],[.12,.08,0]], .012, T.plate));
  const surface = lathe([[0,.215],[.112,.215],[.115,.22],[0,.225]], T.surface); cup.add(surface);
  // كاسة ماء
  const glass = new THREE.Group(); glass.position.set(.42, 0, -.05); g.add(glass);
  glass.add(lathe([[0,0],[.07,0],[.08,.32],[.075,.32],[.065,.01],[0,.01]], MAT.glass));
  const water = new THREE.Mesh(new THREE.CylinderGeometry(.068, .062, .24, 24), T.water); water.position.y = .13; glass.add(water);
  // صحن راحة
  const lokum = new THREE.Group(); lokum.position.set(-.4, 0, .02); g.add(lokum);
  lokum.add(lathe([[0,0],[.12,0],[.15,.02],[.14,.025],[0,.015]], T.plate));
  [[0,.05,0,.2],[.06,.05,.04,-.3],[-.05,.05,.05,.6],[.01,.105,.02,.9]].forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(.06, .055, .06), T.lokum); c.position.set(x, y, z); c.rotation.y = r; lokum.add(c);
    const s = new THREE.Mesh(new THREE.BoxGeometry(.064, .059, .064), T.sugar); s.position.copy(c.position); s.rotation.y = r; lokum.add(s);
  });
  const steam = new Particles(g, 12, { kind:"soft", color:0xffffff });
  const parts = [
    { obj:cup,    offset:[0,.3,0],    label:"الفنجان",   at:[.16,.18,0] },
    { obj:saucer, offset:[0,-.02,0],  label:"الصحن",     at:[.27,.04,0] },
    { obj:glass,  offset:[.15,.1,0],  label:"كاسة الماء", at:[0,.36,0] },
    { obj:lokum,  offset:[-.15,.1,0], label:"الراحة",    at:[0,.16,0] },
  ];
  let acc = 0;
  g.userData = { parts, tiltX:0,
    tick(t, dt, ex) {
      applyExplode(parts, ex);
      surface.rotation.y = t * .2;
      acc += dt;
      if (ex < .05 && acc > .2) { acc = 0; const a = Math.random() * 6.28, r = Math.random() * .07;
        steam.spawn(new THREE.Vector3(Math.cos(a) * r, .3, Math.sin(a) * r), new THREE.Vector3((Math.random() - .5) * .03, .14, 0), { life:2.4, size:.12, op:.3, grow:1.7 }); }
      steam.update(dt);
    } };
  return g;
}
