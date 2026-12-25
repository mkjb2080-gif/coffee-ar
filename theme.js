// تبديل النكهة: ألوان وأشكال جديدة للموقع كله، تنكشف بدائرة تكبر من الزر
// الحركة مأخوذة من Animated Theme Toggler (Magic UI، رخصة MIT)، ومكتوبة هنا بدون React
(() => {
  const btn = document.getElementById("theme-btn"); if (!btn) return;
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const DURATION = 650;
  // color: لون النقطة في الزر، bar: شريط المتصفح، model: ألوان قطع المجسم (الناقص ياخذ لونه الأصلي)
  const FLAVORS = [
    { id: "", name: "القهوة", color: "#F0A53C", bar: "#1B120D" },
    { id: "pistachio", name: "الفستق", color: "#A9D06A", bar: "#D0E4A6",
      model: { smoke: 0xff6f91, smokeRib: 0xe0486e, steel: 0x1f6b45, black: 0x143322, wood: 0xff7d9b, ring: 0xff5c80 } },
    { id: "berry", name: "التوت", color: "#E0204F", bar: "#BE103C",
      model: { smoke: 0xfff3e8, smokeRib: 0xf2dccb, steel: 0xbe103c, black: 0x4a0419, wood: 0xffd447, coffee: 0x7a0a2a, ring: 0x9a0a2f } },
  ];
  let busy = false, cur = Math.max(0, FLAVORS.findIndex((f) => f.id === (root.dataset.flavor || "")));

  const sync = () => {
    const f = FLAVORS[cur], next = FLAVORS[(cur + 1) % FLAVORS.length], t = `بدّل إلى نكهة ${next.name}`;
    btn.setAttribute("aria-label", t); btn.title = t;
    btn.querySelector(".next").style.fill = next.color;        // النقطة بلون النكهة الجاية
    meta.content = f.bar; window.siteFlavor = f;
  };
  const apply = () => {
    root.classList.add("theme-swap");                          // الألوان تتبدّل دفعة وحدة، بدون ما كل عنصر يتأخر لحاله
    cur = (cur + 1) % FLAVORS.length;
    const { id } = FLAVORS[cur];
    if (id) root.dataset.flavor = id; else delete root.dataset.flavor;
    sync();
    try { localStorage.setItem("site-flavor", id); } catch {}
    getComputedStyle(root).color;
    dispatchEvent(new CustomEvent("flavor-change", { detail: window.siteFlavor }));
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-swap")));
  };

  btn.addEventListener("click", () => {
    if (busy) return;
    const w = innerWidth, h = innerHeight;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !document.startViewTransition || !w || !h) return apply();

    // النسب المئوية بدل البكسل: كروم يغلط مكان الدائرة على الشاشات المكبّرة (مثل ويندوز ١٥٠٪)
    const r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const at = `${x / w * 100}% ${y / h * 100}%`;
    const radius = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) / (Math.hypot(w, h) / Math.SQRT2) * 100;
    const clipPath = [`circle(0% at ${at})`, `circle(${radius}% at ${at})`];

    busy = true;
    root.dataset.themeVt = "active";
    root.style.setProperty("--theme-vt-duration", DURATION + "ms");
    root.style.setProperty("--theme-vt-from", clipPath[0]);
    let anim = null;
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => {
      anim = root.animate({ clipPath }, { duration: DURATION, easing: "ease-in-out", fill: "forwards", pseudoElement: "::view-transition-new(root)" });
    }).catch(() => {});                                        // المتصفح ألغى الحركة: النكهة تتبدّل عادي
    vt.finished.catch(() => {}).finally(() => {
      busy = false; anim?.cancel(); delete root.dataset.themeVt;
      root.style.removeProperty("--theme-vt-duration"); root.style.removeProperty("--theme-vt-from");
    });
  });
  sync();
})();
