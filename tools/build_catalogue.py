#!/usr/bin/env python3
"""Builds assets/adhvik-fine-foods-catalogue.pdf from the product list in build_site.py. Needs Google Chrome and Pillow."""
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

import build_site as b

A = (b.OUT / "assets").as_uri()
TMP = tempfile.TemporaryDirectory()
P = Path(TMP.name).as_uri()
for f in (b.OUT / "assets/img").glob("*.webp"):  # JPEG copies keep the PDF small
    Image.open(f).convert("RGB").save(Path(TMP.name) / f"{f.stem}.jpg", quality=84)
blocks = "".join(f"""<article><img src="{P}/{c['img']}.jpg" alt=""><div>
<h2>{c['name']}</h2><p>{c['desc']}</p>
<ul>{''.join(f'<li>{i}</li>' for i in c['items'])}</ul>
<p class="sizes"><b>Pack sizes:</b> {', '.join(c['sizes']) or 'On request'}{' &nbsp;·&nbsp; Jain option available (no onion, no garlic)' if c.get('jain') else ''}</p>
</div></article>""" for c in b.CATS)
cover = "".join(f'<img src="{P}/{k}.jpg" alt="">' for k in ("indian-chutneys", "hot-sauces-dips", "mango-chutney", "fruit-syrups"))
offer = "".join(f"<div><h3>{t}</h3><p>{d}</p></div>" for _, t, d in b.SERVICES)
certs = "".join(f'<img src="{A}/img/cert-{k}.png" alt="{n}">' for k, n in b.CERTS)
fonts = "".join(f'@font-face{{font-family:Manrope;font-weight:{w};src:url("{A}/fonts/manrope-latin-{w}-normal.woff2")}}' for w in (400, 600, 800))
page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Adhvik Fine Foods LLP — Product Catalogue</title><style>
{fonts}
@page{{size:A4;margin:15mm}} @page :first{{margin:0}}
*{{box-sizing:border-box}} body{{margin:0;font:400 10.5pt/1.5 Manrope,sans-serif;color:#1b2340}}
h1,h2,h3{{color:#27386d;font-weight:800;letter-spacing:-.02em;line-height:1.15;margin:0}}
.cover{{height:296mm;padding:24mm 20mm;display:flex;flex-direction:column;break-after:page;background:#fcfbf7}}
.cover .logo{{width:52mm}} .cover h1{{font-size:38pt;margin:16mm 0 5mm}} .cover p{{font-size:13pt;margin:0;color:#4a5272}}
.photos{{display:grid;grid-template-columns:1fr 1fr;gap:3mm;margin-top:auto}} .photos img{{width:100%;height:56mm;object-fit:cover;border-radius:2mm}}
article{{display:grid;grid-template-columns:58mm 1fr;gap:8mm;padding:6mm 0;border-bottom:.3mm solid #d6d2c4;break-inside:avoid}}
article>img{{width:58mm;height:50mm;object-fit:cover;border-radius:2mm}}
h2{{font-size:16pt}} article p{{margin:1.5mm 0 2.5mm}} ul{{columns:2;margin:0;padding-left:4.5mm;font-weight:600;color:#27386d}} li{{break-inside:avoid}}
small{{font-weight:400}} .sizes{{color:#4a5272}}
.last{{break-before:page}} .offer{{display:grid;grid-template-columns:1fr 1fr;gap:7mm 10mm;margin:7mm 0 14mm}} h3{{font-size:12.5pt}} .offer p{{margin:1.5mm 0 0}}
.certs{{display:flex;flex-wrap:wrap;gap:9mm;align-items:center;margin:6mm 0 14mm}} .certs img{{height:15mm}}
</style></head><body>
<section class="cover"><img class="logo" src="{A}/img/logo-mark.png" alt=""><h1>Product Catalogue</h1><p><b>Adhvik Fine Foods LLP</b><br>Exporters &amp; Representatives · New Delhi</p><div class="photos">{cover}</div></section>
{blocks}
<section class="last"><h2>What we offer</h2><div class="offer">{offer}</div>
<h2>Certified manufacturing facilities</h2><div class="certs">{certs}</div>
<h2>Contact us</h2><p>{b.EMAIL}<br>{b.PHONE}<br>{' '.join(b.ADDRESS_LINES)}</p></section>
</body></html>"""
chrome = next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chrome"))), None)
if not chrome:
    raise SystemExit("Google Chrome was not found on this computer.")
with tempfile.TemporaryDirectory() as d:
    f = Path(d) / "c.html"
    f.write_text(page, encoding="utf-8")
    subprocess.run([chrome, "--headless", "--no-sandbox", "--allow-file-access-from-files", "--no-pdf-header-footer", f"--print-to-pdf={b.OUT / b.CATALOGUE}", f.as_uri()], check=True)
print("wrote", b.CATALOGUE)
