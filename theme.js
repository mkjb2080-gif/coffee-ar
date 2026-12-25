// تبديل الثيم: ألوان جديدة للموقع كله، تنكشف بدائرة تكبر من الزر
// الحركة مأخوذة من Animated Theme Toggler (Magic UI، رخصة MIT)، ومكتوبة هنا بدون React
(() => {
  const btn = document.getElementById("theme-btn"); if (!btn) return;
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const DURATION = 650;
  // color: لون النقطة في الزر، bar: شريط المتصفح، model: ألوان قطع المجسم (الناقص ياخذ لونه الأصلي)، solid: القمع سيراميك مو شفاف
  const FLAVORS = [
    { id: "", name: "الأصلي", color: "#F0A53C", bar: "#1B120D" },
    { id: "coldbrew", name: "كولد برو", color: "#2F7488", bar: "#0C2630",
      model: { smoke: 0x9fc4cc, smokeRib: 0xd5eaec, steel: 0xb8683a, wood: 0xe89a5c, ring: 0xe89a5c } },
    { id: "farm", name: "المزرعة", color: "#3E8A5C", bar: "#162E21",
      model: { smoke: 0xf6f0dd, smokeRib: 0xe0d6b6, steel: 0xb5351f, black: 0x2a0d07, wood: 0xf6f0dd, ring: 0xf0694e }, solid: true },
    { id: "mocha", name: "موكا", color: "#C9707F", bar: "#341824",
      model: { smoke: 0xf0a893, smokeRib: 0xd98b76, steel: 0x7a3a4c, black: 0x1e0c14, wood: 0xf0a893, ring: 0xf0a893 }, solid: true },
    { id: "modern", name: "مودرن", color: "#FF5B1F", bar: "#C9C6BF",
      model: { steel: 0xff5b1f, wood: 0x17120f, ring: 0xff5b1f } },
  ];
  let busy = false, cur = Math.max(0, FLAVORS.findIndex((f) => f.id === (root.dataset.flavor || "")));

  const sync = () => {
    const f = FLAVORS[cur], next = FLAVORS[(cur + 1) % FLAVORS.length], t = `بدّل إلى ثيم: ${next.name}`;
    btn.setAttribute("aria-label", t); btn.title = t;
    btn.querySelector(".next").style.fill = next.color;        // النقطة بلون الثيم الجاي
    meta.content = f.bar; window.siteFlavor = f;
  };
  const applyTo = (n) => {
    root.classList.add("theme-swap");                          // الألوان تتبدّل دفعة وحدة، بدون ما كل عنصر يتأخر لحاله
    cur = n;
    const { id } = FLAVORS[cur];
    if (id) root.dataset.flavor = id; else delete root.dataset.flavor;
    sync();
    try { localStorage.setItem("site-flavor", id); } catch {}
    getComputedStyle(root).color;
    dispatchEvent(new CustomEvent("flavor-change", { detail: window.siteFlavor }));
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-swap")));
  };

  // n: رقم الثيم، from: العنصر اللي تكبر منه الدائرة
  const switchTo = (n, from) => {
    if (busy || n === cur) return;
    const apply = () => applyTo(n);
    const w = innerWidth, h = innerHeight;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !document.startViewTransition || !w || !h) return apply();

    // النسب المئوية بدل البكسل: كروم يغلط مكان الدائرة على الشاشات المكبّرة (مثل ويندوز ١٥٠٪)
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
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
    }).catch(() => {});                                        // المتصفح ألغى الحركة: الثيم يتبدّل عادي
    vt.finished.catch(() => {}).finally(() => {
      busy = false; anim?.cancel(); delete root.dataset.themeVt;
      root.style.removeProperty("--theme-vt-duration"); root.style.removeProperty("--theme-vt-from");
    });
  };
  btn.addEventListener("click", () => switchTo((cur + 1) % FLAVORS.length, btn));
  window.siteThemes = { list: FLAVORS, switchTo, current: () => cur };
  sync();
})();
