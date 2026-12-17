/* Adhvik Fine Foods LLP — small progressive enhancements. The site works without JS. */

/* ------------------------------------------------------------------
   CONTACT SETTINGS — fill these in once and the enquiry form will
   open the visitor's email app / WhatsApp with the enquiry pre-filled.
   Leave blank and the form will show the enquiry text to copy instead.
   ------------------------------------------------------------------ */
const CONTACT = {
  email: "",      // e.g. "sales@yourdomain.com"
  whatsapp: ""    // international format, digits only, e.g. "919876543210"
};

document.documentElement.classList.remove("no-js");

/* Mobile navigation */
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

/* Header shadow on scroll */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
})();

/* Reveal on scroll */
(() => {
  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) { items.forEach(el => el.classList.add("is-visible")); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add("is-visible"); io.unobserve(entry.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  items.forEach(el => io.observe(el));
})();

/* Current year */
document.querySelectorAll("[data-year]").forEach(el => { el.textContent = new Date().getFullYear(); });

/* Product catalogue filter */
(() => {
  const chips = document.querySelectorAll(".chip[data-filter]");
  const blocks = document.querySelectorAll(".product-block[data-group]");
  if (!chips.length) return;
  const apply = group => {
    chips.forEach(c => c.setAttribute("aria-pressed", String(c.dataset.filter === group)));
    blocks.forEach(b => { b.hidden = group !== "all" && b.dataset.group !== group; });
  };
  chips.forEach(chip => chip.addEventListener("click", () => {
    apply(chip.dataset.filter);
    const top = document.querySelector("#catalogue");
    if (top && window.scrollY > top.offsetTop) top.scrollIntoView({ behavior: "smooth" });
  }));
})();

/* Enquiry form */
(() => {
  const form = document.querySelector("#enquiry-form");
  if (!form) return;

  // Pre-select an interest from ?interest=... (links from product pages)
  const params = new URLSearchParams(window.location.search);
  const interest = params.get("interest");
  const select = form.querySelector("#interest");
  if (interest && select) {
    const match = [...select.options].find(o => o.value === interest);
    if (match) select.value = interest;
  }

  const status = form.querySelector(".form-status");

  form.addEventListener("submit", e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const services = data.getAll("service");
    const interestLabel = select ? select.options[select.selectedIndex].text : data.get("interest");
    const lines = [
      "New enquiry — Adhvik Fine Foods LLP",
      "",
      `Name: ${data.get("name")}`,
      `Company: ${data.get("company") || "-"}`,
      `Country: ${data.get("country")}`,
      `Email: ${data.get("email")}`,
      `Phone / WhatsApp: ${data.get("phone") || "-"}`,
      `Interested in: ${interestLabel}`,
      `Services: ${services.length ? services.join(", ") : "-"}`,
      "",
      "Message:",
      data.get("message") || "-"
    ];
    const body = lines.join("\n");
    const subject = `Enquiry: ${interestLabel} — ${data.get("company") || data.get("name")}`;

    if (CONTACT.email) {
      window.location.href = `mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      status.innerHTML = "<strong>Your email app should now open with the enquiry ready to send.</strong> If it doesn't, please email us at <a href=\"mailto:" + CONTACT.email + "\">" + CONTACT.email + "</a>.";
      status.classList.add("is-visible");
      return;
    }
    if (CONTACT.whatsapp) {
      window.open(`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(body)}`, "_blank", "noopener");
      status.innerHTML = "<strong>WhatsApp should open with your enquiry ready to send.</strong>";
      status.classList.add("is-visible");
      return;
    }
    status.innerHTML = "";
    const strong = document.createElement("strong");
    strong.textContent = "Thank you! Here is your enquiry. Copy it and share it with our team:";
    const pre = document.createElement("pre");
    pre.textContent = body;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn--navy btn--sm";
    btn.textContent = "Copy enquiry";
    btn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(body); btn.textContent = "Copied ✓"; }
      catch { btn.textContent = "Select the text above to copy"; }
    });
    status.append(strong, pre, btn);
    status.classList.add("is-visible");
  });
})();
