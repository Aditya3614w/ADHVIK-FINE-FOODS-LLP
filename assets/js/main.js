/* Adhvik Fine Foods LLP — progressive enhancements. Every page still works without JS. */

/* ------------------------------------------------------------------
   ENQUIRY SETTINGS
   sheetEndpoint: the Google Apps Script web-app URL (see README →
   "Enquiries to Google Sheet + email"). When set, every enquiry is
   saved to your Google Sheet and emailed to you automatically.
   email / whatsapp: shown to visitors as a fallback if sending fails.
   ------------------------------------------------------------------ */
const CONTACT = {
  sheetEndpoint: "https://script.google.com/macros/s/AKfycbxY__-P4v4qwjctI3SC5FOTn31OQJ5gjf5gaVaL6ZoORmLelzNHP5dx-o5loaKc4MMqSw/exec",
  email: "manasvin@naturin.co.in",
  whatsapp: ""       // digits only, with country code, e.g. "919876543210"
};

document.documentElement.classList.remove("no-js");

/* ---------- Addresses without .html ---------- */
if (location.protocol === "file:") {
  // Opened from a folder on a computer: files need their full name there.
  document.querySelectorAll("a[href]").forEach(a => {
    const m = a.getAttribute("href").match(/^(\.\/|[a-z]+)([#?].*)?$/);
    if (m) a.setAttribute("href", (m[1] === "./" ? "index" : m[1]) + ".html" + (m[2] || ""));
  });
} else if (/\.html$/.test(location.pathname)) {
  history.replaceState(history.state, "", location.pathname.replace(/(index)?\.html$/, "") + location.search + location.hash);
}

/* ---------- Text and blocks edited separately for desktop and phone ---------- */
const onPhone = window.matchMedia("(max-width: 767.98px)").matches;
const isOff = el => getComputedStyle(el).display === "none";
const ownText = el => ((el && (el.querySelector(onPhone ? ".only-p" : ".only-d") || el))?.textContent || "").trim();
document.querySelectorAll('a[href^="mailto:"] .only-p, a[href^="tel:"] .only-p').forEach(s => {
  if (!onPhone) return;
  const a = s.closest("a"), v = s.textContent.trim();
  a.href = a.protocol === "tel:" ? "tel:" + v.replace(/[^\d+]/g, "") : "mailto:" + v;
});

/* ---------- Mobile navigation ---------- */
(() => {
  const toggle = document.querySelector(".nav-toggle");
  if (!toggle) return;
  const close = () => { document.body.classList.remove("nav-open"); toggle.setAttribute("aria-expanded", "false"); };
  toggle.addEventListener("click", () => {
    const open = document.body.classList.toggle("nav-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll(".nav a").forEach(a => a.addEventListener("click", close));
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  window.addEventListener("resize", () => { if (window.innerWidth > 960) close(); });
})();

/* ---------- Header shadow on scroll ---------- */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
})();

/* ---------- Reveal on scroll ---------- */
(() => {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) { items.forEach(el => el.classList.add("is-visible")); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
  items.forEach(el => io.observe(el));
})();

/* ---------- Current year ---------- */
document.querySelectorAll("[data-year]").forEach(el => { el.textContent = new Date().getFullYear(); });

/* ---------- Carousels (home banner and featured products) ---------- */
document.querySelectorAll(".car").forEach(car => {
  const track = car.querySelector(".car-track");
  const pause = car.querySelector(".car-pause");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const allDots = [...car.querySelectorAll(".car-dot")];
  // Slides hidden in the admin panel lose their dot too.
  [...track.children].forEach((s, i) => { if (isOff(s)) { s.remove(); allDots[i]?.remove(); } });
  const slides = [...track.children], dots = [...car.querySelectorAll(".car-dot")];
  if (slides.length < 2) { car.classList.add("is-single"); return; }
  const n = slides.length, wrap = d => ((d + n / 2) % n + n) % n - n / 2;
  let pos = 0, target = 0, frame = 0, timer, hold = false, onScreen = false;

  // Endless loop: each slide is placed at its nearest position to the one on view, so the first follows the last.
  const draw = () => {
    const w = track.clientWidth;
    slides.forEach((s, i) => { s.style.transform = `translate3d(${Math.round((wrap(i - pos) - i) * w * 100) / 100}px,0,0)`; });
  };
  const mark = () => {
    const now = ((Math.round(target) % n) + n) % n;
    dots.forEach((d, i) => { if (i === now) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    slides.forEach((s, i) => { s.inert = i !== now; });
  };
  const glide = (to, ms = 700) => {
    cancelAnimationFrame(frame);
    target = to; mark();
    const from = pos, done = () => { pos = target = wrap(target); draw(); };
    if (reduced || document.hidden) { done(); return; }
    let start;
    const step = t => {
      start ??= t;
      const k = Math.min(1, (t - start) / ms);
      pos = from + (to - from) * (1 - (1 - k) ** 4); // quick start, soft landing
      draw();
      if (k < 1) frame = requestAnimationFrame(step); else done();
    };
    frame = requestAnimationFrame(step);
  };
  const play = on => {
    clearInterval(timer);
    if (on) timer = setInterval(() => { if (!hold && onScreen && !document.hidden && !document.body.classList.contains("modal-open")) glide(target + 1, 900); }, 6000);
    pause.classList.toggle("is-paused", !on);
    pause.setAttribute("aria-label", on ? "Pause slide show" : "Play slide show");
  };

  car.classList.add("is-live");
  car.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => { play(false); glide(target + Number(b.dataset.step)); }));
  dots.forEach((d, i) => {
    d.setAttribute("aria-label", `Go to slide ${i + 1} of ${n}`);
    d.addEventListener("click", () => { play(false); glide(target + wrap(i - target)); });
  });
  pause.addEventListener("click", () => play(pause.classList.contains("is-paused")));

  // Swipe: the slide follows the finger, then settles on the nearest one.
  let drag = null, swiped = false;
  track.addEventListener("pointerdown", e => { swiped = false; if (e.pointerType !== "mouse" && e.isPrimary) drag = { x: e.clientX, y: e.clientY, from: pos, t: e.timeStamp, on: false }; });
  track.addEventListener("pointermove", e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.on = true; drag.from = pos; drag.x = e.clientX; cancelAnimationFrame(frame); play(false); track.setPointerCapture(e.pointerId);
      return;
    }
    pos = drag.from - dx / track.clientWidth; draw();
  });
  const drop = e => {
    if (drag?.on) {
      swiped = true;
      const moved = pos - drag.from, speed = Math.abs(moved) * track.clientWidth / Math.max(1, e.timeStamp - drag.t);
      const base = Math.round(drag.from);
      glide(Math.abs(moved) > 0.25 || (speed > 0.35 && Math.abs(moved) > 0.04) ? base + Math.sign(moved) : base, 450);
    }
    drag = null;
  };
  track.addEventListener("pointerup", drop);
  track.addEventListener("pointercancel", drop);
  track.addEventListener("click", e => { if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; } }, true);

  // Sideways trackpad swipe: one slide per swipe.
  let wheelIdle, wheelUsed = false, wheelSum = 0;
  track.addEventListener("wheel", e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    clearTimeout(wheelIdle); wheelIdle = setTimeout(() => { wheelUsed = false; wheelSum = 0; }, 160);
    wheelSum += e.deltaX;
    if (!wheelUsed && Math.abs(wheelSum) > 30) { wheelUsed = true; play(false); glide(target + Math.sign(wheelSum)); }
  }, { passive: false });

  car.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hold = true; });
  car.addEventListener("pointerleave", () => { hold = false; });
  car.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) hold = true; });
  car.addEventListener("focusout", () => { hold = false; });
  track.addEventListener("scroll", () => { track.scrollLeft = 0; });
  window.addEventListener("resize", draw);
  if ("IntersectionObserver" in window) new IntersectionObserver(e => {
    onScreen = e[0].isIntersecting;
    if (onScreen) slides.forEach(s => s.querySelectorAll("img").forEach(i => { i.loading = "eager"; i.decode?.().catch(() => {}); })); // ready before they slide in
  }, { threshold: 0.4 }).observe(track);
  track.scrollLeft = 0;
  draw(); mark(); play(!reduced);
});

/* ---------- Product catalogue filter (products page) ---------- */
(() => {
  const chips = document.querySelectorAll(".chip[data-filter]");
  const blocks = document.querySelectorAll(".product-block[data-group]");
  if (!chips.length) return;
  chips.forEach(chip => chip.addEventListener("click", () => {
    const group = chip.dataset.filter;
    chips.forEach(c => c.setAttribute("aria-pressed", String(c === chip)));
    blocks.forEach(b => { b.hidden = group !== "all" && b.dataset.group !== group; });
    const top = document.querySelector("#catalogue");
    if (top && window.scrollY > top.offsetTop) top.scrollIntoView({ behavior: "smooth" });
  }));
})();

/* ---------- Price list: category tabs + search (home page) ---------- */
(() => {
  const table = document.querySelector(".price-table");
  if (!table) return;
  const tabs = document.querySelectorAll("[data-ptab]");
  const search = document.querySelector("#price-search");
  const empty = document.querySelector(".price-empty");
  let cat = "all";

  // Names and prices can be edited in the admin panel, so read them from the page.
  const rows = [...table.querySelectorAll("tbody tr[data-name]")].filter(row => !isOff(row));
  rows.forEach(row => {
    row.dataset.name = ownText(row.querySelector(".c-name")).toLowerCase();
    const num = sel => parseFloat(ownText(row.querySelector(sel)).replace(/[^\d.]/g, ""));
    const price = num(".c-price"), mrp = num(".c-mrp s"), off = row.querySelector(".off");
    if (off) off.textContent = mrp > price ? `${Math.round((1 - price / mrp) * 100)}% off` : "";
  });

  const apply = () => {
    const q = (search?.value || "").trim().toLowerCase();
    let shown = 0;
    const visibleCats = new Set();
    rows.forEach(row => {
      const ok = (cat === "all" || row.dataset.pcat === cat) && (!q || row.dataset.name.includes(q));
      row.hidden = !ok;
      if (ok) { shown++; visibleCats.add(row.dataset.pcat); }
    });
    table.querySelectorAll("tbody tr.price-cat").forEach(row => { row.hidden = !visibleCats.has(row.dataset.pcat); });
    if (empty) empty.hidden = shown > 0;
  };

  tabs.forEach(tab => tab.addEventListener("click", () => {
    cat = tab.dataset.ptab;
    tabs.forEach(t => t.setAttribute("aria-pressed", String(t === tab)));
    apply();
  }));
  search?.addEventListener("input", apply);
  apply();
})();

/* ---------- Enquiry modal ---------- */
const modal = document.querySelector("#enquiry-modal");

function openEnquiry(product, category, trigger) {
  if (!modal || typeof modal.showModal !== "function") return false;
  const form = modal.querySelector("form");
  const status = form.querySelector(".form-status");
  status.className = "form-status";
  status.textContent = "";
  form.hidden = false;
  modal.querySelector(".modal__done")?.remove();
  const interest = form.querySelector("[name=interest]");
  if (interest) interest.value = product || "";
  form.querySelector("[name=category]").value = category || "";
  form.querySelector("[name=trigger]").value = trigger || "Pop-up form";
  modal.showModal();
  document.body.classList.add("modal-open");
  setTimeout(() => form.querySelector("[name=name]")?.focus(), 50);
  return true;
}

(() => {
  if (!modal) return;
  document.addEventListener("click", e => {
    const trigger = e.target.closest("[data-enquire]");
    if (!trigger) return;
    // On the contact page, general "contact" buttons scroll to the page's own form.
    const pageForm = document.querySelector("#enquiry-form");
    if (pageForm && trigger.dataset.enquire === "") {
      e.preventDefault();
      pageForm.scrollIntoView({ behavior: "smooth", block: "center" });
      pageForm.querySelector("[name=name]")?.focus({ preventScroll: true });
      return;
    }
    // Use the product name shown on the page, in case it was edited in the admin panel.
    const shown = trigger.closest("tr")?.querySelector(".c-name") || trigger.closest(".product-list li")?.querySelector("span");
    if (shown) trigger.dataset.enquire = (trigger.closest("#honey") ? "Honey " : "") + ownText(shown).replace("— ", "");
    if (openEnquiry(trigger.dataset.enquire, trigger.dataset.category, trigger.dataset.trigger)) e.preventDefault();
  });
  modal.addEventListener("close", () => document.body.classList.remove("modal-open"));
  modal.querySelectorAll("[data-close]").forEach(b => b.addEventListener("click", () => modal.close()));
  modal.addEventListener("click", e => { if (e.target === modal) modal.close(); }); // backdrop
})();

/* ---------- Contact page: prefill from ?interest= ---------- */
(() => {
  const form = document.querySelector("#enquiry-form");
  if (!form) return;
  const params = new URLSearchParams(window.location.search);
  const interest = params.get("interest");
  if (interest) {
    form.querySelector("[name=interest]").value = interest;
    form.querySelector("[name=trigger]").value = "Contact page form (from product link)";
  }
})();

/* ---------- Enquiry submit (modal + contact page) ---------- */
function enquiryText(data) {
  return [
    "New enquiry — Adhvik Fine Foods LLP",
    "",
    `Name: ${data.name}`,
    `Company: ${data.company || "-"}`,
    `Email: ${data.email}`,
    `Phone / WhatsApp: ${data.phone}`,
    `Country / city: ${data.country}`,
    `Product enquired: ${data.interest || "-"}`,
    `Category: ${data.category || "-"}`,
    `Triggered from: ${data.trigger || "-"}`,
    `Quantity: ${data.quantity || "-"}`,
    "",
    "Message:",
    data.message || "-"
  ].join("\n");
}

function showFallback(status, body) {
  status.innerHTML = "";
  status.className = "form-status is-visible";
  const strong = document.createElement("strong");
  strong.textContent = "Almost done — please send us your enquiry:";
  status.append(strong);
  const actions = document.createElement("div");
  actions.className = "fallback-actions";
  if (CONTACT.email) {
    const a = document.createElement("a");
    a.className = "btn btn--navy btn--sm";
    a.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent("Enquiry — Adhvik Fine Foods")}&body=${encodeURIComponent(body)}`;
    a.textContent = `Email ${CONTACT.email}`;
    actions.append(a);
  }
  if (CONTACT.whatsapp) {
    const a = document.createElement("a");
    a.className = "btn btn--navy btn--sm";
    a.href = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(body)}`;
    a.target = "_blank"; a.rel = "noopener";
    a.textContent = "Send on WhatsApp";
    actions.append(a);
  }
  const pre = document.createElement("pre");
  pre.textContent = body;
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "btn btn--ghost btn--sm";
  copy.textContent = "Copy enquiry";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(body); copy.textContent = "Copied ✓"; }
    catch { copy.textContent = "Select the text above to copy"; }
  });
  actions.append(copy);
  status.append(pre, actions);
}

function showSuccess(form, data) {
  const first = data.name.split(" ")[0];
  if (form.closest(".modal")) {
    form.hidden = true;
    const done = document.createElement("div");
    done.className = "modal__done";
    done.innerHTML = `<div class="modal__done-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h3></h3><p>Your enquiry has been sent. Our team will get back to you shortly.</p><button type="button" class="btn btn--navy">Close</button>`;
    done.querySelector("h3").textContent = `Thank you, ${first}!`;
    done.querySelector("button").addEventListener("click", () => form.closest("dialog").close());
    form.after(done);
  } else {
    const status = form.querySelector(".form-status");
    status.className = "form-status form-status--ok is-visible";
    status.textContent = `Thank you, ${first}! Your enquiry has been sent — our team will get back to you shortly.`;
  }
  const keepTrigger = form.querySelector("[name=trigger]").value;
  form.reset();
  form.querySelector("[name=trigger]").value = keepTrigger;
}

document.querySelectorAll(".enquiry-form").forEach(form => {
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const status = form.querySelector(".form-status");
    if (!form.checkValidity()) {
      form.reportValidity();
      form.querySelector(":invalid")?.focus();
      return;
    }
    const fd = new FormData(form);
    if (fd.get("website")) return; // spam trap
    const data = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v).trim()]));
    // If the visitor typed a product themselves, keep the trigger but note it.
    if (!data.trigger) data.trigger = form.dataset.source || "Website";
    data.page = window.location.pathname.split("/").pop().replace(".html", "") || "home";
    const body = enquiryText(data);

    if (!CONTACT.sheetEndpoint) { showFallback(status, body); return; }

    const btn = form.querySelector("[type=submit]");
    const label = btn.querySelector(".btn-label");
    btn.disabled = true;
    label.textContent = "Sending…";
    try {
      // Apps Script web apps don't send CORS headers, so the response is opaque (no-cors).
      await fetch(CONTACT.sheetEndpoint, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: new URLSearchParams(data).toString()
      });
      showSuccess(form, data);
    } catch (err) {
      showFallback(status, body);
    } finally {
      btn.disabled = false;
      label.textContent = "Send enquiry";
    }
  });
});
