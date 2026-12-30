// De retentieregels van het gemeentelijke archief.
//
// Het archief toont niet alles. Een motie van meer dan twee jaar geleden
// blijft alleen zichtbaar als er iets mee gebeurd is: een raadsstemming,
// reacties, stemmen, handtekeningen of andere burgeractiviteit. Oude
// moties zonder activiteit verdwijnen uit het overzicht.
//
// De regels staan in views, zodat de API, de teller in de gemeentetabel
// en het opschoning-script dezelfde grens gebruiken.
//
// Dit bestand heeft geen databasebijwerkingen, zodat api/tools/
// controle_retentie.py de SQL kan vergelijken met die in
// scraper/archief_beheer.py zonder de database aan te raken.

// Woorden waaruit blijkt dat de raad een besluit nam.
export const BESLUITWOORDEN = [
  "aangenomen", "afgewezen", "verworpen", "goedgekeurd", "afgekeurd",
  "unaniem", "eenduidig", "aanvaard", "geamendeerd", "gestemd", "geweigerd",
];

// Woorden waaruit blijkt dat het stuk is afgerond. Deze tellen alleen
// bij een korte status: een lange tekst is een toezegging-kroniek, geen
// raadsbesluit.
export const AFHANDELWOORDEN = [
  "afgehandeld", "afgerond", "uitgevoerd", "afgedaan", "in uitvoering",
];

export const AFHANDEL_MAX_LENGTE = 200;

// De statuspijler: een tekstueel raadsbesluit ("unaniem aangenomen",
// "amendement verworpen") toont een stemming aan, ook zonder telling.
// "niet aangenomen" is geen besluit, dus de ontkenning wordt uitgehaald.
//
// De woordenlijst staat identiek in scraper/archief_beheer.py. De SQL die
// hieruit komt moet woordelijk gelijk zijn, anders ziet de API en het
// opschoning-script een ander archief. api/tools/controle_retentie.py
// vergelijkt beide.
export function retentieStatusPijler(prefix) {
  const s = `LOWER(COALESCE(${prefix}status, ''))`;
  const delen = [];
  for (const w of BESLUITWOORDEN) {
    delen.push(
      `(${s} LIKE '%${w}%' AND ${s} NOT LIKE '%niet ${w}%' AND ${s} NOT LIKE '%nooit ${w}%')`);
  }
  for (const w of AFHANDELWOORDEN) {
    delen.push(
      `(${s} LIKE '%${w}%' AND LENGTH(COALESCE(${prefix}status, '')) <= ${AFHANDEL_MAX_LENGTE} AND ${s} NOT LIKE '%niet ${w}%' AND ${s} NOT LIKE '%nooit ${w}%')`);
  }
  return delen.join("\n   OR ");
}

// De voorwaarden waaronder een gemeentelijke motie zichtbaar blijft.
// prefix is "g." in de view en "" in de losse statements.
export function retentieVoorwaarden(prefix) {
  const p = prefix;
  return `${p}motion_datum IS NULL
   OR ${p}motion_datum = ''
   OR ${p}motion_datum >= date('now','-2 years')
   OR CAST(COALESCE(NULLIF(${p}aantal_stemmen, ''), '0') AS INTEGER) > 0
   OR ${retentieStatusPijler(p)}
   OR EXISTS (SELECT 1 FROM motions m WHERE m.id = 'nb-' || ${p}notubiz_id
              AND (COALESCE(m.reaction_count, 0) > 0 OR COALESCE(m.participant_count, 0) > 0))
   OR EXISTS (SELECT 1 FROM motion_votes v WHERE v.motion_id = ${p}notubiz_id OR v.motion_id = 'nb-' || ${p}notubiz_id)
   OR EXISTS (SELECT 1 FROM motion_comments c WHERE c.motion_id = ${p}notubiz_id OR c.motion_id = 'nb-' || ${p}notubiz_id)
   OR EXISTS (SELECT 1 FROM motion_signatures s WHERE s.motion_id = ${p}notubiz_id OR s.motion_id = 'nb-' || ${p}notubiz_id)
   OR EXISTS (SELECT 1 FROM user_activities ua WHERE ua.related_motion_id = ${p}notubiz_id OR ua.related_motion_id = 'nb-' || ${p}notubiz_id)`;
}

export const RETENTIE_VIEW_SQL = `CREATE VIEW gemeente_moties_zichtbaar AS
SELECT g.* FROM gemeente_moties g
WHERE ${retentieVoorwaarden("g.")}`;

export const MOTIONS_VIEW_SQL = `CREATE VIEW motions_zichtbaar AS
SELECT m.* FROM motions m
WHERE m.id NOT LIKE 'nb-%'
   OR EXISTS (SELECT 1 FROM gemeente_moties_zichtbaar g WHERE g.notubiz_id = substr(m.id, 4))
   OR EXISTS (SELECT 1 FROM motion_votes v WHERE v.motion_id = m.id)
   OR EXISTS (SELECT 1 FROM motion_comments c WHERE c.motion_id = m.id)
   OR EXISTS (SELECT 1 FROM motion_signatures s WHERE s.motion_id = m.id)
   OR EXISTS (SELECT 1 FROM user_activities ua WHERE ua.related_motion_id = m.id)`;
