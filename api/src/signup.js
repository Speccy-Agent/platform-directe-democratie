// Het IP van de aanroeper; nginx zet X-Forwarded-For.
//
// Dit is het enige dat hier nog nodig is: de aanmelding zelf staat in
// auth_routes.js. De registratie bij Supabase is over; accounts en
// wachtwoorden staan in onze eigen database.

/** Het IP van de aanroeper; nginx zet X-Forwarded-For. */
export function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "onbekend";
}
