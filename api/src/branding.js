// Branding: alle gebruikerszichtbare verwijzingen naar de naam, het
// domein en de mailadressen lopen via dit bestand. Een fork zet de
// env-vars en voert meteen de eigen naam.
//
// De defaults zijn CoMotie: de repo heet zelf CoMotie, en een deploy
// zonder env-vars moet exact het huidige gedrag opleveren.

export const brand = {
  name:            process.env.BRAND_NAME            || "CoMotie",
  publicUrl:       (process.env.BRAND_PUBLIC_URL     || "https://comotie.nl").replace(/\/$/, ""),
  domain:          process.env.BRAND_DOMAIN          || "comotie.nl",
  contactEmail:    process.env.BRAND_CONTACT_EMAIL   || "info@comotie.nl",
  noreplyEmail:    process.env.BRAND_NOREPLY_EMAIL   || "noreply@comotie.nl",
  dataController:  process.env.BRAND_DATA_CONTROLLER || "CoMotie",
  dataControllerEmail: process.env.BRAND_DATA_CONTROLLER_EMAIL || "info@comotie.nl",
};
