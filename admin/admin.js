/* Admin panel. Edits are held in memory until Publish, which commits them to GitHub with the owner's access key.
   The key is only ever sent to api.github.com. */
"use strict";
const REPO = "Aditya3614w/ADHVIK-FINE-FOODS-LLP", BRANCH = "main";
const API = `https://api.github.com/repos/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${REPO}/${BRANCH}/`;
const PAGES = ["index", "about", "products", "offerings", "contact", "404"];
const SITE = new URL("../", location.href).href;
const KEY = "adhvik-admin-key";
const THEME = [
  ["bg", "Page background"], ["bg-alt", "Second background"], ["header-bg", "Top menu background"], ["banner-bg", "Home banner background"],
  ["navy", "Dark panels"], ["navy-deep", "Footer background"], ["heading", "Headings"], ["muted", "Paragraph text"], ["ink", "Other text"],
  ["saffron-deep", "Small titles and highlights"], ["banner-accent", "Home banner highlight"], ["footer-text", "Footer text"],
  ["button", "Button background"], ["button-text", "Button text"]
];
const PAIRS = { heading: "bg", muted: "bg", ink: "bg", "saffron-deep": "bg", "banner-accent": "banner-bg", "footer-text": "navy-deep", "button-text": "button" };

const NAMES = {
  header: "Top menu", footer: "Footer", "index-1": "Banner slide show", "index-about": "Short introduction", "index-featured": "Product slide show", "index-why-choose-us": "Why choose us",
  "index-faq": "FAQ", "index-certifications": "Certificates", "index-contact-info": "Contact and location", "about-1": "Page title", "about-2": "Mission and vision",
  "about-specialisation": "Specialisation", "about-founders": "Founders", "about-certifications": "Manufacturing", "about-6": "Call to action", "products-1": "Banner",
  "products-2": "Product range", "products-availability": "Price list", "products-4": "Call to action", "offerings-1": "Page title", "offerings-2": "Offerings",
  "offerings-pack-formats": "Sizes by category", "offerings-pack-range": "Pack formats", "offerings-process": "How it works", "offerings-6": "Call to action",
  "contact-1": "Page title", "contact-2": "Contact details and form", "contact-certifications": "Certificates", "404-1": "Page message"
};
const PHONE = "(max-width:767.98px)", DESKTOP = "(min-width:768px)", GROUPS = ["theme", "text", "images", "blocks"];

const $ = s => document.querySelector(s);
const view = $("#view"), stage = $(".stage"), panel = $("#panel"), work = $(".work");
let token = "", files = {}, saved = null, edits = null, uploads = {}, dirty = false, current = null, section = null, device = "desktop", defaults = {}, busy = false;
/* Desktop edits are the top level of the edits; phone edits are in their own part. */
const layer = (ed = edits, d = device) => d === "phone" ? ed.phone : ed;
const otherDevice = () => device === "phone" ? "desktop" : "phone";

/* ---------- storage (may be blocked in some browsers) ---------- */
const store = {
  get() { try { return sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || ""; } catch { return ""; } },
  set(v, keep) { try { (keep ? localStorage : sessionStorage).setItem(KEY, v); } catch { /* stays in memory only */ } },
  clear() { try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* nothing stored */ } }
};

/* ---------- GitHub ---------- */
async function gh(path, opts = {}) {
  const res = await fetch(API + path, {
    method: opts.method || "GET", cache: "no-store",
    headers: { Authorization: `Bearer ${token}`, Accept: opts.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (!res.ok) { const e = new Error(`GitHub ${res.status}`); e.status = res.status; throw e; }
  return opts.raw ? res.text() : res.json();
}
const explain = e => e.status === 401 ? "GitHub didn't accept this access key. It may be mistyped or expired."
  : e.status === 403 || e.status === 404 ? "This access key can't change the website. Give it access to ADHVIK-FINE-FOODS-LLP, with Contents set to Read and write."
  : e.status ? `GitHub returned an error (${e.status}). Try again in a minute.` : "Couldn't reach GitHub. Check your internet connection and try again.";

async function load() {
  const head = (await gh(`/git/ref/heads/${BRANCH}`)).object.sha;
  const get = p => gh(`/contents/${p}?ref=${head}`, { raw: true });
  const [json, ...pages] = await Promise.all([get("content/edits.json"), ...PAGES.map(p => get(`${p}.html`))]);
  const empty = () => ({ theme: {}, text: {}, images: {}, blocks: {} }), ed = { ...empty(), ...JSON.parse(json), v: 2 };
  ed.phone = { ...empty(), ...ed.phone };
  return { head, edits: ed, files: Object.fromEntries(PAGES.map((p, i) => [p, pages[i]])) };
}

/* ---------- applying edits to a page ---------- */
const parse = src => new DOMParser().parseFromString(src, "text/html");
const each = (doc, attr, k, fn) => doc.querySelectorAll(`[${attr}="${CSS.escape(k)}"]`).forEach(fn);
const IMG = ["src", "srcset", "sizes", "alt", "width", "height"];

const keysOf = (ed, g) => new Set([...Object.keys(ed[g]), ...Object.keys(ed.phone[g])]);

function layerCss(e, preview) {
  const t = Object.entries(e.theme).map(([k, v]) => `--${k}:${v};`).join("");
  let out = t ? `:root{${t}}` : "";
  for (const [k, v] of Object.entries(e.text)) if (v.c) out += `[data-e="${k}"]{color:${v.c}!important}`;
  for (const [k, v] of Object.entries(e.blocks)) {
    if (v.bg) out += `[data-b="${k}"]{background:${v.bg}!important}`;
    if (v.off) out += preview ? `[data-b="${k}"]{opacity:.25!important}` : `[data-b="${k}"]{display:none!important}`;
  }
  return out;
}
function css(ed) {
  const d = layerCss(ed), p = layerCss(ed.phone);
  return d === p ? d : (d ? `@media ${DESKTOP}{${d}}` : "") + (p ? `@media ${PHONE}{${p}}` : "");
}
function setText(el, v) {
  if (el.innerHTML !== v) el.innerHTML = v;
  const href = el.getAttribute("href") || "", t = el.textContent.trim();
  if (href.startsWith("mailto:")) el.setAttribute("href", "mailto:" + t);
  if (href.startsWith("tel:")) el.setAttribute("href", "tel:" + t.replace(/[^\d+]/g, ""));
}
function putImage(el, e) {
  el.removeAttribute("srcset"); el.removeAttribute("sizes");
  for (const [n, v] of [["src", e.src], ["alt", e.alt], ["width", e.w], ["height", e.h]]) el.setAttribute(n, v);
}
const restoreImage = (el, d) => IMG.forEach(n => { if (d[n] == null) el.removeAttribute(n); else el.setAttribute(n, d[n]); });

/* Puts a published page back to its original content, so edits always start from the same place. */
function unbake(doc, was) {
  for (const k of keysOf(was, "text")) {
    const e = was.text[k] || was.phone.text[k], hasText = was.text[k]?.v != null || was.phone.text[k]?.v != null;
    if (hasText) each(doc, "data-e", k, el => { setText(el, e.d); if (el.className === "statement" && /coming soon$/.test(e.d)) el.className = "soon"; });
  }
  for (const k of keysOf(was, "images")) each(doc, "data-i", k, el => {
    if (el.parentElement.tagName === "PICTURE") el.parentElement.replaceWith(el);
    restoreImage(el, (was.images[k] || was.phone.images[k]).d);
  });
  doc.querySelector("#theme").textContent = "";
}
/* Writes both versions into the page; the browser shows the right one for the screen. */
function bake(doc, ed) {
  for (const k of keysOf(ed, "text")) {
    const a = ed.text[k], b = ed.phone.text[k];
    if (a?.v == null && b?.v == null) continue;
    const d = (a || b).d.trim(), desk = a?.v ?? d, mob = b?.v ?? d;
    each(doc, "data-e", k, el => {
      setText(el, desk);
      if (desk !== mob) el.innerHTML = `<span class="only-d">${desk}</span><span class="only-p">${mob}</span>`;
      if (el.className === "soon") el.className = "statement";
    });
  }
  for (const k of keysOf(ed, "images")) {
    const a = ed.images[k], b = ed.phone.images[k], d = (a || b).d;
    each(doc, "data-i", k, el => {
      if (a) putImage(el, a);
      if (a?.src === b?.src) return;
      const pic = doc.createElement("picture"), s = doc.createElement("source");
      const set = b ? { media: PHONE, srcset: b.src, width: b.w, height: b.h } : { media: PHONE, srcset: d.srcset || d.src, sizes: d.sizes, width: d.width, height: d.height };
      for (const n in set) if (set[n] != null) s.setAttribute(n, set[n]);
      el.replaceWith(pic); pic.append(s, el);
    });
  }
  doc.querySelector("#theme").textContent = css(ed);
}

/* ---------- preview ---------- */
const previewSrc = src => uploads[src]?.url || (src.startsWith("assets/uploads/") ? RAW + src : src);

function show(page, keepScroll) {
  const y = keepScroll ? view.contentWindow?.scrollY || 0 : 0, open = section;
  current = null;
  const doc = parse(files[page]), ed = layer();
  unbake(doc, saved);
  for (const k in ed.text) if (ed.text[k].v != null) each(doc, "data-e", k, el => { setText(el, ed.text[k].v); if (el.className === "soon") el.className = "statement"; });
  for (const k in ed.images) each(doc, "data-i", k, el => putImage(el, ed.images[k]));
  doc.querySelector("#theme").textContent = layerCss(ed, true);
  doc.documentElement.classList.remove("no-js");
  doc.querySelectorAll("script, dialog, .fab, .car-pause").forEach(n => n.remove());
  doc.querySelectorAll("iframe").forEach(n => n.removeAttribute("src"));
  doc.querySelectorAll("img").forEach(i => { i.dataset.src = i.getAttribute("src"); i.setAttribute("src", previewSrc(i.dataset.src)); i.loading = "eager"; });
  const base = doc.createElement("base"); base.href = SITE; doc.head.prepend(base);
  const css = doc.createElement("style");
  css.textContent = `[data-e]{cursor:text}[data-i]{cursor:pointer}[data-e]:hover,[data-i]:hover{outline:2px dashed #f89206!important;outline-offset:2px}
    .adm-sel{outline:3px solid #f89206!important;outline-offset:2px}[data-b].adm-sel{outline-offset:-3px}
    .reveal{opacity:1;transform:none!important}*{scroll-behavior:auto!important;transition:none!important}`;
  doc.head.insertBefore(css, doc.querySelector("#theme"));
  view.onload = () => {
    wire(view.contentDocument); fit(); view.contentWindow.scrollTo(0, y); drawSections();
    if (open === "theme") openTheme(); else openSection(open && find(open) ? open : null);
  };
  view.srcdoc = "<!DOCTYPE html>" + doc.documentElement.outerHTML;
}

function wire(doc) {
  if (!Object.keys(defaults).length) {
    const st = doc.querySelector("#theme"), keep = st.textContent;
    st.textContent = "";
    const cs = doc.defaultView.getComputedStyle(doc.documentElement);
    THEME.forEach(([k]) => { defaults[k] = toHex(cs.getPropertyValue(`--${k}`).trim(), doc); });
    st.textContent = keep;
  }
  doc.querySelectorAll("details").forEach(d => { d.open = true; });
  doc.addEventListener("click", e => {
    const t = e.target;
    const chip = t.closest(".nav-toggle"); // open the phone menu so its links can be edited
    e.preventDefault();
    const car = t.closest(".car-arrow, .car-dot"); // move between slides
    if (car) {
      const track = car.closest(".car").querySelector(".car-track"), w = track.children[1].offsetLeft - track.children[0].offsetLeft, n = track.children.length;
      track.scrollLeft = (car.dataset.go ? Number(car.dataset.go) : (Math.round(track.scrollLeft / w) + Number(car.dataset.step) + n) % n) * w;
      return;
    }
    if (chip) { doc.body.classList.toggle("nav-open"); return; }
    const pick = t.closest("[data-e], [data-i]") || t.closest(".slide__img, .btn, .link-arrow")?.querySelector("[data-e], [data-i]") || t.closest("[data-b]");
    if (pick && pick !== current) pickFromPage(pick);
  }, true);
  doc.querySelectorAll(".car-track").forEach(tr => tr.addEventListener("scroll", () => {
    const i = Math.round(tr.scrollLeft / (tr.children[1].offsetLeft - tr.children[0].offsetLeft));
    tr.closest(".car").querySelectorAll(".car-dot").forEach((d, n) => { if (n === i) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
  }));
  doc.addEventListener("submit", e => e.preventDefault(), true);
  doc.addEventListener("paste", e => {
    e.preventDefault();
    doc.execCommand("insertText", false, (e.clipboardData.getData("text/plain") || "").replace(/\s+/g, " "));
  }, true);
  doc.addEventListener("keydown", e => {
    if (e.key === "Enter" && current?.isContentEditable) { e.preventDefault(); doc.execCommand("insertLineBreak"); }
    if (e.key === "Escape") mark(null);
  }, true);
  doc.addEventListener("input", () => { if (current?.dataset.e) saveText(current.dataset.e, clean(current), current); });
}

/* Desktop is drawn at a real desktop width and scaled down to fit; phone is drawn at phone width. */
function fit() {
  const pad = parseFloat(getComputedStyle(stage).paddingLeft) * 2, w = stage.clientWidth - pad, hgt = stage.clientHeight - pad;
  const width = device === "phone" ? 390 : 1366, k = Math.min(1, w / width);
  Object.assign(view.style, { width: width + "px", height: hgt / k + "px", transform: `scale(${k})`, marginInline: (Math.min(w, width) - width) / 2 + "px" });
}

function toHex(v, doc) {
  const p = doc.createElement("i"); p.style.color = v; doc.body.append(p);
  const m = doc.defaultView.getComputedStyle(p).color.match(/[\d.]+/g) || [0, 0, 0]; p.remove();
  return "#" + m.slice(0, 3).map(n => Math.round(n).toString(16).padStart(2, "0")).join("");
}

/* Keep simple formatting only. */
function clean(node) {
  const OK = ["EM", "STRONG", "B", "I", "BR", "SMALL", "SUP", "A"];
  const out = document.createElement("div");
  const copy = (from, to) => from.childNodes.forEach(n => {
    if (n.nodeType === 3) to.append(n.data.replace(/\u00a0/g, " "));
    else if (n.nodeType === 1) {
      if (!OK.includes(n.tagName)) { if (/^(DIV|P)$/.test(n.tagName) && to.childNodes.length) to.append(document.createElement("br")); copy(n, to); return; }
      const c = document.createElement(n.tagName);
      if (n.tagName === "A") for (const a of ["class", "href", "style"]) if (n.hasAttribute(a) && !/^\s*javascript:/i.test(n.getAttribute(a))) c.setAttribute(a, n.getAttribute(a));
      copy(n, c); to.append(c);
    }
  });
  copy(node, out);
  return out.innerHTML.replace(/(<br>)+$/, "").trim();
}

/* ---------- recording changes ---------- */
function changed() {
  dirty = JSON.stringify(edits) !== JSON.stringify(saved);
  $("#publish").disabled = $("#discard").disabled = !dirty || busy;
  if (!busy) say(dirty ? "You have changes that aren't published yet." : "");
}
const defaultsCache = {};
function original(attr, k) { // content before any admin edits
  if (defaultsCache[attr + k]) return defaultsCache[attr + k];
  const e = attr === "data-e" ? saved.text[k] || saved.phone.text[k] : saved.images[k] || saved.phone.images[k];
  let d = e?.d;
  if (d === undefined) for (const p of PAGES) {
    const el = parse(files[p]).querySelector(`[${attr}="${CSS.escape(k)}"]`);
    if (el) { d = attr === "data-e" ? el.innerHTML.trim() : Object.fromEntries(IMG.filter(n => el.hasAttribute(n)).map(n => [n, el.getAttribute(n)])); break; }
  }
  return defaultsCache[attr + k] = d;
}
const inPage = (attr, k, fn) => each(view.contentDocument, attr, k, fn);
const recolour = () => { view.contentDocument.querySelector("#theme").textContent = layerCss(layer(), true); };
const textOf = (k, d = device) => layer(edits, d).text[k]?.v ?? original("data-e", k);

function saveText(k, v, from) {
  const ed = layer().text;
  panel.querySelectorAll(`[data-warn="${k}"]`).forEach(w => { w.textContent = v ? "" : "Text can't be empty. To remove it, hide the section or item instead."; });
  if (!v) return;
  const e = ed[k] ||= { d: original("data-e", k) };
  if (v === e.d) delete e.v; else e.v = v;
  if (e.v == null && !e.c) delete ed[k];
  inPage("data-e", k, o => { if (o !== from) o.innerHTML = v; });
  panel.querySelectorAll(`[data-box="${k}"]`).forEach(o => { if (o !== from) o.innerHTML = v; });
  changed();
}
function saveTextColour(k, c) {
  const ed = layer().text, e = ed[k] ||= { d: original("data-e", k) };
  if (c) e.c = c; else delete e.c;
  if (e.v == null && !e.c) delete ed[k];
  recolour(); changed();
}
function saveBlock(k, patch) {
  const ed = layer().blocks, e = { ...ed[k], ...patch };
  for (const p in e) if (!e[p]) delete e[p];
  if (Object.keys(e).length) ed[k] = e; else delete ed[k];
  recolour(); changed(); drawSections();
}
function setTheme(k, v) {
  if (v && v !== defaults[k]) layer().theme[k] = v; else delete layer().theme[k];
  recolour(); changed();
}

async function saveImage(k, file, warn) {
  if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)) { warn("Choose a JPG, PNG or WebP photo."); return; }
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { warn("This photo couldn't be opened. Try saving it as a JPG first."); return; }
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * scale), hgt = Math.round(bmp.height * scale);
  const cv = Object.assign(document.createElement("canvas"), { width: w, height: hgt });
  const cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.drawImage(bmp, 0, 0, w, hgt);
  const make = type => new Promise(r => cv.toBlob(r, type, 0.88));
  let blob = await make("image/webp");
  if (blob.type !== "image/webp") blob = await make(file.type === "image/jpeg" ? "image/jpeg" : "image/png");
  const b64 = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(blob); });
  const name = file.name.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";
  const path = `assets/uploads/${name}-${Date.now().toString(36)}.${blob.type.split("/")[1].replace("jpeg", "jpg")}`;
  uploads[path] = { b64, url: URL.createObjectURL(blob) };
  const d = original("data-i", k), ed = layer().images;
  ed[k] = { src: path, alt: ed[k]?.alt ?? d.alt ?? "", w, h: hgt, d };
  changed(); redrawImage(k);
  let box = { width: 0, height: 0 };
  inPage("data-i", k, i => { const b = i.getBoundingClientRect(); if (b.width > box.width) box = b; });
  if (Math.max(box.width / w, box.height / hgt) > 1) return `This photo is only ${w} × ${hgt} pixels, so it may look blurry here. Use one at least ${Math.ceil(box.width * 1.5)} pixels wide.`;
  return "";
}
function redrawImage(k) {
  const e = layer().images[k], d = original("data-i", k);
  inPage("data-i", k, i => { if (e) putImage(i, e); else restoreImage(i, d); i.src = previewSrc(e ? e.src : d.src); });
}

/* ---------- settings panel ---------- */
function h(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
const button = (text, fn, cls = "") => { const b = h("button", { type: "button", textContent: text, className: cls }); b.addEventListener("click", fn); return b; };
function colourRow(label, value, onPick, onReset) {
  const id = "c" + Math.random().toString(36).slice(2), input = h("input", { type: "color", id, value });
  const reset = button("Reset", () => { input.value = onReset.run(); reset.hidden = true; });
  reset.hidden = !onReset.active; reset.setAttribute("aria-label", `Reset ${label.toLowerCase()}`);
  input.addEventListener("input", () => { onPick(input.value); reset.hidden = false; });
  return h("div", { className: "row" }, h("label", { htmlFor: id, textContent: label }), reset, input);
}
const lum = c => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (x, y) => { const [m, n] = [lum(x), lum(y)].sort((p, q) => q - p); return (m + .05) / (n + .05); };
const themeVal = k => { const t = layer().theme; return t[k] || (["heading", "button"].includes(k) && t.navy) || defaults[k]; };
const computed = (el, prop) => toHex(view.contentWindow.getComputedStyle(el)[prop], view.contentDocument);
function backdrop(el) { let c; do { c = view.contentWindow.getComputedStyle(el).backgroundColor; el = el.parentElement; } while (el && /, 0\)$|transparent/.test(c)); return toHex(c, view.contentDocument); }
const find = k => view.contentDocument.querySelector(`[data-b="${CSS.escape(k)}"]`);
const where = () => device === "phone" ? "phones" : "desktop";

/* Offers to copy one setting to the other device. */
function copyRow(same, copy) {
  const box = h("div");
  const draw = () => { box.replaceChildren(); if (!same()) box.append(button(`Use this on ${otherDevice()} too`, () => { copy(); changed(); draw(); }, "full")); };
  draw(); return { box, draw };
}
const sameJson = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
function copyKey(g, k) {
  const to = layer(edits, otherDevice())[g], v = layer()[g][k];
  if (v === undefined) delete to[k]; else to[k] = structuredClone(v);
}

function textField(el) {
  const k = el.dataset.e, tag = el.tagName, box = h("div", { className: "box", contentEditable: "true", innerHTML: textOf(k) });
  const label = el.closest("td")?.dataset.l || (/^H[1-4]$/.test(tag) || tag === "SUMMARY" ? "Heading" : el.classList.contains("eyebrow") ? "Small title" : el.closest(".btn") ? "Button" : el.closest("a") ? "Link text" : "Text");
  box.dataset.box = k; box.setAttribute("role", "textbox"); box.setAttribute("aria-label", label); box.setAttribute("aria-multiline", "true");
  const copy = copyRow(() => sameJson(layer().text[k], layer(edits, otherDevice()).text[k]), () => copyKey("text", k));
  const colour = h("input", { type: "color", value: computed(el, "color"), title: "Text colour" }); colour.setAttribute("aria-label", "Text colour");
  const undo = button("Restore", () => { delete layer().text[k]; const d = original("data-e", k); inPage("data-e", k, o => { o.innerHTML = d; }); box.innerHTML = d; recolour(); changed(); colour.value = computed(el, "color"); after(); });
  undo.setAttribute("aria-label", "Restore original text and colour");
  const after = () => { undo.hidden = !layer().text[k]; copy.draw(); };
  colour.addEventListener("input", () => { saveTextColour(k, colour.value); after(); });
  box.addEventListener("input", () => { saveText(k, clean(box), box); after(); });
  box.addEventListener("focus", () => mark(el, true));
  box.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); document.execCommand("insertLineBreak"); } });
  box.addEventListener("paste", e => { e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData.getData("text/plain") || "").replace(/\s+/g, " ")); });
  box.addEventListener("click", e => e.target.closest("a") && e.preventDefault());
  const warn = h("p", { className: "warn" }); warn.dataset.warn = k; warn.setAttribute("role", "status");
  const f = h("div", { className: "field" }, h("div", { className: "top" }, h("span", { textContent: label }), undo, colour), box, warn);
  const same = PAGES.reduce((n, p) => n + files[p].split(`data-e="${k}"`).length - 1, 0);
  if (same > 1) f.append(h("p", { className: "hint", textContent: `Appears in ${same} places. All of them change together.` }));
  f.append(copy.box); f.dataset.for = k; f.refresh = after; after();
  return f;
}
function imageField(el) {
  const k = el.dataset.i, thumb = h("img", { className: "thumb", alt: "" }), file = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
  const warn = h("p", { className: "warn" }); warn.setAttribute("role", "status");
  const alt = h("input", { type: "text" }), altBox = h("div", {}, h("p", { className: "hint", textContent: "Description, read aloud to people who can't see the photo" }), alt);
  alt.setAttribute("aria-label", "Photo description");
  const copy = copyRow(() => layer().images[k]?.src === layer(edits, otherDevice()).images[k]?.src, () => copyKey("images", k));
  const undo = button("Restore", () => { delete layer().images[k]; warn.textContent = ""; redrawImage(k); changed(); after(); });
  undo.setAttribute("aria-label", "Restore original photo");
  const after = () => { const e = layer().images[k]; thumb.src = new URL(previewSrc(e ? e.src : original("data-i", k).src), SITE).href; undo.hidden = !e; altBox.hidden = !e || device === "phone"; alt.value = e?.alt || ""; copy.draw(); };
  alt.addEventListener("input", () => { layer().images[k].alt = alt.value; changed(); });
  file.addEventListener("change", async () => { if (file.files[0]) { const m = await saveImage(k, file.files[0], t => { warn.textContent = t; }); if (m !== undefined) warn.textContent = m; file.value = ""; after(); } });
  const f = h("div", { className: "field" }, h("div", { className: "top" }, h("span", { textContent: "Photo" }), undo), thumb, file, button("Choose a new photo", () => { mark(el, true); file.click(); }, "full"), warn, altBox, copy.box);
  f.dataset.for = k; after();
  return f;
}
const KIND = { TR: "row", LI: "item", DETAILS: "question", SECTION: "section" };
function blockFields(el, name) {
  const k = el.dataset.b, box = h("div");
  const copy = copyRow(() => sameJson(layer().blocks[k], layer(edits, otherDevice()).blocks[k]), () => copyKey("blocks", k));
  box.append(colourRow("Background colour", layer().blocks[k]?.bg || backdrop(el), v => { saveBlock(k, { bg: v }); copy.draw(); }, { active: !!layer().blocks[k]?.bg, run: () => { saveBlock(k, { bg: null }); copy.draw(); return backdrop(el); } }));
  if (!["header", "footer"].includes(k)) {
    const b = button("", () => { saveBlock(k, { off: !layer().blocks[k]?.off }); label(); copy.draw(); }, "full");
    const label = () => { b.textContent = layer().blocks[k]?.off ? `Show this ${name} on ${where()}` : `Hide this ${name} on ${where()}`; };
    b.dataset.hide = k; b.relabel = label; label(); box.append(b);
  }
  box.append(copy.box); return box;
}
/* Lists everything editable inside an element, in page order. Items such as products open on demand. */
function fieldsOf(el, into) {
  for (const c of el.children) {
    if (c.dataset?.b) {
      const title = (c.querySelector(".c-name") || c.querySelector("h1, h2, h3, summary, [data-e]") || c).textContent.trim().replace(/\s+/g, " ").slice(0, 60);
      const inner = h("div"), d = h("details", { className: "block" }, h("summary", { textContent: (el.matches(".car-track") ? `Slide ${[...el.children].indexOf(c) + 1}: ` : "") + (title || "Item") }), inner);
      d.dataset.block = c.dataset.b;
      d.fill = () => { if (!inner.childNodes.length) { inner.append(blockFields(c, el.matches(".car-track") ? "slide" : KIND[c.tagName] || "block")); if (c.dataset.e) inner.append(textField(c)); fieldsOf(c, inner); } };
      d.addEventListener("toggle", () => { if (d.open) d.fill(); });
      d.firstChild.addEventListener("click", () => { if (!d.open) mark(c, true); });
      into.append(d);
    } else if (c.dataset?.e) into.append(textField(c));
    else if (c.dataset?.i) into.append(imageField(c));
    else fieldsOf(c, into);
  }
}

function mark(el, scroll) {
  if (current) { current.classList.remove("adm-sel"); current.removeAttribute("contenteditable"); if (!current.getAttribute("class")) current.removeAttribute("class"); }
  panel.querySelectorAll(".field.on").forEach(f => f.classList.remove("on"));
  current = el;
  if (!el) return;
  el.classList.add("adm-sel");
  if (scroll) el.scrollIntoView({ block: el.tagName === "SECTION" ? "start" : "center" });
}
function settings(title, ...kids) {
  work.classList.add("has-settings");
  panel.replaceChildren(button("‹ All sections", () => openSection(null), "back"), h("h2", { textContent: title }), h("p", { className: "hint", textContent: `Changes here apply to ${where()} only.` }), ...kids);
  panel.scrollTop = 0; fit();
}
function openSection(k, scroll) {
  section = k; mark(null); drawSections();
  if (!k) { work.classList.remove("has-settings"); panel.replaceChildren(h("h2", { textContent: "Edit the page" }), h("p", { className: "hint", textContent: "Choose a section on the left, or click any text or photo on the page. Nothing goes live until you press Publish." })); fit(); return; }
  const el = find(k), list = h("div");
  fieldsOf(el, list);
  settings(NAMES[k] || "Section", blockFields(el, "section"), list);
  if (scroll) mark(el, true);
}
function pickFromPage(el) {
  const top = el.closest("main > [data-b], header[data-b], footer[data-b]");
  if (!top) return;
  if (section !== top.dataset.b) openSection(top.dataset.b);
  const chain = []; for (let b = el.closest("[data-b]"); b && b !== top; b = b.parentElement.closest("[data-b]")) chain.unshift(b.dataset.b);
  for (const b of chain) { const d = [...panel.querySelectorAll("details")].find(x => x.dataset.block === b); if (d) { d.open = true; d.fill(); } }
  mark(el);
  const key = el.dataset.e || el.dataset.i, f = key && [...panel.querySelectorAll(".field")].find(x => x.dataset.for === key);
  if (f) { f.classList.add("on"); f.scrollIntoView({ block: "center" }); }
  if (el.dataset.e) { el.setAttribute("contenteditable", "true"); el.focus(); }
}

const EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>';
function drawSections() {
  const list = $("#sections"), doc = view.contentDocument;
  list.replaceChildren(...[...doc.querySelectorAll("header[data-b], main > [data-b], footer[data-b]")].map(el => {
    const k = el.dataset.b, name = NAMES[k] || "Section", off = !!layer().blocks[k]?.off;
    const item = button(name, () => openSection(k, true), "item"); item.setAttribute("aria-current", String(section === k));
    const li = h("li", { className: off ? "off" : "" }, item);
    if (!["header", "footer"].includes(k)) {
      const eye = h("button", { type: "button", className: "eye", innerHTML: EYE + (off ? '<path d="M4 4l16 16"/>' : "") + "</svg>", title: off ? "Show" : "Hide" });
      eye.setAttribute("aria-label", `${off ? "Show" : "Hide"} ${name} on ${where()}`);
      eye.addEventListener("click", () => { saveBlock(k, { off: !off }); panel.querySelectorAll("[data-hide]").forEach(b => b.relabel()); });
      li.append(eye);
    }
    return li;
  }));
  $("#open-theme").setAttribute("aria-current", String(section === "theme"));
}
function openTheme() {
  section = "theme"; mark(null); drawSections();
  const box = h("div"), warn = h("p", { className: "warn" }); warn.setAttribute("role", "status");
  const copy = copyRow(() => sameJson(Object.entries(layer().theme).sort(), Object.entries(layer(edits, otherDevice()).theme).sort()), () => { layer(edits, otherDevice()).theme = structuredClone(layer().theme); });
  const check = () => {
    const t = layer().theme, bad = Object.entries(PAIRS).filter(([x, y]) => (t[x] || t[y]) && contrast(themeVal(x), themeVal(y)) < 4.5).map(([x]) => THEME.find(z => z[0] === x)[1].toLowerCase());
    warn.textContent = bad.length ? `Hard to read against its background: ${bad.join(", ")}.` : ""; copy.draw();
  };
  THEME.forEach(([k, label]) => box.append(colourRow(label, themeVal(k), v => { setTheme(k, v); check(); }, { active: !!layer().theme[k], run: () => { setTheme(k, null); check(); return themeVal(k); } })));
  settings("Website colours", h("p", { className: "hint", textContent: "These change every page." }), box, warn, copy.box); check();
}

/* ---------- publish ---------- */
function say(msg, bad) { const s = $("#status"); s.textContent = msg; s.classList.toggle("bad", !!bad); }

/* Combine this session's changes with whatever is on GitHub now, in case it was edited elsewhere meanwhile. */
function merge(latest) {
  const out = structuredClone(latest);
  for (const d of ["desktop", "phone"]) {
    const was = layer(saved, d), mine = layer(edits, d), to = layer(out, d);
    for (const g of GROUPS) for (const k of new Set([...Object.keys(was[g]), ...Object.keys(mine[g])])) {
      if (sameJson(was[g][k], mine[g][k])) continue;
      if (mine[g][k] === undefined) delete to[g][k]; else to[g][k] = structuredClone(mine[g][k]);
    }
  }
  return out;
}
async function commit() {
  const now = await load(), next = merge(now.edits);
  next.updated = new Date().toISOString();
  const tree = [{ path: "content/edits.json", mode: "100644", type: "blob", content: JSON.stringify(next, null, 1) + "\n" }], pages = {};
  for (const p of PAGES) {
    const doc = parse(now.files[p]); unbake(doc, now.edits); bake(doc, next);
    pages[p] = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML + "\n";
    if (pages[p] !== now.files[p]) tree.push({ path: `${p}.html`, mode: "100644", type: "blob", content: pages[p] });
  }
  for (const src of new Set([...Object.values(next.images), ...Object.values(next.phone.images)].map(i => i.src))) if (uploads[src]) {
    const b = await gh("/git/blobs", { method: "POST", body: { content: uploads[src].b64, encoding: "base64" } });
    tree.push({ path: src, mode: "100644", type: "blob", sha: b.sha });
  }
  const base = await gh(`/git/commits/${now.head}`);
  const t = await gh("/git/trees", { method: "POST", body: { base_tree: base.tree.sha, tree } });
  const c = await gh("/git/commits", { method: "POST", body: { message: "Update website from the admin panel", tree: t.sha, parents: [now.head] } });
  await gh(`/git/refs/heads/${BRANCH}`, { method: "PATCH", body: { sha: c.sha, force: false } });
  return { next, pages };
}
async function publish() {
  if (busy || !dirty) return;
  const page = $("#page").value;
  busy = true; work.inert = true; $("#page").disabled = true; changed(); say("Publishing…");
  try {
    let r;
    try { r = await commit(); } catch (e) { if (e.status !== 422 && e.status !== 409) throw e; r = await commit(); }
    files = r.pages; saved = r.next; edits = structuredClone(saved);
    busy = false; changed(); show(page, true);
    say("Published. Visitors will see it in about a minute.");
    watchLive(saved.updated);
  } catch (e) { busy = false; changed(); say(`Not published. ${explain(e)}`, true); }
  busy = false; work.inert = false; $("#page").disabled = false;
}
async function watchLive(stamp) {
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 10000));
    if (saved.updated !== stamp) return;
    try { const j = await (await fetch(`../content/edits.json?t=${Date.now()}`, { cache: "no-store" })).json(); if (j.updated === stamp) { if (!dirty) say("Your changes are live. Refresh the website to see them."); return; } } catch { /* try again */ }
  }
}

/* ---------- start ---------- */
async function start(key, keep) {
  token = key.trim();
  const got = await load();
  const repo = await gh("");
  if (repo.permissions && !repo.permissions.push) { const e = new Error(); e.status = 403; throw e; }
  if (keep !== undefined) store.set(token, keep);
  files = got.files; saved = got.edits; edits = structuredClone(saved); defaults = {}; uploads = {};
  $("#login").hidden = true; $("#app").hidden = false; $("#token").value = "";
  changed(); show($("#page").value);
}
$("#login-form").addEventListener("submit", async e => {
  e.preventDefault();
  const btn = e.target.querySelector(".primary"); btn.disabled = true; btn.textContent = "Signing in…"; $("#login-msg").textContent = "";
  try { await start($("#token").value, $("#remember").checked); } catch (err) { token = ""; $("#login-msg").textContent = explain(err); }
  btn.disabled = false; btn.textContent = "Sign in";
});
$("#logout").addEventListener("click", () => { store.clear(); location.reload(); });
$("#page").addEventListener("change", e => { if (section !== "theme") section = null; show(e.target.value); });
$("#open-theme").addEventListener("click", openTheme);
window.addEventListener("resize", () => { if (!$("#app").hidden) fit(); });
$("#publish").addEventListener("click", publish);
$("#discard").addEventListener("click", () => { edits = structuredClone(saved); uploads = {}; changed(); show($("#page").value, true); });
document.querySelectorAll("[data-device]").forEach(b => b.addEventListener("click", () => {
  if (busy || device === b.dataset.device) return;
  device = b.dataset.device;
  document.querySelectorAll("[data-device]").forEach(o => o.setAttribute("aria-pressed", String(o === b)));
  show($("#page").value);
}));
window.addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
const known = store.get();
if (known) start(known).catch(err => { if (err.status === 401) store.clear(); token = ""; $("#login-msg").textContent = explain(err); });
