// المجسمات ثلاثية الأبعاد — كلها مبنية بالكود (ما تحتاج ملفات خارجية)
// كل مجسم ارتفاعه تقريباً وحدة، وقاعدته عند y = 0
// userData لكل مجسم:
//   tick(t, dt, explode)  تحريك كل إطار
//   setScene(name)  مشهد خطوة التحضير (الأسماء في data.js)، وبدون اسم يرجع للحركة العادية
//   parts  [{ obj, offset:[x,y,z], label, at:[x,y,z] }]  القطع اللي تنفك، ومكان اسم كل قطعة
//   tiltX  ميلان ثابت
import * as THREE from "three";
import { Particles, Ripples } from "./effects.js";

const V2 = (x, y) => new THREE.Vector2(x, y);
const lathe = (pts, mat, seg = 64) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg), mat);
const tube = (pts, r, mat, seg = 48) =>
  new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 12), mat);
const group = (...kids) => { const g = new THREE.Group(); kids.forEach(k => g.add(k)); return g; };

export const MAT = {
  smoke:  new THREE.MeshPhysicalMaterial({ color:0x2c2a31, transparent:true, opacity:.84, roughness:.1, clearcoat:1, clearcoatRoughness:.08, side:THREE.DoubleSide }),
  smokeRib: new THREE.MeshPhysicalMaterial({ color:0x1d1b20, roughness:.2, clearcoat:1 }),
  glass:  new THREE.MeshPhysicalMaterial({ color:0xf3f6f8, transparent:true, opacity:.2, roughness:.02, clearcoat:1, side:THREE.DoubleSide, depthWrite:false }),
  coffee: new THREE.MeshPhysicalMaterial({ color:0x3a1f10, roughness:.12, clearcoat:.9 }),
  crema:  new THREE.MeshStandardMaterial({ color:0x8a5a33, roughness:.7 }),
  paper:  new THREE.MeshStandardMaterial({ color:0xf3e9d6, roughness:.95, side:THREE.DoubleSide }),
  black:  new THREE.MeshStandardMaterial({ color:0x17120f, roughness:.5, metalness:.15 }),
  rubber: new THREE.MeshStandardMaterial({ color:0x0f0c0a, roughness:.9 }),
  steel:  new THREE.MeshStandardMaterial({ color:0x2b2725, roughness:.32, metalness:.85 }),
  wood:   new THREE.MeshStandardMaterial({ color:0x8a5a33, roughness:.6 }),
  amber:  new THREE.MeshStandardMaterial({ color:0xf0a53c, roughness:.35, metalness:.25, emissive:0x5a3000, emissiveIntensity:.4 }),
  bean:   new THREE.MeshPhysicalMaterial({ color:0x4a2a17, roughness:.32, clearcoat:.7, clearcoatRoughness:.25 }),
  water:  new THREE.MeshPhysicalMaterial({ color:0xb7d4ea, transparent:true, opacity:.75, roughness:.02, clearcoat:1 }),
  marks:  new THREE.MeshBasicMaterial({ color:0xffffff, transparent:true, opacity:.5 }),
};
const easeInOut = (k) => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

// يطبّق فك القطع: كل قطعة تبعد عن مكانها الأصلي بمقدار offset
function applyExplode(parts, f) {
  const e = easeInOut(f);
  parts.forEach(p => { p.base ??= p.obj.position.clone();
    p.obj.position.set(p.base.x + p.offset[0] * e, p.base.y + p.offset[1] * e, p.base.z + p.offset[2] * e); });
}

// ---------- حبة بن ----------
const beanGeo = (() => { const g = new THREE.SphereGeometry(.5, 28, 18); g.scale(1, .62, 1.38); return g; })();
const creaseGeo = new THREE.TorusGeometry(.46, .045, 8, 40, Math.PI);
export function makeBean() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(beanGeo, MAT.bean));
  const c = new THREE.Mesh(creaseGeo, MAT.rubber);
  c.rotation.set(Math.PI / 2, 0, Math.PI / 2); c.position.y = .3; c.scale.set(1.35, .9, 1); g.add(c);
  return g;
}

// ---------- السيرفر الزجاجي (يُستخدم في الـ V60 والميزان) ----------
function makeServer() {
  const g = new THREE.Group();
  g.add(lathe([[0,0],[.2,0],[.27,.06],[.29,.16],[.27,.28],[.2,.38],[.17,.42],[.18,.45],[.17,.45],[.16,.42],[.19,.38],[.26,.28],[.28,.16],[.26,.06],[.19,.012],[0,.012]], MAT.glass));
  g.add(tube([[.27,.33,0],[.4,.33,0],[.42,.2,0],[.29,.1,0]], .022, MAT.glass));
  // خطوط القياس على الزجاج
  for (let i = 1; i <= 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.05, .004, .004), MAT.marks); const y = .06 + i * .06;
    const r = y < .16 ? .27 + (y - .06) * .2 : .29 - (y - .16) * .17; m.position.set(-.06, y, r + .002); m.rotation.y = -.2; g.add(m); }
  const level = lathe([[0,0],[.19,0],[.255,.05],[.275,.16],[.26,.28],[0,.28]], MAT.coffee);
  level.position.y = .014; level.scale.set(.96, .05, .96); g.add(level);
  g.userData.level = level;
  // القهوة القليلة تكون أضيق، لأن قاع السيرفر أضيق من وسطه
  g.userData.setLevel = (y) => { const k = .96 * Math.min(1, .7 + 1.3 * y); level.scale.set(k, y, k); };
  g.userData.surfaceY = () => .014 + level.scale.y * .28;
  return g;
}

// ---------- إبريق العنق الطويل ----------
function makeKettle() {
  const k = new THREE.Group();
  k.add(lathe([[0,0],[.15,0],[.18,.025],[.19,.2],[.165,.26],[.1,.29],[.09,.3],[0,.3]], MAT.steel));
  k.add(lathe([[0,.3],[.095,.3],[.08,.32],[0,.325]], MAT.black));                       // الغطاء
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12), MAT.wood); knob.position.y = .34; k.add(knob);
  k.add(tube([[.17,.22,0],[.3,.24,0],[.32,.12,0],[.18,.06,0]], .022, MAT.black));          // المقبض
  k.add(tube([[-.16,.05,0],[-.28,.09,0],[-.33,.25,0],[-.37,.4,0],[-.47,.45,0],[-.56,.42,0]], .016, MAT.steel, 64)); // العنق
  k.rotation.z = .42; k.updateMatrix();
  const tip = new THREE.Vector3(-.57, .415, 0).applyMatrix4(k.matrix);
  k.userData.tipLocal = tip;                                                             // مكان فوهة العنق
  return k;
}

// ---------- القمع والفلتر والبن (في الـ V60، وفوق الميزان وقت خطوات التحضير) ----------
function makeDripper() {
  // القمع المدخّن + الأضلاع + القاعدة + المقبض
  const cone = new THREE.Group();
  cone.add(lathe([[.05,.5],[.4,.88],[.42,.9],[.43,.93],[.4,.93],[.37,.9],[.035,.52],[.05,.5]], MAT.smoke));
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, pts = [];
    for (let k = 0; k <= 8; k++) { const t = .06 + k / 8 * .84, r = .06 + t * .31, ang = a + t * 1.1;
      pts.push([Math.cos(ang) * (r - .008), .5 + t * .37, Math.sin(ang) * (r - .008)]); }
    cone.add(tube(pts, .006, MAT.smokeRib, 24));
  }
  cone.add(lathe([[0,.45],[.27,.45],[.28,.47],[.27,.5],[0,.5]], MAT.smoke));
  cone.add(tube([[.41,.86,0],[.56,.84,0],[.58,.68,0],[.46,.62,0],[.31,.68,0]], .03, MAT.smoke));

  // الفلتر الورقي (مكسّر) + طبقة البن
  const filter = new THREE.Group();
  const paperGeo = new THREE.LatheGeometry([[.05,.53],[.35,.86],[.355,.92],[.345,.92],[.04,.535]].map(([x, y]) => V2(x, y)), 120);
  const pos = paperGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {                                  // ثنيات الورق
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const f = 1 + .045 * Math.sin(a * 22) * Math.min(1, Math.max(0, (y - .53) / .39));
    pos.setX(i, x * f); pos.setZ(i, z * f);
  }
  paperGeo.computeVertexNormals();
  filter.add(new THREE.Mesh(paperGeo, MAT.paper));
  const bed = lathe([[0,.6],[.12,.6],[.2,.69],[0,.705]], MAT.crema); filter.add(bed);
  // k: كمية البن (٠ فاضي، ١ كامل، أكثر من ١ منتفخ)
  const setBed = (k) => { bed.visible = k > .02; bed.scale.y = Math.max(.02, k); bed.position.y = .6 * (1 - bed.scale.y); };
  return { cone, filter, setBed };
}

// مشاهد خطوات التحضير: كل مجسم عنده setScene(اسم المشهد)، وبدون مشهد يرجع لحركته العادية
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const dropIn = (u, h) => h * (1 - easeInOut(clamp01(u)));                 // قطعة تنزل لمكانها من فوق

// ---------- V60 كامل: إبريق يصب، فلتر، قمع، سيرفر ----------
export function makeV60({ steam: hasSteam = true } = {}) {
  const g = new THREE.Group();
  const server = makeServer(); g.add(server);
  const { cone, filter, setBed } = makeDripper(); g.add(cone, filter);

  // الإبريق
  const kettle = makeKettle(); const tip = kettle.userData.tipLocal;
  const POUR = new THREE.Vector3(.02, 1.14, 0);
  kettle.position.set(POUR.x - tip.x, POUR.y - tip.y, 0); g.add(kettle);

  // خيط الماء + القطرة
  const streamLen = POUR.y - .7;
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(.008, .011, streamLen, 10, 1, true), MAT.water);
  stream.position.set(POUR.x, .7 + streamLen / 2, 0); g.add(stream);
  const drip = new THREE.Mesh(new THREE.SphereGeometry(.017, 12, 10), MAT.coffee); drip.scale.y = 1.35; g.add(drip);

  // تأثيرات
  const steam = new Particles(g, 18, { kind:"soft", color:0xffffff });
  const splash = new Particles(g, 14, { kind:"dot", color:0xc89a6a });
  const ripples = new Ripples(g, 4);

  const parts = [
    { obj:kettle, offset:[.3,.38,0],  label:"الإبريق",       at:[.0,.32,0] },
    { obj:filter, offset:[0,.62,0],   label:"الفلتر الورقي", at:[.36,.9,0] },
    { obj:cone,   offset:[0,.3,0],    label:"القمع ٦٠°",     at:[-.42,.78,0] },
    { obj:server, offset:[0,-.04,0],  label:"السيرفر",       at:[-.29,.2,0] },
  ];
  let lastPhase = 0, steamAcc = 0, scene = null, st = 0;
  // المشهد يحدد: يصب؟ ينقّط؟ مستوى السيرفر، كمية البن، ماء أو قهوة
  const SCENES = {
    rinse: (u) => { const c = u % 9; return { pour:c < 5, drip:c > .6 && c < 7, level:.04 + .26 * clamp01((c - .6) / 6), bed:0, water:true }; },   // نبلّل الفلتر
    bloom: (u) => ({ pour:u > .5 && u < 3.5, drip:u > 2.5 && u < 9, level:.03 + .07 * clamp01((u - 2.5) / 6), bed:1 + .35 * easeInOut(clamp01((u - 1) / 4)), rest:u >= 3.5 }),   // صبّة ثم راحة
    drain: (u) => { const c = u % 13; return { pour:false, drip:c < 10, level:.5 + .35 * clamp01(c / 10), bed:1, away:true }; },                 // القهوة تنزل بدون صب
  };
  g.userData = { parts, tiltX:0,
    setScene(s, again) { if (s === scene && !again) return; scene = s; st = 0; },
    tick(t, dt, ex) {
      applyExplode(parts, ex); st += dt;
      const brewing = ex < .05, cycle = (t % 12) / 12;
      const S = SCENES[scene]?.(st) || { pour:cycle < .72, drip:true, level:.05 + cycle * .8, bed:1 };
      const level = server.userData.level;
      server.userData.setLevel(S.level); level.material = drip.material = S.water ? MAT.water : MAT.coffee;
      setBed(S.bed);
      kettle.visible = !S.away || !brewing;
      kettle.rotation.z += ((S.rest ? .08 : .42) - kettle.rotation.z) * Math.min(1, dt * 4);   // يرتاح الإبريق بعد الصب
      drip.visible = brewing && S.drip;
      stream.visible = brewing && S.pour;
      g.userData.pouring = stream.visible;                                     // للأصوات
      stream.scale.x = stream.scale.z = 1 + .22 * Math.sin(t * 24);
      const surf = server.userData.surfaceY(), top = .45, phase = (t * 1.5) % 1;
      drip.position.set(0, top - phase * phase * (top - surf), 0);           // تسارع مع الجاذبية
      if (drip.visible && phase < lastPhase) {                                      // القطرة وصلت
        g.userData.onDrip?.();
        ripples.spawn(new THREE.Vector3(0, surf + .003, 0), .22);
        for (let i = 0; i < 4; i++) splash.spawn(new THREE.Vector3(0, surf + .01, 0),
          new THREE.Vector3((Math.random() - .5) * .35, .35 + Math.random() * .25, (Math.random() - .5) * .35),
          { life:.45, size:.02, op:.9, gravity:2.2 });
      }
      lastPhase = phase;
      steamAcc += dt;
      if (hasSteam && brewing && steamAcc > .16) { steamAcc = 0;                           // بخار من فوق القمع ومن فوهة الإبريق
        const a = Math.random() * 6.28, r = Math.random() * .2;
        steam.spawn(new THREE.Vector3(Math.cos(a) * r, .95, Math.sin(a) * r), new THREE.Vector3((Math.random() - .5) * .05, .2 + Math.random() * .08, 0),
                    { life:2.4, size:.16, op:.32, grow:1.6 });
        if (kettle.visible && Math.random() < .35) steam.spawn(POUR.clone().add(new THREE.Vector3(.04, .02, 0)), new THREE.Vector3(.02, .15, 0), { life:1.6, size:.1, op:.25, grow:1.4 });
      }
      steam.update(dt); splash.update(dt); ripples.update(dt);
    } };
  return g;
}

// ---------- الميزان (الشاشة تعد) ----------
function roundedSlab(w, d, h, r, mat) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(s, { depth:h, bevelEnabled:true, bevelThickness:.012, bevelSize:.012, bevelSegments:3, curveSegments:8 });
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, mat);
}
export function makeScale() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  body.add(roundedSlab(.9, .74, .1, .07, MAT.black));
  // الأزرار
  [-.33, .33].forEach(x => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .012, 20), MAT.amber); b.rotation.x = Math.PI / 2; b.position.set(x, .055, .388); body.add(b); });
  // الشاشة
  const c = document.createElement("canvas"); c.width = 512; c.height = 128; const x = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const scrMat = new THREE.MeshBasicMaterial({ map:tex });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.52, .085), scrMat);
  screen.position.set(0, .055, .387); screen.rotation.x = -.12; body.add(screen);
  const back = screen.clone(); back.position.z = -.387; back.rotation.set(.12, Math.PI, 0); body.add(back);
  const glow = new Particles(body, 1, { kind:"soft", color:0xf0a53c, additive:true });

  // سطح الوزن المضلّع
  const pad = new THREE.Group(); g.add(pad);
  pad.add(roundedSlab(.66, .5, .03, .05, MAT.rubber)); pad.position.set(0, .1, .02);
  for (let i = 0; i < 11; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(.012, .012, .46), MAT.black); r.position.set(-.3 + i * .06, .042, 0); pad.add(r); }

  // سيرفر فوقه يمتلي
  const server = makeServer(); server.scale.setScalar(.6); server.position.set(0, .15, .02); g.add(server);
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(.006, .008, .5, 8, 1, true), MAT.coffee);
  pour.position.set(0, .15 + .45 * .6 + .25, .02); g.add(pour);

  const parts = [
    { obj:server, offset:[0,.42,0],  label:"السيرفر",    at:[-.32,.22,0] },
    { obj:pad,    offset:[0,.18,0],  label:"سطح الوزن",  at:[.33,.04,0] },
    { obj:body,   offset:[0,0,0],    label:"الشاشة",     at:[0,.02,.39] },
  ];
  let last = -1, done = false, scene = null, st = 0, rig = null;
  // القمع والإبريق فوق الميزان: ينضافون بس وقت خطوات التحضير
  const makeRig = () => {
    const d = makeDripper(), root = new THREE.Group(); root.scale.setScalar(.6); root.add(d.cone, d.filter);
    const kettle = makeKettle(), water = new THREE.Mesh(new THREE.CylinderGeometry(.009, .012, .44, 10, 1, true), MAT.water);
    root.add(kettle, water);
    return { ...d, root, kettle, water, grounds:new Particles(root, 24, { kind:"dot", color:0x5a3620 }), acc:0 };
  };
  const SCENES = {
    prep: (u) => ({ grams:0, sec:0, level:0, bed:0, drop:u }),                                                  // القطع تنزل فوق بعض
    dose: (u) => { const c = u % 10, f = clamp01(c / 3.5); return { grams:c < 5 ? 15 * f : 0, sec:0, level:0, bed:f, grounds:c < 3.3, beep:c >= 5 }; },   // ١٥ غرام ثم تصفير
    pour: (u) => { const f = clamp01((u % 14) / 10); return { grams:30 + 210 * f, sec:Math.floor(30 + 90 * f), level:.05 + .72 * f, bed:1.1, pouring:f < 1, full:f >= 1, beep:f >= 1 }; },   // من ٣٠ لين ٢٤٠
  };
  g.userData = { parts, tiltX:-.25,
    setScene(s, again) {
      if (s === scene && !again) return;
      scene = s; st = 0; done = false;
      if (s) g.add((rig ??= makeRig()).root); else if (rig) g.remove(rig.root);
    },
    tick(t, dt, ex) {
      applyExplode(parts, ex); st += dt;
      const S = SCENES[scene]?.(st);
      const cycle = (t % 12) / 12, grams = S ? S.grams : Math.min(240, cycle * 290), sec = S ? S.sec : Math.floor(cycle * 180);
      const level = server.userData.level;
      level.visible = !S || S.level > 0; server.userData.setLevel(S ? Math.max(.03, S.level) : .05 + (grams / 240) * .72);
      pour.visible = !S && ex < .05 && grams < 240;
      g.userData.pouring = !!S?.pouring && ex < .05;                                                               // للأصوات
      if (S) {
        const u = S.drop ?? 9;
        server.position.y += dropIn(u / .8, .5);
        rig.root.position.copy(server.position); rig.root.position.y += dropIn((u - .7) / .8, .5) + ex * .25;
        rig.cone.visible = u > .7; rig.filter.visible = u > 1.4; rig.filter.position.y = dropIn((u - 1.4) / .8, .6);
        rig.setBed(S.bed);
        // الماء يلف بحركة دائرية، والإبريق معه
        const a = st * 2.6, wx = Math.cos(a) * .09, wz = Math.sin(a) * .09, tip = rig.kettle.userData.tipLocal;
        rig.water.visible = g.userData.pouring; rig.water.position.set(wx, .92, wz);
        rig.kettle.visible = !!(S.pouring && ex < .05); rig.kettle.position.set(wx - tip.x, 1.14 - tip.y, wz);
        rig.acc += dt;
        if (S.grounds && ex < .05 && rig.acc > .05) { rig.acc = 0;
          rig.grounds.spawn(new THREE.Vector3((Math.random() - .5) * .12, 1.25, (Math.random() - .5) * .12), new THREE.Vector3(0, -.4, 0), { life:.5, size:.035, op:1, gravity:2.2 }); }
        rig.grounds.update(dt);
      }
      const full = S ? !!S.full : grams >= 240, beep = S ? !!S.beep : full;
      if (beep && !done) { g.userData.onFull?.(); glow.spawn(new THREE.Vector3(0, .06, .45), new THREE.Vector3(), { life:1.2, size:.5, op:.9, grow:.6 }); }
      done = beep; glow.update(dt);
      const key = Math.floor(grams * 10) + sec * 10000 + (full ? 1 : 0) * Math.floor(t * 3) * 1e7; if (key === last) return; last = key;
      x.fillStyle = "#0d0b0a"; x.fillRect(0, 0, 512, 128);
      const blink = full && Math.floor(t * 3) % 2 === 0;
      x.font = "600 76px 'Plex', monospace"; x.textBaseline = "middle"; x.textAlign = "left";
      x.fillStyle = full ? (blink ? "#f0a53c" : "#3fbf6f") : "#f6eee2"; x.fillText(`${grams.toFixed(1)}g`, 22, 66);
      x.fillStyle = "#f0a53c"; x.textAlign = "right";
      x.fillText(`${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`, 492, 66);
      tex.needsUpdate = true;
    } };
  g.position.y = .02;
  return g;
}

// ---------- أدوات التنظيف (الفرشاة تكنس وينزل منها تفل) ----------
export function makeBrush() {
  const wrap = new THREE.Group();
  const big = new THREE.Group(); wrap.add(big);
  const g = new THREE.Group(); big.add(g);
  g.add(lathe([[0,0],[.06,0],[.07,.03],[.07,.55],[.055,.6],[.05,.64],[0,.64]], MAT.black));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.068, .012, 10, 40), MAT.amber); ring.rotation.x = Math.PI / 2; ring.position.y = .5; g.add(ring);
  const n = 480, bristle = new THREE.CylinderGeometry(.0035, .0045, .3, 4); bristle.translate(0, .15, 0);
  const im = new THREE.InstancedMesh(bristle, MAT.rubber, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(Math.random()) * .05, a = Math.random() * Math.PI * 2;
    e.set((Math.random() - .5) * .25 + Math.sin(a) * r * 4, 0, (Math.random() - .5) * .25 - Math.cos(a) * r * 4); q.setFromEuler(e);
    m.compose(new THREE.Vector3(Math.cos(a) * r, .62, Math.sin(a) * r), q, new THREE.Vector3(1, .85 + Math.random() * .3, 1));
    im.setMatrixAt(i, m);
  }
  g.add(im);
  const tipMarker = new THREE.Object3D(); tipMarker.position.y = .95; g.add(tipMarker);
  big.position.x = .12;

  const small = new THREE.Group(); wrap.add(small);
  small.add(new THREE.Mesh(new THREE.BoxGeometry(.05, .55, .02), MAT.black));
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.006, .09, .006), MAT.rubber); b.position.set(-.02 + i * .01, .32, 0); small.add(b); }
  small.position.set(-.22, .3, .05); small.rotation.z = .25;

  // كومة تفل صغيرة تحت
  const pile = new THREE.Mesh(new THREE.SphereGeometry(.12, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.crema);
  pile.scale.set(1.3, .35, 1); pile.position.set(.32, 0, .05); wrap.add(pile);

  const grounds = new Particles(wrap, 40, { kind:"dot", color:0x5a3620 });
  const parts = [
    { obj:big,   offset:[.2,.14,0],  label:"فرشاة المطحنة", at:[0,.5,0] },
    { obj:small, offset:[-.22,.1,0], label:"فرشاة التنظيف", at:[0,.2,0] },
  ];
  const tmp = new THREE.Vector3(); let acc = 0;
  wrap.userData = { parts, tiltX:0,
    tick(t, dt, ex) {
      applyExplode(parts, ex);
      g.rotation.z = -.35 + Math.sin(t * 3.2) * .28 * (1 - ex);              // حركة كنس
      wrap.userData.sweep = Math.sin(t * 3.2) * (1 - ex);
      acc += dt;
      if (ex < .05 && acc > .05) { acc = 0;
        tipMarker.getWorldPosition(tmp); wrap.worldToLocal(tmp);
        grounds.spawn(tmp.add(new THREE.Vector3((Math.random() - .5) * .08, -.02, (Math.random() - .5) * .08)),
          new THREE.Vector3(Math.cos(t * 3.2) * .25 + (Math.random() - .5) * .1, .05, (Math.random() - .5) * .1),
          { life:1.1, size:.022 + Math.random() * .015, op:1, gravity:1.4 });
      }
      grounds.update(dt);
    } };
  return wrap;
}

// ---------- طاولة القهوة (لوح خشب + مفرش رمادي مثل صورتك) ----------
function woodTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#a8743f"; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {                                   // عروق الخشب
    const y = Math.random() * 256, w = 1 + Math.random() * 3;
    x.strokeStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 25},${20 + Math.random() * 15},${.15 + Math.random() * .3})`;
    x.lineWidth = w; x.beginPath(); x.moveTo(0, y);
    for (let k = 0; k <= 512; k += 32) x.lineTo(k, y + Math.sin(k * .02 + i) * 3);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function makeTable() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map:woodTexture(), roughness:.45, metalness:0 });
  const board = roundedSlab(1.3, .78, .055, .06, wood); g.add(board);
  const felt = new THREE.MeshStandardMaterial({ color:0x5f646b, roughness:1 });
  const mat = roundedSlab(1.06, .58, .006, .03, felt); mat.position.set(0, .067, .02); g.add(mat);
  // خياطة برتقالية على حافة المفرش
  const s = new THREE.Shape(); const w = .5, d = .26;
  s.moveTo(-w, -d); s.lineTo(w, -d); s.lineTo(w, d); s.lineTo(-w, d); s.lineTo(-w, -d);
  const pts = s.getPoints().map(p => new THREE.Vector3(p.x, .087, p.y + .02));
  const stitch = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
                                new THREE.LineDashedMaterial({ color:0xf0a53c, dashSize:.02, gapSize:.015 }));
  stitch.computeLineDistances(); g.add(stitch);
  g.userData.top = .085;                                          // ارتفاع سطح المفرش
  return g;
}
