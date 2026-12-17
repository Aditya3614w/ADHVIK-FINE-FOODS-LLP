# Adhvik Fine Foods LLP — website

Static, responsive website (HTML + CSS + a little vanilla JS). No build step and no dependencies. Open `index.html` in a browser, or host the folder anywhere.

## Pages
- `index.html`: home (hero, about, services, product range, pack formats, process, certifications)
- `products.html`: full catalogue with category filters
- `services.html`: private label, multilingual labels, customised products, HORECA, pack-size table, FAQ
- `contact.html`: address, map and enquiry form
- `404.html`: friendly not-found page

## Brand
- Colours: `#70cbff` · `#27386d` · `#f89206` · `#ffffc1` · `#f0f0d4` · `#ffe7c2` (CSS variables at the top of `assets/css/style.css`)
- Fonts are self-hosted in `assets/fonts`: Open Sauce One (body), Montserrat ExtraBold (logotype) and Playfair Display (headings, standing in for Boston Angel). To use Boston Angel, add its `.woff2` to `assets/fonts` and point the `Playfair Display` `@font-face` rules at it.

## Enquiry form: one-time setup
Open `assets/js/main.js` and fill in:

```js
const CONTACT = {
  email: "sales@yourdomain.com",
  whatsapp: "91XXXXXXXXXX"
};
```

With an email set, the form opens the visitor's email app with the enquiry already filled in. With only WhatsApp set, it opens WhatsApp. If both are blank, the form shows the enquiry text with a Copy button.

## Publish on GitHub Pages
Go to Settings → Pages, choose "Deploy from a branch", then pick `main` and `/ (root)`.
