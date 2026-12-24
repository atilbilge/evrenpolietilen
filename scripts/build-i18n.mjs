import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const baseHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

// Extract I18N, PRODUCTS, and GALLERY constants cleanly from app.js
const dataMatch = appJs.match(/const WA_NUMBER[\s\S]*?(?=const CATEGORY_ICONS)/);
if (!dataMatch) {
  throw new Error('Could not extract I18N/PRODUCTS/GALLERY from app.js');
}
const sandbox = {};
vm.runInNewContext(`${dataMatch[0]}\nthis.I18N = I18N; this.PRODUCTS = PRODUCTS; this.GALLERY = GALLERY;`, sandbox);
const { I18N, PRODUCTS, GALLERY } = sandbox;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

const LANG_CONFIG = {
  en: {
    dir: 'ltr',
    url: 'https://evrenpolietilen.com/en/',
    path: '/en/',
    ogLocale: 'en_US',
    pdfHref: '/assets/evren-polietilen-urun-listesi-en.pdf',
    pdfFile: 'Evren-Polietilen-Product-List-EN.pdf',
    brandAria: 'Evren Polietilen Home',
    catalogName: 'HDPE & LDPE Polyethylene Raw Material Grades',
  },
  ar: {
    dir: 'rtl',
    url: 'https://evrenpolietilen.com/ar/',
    path: '/ar/',
    ogLocale: 'ar_AR',
    pdfHref: '/assets/evren-polietilen-urun-listesi-ar.pdf',
    pdfFile: 'Evren-Polietilen-Product-List-AR.pdf',
    brandAria: 'إيفرين بولي إيثيلين الصفحة الرئيسية',
    catalogName: 'درجات وأكواد خام HDPE و LDPE',
  },
};

for (const lang of ['en', 'ar']) {
  const cfg = LANG_CONFIG[lang];
  const t = I18N[lang];
  let html = baseHtml;

  // 1. HTML lang & dir
  html = html.replace('<html lang="tr" dir="ltr">', `<html lang="${lang}" dir="${cfg.dir}">`);

  // 2. Title, description, canonical, OG, Twitter
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(t.pageTitle)}</title>`);
  html = html.replace(
    /<meta name="description"\s+content="[^"]*">/,
    `<meta name="description"\n    content="${escapeAttr(t.pageDesc)}">`
  );
  html = html.replace(
    '<link rel="canonical" href="https://evrenpolietilen.com/">',
    `<link rel="canonical" href="${cfg.url}">`
  );
  html = html.replace(
    '<meta property="og:locale" content="tr_TR">',
    `<meta property="og:locale" content="${cfg.ogLocale}">`
  );
  html = html.replace(
    '<meta property="og:url" content="https://evrenpolietilen.com/">',
    `<meta property="og:url" content="${cfg.url}">`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*">/,
    `<meta property="og:title" content="${escapeAttr(t.pageTitle)}">`
  );
  html = html.replace(
    /<meta property="og:description"\s+content="[^"]*">/,
    `<meta property="og:description"\n    content="${escapeAttr(t.pageDesc)}">`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*">/,
    `<meta name="twitter:title" content="${escapeAttr(t.pageTitle)}">`
  );
  html = html.replace(
    /<meta name="twitter:description"\s+content="[^"]*">/,
    `<meta name="twitter:description"\n    content="${escapeAttr(t.pageDesc)}">`
  );

  // 3. Localize JSON-LD FAQPage & ItemList
  html = html.replace(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
    (_, jsonStr) => {
      const data = JSON.parse(jsonStr);
      const faq = data['@graph'].find((n) => n['@type'] === 'FAQPage');
      if (faq) {
        faq['@id'] = `${cfg.url}#faq`;
        faq.mainEntity = [1, 2, 3, 4, 5, 6].map((n) => ({
          '@type': 'Question',
          name: t[`faq${n}Q`],
          acceptedAnswer: {
            '@type': 'Answer',
            text: t[`faq${n}A`],
          },
        }));
      }
      const catalog = data['@graph'].find((n) => n['@type'] === 'ItemList');
      if (catalog) {
        catalog['@id'] = `${cfg.url}#catalog`;
        catalog.name = cfg.catalogName;
        catalog.itemListElement = PRODUCTS.map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: p.title[lang],
        }));
      }
      return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2)}\n  </script>`;
    }
  );

  // 4. Brand home link
  html = html.replace(
    '<a href="/" class="brand" aria-label="Evren Polietilen Ana Sayfa">',
    `<a href="${cfg.path}" class="brand" aria-label="${escapeAttr(cfg.brandAria)}">`
  );

  // 5. Active language switcher button
  html = html.replace(
    /<div class="lang-switcher"[\s\S]*?<\/div>/,
    `<div class="lang-switcher" role="group" aria-label="Language">\n` +
      `        <button type="button" class="lang-btn${lang === 'tr' ? ' is-active' : ''}" data-lang="tr" aria-pressed="${lang === 'tr'}">TR</button>\n` +
      `        <button type="button" class="lang-btn${lang === 'en' ? ' is-active' : ''}" data-lang="en" aria-pressed="${lang === 'en'}">EN</button>\n` +
      `        <button type="button" class="lang-btn${lang === 'ar' ? ' is-active' : ''}" data-lang="ar" aria-pressed="${lang === 'ar'}">AR</button>\n` +
      `      </div>`
  );

  // 6. PDF download links
  html = html.replaceAll(
    'href="/assets/evren-polietilen-urun-listesi-tr.pdf" download="Evren-Polietilen-Urun-Listesi-TR.pdf"',
    `href="${cfg.pdfHref}" download="${cfg.pdfFile}"`
  );

  // 7. Pre-render all data-i18n text content
  html = html.replace(
    /(<[a-zA-Z0-9-]+\b[^>]*\bdata-i18n="([^"]+)"[^>]*>)([\s\S]*?)(<\/[a-zA-Z0-9-]+>)/g,
    (match, openTag, key, inner, closeTag) => {
      if (!t[key] || inner.includes('<')) return match;
      return `${openTag}${escapeHtml(t[key])}${closeTag}`;
    }
  );

  // 8. Pre-render all data-i18n-placeholder attributes
  html = html.replace(
    /(<[a-zA-Z0-9-]+\b[^>]*\bdata-i18n-placeholder="([^"]+)"[^>]*>)/g,
    (tag, _full, key) => {
      if (!t[key]) return tag;
      return tag.replace(/placeholder="[^"]*"/, `placeholder="${escapeAttr(t[key])}"`);
    }
  );

  // 9. Localize static gallery captions & alt text
  GALLERY.forEach((item) => {
    const trCap = item.caption.tr;
    const locCap = item.caption[lang];
    if (trCap && locCap) {
      html = html.replaceAll(`aria-label="${trCap}"`, `aria-label="${escapeAttr(locCap)}"`);
      html = html.replaceAll(`alt="${trCap}"`, `alt="${escapeAttr(locCap)}"`);
      html = html.replaceAll(
        `<span class="gallery-caption-bar">${trCap}</span>`,
        `<span class="gallery-caption-bar">${escapeHtml(locCap)}</span>`
      );
    }
  });

  // 10. Right-align SVG map tooltip bullets & text in Arabic RTL
  if (lang === 'ar') {
    html = html.replace(
      /<g class="map-tooltip-inner">([\s\S]*?)<\/g>/g,
      (block, inner) => {
        const wMatch = inner.match(/<rect width="(\d+)"/);
        if (!wMatch) return block;
        const w = Number(wMatch[1]);
        const updated = inner
          .replace(/<circle cx="12"/, `<circle cx="${w - 12}"`)
          .replaceAll('<text x="21"', `<text x="${w - 21}" text-anchor="start" direction="rtl"`);
        return `<g class="map-tooltip-inner">${updated}</g>`;
      }
    );
  }

  const outDir = path.join(ROOT, lang);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  console.log(`Built ${lang}/index.html (${(html.length / 1024).toFixed(1)} KB)`);
}
