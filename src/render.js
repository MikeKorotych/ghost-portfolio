// Turns the templates into complete HTML documents. vite.config.js calls this
// for every page, in dev and in the build, so the site needs no framework and
// works before (and without) any JavaScript.
import { CONTACTS, LANGS, PRODUCTS, SITE, paths } from "./content/site.js";
import uk from "./content/uk.js";
import en from "./content/en.js";
import { esc } from "./html.js";
import { city } from "./template.js";
import year from "./data/contributions.json" with { type: "json" };

export const texts = { uk, en };

// Only the fonts of the first screen; the CSS asks for the rest.
const FONTS = {
  uk: ["iosevka/files/iosevka-cyrillic-400-normal", "iosevka/files/iosevka-latin-400-normal"],
  en: ["share-tech-mono/files/share-tech-mono-latin-400-normal"],
};
const preloadFonts = (lang) =>
  FONTS[lang].map((file) => `<link rel="preload" as="font" type="font/woff2" href="/node_modules/@fontsource/${file}.woff2" crossorigin>`).join("\n");

// Runs before the first paint: the main button must match the device at once.
const DEVICE = `(function(){var u=navigator.userAgent,d=document.documentElement;d.dataset.os=/Android/.test(u)?"android":/iPhone|iPad|iPod/.test(u)||(/Mac/.test(u)&&navigator.maxTouchPoints>1)?"ios":/Mac/.test(u)?"mac":"other";d.classList.add("js")})()`;

function person(t) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: t.fullName,
    url: SITE,
    image: `${SITE}/art/me.webp`,
    jobTitle: "Full-Stack Product Engineer",
    address: { "@type": "PostalAddress", addressLocality: "Kyiv", addressCountry: "UA" },
    sameAs: CONTACTS.filter((c) => c.name !== "Telegram").map((c) => c.href),
    owns: PRODUCTS.map((p) => ({ "@type": "SoftwareApplication", name: t.products[p.key].name, url: p.url })),
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

// The HUD needs WebGL, the scripts and `translate` on its own, which Chrome
// knows since 104. If one is missing, or does not come in time, the city stays
// a plain page: nothing on it exists only in 3D. A
// browser that knows WebGL but cannot start it is caught later, in main.js:
// trying it here would hold up the first paint for everybody else.
const LIVE = `(function(){var d=document.documentElement.classList;function plain(){d.contains("ready")||d.remove("live")}if(!window.WebGL2RenderingContext||!CSS.supports("translate","0"))return;d.add("live");addEventListener("error",function(e){e.target.tagName==="SCRIPT"&&plain()},true);setTimeout(plain,20000)})()`;

export function renderPage(lang) {
  const t = texts[lang];
  if (!t) throw new Error(`Unknown language "${lang}"`);
  const url = SITE + paths[lang];
  const alternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${paths[l]}">`).join("\n");
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.description)}">
<meta name="theme-color" content="#030807">
<link rel="canonical" href="${url}">
${alternates}
<link rel="alternate" hreflang="x-default" href="${SITE}${paths.uk}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${t.ogLocale}">
<meta property="og:title" content="${esc(t.ogTitle)}">
<meta property="og:description" content="${esc(t.ogDescription)}">
<meta property="og:image" content="${SITE}/og-${lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=2">
${preloadFonts(lang)}
<script>${DEVICE};${LIVE}</script>
<link rel="stylesheet" href="/src/style.css">
${person(t)}
</head>
<body>
${city(t, year)}
<script type="module" src="/src/main.js"></script>
</body>
</html>
`;
}
