#!/usr/bin/env python3
"""Generates the static HTML pages for the Adhvik Fine Foods LLP site."""
from pathlib import Path
import html
import re

import editable

OUT = Path(__file__).resolve().parent.parent

ADDRESS_LINES = ["LG-5, Ganpati Bhawan,", "4675/21 Ansari Road,", "Darya Ganj, New Delhi – 110002", "India"]
ADDRESS_Q = "Ganpati Bhawan, 4675/21 Ansari Road, Darya Ganj, New Delhi 110002"
MAPS_URL = "https://www.google.com/maps/search/?api=1&query=" + ADDRESS_Q.replace(" ", "+").replace(",", "%2C").replace("/", "%2F")
MAPS_EMBED = "https://maps.google.com/maps?q=" + ADDRESS_Q.replace(" ", "+").replace(",", "%2C").replace("/", "%2F") + "&z=16&output=embed"

EMAIL = "manasvin@naturin.co.in"
PHONE = "+91 96259 91897"
PHONE_TEL = "+919625991897"
CATALOGUE = "assets/adhvik-fine-foods-catalogue.pdf"

# ---------------------------------------------------------------- editable content
# Leave a value as "" (or an empty list) and the page shows "coming soon" in its place.
TAGLINE = 'The taste of India, <em>bottled for the world.</em>'
HOME_BANNER = "bottles"      # a name from NATURIN below, or a file name in assets/img
# Home page banner slides after the first one: (photo, small title, heading, text, button text, button link)
BANNER_SLIDES = [
    ("chutneys", "Two bottles of Indian chutney, Khatti Meethi and Dhaniya Pudina", "Private label", "Launch your own brand of <em>Indian sauces &amp; chutneys.</em>",
     "Pick from our range or share your own recipe. We produce, pack and label it under your brand.", "Start your private label", "offerings.html#private-label"),
    ("pizza-pasta", "Bottle of Pizza Pasta Sauce", "Food services (HORECA)", "Pack sizes for <em>hotels, restaurants &amp; caterers.</em>",
     "From single-serve sachets to 5 kg catering packs, ready for busy kitchens.", "See pack sizes", "offerings.html#horeca"),
]
MISSION = "To deliver the delectable range of Indian food products to the world."
VISION = ""
SPECIALISATION = "Indian sauces, chutneys, pickles, cooking pastes, honey and syrups — supplied as a ready range, under your own private-label brand, or built to your recipe."
FOUNDERS = [
    # dict(name="Full name", role="Founder", photo="founder-name.webp", bio="Two or three sentences."),
]
# Product photos served from the naturin.in image library: name -> (path, original width, original height)
NATURIN_BASE = "https://cdn.shopify.com/s/files/1/0608/6092/4080/"
NATURIN = {
    "bottles": ("files/A7404824_5f695194-a9eb-4462-ba1f-832430805f7d.jpg", 4608, 3072),
    "table": ("products/1663938541400.jpg", 2000, 1501),
    "box": ("products/A7407456.jpg", 2000, 2664),
    "schezwan": ("products/19.png", 1080, 1080),
    "honey-chilli": ("products/KhattiMeethi_1080x1080px_c2aba918-fb9a-4de4-86f0-42a564bbeb7f.png", 1080, 1080),
    "chilli-garlic": ("products/KhattiMeethi_1080x1080px.png", 1080, 1080),
    "pizza-pasta": ("products/KhattiMeethi_1080x1080px_a8ee545e-353e-455d-aca4-fc7f2c285344.png", 1080, 1080),
    "ketchup": ("products/2_e0ef0e08-1959-4e26-a810-be2841d688f9.png", 1080, 1080),
    "chutneys": ("products/25.png", 1080, 1080),
}
# Home page slide show: (photo, title, line of text, category id on the Products page)
# The photo is a name from NATURIN above, or a file name in assets/img (square, 1000 px or more looks best).
SLIDES = [
    ("schezwan", "Schezwan Sauce", "Signature Indo-Chinese heat for stir-fries and dips.", "specialised-sauces"),
    ("chutneys", "Khatti Meethi &amp; Dhania Pudina Chutney", "The perfect partner for samosas, chaat and snacks.", "indian-chutneys"),
    ("ketchup", "Tomato Ketchup", "From single-serve sachets to 5 kg catering packs.", "chinese-sauces"),
    ("pizza-pasta", "Pizza Pasta Sauce", "A pizzeria-style base for quick-service kitchens.", "hot-sauces-dips"),
    ("honey-chilli", "Honey Chilli Sauce", "Ready for retail shelves and restaurant kitchens.", "specialised-sauces"),
    ("chilli-garlic", "Chilli Garlic Sauce", "Built for quick-service kitchens and food-service volumes.", "hot-sauces-dips"),
]


def photo(key, alt="", sizes="100vw", attrs='loading="lazy"'):
    """<img> for a NATURIN photo (each screen gets the size it needs, never enlarged) or a file in assets/img."""
    if key not in NATURIN:
        return f'<img src="assets/img/{key}" alt="{alt}" {attrs}>'
    path, w, h = NATURIN[key]
    widths = [x for x in (480, 800, 1080, 1600, 2400) if x <= w]
    srcset = ", ".join(f"{NATURIN_BASE}{path}?width={x} {x}w" for x in widths)
    return f'<img src="{NATURIN_BASE}{path}?width={min(w, 1080)}" srcset="{srcset}" sizes="{sizes}" width="{w}" height="{h}" alt="{alt}" {attrs}>'

# ---------------------------------------------------------------- icons
I = {
    "arrow": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    "pin": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    "globe": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5S14.6 18.7 12 21.5C9.4 18.7 8.1 15.5 8.1 12S9.4 5.3 12 2.5z"/></svg>',
    "tag": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
    "lang": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h9M8.5 3v2M6 5c.6 3.4 2.6 6.2 5.5 7.6M11 5c-.8 4-3.4 7.2-7 8.5"/><path d="M13 21l4-9 4 9M14.5 17.8h5"/></svg>',
    "flask": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6.5L4.6 18.4A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.4-2.6L14 9.5V3"/><path d="M7.2 15h9.6"/></svg>',
    "chef": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 14.5A4 4 0 0 1 7.2 6.7a5 5 0 0 1 9.6 0A4 4 0 0 1 18 14.5V20H6z"/><path d="M6 17h12"/></svg>',
    "leaf": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19l7-7"/></svg>',
    "ship": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 15l1.8 5h14.4L21 15H3z"/><path d="M6 15V9h12v6M9 9V5h6v4"/></svg>',
    "mail": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>',
    "phone": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h3l2 5-2.5 1.8a12 12 0 0 0 5.7 5.7L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/></svg>',
    "download": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/></svg>',
    "prev": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    "next": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
    "clock": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/></svg>',
    "external": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    "menu": '<svg class="icon-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg><svg class="icon-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
}

# ---------------------------------------------------------------- catalogue (from "Adhvik Fine Foods Catalog.pdf")
CATS = [
    dict(id="specialised-sauces", group="sauces", name="Specialised Sauces", img="specialised-sauces", photo="schezwan",
         desc="Signature global and Indo-Chinese sauces — from smoky barbecue to fiery peri peri — ready for retail shelves and restaurant kitchens.",
         items=["Schezwan Sauce", "Honey Chilli Sauce", "Salsa Mexicana", "Barbecue Sauce", "Sweet Chilli Sauce", "Peri Peri Garlic Sauce", "8 to 8 Sauce", "English Mustard"],
         sizes=["400 g", "1 kg"]),
    dict(id="hot-sauces-dips", group="sauces", name="Hot Sauces & Dips", img="hot-sauces-dips", photo="pizza-pasta",
         desc="Pizzeria-style bases and jalapeño heat in three styles — built for quick-service kitchens and food-service volumes.",
         items=["Pizza Pasta Sauce", "Pizza Topping", "Chilli Garlic Sauce", "Hot Jalapeño Sauce <small>(Green)</small>", "Hot Jalapeño Sauce <small>(Garlic)</small>", "Hot Jalapeño Sauce <small>(Smoky)</small>", "Hot Paprika Sauce"],
         sizes=["1 kg"]),
    dict(id="chinese-sauces", group="sauces", name="Chinese Sauces", img="chinese-sauces", photo="ketchup",
         desc="The everyday Indo-Chinese essentials, from single-serve sachets to 5 kg catering packs.",
         items=["Tomato Ketchup", "Green Chilli Sauce", "Red Chilli Sauce", "Soya Sauce", "Manchurian Sauce", "Hot Garlic Sauce", "Sweet & Sour Sauce"],
         sizes=["10 g", "40 g", "1 kg", "5 kg"]),
    dict(id="indian-chutneys", group="chutneys", name="Authentic Indian Chutneys", img="indian-chutneys", photo="chutneys",
         desc="Classic street-food chutneys made the traditional way — the perfect partner for samosas, chaat and snacks.",
         items=["Khatti Meethi Chutney <small>(Saunth)</small>", "Date Tamarind Chutney", "Imly Ginger Chutney", "Bhelpuri Chutney", "Dhania Pudina Chutney"],
         sizes=["15 g", "400 g", "1 kg", "5 kg"], jain=True, flag="Jain option"),
    dict(id="mango-chutney", group="chutneys", name="Mango Based Chutney", img="mango-chutney",
         desc="Sweet, tangy and hot mango preserves — a much-loved Indian accompaniment for every table.",
         items=["Mango Chutney <small>(Sweet &amp; Tangy)</small>", "Mango Sweet <small>(Sliced)</small>", "Hot Mango Chutney", "Mango Ginger Chutney"],
         sizes=["400 g", "1 kg"]),
    dict(id="pickles", group="chutneys", name="Pickles", img="pickles",
         desc="Traditional Indian achaar in portion cups through to family-size jars.",
         items=["Mixed Pickle", "Mango Pickle", "Green Chilli Pickle", "Lemon Sweet Pickle"],
         sizes=["15 g", "300 g", "400 g", "800 g"]),
    dict(id="cooking-paste", group="pastes", name="Cooking Pastes", img="cooking-paste",
         desc="Ready-to-cook bases that save prep time in busy kitchens while keeping authentic Indian flavour.",
         items=["Tomato Paste", "Tomato Makhni", "Onion Tomato", "Bhuna Masala", "Ginger Paste", "Garlic Paste", "Ginger Garlic Paste", "Sautéed Onion"],
         sizes=["1 kg"]),
    dict(id="honey", group="honey", name="Honey (Premium Quality)", img="honey",
         desc="Premium-quality honey in convenient portion packs for hotels, airlines and cafés, plus 1 kg glass jars.",
         items=["Tub-style sachets <small>— 8 g</small>", "Pots <small>— 15 g</small>", "Glass jars <small>— 1 kg</small>"],
         sizes=["8 g", "15 g", "1 kg"]),
    dict(id="fruit-syrups", group="syrups", name="Fruit Syrups", img="fruit-syrups",
         desc="Vibrant syrups for mocktails, shakes, desserts and cafés — including Indian favourites like Rasmalai and Rose.",
         items=["Blue Curaçao", "Bubble Gum", "Green Apple", "Grenadine", "Mint Mojito", "Rasmalai", "Rose", "Strawberry"],
         sizes=[]),
    dict(id="ice-tea-syrup", group="syrups", name="Ice Tea Syrups", img="ice-tea-syrup",
         desc="Mix-and-serve iced-tea concentrates for cafés, QSR counters and beverage menus.",
         items=["Lemon Ice Tea", "Peach Ice Tea", "Strawberry Ice Tea"],
         sizes=[]),
    dict(id="coffee-syrup", group="syrups", name="Coffee Syrups", img="coffee-syrup",
         desc="The three café classics for lattes, cold coffees and frappés.",
         items=["Caramel", "Hazelnut", "Vanilla"],
         sizes=[]),
]
GROUPS = [("all", "All products"), ("sauces", "Sauces"), ("chutneys", "Chutneys & Pickles"), ("pastes", "Cooking Pastes"), ("honey", "Honey"), ("syrups", "Syrups")]
TOTAL = sum(len(c["items"]) for c in CATS if c["id"] != "honey") + 1  # honey counted as one product

CERTS = [("brc", "BRC Global Standards"), ("fssc-22000", "FSSC 22000"), ("iso-22000", "ISO 22000 Food Safety"),
         ("iso-9001-sgs", "ISO 9001 (SGS)"), ("fssai", "FSSAI"), ("apeda", "APEDA")]


# ---------------------------------------------------------------- price list (SAMPLE prices — replace with real ones)
# (product, primary pack, carton size, offered price ₹, MRP ₹, GST %)
PRICES = [
    ("Chinese Sauces", "chinese-sauces", [
        ("Tomato Ketchup Sachet 10 g", "Laminate sachet", "1000 × 10 g", 0.75, 1.00, 5),
        ("Tomato Ketchup 1 kg", "PET bottle", "12 × 1 kg", 82.00, 135.00, 5),
        ("Tomato Ketchup 5 kg", "HDPE jerry can", "4 × 5 kg", 365.00, 520.00, 5),
        ("Green Chilli Sauce 1 kg", "PET bottle", "12 × 1 kg", 70.00, 115.00, 5),
        ("Red Chilli Sauce 1 kg", "PET bottle", "12 × 1 kg", 72.00, 118.00, 5),
        ("Soya Sauce 1 kg", "PET bottle", "12 × 1 kg", 65.00, 105.00, 5),
        ("Manchurian Sauce 1 kg", "Pouch", "12 × 1 kg", 95.00, 160.00, 5),
    ]),
    ("Specialised Sauces", "specialised-sauces", [
        ("Schezwan Sauce 400 g", "Multi-layer bottle", "24 × 400 g", 68.00, 120.00, 5),
        ("Schezwan Sauce 1 kg", "Pouch", "12 × 1 kg", 140.00, 230.00, 5),
        ("Peri Peri Garlic Sauce 1 kg", "Pouch", "12 × 1 kg", 165.00, 270.00, 5),
        ("Barbecue Sauce 1 kg", "PET bottle", "12 × 1 kg", 155.00, 250.00, 5),
        ("Sweet Chilli Sauce 1 kg", "PET bottle", "12 × 1 kg", 130.00, 215.00, 5),
    ]),
    ("Hot Sauces & Dips", "hot-sauces-dips", [
        ("Pizza Pasta Sauce 1 kg", "Pouch", "12 × 1 kg", 110.00, 180.00, 5),
        ("Chilli Garlic Sauce 1 kg", "Pouch", "12 × 1 kg", 120.00, 195.00, 5),
        ("Hot Jalapeño Sauce (Green) 1 kg", "PET bottle", "12 × 1 kg", 175.00, 285.00, 5),
    ]),
    ("Authentic Indian Chutneys", "indian-chutneys", [
        ("Khatti Meethi Chutney Sachet 15 g", "Laminate sachet", "800 × 15 g", 1.40, 2.00, 5),
        ("Dhania Pudina Chutney Sachet 15 g", "Laminate sachet", "800 × 15 g", 1.40, 2.00, 5),
        ("Date Tamarind Chutney 1 kg", "Pouch", "12 × 1 kg", 120.00, 195.00, 5),
        ("Bhelpuri Chutney 5 kg", "HDPE jerry can", "4 × 5 kg", 520.00, 780.00, 5),
    ]),
    ("Mango Chutney & Pickles", "mango-chutney", [
        ("Mango Chutney (Sweet & Tangy) 400 g", "Glass jar", "24 × 400 g", 85.00, 150.00, 5),
        ("Mixed Pickle Cup 15 g", "Portion cup", "500 × 15 g", 2.10, 3.00, 5),
        ("Mango Pickle 800 g", "PET jar", "12 × 800 g", 115.00, 190.00, 5),
    ]),
    ("Cooking Pastes", "cooking-paste", [
        ("Ginger Garlic Paste 1 kg", "Pouch", "12 × 1 kg", 88.00, 145.00, 5),
        ("Tomato Makhni 1 kg", "Pouch", "12 × 1 kg", 150.00, 245.00, 5),
        ("Bhuna Masala 1 kg", "Pouch", "12 × 1 kg", 160.00, 260.00, 5),
    ]),
    ("Honey", "honey", [
        ("Honey Tub 8 g", "Tub-style sachet", "500 × 8 g", 3.20, 5.00, 5),
        ("Honey Pot 15 g", "Portion pot", "400 × 15 g", 5.50, 8.00, 5),
        ("Honey 1 kg", "Glass jar", "12 × 1 kg", 320.00, 480.00, 5),
    ]),
    ("Syrups", "fruit-syrups", [
        ("Blue Curaçao Syrup 750 ml", "PET bottle", "12 × 750 ml", 210.00, 340.00, 18),
        ("Mint Mojito Syrup 750 ml", "PET bottle", "12 × 750 ml", 210.00, 340.00, 18),
        ("Peach Ice Tea Syrup 750 ml", "PET bottle", "12 × 750 ml", 220.00, 360.00, 18),
        ("Hazelnut Coffee Syrup 750 ml", "Glass bottle", "6 × 750 ml", 290.00, 450.00, 18),
    ]),
]


def price_section():
    def money(v):
        return f"{v:,.2f}"
    rows = []
    tabs = ['<button class="chip" type="button" data-ptab="all" aria-pressed="true">All</button>']
    n = 0
    for cat, cid, items in PRICES:
        tabs.append(f'<button class="chip" type="button" data-ptab="{cid}" aria-pressed="false">{cat}</button>')
        rows.append(f'<tr class="price-cat" data-pcat="{cid}"><th colspan="8" scope="colgroup">{cat}</th></tr>')
        for i, (name, pack, carton, price, mrp, gst) in enumerate(items, 1):
            n += 1
            off = round((1 - price / mrp) * 100)
            rows.append(
                f'<tr data-pcat="{cid}" data-name="{html.escape(name.lower())}">'
                f'<td class="c-no" data-l="S.No">{i}</td>'
                f'<td class="c-name" data-l="Product">{html.escape(name)}</td>'
                f'<td data-l="Primary pack">{pack}</td>'
                f'<td data-l="Carton size">{carton}</td>'
                f'<td class="c-num c-price" data-l="Offered price">₹{money(price)}</td>'
                f'<td class="c-num c-mrp" data-l="MRP"><s>₹{money(mrp)}</s> <span class="off">{off}% off</span></td>'
                f'<td class="c-num" data-l="GST">{gst}%</td>'
                f'<td class="c-act"><a class="btn btn--line btn--xs" href="contact.html?interest={html.escape(name).replace(" ", "+")}" data-enquire="{html.escape(name)}" data-category="{html.escape(cat)}" data-trigger="Price list — Enquire button">Enquire</a></td>'
                f'</tr>')
    return f"""
<section class="section section--tight price-section" id="availability">
  <div class="container">
    <div class="price-head reveal">
      <div>
        <span class="eyebrow">Immediate availability</span>
        <h2>Ready-to-ship price list</h2>
        <p>Carton prices for our most-requested packs. All prices are inclusive of GST and FOR delivered.</p>
      </div>
      <label class="price-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <span class="sr-only">Search products</span>
        <input type="search" id="price-search" placeholder="Search products…" autocomplete="off">
      </label>
    </div>
    <div class="price-tabs" role="toolbar" aria-label="Filter price list">{''.join(tabs)}</div>
    <div class="price-table-wrap reveal">
      <table class="price-table">
        <thead><tr><th scope="col">S.No</th><th scope="col">Product name</th><th scope="col">Primary pack</th><th scope="col">Carton size</th><th scope="col" class="c-num">Offered price</th><th scope="col" class="c-num">MRP</th><th scope="col" class="c-num">GST</th><th scope="col"><span class="sr-only">Enquire</span></th></tr></thead>
        <tbody>{''.join(rows)}</tbody>
      </table>
      <p class="price-empty" hidden>No products match your search. <button type="button" class="link-btn" data-enquire="" data-trigger="Price list — search with no results">Ask us about it</button></p>
    </div>
    <p class="price-note"><strong>Sample prices</strong> shown for illustration only — final prices, MOQs and export (FOB/CIF) quotes on request. {n} products listed.</p>
  </div>
</section>"""


NAV = [("index.html", "Home"), ("about.html", "About Us"), ("products.html", "Products"), ("offerings.html", "Offerings"), ("contact.html", "Contact Us")]


def catalogue_btn(cls="btn btn--line"):
    return f'<a class="{cls}" href="{CATALOGUE}" download>Download catalogue {I["download"]}</a>'


def soon(text):
    return f'<p class="soon">{text} coming soon</p>'


def head(title, desc, page):
    return f"""<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{html.escape(desc)}">
  <meta name="theme-color" content="#27386d">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{html.escape(title)}">
  <meta property="og:description" content="{html.escape(desc)}">
  <meta property="og:image" content="{NATURIN_BASE}{NATURIN['bottles'][0]}?width=1200">
  <link rel="icon" type="image/png" href="assets/img/favicon.png">
  <link rel="apple-touch-icon" href="assets/img/logo-mark.png">
  <link rel="preconnect" href="https://cdn.shopify.com">
  <link rel="preload" href="assets/fonts/manrope-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="assets/fonts/manrope-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="assets/css/style.css?v=202612261400">
  <style id="theme"></style>
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="container">
    <a class="brand" href="index.html" aria-label="Adhvik Fine Foods LLP — home">
      <img src="assets/img/logo-mark.png" alt="" width="472" height="309">
      <span class="brand__text"><span class="brand__name">ADHVIK FINE FOODS</span><span class="brand__sub">LLP</span></span>
    </a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Open menu">{I['menu']}</button>
    <nav class="nav" id="site-nav" aria-label="Main">
      {''.join(f'<a href="{h}"{" aria-current=\"page\"" if h == page else ""}>{t}</a>' for h, t in NAV)}
      <a class="btn btn--line btn--sm" href="offerings.html#private-label" data-enquire="Private label" data-category="Private label" data-trigger="Header — Private label button">Private label</a>
      <a class="btn btn--primary btn--sm" href="contact.html" data-enquire="" data-trigger="Header — Request a quote">Request a quote</a>
    </nav>
  </div>
</header>
<main id="main">
"""



def enquiry_fields(prefix, with_interest_select=False):
    opts = "".join(f'<option value="{c["name"]}">{c["name"]}</option>' for c in CATS)
    return f"""
        <div class="form-grid">
          <div class="field"><label for="{prefix}name">Your name <span class="req">*</span></label><input id="{prefix}name" name="name" type="text" autocomplete="name" required maxlength="100"></div>
          <div class="field"><label for="{prefix}company">Company</label><input id="{prefix}company" name="company" type="text" autocomplete="organization" maxlength="120"></div>
          <div class="field"><label for="{prefix}email">Email <span class="req">*</span></label><input id="{prefix}email" name="email" type="email" autocomplete="email" required maxlength="160"></div>
          <div class="field"><label for="{prefix}phone">Phone / WhatsApp <span class="req">*</span></label><input id="{prefix}phone" name="phone" type="tel" autocomplete="tel" required maxlength="30" pattern="[0-9+()\\-\\s]{{7,}}"></div>
          <div class="field"><label for="{prefix}country">Country / city <span class="req">*</span></label><input id="{prefix}country" name="country" type="text" autocomplete="country-name" required maxlength="80"></div>
          <div class="field"><label for="{prefix}interest">Product / category</label>
            <input id="{prefix}interest" name="interest" list="{prefix}interest-list" placeholder="e.g. Schezwan Sauce 1 kg" maxlength="120">
            <datalist id="{prefix}interest-list"><option value="General enquiry">{opts}<option value="Private label"><option value="Customised recipe"></datalist>
          </div>
          <div class="field field--full"><label for="{prefix}quantity">Quantity required</label><input id="{prefix}quantity" name="quantity" type="text" placeholder="e.g. 50 cartons / 1 container" maxlength="80"></div>
          <div class="field field--full"><label for="{prefix}message">Message</label><textarea id="{prefix}message" name="message" maxlength="2000" placeholder="Pack sizes, label language, delivery location…"></textarea></div>
          <input type="hidden" name="category" value="">
          <input type="hidden" name="trigger" value="{'Contact page form' if prefix == 'c-' else 'Pop-up form'}">
          <div class="hp" aria-hidden="true"><label for="{prefix}website">Website</label><input id="{prefix}website" name="website" type="text" tabindex="-1" autocomplete="off"></div>
        </div>"""


def modal_html():
    return f"""
<dialog class="modal" id="enquiry-modal" aria-labelledby="modal-title">
  <div class="modal__panel">
    <button class="modal__close" type="button" data-close aria-label="Close">{I['menu'].split('</svg>')[1]}</svg></button>
    <div class="modal__head">
      <span class="eyebrow">Contact us</span>
      <h2 id="modal-title">Send an enquiry</h2>
      <p>Tell us what you need and our team will get back to you with prices and availability.</p>
    </div>
    <form class="enquiry-form" data-source="Popup" novalidate>
      {enquiry_fields("m-")}
      <div class="form-actions">
        <button class="btn btn--primary" type="submit"><span class="btn-label">Send enquiry</span> {I['arrow']}</button>
        <small>We use your details only to respond to this enquiry.</small>
      </div>
      <div class="form-status" role="status" aria-live="polite"></div>
    </form>
  </div>
</dialog>
<a class="fab" href="contact.html" data-enquire="" data-trigger="Floating Contact us button" aria-label="Contact us">{I['mail']}<span>Contact us</span></a>
"""


def footer():
    cats = "".join(f'<a href="products.html#{c["id"]}">{c["name"]}</a>' for c in CATS[:7])
    return f"""</main>
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <a class="brand" href="index.html" aria-label="Adhvik Fine Foods LLP — home">
          <img src="assets/img/logo-mark.png" alt="" width="472" height="309">
          <span class="brand__text"><span class="brand__name">ADHVIK FINE FOODS</span><span class="brand__sub">LLP</span></span>
        </a>
        <p>Exporters &amp; representatives delivering a delectable range of Indian food products — globally. Private label, multilingual labelling and food-service packs.</p>
      </div>
      <div>
        <h4>Company</h4>
        <nav class="footer-links" aria-label="Footer">
          <a href="index.html">Home</a>
          <a href="about.html">About us</a>
          <a href="products.html">Products</a>
          <a href="offerings.html">Offerings</a>
          <a href="index.html#faq">FAQ</a>
          <a href="index.html#certifications">Certifications</a>
          <a href="contact.html">Contact us</a>
          <a href="{CATALOGUE}" download>Download catalogue</a>
        </nav>
      </div>
      <div>
        <h4>Products</h4>
        <nav class="footer-links" aria-label="Product categories">{cats}<a href="products.html">View full catalogue</a></nav>
      </div>
      <div>
        <h4>Contact info</h4>
        <address>
          Adhvik Fine Foods LLP<br>{'<br>'.join(ADDRESS_LINES[:3])}
          <br><a href="mailto:{EMAIL}">{EMAIL}</a>
          <br><a href="tel:{PHONE_TEL}">{PHONE}</a>
          <br><a href="{MAPS_URL}" target="_blank" rel="noopener">Open in Google Maps {I['external']}</a>
        </address>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© <span data-year>2026</span> Adhvik Fine Foods LLP. All rights reserved.</span>
      <span>Indian flavours, delivered worldwide <span class="palette-dots" aria-hidden="true"><i style="background:#70cbff"></i><i style="background:#f89206"></i><i style="background:#ffffc1"></i></span></span>
    </div>
  </div>
</footer>
{modal_html()}
<script src="assets/js/main.js?v=202612261400" defer></script>
</body>
</html>
"""


def cta_band():
    return f"""
<section class="section section--cta">
  <div class="container">
    <div class="cta-band reveal">
      <div style="position:relative;z-index:1">
        <span class="eyebrow">Let's work together</span>
        <h2>Your brand. Our kitchens. <em>Shipped worldwide.</em></h2>
        <p>Tell us your market, pack size and label language — we'll come back with samples and a quotation.</p>
      </div>
      <div class="cta-band__actions">
        <a class="btn btn--primary" href="contact.html" data-enquire="" data-trigger="Call to action — Start an enquiry">Start an enquiry {I['arrow']}</a>
        <a class="link-arrow link-arrow--light" href="products.html">Browse catalogue {I['arrow']}</a>
      </div>
    </div>
  </div>
</section>"""


def certs_section(bg="section--sage", eyebrow="Quality you can trust"):
    items = "".join(f'<div class="cert"><img src="assets/img/cert-{k}.png" alt="{n} logo" loading="lazy"><span>{n}</span></div>' for k, n in CERTS)
    return f"""
<section class="section {bg}" id="certifications">
  <div class="container">
    <div class="section-head section-head--center reveal">
      <span class="eyebrow">{eyebrow}</span>
      <h2>Certified manufacturing facilities</h2>
      <p>Our products are made in manufacturing facilities certified to internationally recognised food-safety and quality standards.</p>
    </div>
    <div class="certs reveal">{items}</div>
  </div>
</section>"""


SERVICES = [
    ("tag", "Private Label", "We deliver under <strong>your</strong> brand — your label, your identity, our proven recipes and production."),
    ("lang", "Multilingual Labels", "Product labels available in English, French &amp; Arabic. Based on volumes, we print labels in other languages too."),
    ("flask", "Customised Products", "We develop customised products to the buyer's own recipes, within specified timelines."),
    ("chef", "Food Services (HORECA)", "Pack sizes built for hotels, restaurants and caterers — sachets, 1 kg pouches, PET, HDPE &amp; glass bottles."),
]


def service_cards():
    return "".join(f'<article class="service-card reveal"><div class="service-card__icon">{I[i]}</div><h3>{t}</h3><p>{d}</p></article>' for i, t, d in SERVICES)


# ================================================================ SHARED SECTIONS
def faq_section():
    return f"""
<section class="section" id="faq">
  <div class="container">
    <div class="section-head section-head--center reveal">
      <span class="eyebrow">Good to know</span>
      <h2>Frequently asked questions</h2>
    </div>
    <div class="faq reveal">
      <details><summary>Can you supply products under our own brand?</summary><p>Yes. Private label is at the heart of what we do — we deliver products under your brand, across any range in our catalogue.</p></details>
      <details><summary>Which languages can you print labels in?</summary><p>Labels are available in English, French and Arabic. Based on volumes, we also undertake to print labels in other languages.</p></details>
      <details><summary>Can you make a product to our own recipe?</summary><p>Yes. We undertake customised products as per the buyer's recipes, within specified timelines.</p></details>
      <details><summary>Do you have Jain (no onion, no garlic) options?</summary><p>Yes — a Jain option is available for our authentic Indian chutney range.</p></details>
      <details><summary>Are your manufacturing facilities certified?</summary><p>Yes. Our manufacturing facilities are certified, including BRC Global Standards, FSSC 22000, ISO 22000, ISO 9001, FSSAI and APEDA. See the <a class="link-arrow" style="display:inline" href="#certifications">certifications</a>.</p></details>
    </div>
  </div>
</section>"""


WHY = [
    ("leaf", "Certified manufacturing", "Made in facilities certified to internationally recognised food-safety and quality standards."),
    ("tag", "Your brand on every pack", "Your label, your identity, our proven recipes and production."),
    ("flask", "Your recipe, or ours", "Pick from our range or send your own recipe, made within specified timelines."),
    ("lang", "Labels in your language", "Labels in English, French &amp; Arabic, with other languages based on volumes."),
    ("chef", "Sized for every channel", "From 8 g portion packs to 5 kg catering packs."),
    ("ship", "One partner, end to end", "From recipe and samples to labelling, packing and dispatch."),
]


def why_section():
    cards = "".join(f'<article class="why-card"><div class="service-card__icon">{I[i]}</div><h3>{t}</h3><p>{d}</p></article>' for i, t, d in WHY)
    return f"""
<section class="section" id="why-choose-us">
  <div class="container">
    <div class="section-head reveal">
      <span class="eyebrow">Why choose us</span>
      <h2>One partner from recipe to retail shelf</h2>
      <p>Flexible export services built around your brand, your market and your volumes.</p>
    </div>
    <div class="why-grid reveal">{cards}</div>
  </div>
</section>"""


def carousel(label, slides, count, cls=""):
    """Track of slides with arrows, dots and a pause button. main.js runs it; without JavaScript it can still be swiped."""
    dots = "".join(f'<button type="button" class="car-dot" data-go="{n}" aria-label="Go to slide {n + 1}"{" aria-current=\"true\"" if n == 0 else ""}></button>' for n in range(count))
    return f"""<div class="car {cls}" role="group" aria-roledescription="carousel" aria-label="{label}">
      <ul class="car-track">{slides}</ul>
      <button type="button" class="car-arrow car-arrow--prev" data-step="-1" aria-label="Previous slide">{I['prev']}</button>
      <button type="button" class="car-arrow car-arrow--next" data-step="1" aria-label="Next slide">{I['next']}</button>
      <div class="car-dots">{dots}<button type="button" class="car-pause" aria-label="Pause slide show"><svg class="i-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg><svg class="i-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg></button></div>
    </div>"""


def banner_section():
    def slide(photo_html, copy):
        return f'<li class="banner__slide"><div class="banner__copy">{copy}</div><div class="banner__photo">{photo_html}</div></li>'
    size = "(max-width: 960px) 100vw, 90vw"
    slides = slide(photo(HOME_BANNER, "Bottles of Honey Chilli Sauce, Tomato Ketchup, Pizza Pasta Sauce, Dhaniya Pudina Chutney and Chilli Garlic Sauce", size, 'fetchpriority="high"'), f"""
    <p class="eyebrow">Exporters &amp; Representatives · New Delhi</p>
    <h1>{TAGLINE}</h1>
    <p class="hero__lead">Sauces, chutneys, pickles, cooking pastes, honey and syrups for importers, retailers and food-service partners worldwide — under your brand or ours.</p>
    <div class="hero__ctas">
      <a class="btn btn--primary" href="products.html">Explore our products {I['arrow']}</a>
      {catalogue_btn()}
    </div>""")
    for img, alt, small, title, text, btn, href in BANNER_SLIDES:
        slides += slide(photo(img, alt, "(max-width: 960px) 100vw, 55vw"), f"""
    <p class="eyebrow">{small}</p>
    <h2 class="banner__title">{title}</h2>
    <p class="hero__lead">{text}</p>
    <div class="hero__ctas"><a class="btn btn--primary" href="{href}">{btn} {I['arrow']}</a></div>""")
    return f"""
<section class="banner">
    {carousel("Highlights", slides, len(BANNER_SLIDES) + 1, "car--banner")}
</section>"""


def slideshow_section():
    slides = "".join(f"""<li class="slide">
        <a class="slide__img" href="products.html#{cid}" tabindex="-1" aria-hidden="true">{photo(img, "", "(max-width: 640px) 100vw, 590px")}</a>
        <div class="slide__text"><h3>{t}</h3><p>{d}</p><a class="link-arrow" href="products.html#{cid}">View range {I['arrow']}</a></div>
      </li>""" for n, (img, t, d, cid) in enumerate(SLIDES, 1))
    return f"""
<section class="section section--sage" id="featured">
  <div class="container">
    <div class="slides-head reveal">
      <div><span class="eyebrow">Featured products</span><h2>A taste of our range</h2></div>
    </div>
    {carousel("Featured products", slides, len(SLIDES), "car--products reveal")}
  </div>
</section>"""


def contact_section():
    return f"""
<section class="section" id="contact-info">
  <div class="container contact-grid contact-grid--home">
    <div class="info-card reveal">
      <span class="eyebrow">Contact info</span>
      <h2>Talk to our export team</h2>
      {info_list()}
      <a class="btn btn--primary" href="contact.html" data-enquire="" data-trigger="Home — Contact info">Send an enquiry {I['arrow']}</a>
    </div>
    <div class="reveal" id="location">
      <span class="eyebrow">Location</span>
      {map_block()}
    </div>
  </div>
</section>"""


def info_list():
    return f"""<ul class="info-list">
        <li><span class="info-list__icon">{I['mail']}</span><div><strong>Email</strong><span><a href="mailto:{EMAIL}">{EMAIL}</a></span></div></li>
        <li><span class="info-list__icon">{I['phone']}</span><div><strong>Phone</strong><span><a href="tel:{PHONE_TEL}">{PHONE}</a></span></div></li>
        <li><span class="info-list__icon">{I['pin']}</span><div><strong>Office</strong><address>{'<br>'.join(ADDRESS_LINES)}</address></div></li>
      </ul>"""


def map_block():
    return f"""<div class="map-frame"><iframe title="Map showing Adhvik Fine Foods LLP, Darya Ganj, New Delhi" src="{MAPS_EMBED}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
      <p style="margin:1.1rem 0 0"><a class="btn btn--light btn--sm" href="{MAPS_URL}" target="_blank" rel="noopener">Get directions {I['external']}</a></p>"""


# ================================================================ HOME
def page_home():
    body = f"""
{banner_section()}

<section class="section" id="about">
  <div class="container split">
    <figure class="about__media reveal">{photo("table", "Sauces, sachets and snacks around a gift box", "(max-width: 960px) 100vw, 860px")}</figure>
    <div class="reveal">
      <span class="eyebrow">About us</span>
      <h2>Delectable Indian food, <em>delivered globally</em></h2>
      <p>At Adhvik Fine Foods LLP, we aim to deliver the delectable range of Indian food products to the world. From our base in New Delhi we work as exporters and representatives — connecting certified Indian manufacturing with importers, distributors, retailers and food-service businesses abroad.</p>
      <p>Whether you need a ready range under our label, your own private-label brand, or a product built to your recipe, we handle it end to end — including labels in the language of your market.</p>
      <p style="margin-top:1.8rem"><a class="link-arrow" href="about.html">More about us {I['arrow']}</a></p>
    </div>
  </div>
</section>
{slideshow_section()}
{why_section()}
{faq_section()}
{certs_section()}
{contact_section()}
"""
    return head("Adhvik Fine Foods LLP — Indian Sauces, Chutneys & Syrups Exporter", "Adhvik Fine Foods LLP, New Delhi — exporters and representatives of Indian sauces, chutneys, pickles, cooking pastes, honey and syrups. Private label, multilingual labels and HORECA packs.", "index.html") + body + footer()


# ================================================================ ABOUT
def page_about():
    founders = "".join(f"""<article class="founder"><img src="assets/img/{f['photo']}" alt="{f['name']}" loading="lazy"><h3>{f['name']}</h3><p class="founder__role">{f['role']}</p><p>{f['bio']}</p></article>""" for f in FOUNDERS)
    body = f"""
<section class="page-hero">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span>About Us</span></nav>
    <span class="eyebrow">About us</span>
    <h1>Delectable Indian food, delivered globally</h1>
    <p>Exporters and representatives of Indian food products, based in New Delhi.</p>
  </div>
</section>

<section class="section">
  <div class="container about-pair">
    <div class="reveal" id="mission"><span class="eyebrow">Our mission</span>{f'<p class="statement">{MISSION}</p>' if MISSION else soon("Mission statement")}</div>
    <div class="reveal" id="vision"><span class="eyebrow">Our vision</span>{f'<p class="statement">{VISION}</p>' if VISION else soon("Vision statement")}</div>
  </div>
</section>

<section class="section section--sage" id="specialisation">
  <div class="container split">
    <figure class="about__media reveal">{photo("box", "Box of sauces and sachets with momos and fries", "(max-width: 960px) 100vw, 560px")}</figure>
    <div class="reveal">
      <span class="eyebrow">Our specialisation</span>
      <h2>Indian flavours, made for your market</h2>
      {f'<p>{SPECIALISATION}</p>' if SPECIALISATION else soon("Our specialisation")}
      <div class="stats">
        <div class="stat"><div class="stat__num">{len(CATS)}</div><p class="stat__label">Product categories</p></div>
        <div class="stat"><div class="stat__num">{TOTAL}<sup>+</sup></div><p class="stat__label">Sauces, chutneys, pastes &amp; syrups</p></div>
        <div class="stat"><div class="stat__num">8 g<sup>→</sup>5 kg</div><p class="stat__label">From single-serve sachets to catering packs</p></div>
        <div class="stat"><div class="stat__num">3<sup>+</sup></div><p class="stat__label">Label languages: English, French &amp; Arabic</p></div>
      </div>
    </div>
  </div>
</section>

<section class="section" id="founders">
  <div class="container">
    <div class="section-head reveal"><span class="eyebrow">About the founders</span><h2>The people behind Adhvik</h2></div>
    {f'<div class="founders">{founders}</div>' if founders else soon("Founder profiles")}
  </div>
</section>
<div id="manufacturing"></div>
{certs_section(eyebrow="Manufacturing")}
{cta_band()}
"""
    return head("About Us — Adhvik Fine Foods LLP", "Adhvik Fine Foods LLP, New Delhi — our mission, vision, specialisation, founders and certified manufacturing.", "about.html") + body + footer()


# ================================================================ PRODUCTS
def page_products():
    chips = []
    for g, label in GROUPS:
        n = len(CATS) if g == "all" else sum(1 for c in CATS if c["group"] == g)
        chips.append(f'<button class="chip" type="button" data-filter="{g}" aria-pressed="{"true" if g == "all" else "false"}">{label}<span class="count">{n}</span></button>')
    blocks = []
    for c in CATS:
        def _plain(t):
            return re.sub(r"<[^>]+>", "", t).replace("&amp;", "&").replace("— ", "").strip()
        items = "".join(
            f'<li><span>{it}</span><button type="button" class="li-enquire" data-enquire="{html.escape(_plain(it) if c["id"] != "honey" else "Honey " + _plain(it))}" data-category="{c["name"]}" data-trigger="Products page — product list">Enquire</button></li>'
            for it in c["items"])
        if c["sizes"]:
            sizes = '<span class="product-meta__label">Available in</span>' + "".join(f'<span class="size-pill">{s}</span>' for s in c["sizes"])
        else:
            sizes = '<span class="product-meta__label">Pack sizes</span><span class="size-pill">On request</span>'
        jain = f'<div class="product-meta"><span class="note-pill">{I["leaf"]}Jain option available — no onion, no garlic</span></div>' if c.get("jain") else ""
        kicker = dict(GROUPS)[c["group"]]
        blocks.append(f"""<article class="product-block reveal" id="{c['id']}" data-group="{c['group']}">
  <div class="product-block__img{' product-block__img--square' if c.get('photo') else ''}">{photo(c.get('photo') or c['img'] + '.webp', c['name'], "(max-width: 960px) 100vw, 480px")}</div>
  <div>
    <div class="product-block__head"><div><span class="product-block__kicker">{kicker}</span><h2>{c['name']}</h2></div></div>
    <p class="product-block__desc">{c['desc']}</p>
    <ul class="product-list">{items}</ul>
    <div class="product-meta">{sizes}</div>
    {jain}
    <div class="product-block__foot">
      <a class="btn btn--primary btn--sm" href="contact.html?interest={c['name'].replace(' ','+').replace('&','%26')}" data-enquire="{c['name']}" data-category="{c['name']}" data-trigger="Products page — Enquire about range">Enquire about {c['name']} {I['arrow']}</a>
      <a class="btn btn--ghost btn--sm" href="offerings.html#private-label">Private label this range</a>
    </div>
  </div>
</article>""")
    pl_strip = f"""<aside class="pl-strip reveal">
  <div><strong>Want these under your own brand?</strong><p>Every range here is available for private label, with labels in English, French or Arabic.</p></div>
  <a class="btn btn--primary" href="contact.html?interest=Private+label" data-enquire="Private label" data-category="Private label" data-trigger="Products page — Private label banner">Start your private label {I['arrow']}</a>
</aside>"""
    body = f"""
<section class="products-banner">
  <div class="products-banner__copy">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span>Products</span></nav>
    <h1>{TOTAL}+ Indian products across {len(CATS)} categories</h1>
    <p>Sauces, dips, chutneys, pickles, cooking pastes, honey and beverage syrups — every range available under your brand, in the pack size your market needs.</p>
    {catalogue_btn("btn btn--light")}
  </div>
  <div class="products-banner__photos" aria-hidden="true">{''.join(photo(k, "", "(max-width: 960px) 34vw, 320px", "") for k in ("schezwan", "hot-sauces-dips.webp", "chutneys", "fruit-syrups.webp", "ketchup", "cooking-paste.webp"))}</div>
</section>
<div class="filter-bar" id="catalogue"><div class="container" role="toolbar" aria-label="Filter categories">{''.join(chips)}</div></div>
<section class="section" style="padding-top:clamp(2rem,4vw,3rem)">
  <div class="container">{''.join(blocks[:3])}{pl_strip}{''.join(blocks[3:])}</div>
</section>
{price_section()}
{cta_band()}
"""
    return head("Products — Adhvik Fine Foods LLP", "Full catalogue of Adhvik Fine Foods LLP: specialised sauces, hot sauces & dips, Chinese sauces, Indian chutneys, mango chutney, pickles, cooking pastes, honey, fruit, ice tea and coffee syrups.", "products.html") + body + footer()


# ================================================================ OFFERINGS
def page_offerings():
    body = f"""
<section class="page-hero">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span>Offerings</span></nav>
    <span class="eyebrow">Offerings</span>
    <h1>Export services shaped around your brand</h1>
    <p>Private label, multilingual labelling, customised recipes and food-service packs — all from one partner.</p>
  </div>
</section>

<section class="section">
  <div class="container">
    <div class="feature-row reveal" id="private-label">
      <div class="feature-row__media">{photo("bottles", "Five bottled sauces and chutneys on a table", "(max-width: 960px) 100vw, 640px")}</div>
      <div>
        <span class="feature-row__num">01 — Private Label</span>
        <h2>We deliver under your brand</h2>
        <p>Build your own sauce, chutney or syrup line without building a factory. Choose from our catalogue and we'll produce and pack it under your brand identity.</p>
        <ul class="ticks"><li>Any range from our {len(CATS)}-category catalogue</li><li>Retail and food-service pack formats</li><li>Produced in certified manufacturing facilities</li></ul>
        <p style="margin-top:1.8rem"><a class="btn btn--primary" href="contact.html?interest=Private+label" data-enquire="Private label" data-category="Private label" data-trigger="Offerings page — Private label section">Start your private label {I['arrow']}</a></p>
      </div>
    </div>
    <div class="feature-row reveal" id="labels">
      <div class="feature-row__media" style="aspect-ratio:1">{photo("chutneys", "Khatti Meethi and Dhaniya Pudina Chutney bottles with English and Hindi labels", "(max-width: 960px) 100vw, 560px")}</div>
      <div>
        <span class="feature-row__num">02 — Product Labels</span>
        <h2>Labels in the language of your market</h2>
        <p>Product labels are available in English, French and Arabic. Based on volumes, we also undertake to print labels in other languages.</p>
        <div class="lang-row"><span class="lang"><b>EN</b>English</span><span class="lang"><b>FR</b>Français</span><span class="lang"><b>AR</b>العربية</span><span class="lang lang--more"><b>+</b>More on volume</span></div>
      </div>
    </div>
    <div class="feature-row reveal" id="customised">
      <div class="feature-row__media"><img src="assets/img/cooking-paste.webp" alt="Tomato makhni gravy in a copper pot" loading="lazy"></div>
      <div>
        <span class="feature-row__num">03 — Customised Products</span>
        <h2>Your recipe, made to order</h2>
        <p>Have a signature flavour? We undertake customised products as per the buyer's recipes, delivered within specified timelines.</p>
        <ul class="ticks"><li>Develop to your recipe and specification</li><li>Sample approval before production</li><li>Committed, specified timelines</li></ul>
      </div>
    </div>
    <div class="feature-row reveal" id="horeca">
      <div class="feature-row__media"><img src="assets/img/honey.webp" alt="Honey portion packs and jars" loading="lazy"></div>
      <div>
        <span class="feature-row__num">04 — Food Services (HORECA)</span>
        <h2>Pack sizes for hotels, restaurants &amp; caterers</h2>
        <p>We deliver products in a wide range of pack sizes for food service — from single-serve sachets to 1 kg pouches and bottles.</p>
        <ul class="ticks"><li>Sachets of 10 g and 15 g</li><li>1 kg pouches</li><li>PET, HDPE &amp; glass bottles</li><li>400 g multi-layer retail bottles</li></ul>
      </div>
    </div>
  </div>
</section>

<section class="section section--sage" id="pack-formats">
  <div class="container">
    <div class="section-head reveal">
      <span class="eyebrow">Pack formats</span>
      <h2>Available sizes by category</h2>
      <p>Standard sizes from our current catalogue. Need something else? Ask us — we'll advise what's possible for your volumes.</p>
    </div>
    <div class="table-wrap reveal">
      <table class="spec-table">
        <thead><tr><th scope="col">Category</th><th scope="col">Available sizes</th><th scope="col">Products</th></tr></thead>
        <tbody>
          {''.join(f'<tr><td><a href="products.html#{c["id"]}">{c["name"]}</a></td><td>{", ".join(c["sizes"]) if c["sizes"] else "On request"}{" · Jain option" if c.get("jain") else ""}</td><td>{len(c["items"]) if c["id"] != "honey" else "Premium honey"}</td></tr>' for c in CATS)}
        </tbody>
      </table>
    </div>
  </div>
</section>

<section class="section section--navy" id="pack-range">
  <div class="container">
    <div class="section-head reveal">
      <span class="eyebrow">Pack formats</span>
      <h2>Sized for every channel</h2>
      <p>From portion-controlled sachets for airlines and cafés to bulk packs for commercial kitchens.</p>
    </div>
    <div class="packs">
      <div class="pack reveal"><div class="pack__size">8–15<small>g</small></div><h3>Sachets, tubs &amp; pots</h3><p>Single-serve 10 g &amp; 15 g sachets, 8 g honey tubs and 15 g portion pots for food service.</p></div>
      <div class="pack reveal"><div class="pack__size">400<small>g</small></div><h3>Retail bottles</h3><p>Multi-layer retail bottles ready for supermarket and grocery shelves.</p></div>
      <div class="pack reveal"><div class="pack__size">1<small>kg</small></div><h3>Pouches, bottles &amp; jars</h3><p>1 kg pouches, PET, HDPE &amp; glass bottles, and glass honey jars for HORECA.</p></div>
      <div class="pack reveal"><div class="pack__size">5<small>kg</small></div><h3>Catering packs</h3><p>Bulk packs of selected chutneys and Chinese sauces for high-volume kitchens.</p></div>
    </div>
  </div>
</section>

<section class="section" id="process">
  <div class="container">
    <div class="section-head section-head--center reveal">
      <span class="eyebrow">How it works</span>
      <h2>From enquiry to export</h2>
    </div>
    <div class="steps">
      <div class="step reveal"><div class="step__num"></div><h3>Share your brief</h3><p>Tell us the products, market, pack sizes and label language you need.</p></div>
      <div class="step reveal"><div class="step__num"></div><h3>Recipe &amp; samples</h3><p>Choose from our range or send your own recipe — we prepare samples for approval.</p></div>
      <div class="step reveal"><div class="step__num"></div><h3>Label &amp; pack</h3><p>Your brand, your language and the right format for retail or food service.</p></div>
      <div class="step reveal"><div class="step__num"></div><h3>Produce &amp; ship</h3><p>Manufactured in certified facilities and dispatched within agreed timelines.</p></div>
    </div>
  </div>
</section>
{cta_band()}
"""
    return head("Offerings — Private Label & Export | Adhvik Fine Foods LLP", "Private label, multilingual product labels (English, French, Arabic), customised products and HORECA food-service packs from Adhvik Fine Foods LLP.", "offerings.html") + body + footer()


# ================================================================ CONTACT
def page_contact():
    opts = "".join(f'<option value="{c["id"]}">{c["name"]}</option>' for c in CATS)
    services = "".join(f'<label><input type="checkbox" name="service" value="{s}"> {s}</label>' for s in ["Private label", "Multilingual labels", "Customised recipe", "HORECA packs"])
    body = f"""
<section class="page-hero">
  <div class="container">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span>Contact Us</span></nav>
    <span class="eyebrow">Contact us</span>
    <h1>Let's talk about your next shipment</h1>
    <p>Share a few details and our export team will get back to you with samples, pricing and timelines.</p>
  </div>
</section>

<section class="section">
  <div class="container contact-grid">
    <aside class="info-card reveal">
      <h2>Adhvik Fine Foods LLP</h2>
      <p>Exporters &amp; Representatives</p>
      {info_list()}
      {map_block()}
    </aside>

    <div class="form-card reveal">
      <h2>Send an enquiry</h2>
      <p>Fields marked <span style="color:var(--saffron-deep)">*</span> are required.</p>
      <form id="enquiry-form" class="enquiry-form" data-source="Contact page" novalidate>
        {enquiry_fields("c-")}
        <div class="form-actions">
          <button class="btn btn--primary" type="submit"><span class="btn-label">Send enquiry</span> {I['arrow']}</button>
          <small>We use your details only to respond to this enquiry.</small>
        </div>
        <div class="form-status" role="status" aria-live="polite"></div>
      </form>
    </div>
  </div>
</section>
{certs_section("section--sage")}
"""
    return head("Contact — Adhvik Fine Foods LLP", "Contact Adhvik Fine Foods LLP, LG-5 Ganpati Bhawan, 4675/21 Ansari Road, Darya Ganj, New Delhi 110002 for export, private-label and food-service enquiries.", "contact.html") + body + footer()


def page_404():
    body = f"""
<section class="not-found">
  <div class="container">
    <div class="not-found__code">4<span>0</span>4</div>
    <h1 style="font-size:clamp(1.8rem,3vw,2.4rem)">This page has gone off the menu</h1>
    <p style="color:var(--muted);max-width:480px;margin:0 auto 2rem">The page you're looking for doesn't exist. Try one of these instead:</p>
    <div style="display:flex;flex-wrap:wrap;gap:.8rem;justify-content:center">
      <a class="btn btn--primary" href="index.html">Back to home</a>
      <a class="btn btn--ghost" href="products.html">View products</a>
      <a class="btn btn--ghost" href="contact.html">Contact us</a>
    </div>
  </div>
</section>"""
    return head("Page not found — Adhvik Fine Foods LLP", "Page not found.", "") + body + footer()


# The old address keeps working: links and bookmarks to services.html land on the new page.
REDIRECT = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Offerings — Adhvik Fine Foods LLP</title>
<link rel="canonical" href="offerings"><script>location.replace("offerings" + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0; url=offerings"></noscript></head>
<body><a href="offerings">Go to Offerings</a></body></html>
"""

def clean_links(page):
    """about.html -> about and index.html -> ./ (GitHub Pages finds the .html file by itself)."""
    page = re.sub(r'href="index\.html([#?"])', r'href="./\1', page)
    return re.sub(r'href="([a-z]+)\.html([#?"])', r'href="\1\2', page)


if __name__ == "__main__":
    EDITS = editable.load(OUT / "content/edits.json")  # changes made in the admin panel
    for name, fn in [("index.html", page_home), ("about.html", page_about), ("products.html", page_products), ("offerings.html", page_offerings), ("contact.html", page_contact), ("404.html", page_404)]:
        (OUT / name).write_text(clean_links(editable.process(fn(), name.removesuffix(".html"), EDITS)), encoding="utf-8")
        print("wrote", name)
    print("total products:", TOTAL)
    (OUT / "services.html").write_text(REDIRECT, encoding="utf-8")
