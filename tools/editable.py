"""Marks every text, photo and block on a page so the admin panel can edit it, and applies the saved edits.

data-e = text, data-i = photo, data-b = block (background colour / hide). Keys come from the original
content, so an edit made in the admin panel survives when the site is rebuilt.
"""
import hashlib
import html
import json
import re
from html.parser import HTMLParser

VOID = {"img", "br", "input", "meta", "link", "hr", "source"}
INLINE = {"em", "strong", "b", "i", "br", "small", "sup"}
SKIP = {"head", "script", "style", "svg", "dialog", "datalist", "iframe", "form"}


class Node:
    def __init__(self, tag, attrs, start, open_end, parent):
        self.tag, self.attrs, self.start, self.open_end, self.parent = tag, dict(attrs), start, open_end, parent
        self.close = open_end
        self.kids, self.texts = [], []

    def walk(self):
        for k in self.kids:
            yield k
            yield from k.walk()


class Tree(HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=False)
        self.src = src
        self.lines = [0]
        for m in re.finditer("\n", src):
            self.lines.append(m.end())
        self.root = self.cur = Node("root", [], 0, 0, None)
        self.feed(src)

    def pos(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        p = self.pos()
        n = Node(tag, attrs, p, p + len(self.get_starttag_text()), self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        p = self.pos()
        self.cur.kids.append(Node(tag, attrs, p, p + len(self.get_starttag_text()), self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n.parent and n.tag != tag:
            n = n.parent
        if n.parent:
            n.close = self.pos()
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.texts.append((self.pos(), len(data)))

    def handle_entityref(self, name):
        self.cur.texts.append((self.pos(), len(name) + 2))

    def handle_charref(self, name):
        self.cur.texts.append((self.pos(), len(name) + 3))


def key(*parts):
    return hashlib.sha1("|".join(parts).encode()).hexdigest()[:10]


def set_attr(tag, name, value):
    tag = re.sub(rf'\s{name}="[^"]*"', "", tag)
    if value is None:
        return tag
    end = -2 if tag.endswith("/>") else -1
    return f'{tag[:end]} {name}="{html.escape(value, quote=True)}"{tag[end:]}'


def add_style(tag, css):
    m = re.search(r'\sstyle="([^"]*)"', tag)
    return set_attr(tag, "style", (html.unescape(m.group(1)).rstrip("; ") + "; " if m else "") + css)


def is_block(n):
    c = (n.attrs.get("class") or "").split()
    pc = (n.parent.attrs.get("class") or "").split() if n.parent else []
    return (n.tag in ("section", "header", "footer", "details") or "cta-band" in c or "pl-strip" in c
            or (n.tag == "tr" and "data-name" in n.attrs) or (n.tag == "li" and "product-list" in pc)
            or any(x in c for x in ("product-block", "slide", "why-card", "cert", "pack", "step", "feature-row")))


def process(src, page, edits):
    text, images, blocks = edits.get("text", {}), edits.get("images", {}), edits.get("blocks", {})
    tree, out = Tree(src), []

    def mark_text(k, tag, inner, wrap):
        e = text.get(k, {})
        if e.get("v") is not None:
            inner = e["v"]
            href = html.unescape(re.sub(r"<[^>]+>", "", inner)).strip()
            if 'href="mailto:' in tag:
                tag = set_attr(tag, "href", "mailto:" + href)
            elif 'href="tel:' in tag:
                tag = set_attr(tag, "href", "tel:" + re.sub(r"[^\d+]", "", href))
            if 'class="soon"' in tag:  # a filled-in "coming soon" box becomes normal text
                tag = set_attr(tag, "class", "statement")
        tag = set_attr(tag, "data-e", k)
        if e.get("c"):
            tag = add_style(tag, f"color: {e['c']}")
        return tag + inner + ("</span>" if wrap else "")

    def visit(n, in_main, count):
        for k in n.kids:
            if k.tag in SKIP or "sr-only" in (k.attrs.get("class") or "") or "data-year" in k.attrs:
                continue
            main = in_main or k.tag == "main"
            opening = src[k.start:k.open_end]
            if k.tag == "img":
                s, alt = k.attrs.get("src") or "", k.attrs.get("alt") or ""
                ik = key(page if main and "cert-" not in s else "", s, alt)
                tag, e = set_attr(opening, "data-i", ik), images.get(ik)
                if e:
                    for a in ("srcset", "sizes"):
                        tag = set_attr(tag, a, None)
                    for a, v in (("src", e["src"]), ("alt", e.get("alt", alt)), ("width", str(e["w"])), ("height", str(e["h"]))):
                        tag = set_attr(tag, a, v)
                out.append((k.start, k.open_end, tag))
                continue
            inner = src[k.open_end:k.close]
            has_text = any(src[p:p + ln].strip() for p, ln in k.texts)
            allowed = INLINE | ({"a"} if k.tag == "p" else set())
            whole = has_text and all(d.tag in allowed for d in k.walk())
            tag = opening
            if is_block(k):
                if k.tag in ("header", "footer"):
                    bk = k.tag
                elif k.tag == "section":
                    count[0] += 1
                    bk = f"{page}-{k.attrs.get('id') or count[0]}"
                else:
                    bk = key(page, k.tag, inner)
                tag, e = set_attr(tag, "data-b", bk), blocks.get(bk, {})
                if e.get("bg"):
                    tag = add_style(tag, f"background: {e['bg']}")
                if e.get("off"):
                    tag = set_attr(tag, "class", ((k.attrs.get("class") or "") + " is-off").strip())
            if whole:
                tk = key(k.tag, k.attrs.get("class") or "", inner.strip())
                out.append((k.start, k.close, mark_text(tk, tag, inner, False)))
                continue
            if tag != opening:
                out.append((k.start, k.open_end, tag))
            if has_text:
                runs = []  # join neighbouring text and entities into one run
                for p, ln in k.texts:
                    if runs and runs[-1][1] == p:
                        runs[-1][1] = p + ln
                    else:
                        runs.append([p, p + ln])
                for a, z in runs:
                    raw = src[a:z]
                    if raw.strip():
                        t = raw.strip()
                        lead = len(raw) - len(raw.lstrip())
                        out.append((a + lead, a + lead + len(t), mark_text(key(k.tag, k.attrs.get("class") or "", t), "<span>", t, True)))
            visit(k, main, count)

    visit(tree.root, False, [0])
    for a, z, new in sorted(out, reverse=True):
        src = src[:a] + new + src[z:]
    theme = "".join(f"--{k}:{v};" for k, v in edits.get("theme", {}).items())
    return src.replace('<style id="theme"></style>', f'<style id="theme">{":root{" + theme + "}" if theme else ""}</style>')


def load(path):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
