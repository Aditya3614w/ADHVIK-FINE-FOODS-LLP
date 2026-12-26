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

const $ = s => document.querySelector(s);
const view = $("#view"), stage = $(".stage");
let token = "", files = {}, saved = null, edits = null, uploads = {}, dirty = false, current = null, defaults = {}, busy = false;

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
  return { head, edits: Object.assign({ v: 1, theme: {}, text: {}, images: {}, blocks: {} }, JSON.parse(json)), files: Object.fromEntries(PAGES.map((p, i) => [p, pages[i]])) };
}

/* ---------- applying edits to a page ---------- */
const parse = src => new DOMParser().parseFromString(src, "text/html");
const each = (doc, attr, k, fn) => doc.querySelectorAll(`[${attr}="${CSS.escape(k)}"]`).forEach(fn);
const IMG = ["src", "srcset", "sizes", "alt", "width", "height"];

function setStyle(el, prop, v) {
  if (v) el.style.setProperty(prop, v); else el.style.removeProperty(prop);
  if (!el.getAttribute("style")) el.removeAttribute("style");
}
function applyText(el, e) {
  if (e.v != null) {
    if (el.innerHTML !== e.v) el.innerHTML = e.v;
    const href = el.getAttribute("href") || "", t = el.textContent.trim();
    if (href.startsWith("mailto:")) el.setAttribute("href", "mailto:" + t);
    if (href.startsWith("tel:")) el.setAttribute("href", "tel:" + t.replace(/[^\d+]/g, ""));
    if (el.className === "soon" && e.v !== e.d) el.className = "statement";
  }
  setStyle(el, "color", e.c);
}
function applyImage(el, e) {
  el.removeAttribute("srcset"); el.removeAttribute("sizes");
  for (const [a, v] of [["src", e.src], ["alt", e.alt], ["width", e.w], ["height", e.h]]) el.setAttribute(a, v);
}
function applyBlock(el, e) {
  setStyle(el, "background", e.bg);
  el.classList.toggle("is-off", !!e.off);
  if (!el.getAttribute("class")) el.removeAttribute("class");
}
const themeCss = t => Object.keys(t).length ? `:root{${Object.entries(t).map(([k, v]) => `--${k}:${v};`).join("")}}` : "";

/* Applies the edits to a document. `before` is what was published: items missing from `ed` go back to their original. */
function bake(doc, ed, before) {
  for (const k in before.text) if (!ed.text[k]) each(doc, "data-e", k, el => {
    if (el.className === "statement" && /coming soon$/.test(before.text[k].d)) el.className = "soon";
    applyText(el, { v: before.text[k].d, d: before.text[k].d });
  });
  for (const k in before.images) if (!ed.images[k]) each(doc, "data-i", k, el => IMG.forEach(a => {
    const v = before.images[k].d[a]; if (v == null) el.removeAttribute(a); else el.setAttribute(a, v);
  }));
  for (const k in before.blocks) if (!ed.blocks[k]) each(doc, "data-b", k, el => applyBlock(el, {}));
  for (const k in ed.text) each(doc, "data-e", k, el => applyText(el, ed.text[k]));
  for (const k in ed.images) each(doc, "data-i", k, el => applyImage(el, ed.images[k]));
  for (const k in ed.blocks) each(doc, "data-b", k, el => applyBlock(el, ed.blocks[k]));
  const style = doc.querySelector("#theme");
  if (style) style.textContent = themeCss(ed.theme);
}

/* ---------- preview ---------- */
const previewSrc = src => uploads[src]?.url || (src.startsWith("assets/uploads/") ? RAW + src : src);

function show(page, keepScroll) {
  const y = keepScroll ? view.contentWindow?.scrollY || 0 : 0;
  select(null);
  const doc = parse(files[page]);
  bake(doc, edits, saved);
  doc.querySelectorAll("script, dialog, .fab").forEach(n => n.remove());
  doc.querySelectorAll("iframe").forEach(n => n.removeAttribute("src"));
  doc.querySelectorAll("img").forEach(i => { i.dataset.src = i.getAttribute("src"); i.setAttribute("src", previewSrc(i.dataset.src)); i.loading = "eager"; });
  const base = doc.createElement("base"); base.href = SITE; doc.head.prepend(base);
  const css = doc.createElement("style");
  css.textContent = `[data-e]{cursor:text}[data-i]{cursor:pointer}[data-e]:hover,[data-i]:hover{outline:2px dashed #f89206!important;outline-offset:2px}
    .adm-sel{outline:3px solid #f89206!important;outline-offset:2px}.is-off{display:revert!important;opacity:.3}
    .reveal{opacity:1!important;transform:none!important}.is-off.reveal{opacity:.3!important}*{scroll-behavior:auto!important;transition:none!important}`;
  doc.head.append(css);
  view.onload = () => { wire(view.contentDocument); view.contentWindow.scrollTo(0, y); };
  view.srcdoc = "<!DOCTYPE html>" + doc.documentElement.outerHTML;
}

function wire(doc) {
  if (!Object.keys(defaults).length) {
    const st = doc.querySelector("#theme"), keep = st.textContent;
    st.textContent = "";
    const cs = doc.defaultView.getComputedStyle(doc.documentElement);
    THEME.forEach(([k]) => { defaults[k] = toHex(cs.getPropertyValue(`--${k}`).trim(), doc); });
    st.textContent = keep;
    drawTheme();
  }
  doc.querySelectorAll("details").forEach(d => { d.open = true; });
  doc.addEventListener("click", e => {
    const t = e.target;
    const chip = t.closest(".nav-toggle"); // open the phone menu so its links can be edited
    e.preventDefault();
    if (chip) { doc.body.classList.toggle("nav-open"); return; }
    const pick = t.closest("[data-e], [data-i]") || t.closest(".slide__img, .btn, .link-arrow")?.querySelector("[data-e], [data-i]") || t.closest("[data-b]");
    if (pick !== current) select(pick);
  }, true);
  doc.addEventListener("submit", e => e.preventDefault(), true);
  doc.addEventListener("paste", e => {
    e.preventDefault();
    doc.execCommand("insertText", false, (e.clipboardData.getData("text/plain") || "").replace(/\s+/g, " "));
  }, true);
  doc.addEventListener("keydown", e => {
    if (e.key === "Enter" && current?.isContentEditable) { e.preventDefault(); doc.execCommand("insertLineBreak"); }
    if (e.key === "Escape") select(null);
  }, true);
  doc.addEventListener("input", () => { if (current?.dataset.e) saveText(current); });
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
const original = (attr, k) => { // first match in the published files, before this session's edits
  for (const p of PAGES) { const el = parse(files[p]).querySelector(`[${attr}="${CSS.escape(k)}"]`); if (el) return el; }
  return null;
};
function textEntry(el) {
  const k = el.dataset.e;
  return edits.text[k] ||= { d: saved.text[k]?.d ?? original("data-e", k).innerHTML };
}
function saveText(el) {
  const v = clean(el), k = el.dataset.e, e = textEntry(el);
  if (!v) { $("#sel .warn").textContent = "Text can't be empty. To remove it, hide the block instead."; return; }
  $("#sel .warn").textContent = "";
  if (v === e.d) delete e.v; else e.v = v;
  if (e.v == null && !e.c) delete edits.text[k];
  view.contentDocument.querySelectorAll(`[data-e="${CSS.escape(k)}"]`).forEach(o => { if (o !== el) o.innerHTML = v; });
  changed();
}
function saveTextColour(el, c) {
  const k = el.dataset.e, e = textEntry(el);
  if (c) e.c = c; else delete e.c;
  if (e.v == null && !e.c) delete edits.text[k];
  each(view.contentDocument, "data-e", k, o => setStyle(o, "color", c));
  changed();
}
function saveBlock(el, patch) {
  const k = el.dataset.b, e = { ...edits.blocks[k], ...patch };
  for (const p in e) if (!e[p]) delete e[p];
  if (Object.keys(e).length) edits.blocks[k] = e; else delete edits.blocks[k];
  each(view.contentDocument, "data-b", k, o => applyBlock(o, e));
  changed();
}
function setTheme(k, v) {
  if (v && v !== defaults[k]) edits.theme[k] = v; else delete edits.theme[k];
  view.contentDocument.querySelector("#theme").textContent = themeCss(edits.theme);
  changed();
}

async function saveImage(el, file) {
  const warn = $("#sel .warn");
  if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)) { warn.textContent = "Choose a JPG, PNG or WebP photo."; return; }
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { warn.textContent = "This photo couldn't be opened. Try saving it as a JPG first."; return; }
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const cv = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const cx = cv.getContext("2d"); cx.imageSmoothingQuality = "high"; cx.drawImage(bmp, 0, 0, w, h);
  const make = type => new Promise(r => cv.toBlob(r, type, 0.88));
  let blob = await make("image/webp");
  if (blob.type !== "image/webp") blob = await make(file.type === "image/jpeg" ? "image/jpeg" : "image/png");
  const b64 = await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(blob); });
  const name = file.name.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "photo";
  const path = `assets/uploads/${name}-${Date.now().toString(36)}.${blob.type.split("/")[1].replace("jpeg", "jpg")}`;
  uploads[path] = { b64, url: URL.createObjectURL(blob) };
  const k = el.dataset.i, box = el.getBoundingClientRect(), o = original("data-i", k);
  const d = saved.images[k]?.d || Object.fromEntries(IMG.filter(a => o.hasAttribute(a)).map(a => [a, o.getAttribute(a)]));
  edits.images[k] = { src: path, alt: edits.images[k]?.alt ?? el.alt, w, h, d };
  each(view.contentDocument, "data-i", k, i => { applyImage(i, edits.images[k]); i.dataset.src = path; i.src = uploads[path].url; });
  changed(); select(el);
  if (Math.max(box.width / w, box.height / h) > 1) $("#sel .warn").textContent = `This photo is only ${w} × ${h} pixels, so it may look blurry here. Use one at least ${Math.ceil(box.width * 1.5)} pixels wide.`;
}

/* ---------- side panel ---------- */
function h(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
function colourRow(label, value, onPick, onReset) {
  const id = "c" + Math.random().toString(36).slice(2), input = h("input", { type: "color", id, value });
  input.addEventListener("input", () => { onPick(input.value); reset.hidden = false; });
  const reset = h("button", { type: "button", textContent: "Reset", hidden: !onReset.active });
  reset.setAttribute("aria-label", `Reset ${label.toLowerCase()}`);
  reset.addEventListener("click", () => { const v = onReset.run(); if (v) input.value = v; reset.hidden = true; });
  return h("div", { className: "row" }, h("label", { htmlFor: id, textContent: label }), reset, input);
}
const lum = c => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const themeVal = k => edits.theme[k] || (["heading", "button"].includes(k) && edits.theme.navy) || defaults[k];

function drawTheme() {
  const box = $("#theme"); box.replaceChildren();
  const check = () => {
    const bad = Object.entries(PAIRS).filter(([t, b]) => (edits.theme[t] || edits.theme[b]) && contrast(themeVal(t), themeVal(b)) < 4.5).map(([t]) => THEME.find(x => x[0] === t)[1].toLowerCase());
    warn.textContent = bad.length ? `Hard to read against its background: ${bad.join(", ")}.` : "";
  };
  THEME.forEach(([k, label]) => box.append(colourRow(label, themeVal(k), v => { setTheme(k, v); check(); }, { active: !!edits.theme[k], run: () => { setTheme(k, null); check(); return themeVal(k); } })));
  const warn = h("p", { className: "warn" }); warn.setAttribute("role", "status"); box.append(warn); check();
}

const NAMES = { TR: "price row", LI: "item", DETAILS: "question", HEADER: "top menu", FOOTER: "footer", SECTION: "section", ARTICLE: "block" };
function blockTools(el) {
  const name = NAMES[el.tagName] || "block", k = el.dataset.b, e = edits.blocks[k] || {}, win = view.contentWindow;
  let bg = el, c; do { c = win.getComputedStyle(bg).backgroundColor; bg = bg.parentElement; } while (bg && /, 0\)$|transparent/.test(c));
  const wrap = h("div", {}, h("h3", { textContent: `This ${name}` }));
  wrap.append(colourRow("Background", e.bg || toHex(c, view.contentDocument), v => saveBlock(el, { bg: v }), { active: !!e.bg, run: () => { saveBlock(el, { bg: null }); select(current); } }));
  if (!/^(HEADER|FOOTER)$/.test(el.tagName)) {
    const b = h("button", { type: "button", className: "full" });
    const label = () => { b.textContent = edits.blocks[k]?.off ? `Show this ${name} again` : `Hide this ${name}`; };
    b.addEventListener("click", () => { saveBlock(el, { off: !edits.blocks[k]?.off }); label(); }); label();
    wrap.append(b);
  }
  return wrap;
}

function select(el) {
  if (current) { current.classList.remove("adm-sel"); current.removeAttribute("contenteditable"); if (!current.getAttribute("class")) current.removeAttribute("class"); }
  current = el;
  const box = $("#sel"); box.replaceChildren();
  if (!el) { box.append(h("h2", { textContent: "Edit the page" }), h("p", { className: "hint", textContent: "Click any text to rewrite it, any photo to replace it, or an empty area to change its background. Nothing goes live until you press Publish." })); return; }
  el.classList.add("adm-sel");
  const warn = h("p", { className: "warn" }); warn.setAttribute("role", "status");
  if (el.dataset.e) {
    const k = el.dataset.e, same = PAGES.reduce((n, p) => n + files[p].split(`data-e="${k}"`).length - 1, 0);
    el.setAttribute("contenteditable", "true"); el.focus();
    box.append(h("h2", { textContent: "Text" }), h("p", { className: "hint", textContent: "Type directly on the page." + (same > 1 ? ` This text appears in ${same} places, and all of them change together.` : "") }), warn);
    const e = edits.text[k];
    box.append(colourRow("Text colour", toHex(view.contentWindow.getComputedStyle(el).color, view.contentDocument), v => saveTextColour(el, v), { active: !!e?.c, run: () => { saveTextColour(el, null); return toHex(view.contentWindow.getComputedStyle(el).color, view.contentDocument); } }));
    const undo = h("button", { type: "button", className: "full", textContent: "Restore original text" });
    undo.addEventListener("click", () => { const d = textEntry(el).d; el.innerHTML = d; saveText(el); });
    box.append(undo);
  } else if (el.dataset.i) {
    const k = el.dataset.i, file = h("input", { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
    file.addEventListener("change", () => file.files[0] && saveImage(el, file.files[0]));
    const pick = h("button", { type: "button", className: "full primary", textContent: "Choose a new photo" });
    pick.addEventListener("click", () => file.click());
    box.append(h("h2", { textContent: "Photo" }), h("img", { className: "thumb", src: el.currentSrc || el.src, alt: "" }), file, pick, warn, h("h3", { textContent: "Description" }), h("p", { className: "hint", textContent: "Read aloud to people who can't see the photo." }));
    const alt = h("input", { type: "text", value: el.alt }); alt.setAttribute("aria-label", "Photo description");
    alt.addEventListener("input", () => { if (edits.images[k]) { edits.images[k].alt = alt.value; el.alt = alt.value; changed(); } });
    alt.disabled = !edits.images[k]; box.append(alt);
    if (edits.images[k]) {
      const undo = h("button", { type: "button", className: "full", textContent: "Restore original photo" });
      undo.addEventListener("click", () => {
        const d = edits.images[k].d; delete edits.images[k];
        each(view.contentDocument, "data-i", k, i => IMG.forEach(a => { if (d[a] == null) i.removeAttribute(a); else i.setAttribute(a, d[a]); }));
        changed(); select(el);
      });
      box.append(undo);
    }
  } else box.append(h("h2", { textContent: "Background" }), warn);
  let b = el.closest("[data-b]");
  while (b) { box.append(blockTools(b)); b = b.parentElement.closest("[data-b]"); }
}

/* ---------- publish ---------- */
function say(msg, bad) { const s = $("#status"); s.textContent = msg; s.classList.toggle("bad", !!bad); }

/* Combine this session's changes with whatever is on GitHub now, in case it was edited elsewhere meanwhile. */
function merge(latest) {
  const out = structuredClone(latest);
  for (const g of ["theme", "text", "images", "blocks"]) for (const k of new Set([...Object.keys(saved[g]), ...Object.keys(edits[g])])) {
    if (JSON.stringify(saved[g][k]) === JSON.stringify(edits[g][k])) continue;
    if (edits[g][k] === undefined) delete out[g][k]; else out[g][k] = structuredClone(edits[g][k]);
  }
  return out;
}
async function commit() {
  const now = await load(), next = merge(now.edits);
  next.updated = new Date().toISOString();
  const tree = [{ path: "content/edits.json", mode: "100644", type: "blob", content: JSON.stringify(next, null, 1) + "\n" }], pages = {};
  for (const p of PAGES) {
    const doc = parse(now.files[p]); bake(doc, next, now.edits);
    pages[p] = "<!DOCTYPE html>\n" + doc.documentElement.outerHTML + "\n";
    if (pages[p] !== now.files[p]) tree.push({ path: `${p}.html`, mode: "100644", type: "blob", content: pages[p] });
  }
  for (const src of new Set(Object.values(next.images).map(i => i.src))) if (uploads[src]) {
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
  busy = true; $(".work").inert = true; $("#page").disabled = true; changed(); say("Publishing…");
  try {
    let r;
    try { r = await commit(); } catch (e) { if (e.status !== 422 && e.status !== 409) throw e; r = await commit(); }
    files = r.pages; saved = r.next; edits = structuredClone(saved);
    busy = false; changed(); show(page, true); drawTheme();
    say("Published. Visitors will see it in about a minute.");
    watchLive(saved.updated);
  } catch (e) { busy = false; changed(); say(`Not published. ${explain(e)}`, true); }
  busy = false; $(".work").inert = false; $("#page").disabled = false;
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
$("#page").addEventListener("change", e => show(e.target.value));
$("#publish").addEventListener("click", publish);
$("#discard").addEventListener("click", () => { edits = structuredClone(saved); uploads = {}; changed(); show($("#page").value, true); drawTheme(); });
document.querySelectorAll("[data-size]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("[data-size]").forEach(o => o.setAttribute("aria-pressed", String(o === b)));
  stage.classList.toggle("phone", b.dataset.size === "phone");
}));
window.addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
const known = store.get();
if (known) start(known).catch(err => { if (err.status === 401) store.clear(); token = ""; $("#login-msg").textContent = explain(err); });
