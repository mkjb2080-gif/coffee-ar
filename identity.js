// الهوية البصرية: كوب القهوة (طبقات الألوان) + لوحة اللون + تجربة الخط
(() => {
  const COLORS = [
    { name:"الكريمي", role:"الحليب", hex:"#F6EEE2", fg:"#2A1B12", desc:"لون الحليب والورق. للنصوص والبطاقات، هادي ومريح للعين." },
    { name:"الكهرماني", role:"الكريما", hex:"#F0A53C", fg:"#1B120D", desc:"لون كريما القهوة والإضاءة الدافئة. للأزرار والدوائر المضيئة، وكل شي لازم تنتبه له." },
    { name:"البني الداكن", role:"الحبر", hex:"#2A1B12", fg:"#F6EEE2", desc:"للنص فوق الخلفيات الفاتحة. أدفأ من الأسود، فيبقى الكلام من نفس عائلة القهوة." },
    { name:"البني المحمّص", role:"حبّة القهوة", hex:"#1B120D", fg:"#F6EEE2", desc:"لون حبّة القهوة بعد التحميص. هو أساس الخلفية، ويخلي باقي الألوان تبرز فوقه." },
    { name:"الأخضر", role:"تمّت", hex:"#3FBF6F", fg:"#1B120D", desc:"يطلع لما تخلّص أداة أو خطوة (✓)، عشان تعرف وين وصلت في الجولة." },
  ];
  const STATIC = /[?&]static\b/.test(location.search);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const panel = $(".swatch-panel"); if (!panel) return;
  const fills = $(".fills", panel), pick = $$(".cup .layer, .drop");
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
  $(".sp-dots").innerHTML = COLORS.map(() => "<i></i>").join("");
  let cur = -1;

  function select(k, fromEl) {
    if (k === cur) return; cur = k;
    const c = COLORS[k];
    pick.forEach((b) => b.setAttribute("aria-selected", +b.dataset.k === k));
    // اللون ينسكب في اللوحة: دائرة تكبر من جهة الكوب
    const f = document.createElement("i"); f.style.background = c.hex; fills.appendChild(f);
    const r = panel.getBoundingClientRect(), wide = innerWidth > 860;
    let ox = wide ? r.width : r.width / 2, oy = wide ? r.height / 2 : 0;
    if (fromEl) { const b = fromEl.getBoundingClientRect(); if (wide) oy = Math.min(Math.max(b.top + b.height / 2 - r.top, 0), r.height); }
    if (!reduce && !STATIC && f.animate) {
      f.animate([{ clipPath:`circle(0px at ${ox}px ${oy}px)` }, { clipPath:`circle(${Math.hypot(r.width, r.height) * 1.05}px at ${ox}px ${oy}px)` }],
        { duration:750, easing:"cubic-bezier(.16,1,.3,1)" }).onfinish = () => { while (fills.children.length > 1) fills.firstChild.remove(); };
    } else { while (fills.children.length > 1) fills.firstChild.remove(); }
    panel.style.setProperty("--fg", c.fg);
    const txt = $(".sp-in", panel);
    const write = () => {
      $(".sp-name").textContent = c.name; $(".sp-role").textContent = c.role; $(".sp-desc").textContent = c.desc;
      $(".sp-hex").textContent = c.hex; $(".sp-rgb").textContent = rgb(c.hex); $(".sp-copy small").textContent = "اضغط للنسخ";
      $$(".sp-dots i").forEach((d, j) => d.classList.toggle("on", j === k));
    };
    if (!reduce && !STATIC && txt.animate && $(".sp-name").textContent) {
      txt.animate([{ opacity:1, transform:"none" }, { opacity:0, transform:"translateY(8px)" }], { duration:160, easing:"ease-in" }).onfinish = () => {
        write(); txt.animate([{ opacity:0, transform:"translateY(-8px)", filter:"blur(4px)" }, { opacity:1, transform:"none", filter:"blur(0)" }], { duration:420, easing:"cubic-bezier(.16,1,.3,1)" });
      };
    } else write();
  }

  let auto = null, touched = false;
  const stopAuto = () => { clearInterval(auto); auto = null; };
  pick.forEach((b) => {
    b.addEventListener("click", () => { touched = true; stopAuto(); select(+b.dataset.k, b); });
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { touched = true; stopAuto(); select(+b.dataset.k, b); } });
  });
  $(".sp-copy").addEventListener("click", async () => {
    const c = COLORS[cur]; try { await navigator.clipboard.writeText(c.hex); } catch {}
    $(".sp-copy small").textContent = "✓ انتسخ الكود";
    if (!reduce && panel.animate) $(".sp-copy").animate([{ transform:"scale(.94)" }, { transform:"scale(1)" }], { duration:350, easing:"cubic-bezier(.34,1.56,.64,1)" });
  });
  select(0);   // نبدأ بالكريمي، أول طبقة فوق في الكوب، وبعده الكهرماني

  // لو الزائر ما لمس شي، الألوان تتبدّل لحالها وهو يشوف القسم
  if (!STATIC && !reduce && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !touched && !auto) {
        let k = cur; auto = setInterval(() => { k = (k + 1) % COLORS.length; select(k, pick.find((b) => +b.dataset.k === k)); }, 2600);
      } else if (!e.isIntersecting) stopAuto();
    }, { threshold:.45 }).observe($(".ident"));
  }

  // ---------- الخط ----------
  const spec = $(".specimen");
  const wBtns = $$(".weights button");
  let wAuto = null, wTouched = false;
  const stopWeights = () => { clearInterval(wAuto); wAuto = null; };
  const setWeight = (b) => {
    wBtns.forEach((x) => x.setAttribute("aria-pressed", x === b));
    const go = () => { spec.style.fontWeight = b.dataset.w; };
    if (reduce || !spec.animate) return go();
    spec.animate([{ opacity:1, filter:"blur(0)" }, { opacity:.2, filter:"blur(6px)" }], { duration:140 }).onfinish = () => {
      go(); spec.animate([{ opacity:.2, filter:"blur(6px)", transform:"scale(.98)" }, { opacity:1, filter:"blur(0)", transform:"none" }], { duration:380, easing:"cubic-bezier(.16,1,.3,1)" });
    };
  };
  wBtns.forEach((b) => b.addEventListener("click", () => { wTouched = true; stopWeights(); setWeight(b); }));
  spec.addEventListener("focus", () => { wTouched = true; stopWeights(); });      // بدأ يكتب: نوقف التبديل
  // مثل الألوان: السماكة تتبدّل لحالها من الخفيف للعريض لين يلمسها الزائر
  if (!STATIC && !reduce && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !wTouched && !wAuto) {
        wAuto = setInterval(() => { const k = wBtns.findIndex((b) => b.getAttribute("aria-pressed") === "true"); setWeight(wBtns[(k + 1) % wBtns.length]); }, 2200);
      } else if (!e.isIntersecting) stopWeights();
    }, { threshold:.6 }).observe(spec);
  }
  spec.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); spec.blur(); } });
  spec.addEventListener("blur", () => { if (!spec.textContent.trim()) spec.textContent = "اكتشف قهوتك"; });
  const abc = $(".abc"); abc.innerHTML = abc.textContent.trim().split(/\s+/).map((l) => `<span>${l}</span>`).join("");
})();
