// تبديل الثيم: اللون الجديد ينكشف بدائرة تكبر من الزر
// مأخوذ من Animated Theme Toggler (Magic UI، رخصة MIT)، ومكتوب هنا بدون React
(() => {
  const btn = document.getElementById("theme-btn"); if (!btn) return;
  const root = document.documentElement, meta = document.querySelector('meta[name="theme-color"]');
  const DURATION = 650;
  let busy = false;

  const label = () => {
    const t = root.classList.contains("dark") ? "الثيم الفاتح" : "الثيم الداكن";
    btn.setAttribute("aria-label", t); btn.title = t;
  };
  const apply = () => {
    root.classList.add("theme-swap");                          // الألوان تتبدّل دفعة وحدة، بدون ما كل عنصر يتأخر لحاله
    const dark = root.classList.toggle("dark");
    meta.content = dark ? "#1B120D" : "#F6EEE2";
    label();
    try { localStorage.setItem("site-theme", dark ? "dark" : "light"); } catch {}
    getComputedStyle(root).color;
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
    }).catch(() => {});                                        // المتصفح ألغى الحركة: الثيم يتبدّل عادي
    vt.finished.catch(() => {}).finally(() => {
      busy = false; anim?.cancel(); delete root.dataset.themeVt;
      root.style.removeProperty("--theme-vt-duration"); root.style.removeProperty("--theme-vt-from");
    });
  });
  label();
})();
