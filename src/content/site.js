// Facts that do not depend on the language: addresses, files, technologies.
// Texts live next door in uk.js and en.js.

export const SITE = "https://korotych-portfolio-tau.vercel.app";

export const LANGS = ["uk", "en"];

export const paths = { uk: "/", en: "/en/" };

// `accent` colours the second line on the screen of the product, nothing else.
// In the order they were born. `born` is the day of the first commit.
// `os` decides which button is the main one for the visitor’s device.
// `phone`: its address is worth opening on a phone, so the card has a QR code.
export const PRODUCTS = [
  {
    id: "brain-trainer",
    key: "brain",
    accent: "#8b90a0",
    born: "2025-10-11",
    icon: "/art/icons/brain.webp",
    url: "https://app-brain-trainer.vercel.app/",
    phone: true,
    buttons: [
      { label: "ios", os: "ios", href: "https://apps.apple.com/app/id6775983220" },
      { label: "android", os: "android", href: "https://play.google.com/store/apps/details?id=com.yrovchanen.BrainTrainer" },
    ],
    shots: {
      uk: ["brain-uk-1", "brain-uk-2", "brain-uk-3", "brain-uk-4"],
      en: ["brain-en-1", "brain-en-2", "brain-en-3", "brain-en-4"],
    },
  },
  {
    id: "sayful",
    key: "sayful",
    accent: "#ffb52e",
    born: "2026-04-29",
    icon: "/art/icons/sayful.webp",
    url: "https://sayful.app/",
    buttons: [{ label: "sayful", os: "any", href: "https://sayful.app/" }],
    shots: { uk: ["sayful-1", "sayful-2"] },
  },
  {
    id: "brocallory",
    key: "brocallory",
    accent: "#4fc08d",
    born: "2026-08-01",
    icon: "/art/icons/brocallory.webp",
    url: "https://www.brocallory.app/",
    phone: true,
    buttons: [
      { label: "ios", os: "ios", href: "https://apps.apple.com/app/id6809888594" },
      { label: "android", os: "android", href: "https://play.google.com/store/apps/details?id=com.mikekorotych.brocallory" },
    ],
    shots: { uk: ["brocallory-1", "brocallory-2", "brocallory-3", "brocallory-4"] },
  },
  {
    id: "svitlo",
    key: "svitlo",
    accent: "#ffbe5c",
    born: "2026-11-19",
    icon: "/art/icons/svitlo.webp",
    url: "https://apps.apple.com/app/id6846397101",
    phone: true,
    buttons: [
      { label: "ios", os: "ios", href: "https://apps.apple.com/app/id6846397101" },
      { label: "android", os: "android", href: "https://play.google.com/store/apps/details?id=com.mikekorotych.svitlo" },
      { label: "mac", os: "mac", href: "https://svitlo-mac.vercel.app/" },
    ],
    shots: { uk: ["svitlo-1", "svitlo-2", "svitlo-3", "svitlo-4"] },
  },
  {
    id: "molfary",
    key: "molfary",
    accent: "#e8b65a",
    born: "2026-12-22",
    icon: "/art/icons/molfary.svg",
    url: "https://molfary.vercel.app/",
    phone: true,
    buttons: [{ label: "play", os: "any", href: "https://molfary.vercel.app/" }],
    shots: { uk: ["molfary-1", "molfary-3", "molfary-2", "molfary-4"] },
  },
  {
    id: "zapas",
    key: "zapas",
    accent: "#ffaf28",
    born: "2026-12-25",
    icon: "/art/icons/zapas.webp",
    url: "https://github.com/MikeKorotych/zapas",
    buttons: [
      { label: "mac", os: "mac", href: "https://github.com/MikeKorotych/zapas/releases/latest" },
      { label: "github", os: "any", href: "https://github.com/MikeKorotych/zapas" },
    ],
    shots: { uk: ["zapas-uk-1", "zapas-uk-2"], en: ["zapas-en-1", "zapas-en-2"] },
  },
  {
    id: "puls",
    key: "puls",
    accent: "#73dace",
    born: "2026-12-25",
    icon: "/art/icons/puls.webp",
    url: "https://github.com/MikeKorotych/puls",
    buttons: [
      { label: "mac", os: "mac", href: "https://github.com/MikeKorotych/puls/releases/latest" },
      { label: "github", os: "any", href: "https://github.com/MikeKorotych/puls" },
    ],
    shots: { uk: ["puls-uk-1", "puls-uk-2"], en: ["puls-en-1", "puls-en-2"] },
  },
];

export const CONTACTS = [
  { name: "Telegram", href: "https://t.me/kievchanen" },
  { name: "Threads", href: "https://www.threads.com/@kievchanen" },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/mykhailo-korotych" },
  { name: "GitHub", href: "https://github.com/MikeKorotych" },
  { name: "X", href: "https://x.com/kievchanen" },
];
