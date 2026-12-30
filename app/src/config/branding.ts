// Branding voor de frontend. Een fork zet de VITE_-env-vars en voert
// meteen de eigen naam. Lees docs/BRANDING.md voor de volledige lijst.
//
// De defaults zijn CoMotie, zodat een build zonder env-vars exact het
// huidige gedrag oplevert.
//
// `import.meta.env` bestaat ook buiten de Vite-build (vite.config.ts leest
// hier `brandDefaults`); daar is het undefined en valt terug op de defaults.

const env = (import.meta.env || {}) as Record<string, string | undefined>;

export const brandDefaults = {
  name: "CoMotie",
  publicUrl: "https://comotie.nl",
  twitter: "@comotie",
};

export const brand = {
  name:          env.VITE_BRAND_NAME          || brandDefaults.name,
  publicUrl:     env.VITE_BRAND_PUBLIC_URL     || brandDefaults.publicUrl,
  contactEmail:  env.VITE_BRAND_CONTACT_EMAIL  || "info@comotie.nl",
  dataController:      env.VITE_BRAND_DATA_CONTROLLER       || "CoMotie",
  dataControllerEmail: env.VITE_BRAND_DATA_CONTROLLER_EMAIL || "info@comotie.nl",
  // ?? in plaats van ||: een fork zonder X-account zet bewust een lege
  // waarde en krijgt dan geen twitter:site-tag in plaats van de default.
  twitter:       env.VITE_BRAND_TWITTER ?? brandDefaults.twitter,
};
