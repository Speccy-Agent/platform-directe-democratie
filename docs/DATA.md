# Data erin krijgen

Dit document beschrijft hoe het platform zijn moties opslaat en wat je moet
aanleveren om ze te tonen. De code bevat geen scraper: hoe je aan moties komt,
is jouw zaak. Dit is de vorm waarin ze erin moeten.

Alles hier is afgeleid uit de werkende code (`api/src/columns.json`,
`api/src/db.js`, `api/src/query.js`, `api/src/retentie.js`,
`api/src/authorization.js` en de frontend-hooks). Controleer het tegen die
bestanden als je twijfelt.

## Het datamodel in één alinea

Eén motie bestaat uit twee rijen in twee tabellen. De **archiefrij** in
`gemeente_moties` bevat de gegevens zoals ze bij de bron vandaan komen: titel,
indiener, partij, stemming, document-URL. De **platformrij** in `motions`
bevat wat het platform er zelf bij verzint: een leesbare samenvatting, een
slak, een beleidsveld, een video. De koppeling loopt via het id: de platformrij
heet `nb-<notubiz_id>`. De archiefrij is genoeg om een motie te tonen. De
platformrij is optioneel en voegt de interactiekant toe.

## Stap 1: de archiefrij (verplicht)

Tabel `gemeente_moties`, primaire sleutel `notubiz_id`. Alle kolommen zijn
TEXT of REAL; er is geen `NOT NULL` in de zin dat de database het afdwingt,
maar een lege waarde betekent wel dat een onderdeel van de interface leeg
blijft.

Minimaal nodig voor een motie die verschijnt, gevonden wordt en filterbaar is:

| Kolom | Type | Waarom |
|---|---|---|
| `notubiz_id` | TEXT | De primaire sleutel. Uniek. Zie de waarschuwing hieronder. |
| `gemeente_slug` | TEXT | De scope-filter. Hoofdletterongevoelig vergeleken. |
| `gemeente` | TEXT | De leesbare naam, bijvoorbeeld `Utrecht`. |
| `title` | TEXT | De titel. |
| `motion_type` | TEXT | Zonder waarde valt de motie buiten het typefilter. |
| `status` | TEXT | Zonder waarde valt de motie buiten het statusfilter. |
| `motion_datum` | TEXT | `YYYY-MM-DD`. Bepaalt of de motie zichtbaar is, zie de retentie. |

De overige kolommen, met wat ze doen:

| Kolom | Type | Betekenis |
|---|---|---|
| `motion_date` | TEXT | De ruwe datum zoals de bron hem levert. Soms een vergaderingstekst in plaats van een datum. Gebruik `motion_datum` voor berekeningen. |
| `indiener` | TEXT | Wie de motie indiende. |
| `medeondertekenaars` | TEXT | Leden die de motie medeondertekenden. |
| `portefeuillehouder` | TEXT | De wethouder die erover gaat. |
| `partij` | TEXT | De partij van de indiener. |
| `commissie` | TEXT | De commissie waarin de motie zat. |
| `nummer` | TEXT | Het kenmerk van de motie, bijvoorbeeld `2026-114`. |
| `beleidsveld` | TEXT | Het ruwe beleidsveld van de bron. Elke gemeente schrijft hier iets anders. Gebruik `policy_field` voor de canonieke waarde. |
| `policy_field` | TEXT | Het canonieke beleidsveld, een van de veertien uit de taxonomie. Leeg als het onderwerp niet te bepalen was. |
| `toelichting` | TEXT | De toelichting bij de motie. |
| `main_document_url` | TEXT | De URL van het motie-stuk (meestal een PDF). |
| `main_document_name` | TEXT | De bestandsnaam daarbij. |
| `answer_document_url` | TEXT | De URL van het antwoord van het college. |
| `status_bron` | TEXT | De URL van het bewijs van de status: besluitenlijst, raadsverslag of statusoverzicht. |
| `raadsvergaderingsdatum` | TEXT | De datum van de raadsvergadering waarin de motie is behandeld. |
| `bron` | TEXT | Waar de rij vandaan komt, bijvoorbeeld de naam van je importscript. |
| `stem_voor` | REAL | Stemmen voor. |
| `stem_tegen` | REAL | Stemmen tegen. |
| `stem_onthouden` | REAL | Onthoudingen. |
| `aantal_stemmen` | REAL | Het totaal. Meer dan nul maakt een oude motie zichtbaar. |
| `document_text` | TEXT | De volledige tekst uit het PDF. |
| `document_text_status` | TEXT | `ok`, `leeg` of `fout`. |
| `simple_description` | TEXT | De burger-vriendelijke versie van de tekst. |
| `simple_status` | TEXT | `bezig`, `ok` of `leeg`. |
| `tekst_venster` | TEXT | De ruwe tekst uit het tekstvenster van de bron. |

### Let op bij `notubiz_id`

In productie is `notubiz_id` een mix van getallen en slug-achtige strings. Het
is een TEXT-kolom en de code doet er geen integer-conversie op. Doe dat
zelf ook niet: `0123` en `123` zijn twee verschillende moties.

Je mag je eigen id kiezen. Het hoeft niet op NotuBiz te lijken. Het enige dat
vastligt is dat de platformrij ernaar verwijst met het voorvoegsel `nb-`.

### De gemeentetabel

Voor het gemeenten-overzicht vul je ook `gemeenten`:

| Kolom | Type | Betekenis |
|---|---|---|
| `slug` | TEXT | De slug, gelijk aan `gemeente_slug` in de archiefrij. |
| `gemeente` | TEXT | De leesbare naam. |
| `aantal` | REAL | Het aantal moties van deze gemeente. |
| `org_id` | REAL | Het id van de organisatie bij de bron. Mag leeg of 0 zijn. |
| `laatste_crawl` | TEXT | Datum van de laatste import. |

## Stap 2: de platformrij (optioneel)

Tabel `motions`. Deze rij draagt wat het archief niet levert. Laat je hem weg,
dan verschijnt de motie in het archief zonder samenvatting, zonder slak en
zonder video.

Het id is `nb-<notubiz_id>`. De andere verplichte velden:

| Kolom | Type | Betekenis |
|---|---|---|
| `id` | TEXT | `nb-<notubiz_id>`. |
| `title` | TEXT | De titel. |
| `slug` | TEXT | De URL-slak. Uniek. Zie `generateSlug` in `app/src/lib/supabase.ts`. |
| `gemeente` | TEXT | De leesbare gemeentenaam. |
| `type` | TEXT | Een van de app-types, zie hieronder. |
| `status` | TEXT | Een van de app-statussen, zie hieronder. |
| `category` | TEXT | Het hoofdbeleidsveld. Dit bepaalt de kleur van de kaart. |
| `short_description` | TEXT | De korte samenvatting. |
| `full_description` | TEXT | De volledige tekst. |
| `voting_enabled` | INTEGER | 1 als er gestemd mag worden, anders 0. |

Optioneel: `policy_fields` (de volledige lijst beleidsvelden als tekst),
`simplified_description`, `deadline_date`, `submission_date`,
`required_signatures`, `council_member_name`, `party_name`, `submitter_name`,
`video_url`, `video_type`, `is_draft`, `user_id`, `participant_count`,
`reaction_count`, `days_remaining`, `author`, `created_at`, `updated_at`.

`user_id` is de eigenaar van een burgermotie. De server vult die zelf in bij
het aanmaken. Zet hem niet bij een archiefmotie: die komt uit het archief en
heeft geen burger-eigenaar.

## Beleidsvelden

De taxonomie staat in `app/src/constants/policyFields.ts`. Er zijn er
veertien:

```
Bestuur                        Milieubeheer
Bouwen en wonen                Ruimtelijke ordening
Cultuur en recreatie           Sport en vrije tijd
Zorg en welzijn                Werk en inkomen
Onderwijs en jeugd             Economie en ondernemerschap
Verkeer en vervoer             Planning en control
Openbare orde en veiligheid    Gemeentelijke belastingen
```

In het archief heet het canonieke veld `policy_field`. In de platformrij heet
het hoofdbeleidsveld `category`, met de volledige lijst in `policy_fields`.

**Waarom er één hoofdbeleidsveld is.** Dat is de hele propositie van het
platform: zoeken op onderwerp in plaats van op woord. Een motie over
fietsenstallingen bij het station hoort onder `Verkeer en vervoer`, ook als
het woord "fiets" er niet in staat. Het hoofdbeleidsveld bepaalt de kleur van
de kaart en het filter.

**Dit is een productkeuze, geen technische noodzaak.** De veertien velden
komen uit de Nederlandse gemeentelijke praktijk. Een fork in een ander land of
op een andere bestuurslaag vervangt de lijst. Doe dat op één plek: het
TypeScript-bestand. De Python-kopieën die de productie gebruikt, zitten in
`api/tools/` en zijn niet meegeleverd.

## Types en statussen

De filters leiden hun opties uit de data af en vergelijken
hoofdletterongevoelig. Er zijn twee soorten moties met elk hun eigen
waarden.

Archiefmoties (`gemeente_moties`):

| `motion_type` | `status` |
|---|---|
| `Motie` | `Onbekend` |
| `Amendement` | `Aangenomen` |
| | `Verworpen` |
| | `Ingetrokken` |
| | `Niet in stemming gebracht` |

`Niet in stemming gebracht` is een echte uitkomst: het college heeft de motie
overgenomen, waardoor er geen stemming was. Dat is geen `Verworpen` en geen
`Onbekend`.

Platformmoties (`motions`):

| `type` | `status` |
|---|---|
| `burgermotie` | `Concept`, `Ingediend`, `Lopend`, `Op agenda` |
| `raadsmotie` | `Zoekt steun`, `Quorum bereikt`, `Akkoord` |
| `burgerinitiatief` | `Afgerond`, `Geweigerd` |

Bij het indienen bepaalt de rol van het account het type: een burger dient een
burgermotie in, een raadslid of griffier een raadsmotie. De waarde die de
client meestuurt wordt genegeerd, behalve bij beheerders en moderators.

## Waarom je oude moties niet terugziet

Het archief toont niet alles. De API leest `gemeente_moties` via de view
`gemeente_moties_zichtbaar`, en die past een retentieregel toe
(`api/src/retentie.js`):

Een motie blijft zichtbaar als **een** van deze geldt:

- `motion_datum` is leeg of `NULL`
- `motion_datum` valt binnen de laatste twee jaar
- `aantal_stemmen` is groter dan nul
- de `status` bevat een besluitwoord (`aangenomen`, `verworpen`,
  `afgewezen`, `goedgekeurd`, `unaniem`, `geamendeerd`, `gestemd`,
  `afgehandeld`, `afgerond`, `uitgevoerd`, `afgedaan`, `in uitvoering`),
  waarbij `niet <woord>` en `nooit <woord>` niet meetellen
- er is burgeractiviteit: stemmen, reacties, handtekeningen of een
  activiteitenregel die naar deze motie verwijst

Importeer je een motie van drie jaar geleden zonder stemming en zonder
besluitwoord in de status, dan staat hij in de database en verschijnt hij
nergens. Dat is geen bug. Geef zo'n motie een `status` met een besluitwoord,
of zet `aantal_stemmen` op het werkelijke aantal.

Eén uitzondering: wie een directe link naar één motie opvraagt, krijgt de
echte tabel in plaats van de view. Een gedeelde link naar een oude motie
blijft dus werken. Alleen het overzicht wordt opgeschoond.

Voor de platformrij geldt hetzelfde: `motions_zichtbaar` toont een rij met een
`nb-`-id alleen als de bijbehorende archiefmotie zichtbaar is, of als er
activiteit op de platformrij zelf staat.

## Schrijven: via de API of rechtstreeks

**Rechtstreeks in SQLite** is de eenvoudigste route voor bulk-import. Het
script `tools/import_motions.mjs` doet dat. Het DB-pad staat in
`api/src/db.js`: `COMOTIE_DATA_DIR`, met als default `api/data/comotie.db`.
Gebruik `node:sqlite` (`DatabaseSync`), net als de API.

**Via de API** kan ook: `POST /api/q/<tabel>` met een insert. Maar een
schrijfactie loopt langs `authorizeWrite` in `api/src/authorization.js`, en
die eist:

- een ingelogde sessie (`401` als die ontbreekt)
- een bevestigd e-mailadres (`403` als dat ontbreekt), tenzij het account
  beheerder of moderator is
- voor `motions`: het type wordt afgeleid uit de rol van het account, de
  clientwaarde wordt genegeerd

Voor een import van duizenden moties is dat omslachtig. Schrijf dan
rechtstreeks.

## Een minimaal werkend voorbeeld

Eén archiefrij. Hiermee verschijnt de motie in het archief, is hij vindbaar op
gemeente en filterbaar op type en status:

```json
{
  "notubiz_id": "demo-0001",
  "gemeente_slug": "utrecht",
  "gemeente": "Utrecht",
  "title": "Meer fietsenstallingen bij het station",
  "motion_date": "12-11-2026",
  "motion_type": "Motie",
  "status": "Aangenomen",
  "indiener": "J. de Vries",
  "medeondertekenaars": "",
  "portefeuillehouder": "Wethouder A. Bakker",
  "beleidsveld": "",
  "toelichting": "De raad verzoekt het college om bij het station extra fietsenstallingen te realiseren.",
  "nummer": "2026-114",
  "partij": "GroenLinks",
  "commissie": "Mobiliteit",
  "main_document_url": "https://example.org/motie-2026-114.pdf",
  "main_document_name": "motie-2026-114.pdf",
  "answer_document_url": "",
  "bron": "handmatig",
  "stem_voor": 24,
  "stem_tegen": 8,
  "stem_onthouden": 3,
  "aantal_stemmen": 35,
  "status_bron": "",
  "raadsvergaderingsdatum": "2026-11-26",
  "motion_datum": "2026-11-12",
  "policy_field": "Verkeer en vervoer"
}
```

Wil je er een platformrij bij, dan is dit de minimale vorm:

```json
{
  "id": "nb-demo-0001",
  "title": "Meer fietsenstallingen bij het station",
  "slug": "meer-fietsenstallingen-bij-het-station",
  "gemeente": "Utrecht",
  "type": "burgermotie",
  "status": "Afgerond",
  "category": "Verkeer en vervoer",
  "policy_fields": "Verkeer en vervoer",
  "short_description": "De raad vraagt om extra fietsenstallingen bij het station.",
  "full_description": "De raad verzoekt het college om bij het station extra fietsenstallingen te realiseren.",
  "voting_enabled": 1
}
```

En de bijbehorende regel in `gemeenten`:

```json
{ "slug": "utrecht", "gemeente": "Utrecht", "aantal": 1, "org_id": 0, "laatste_crawl": "2026-12-30" }
```

## De overige tabellen

Deze hoef je niet te vullen voor een werkend archief. Ze vullen zichzelf
zodra er mensen meedoen.

| Tabel | Wat erin staat |
|---|---|
| `motion_votes` | Stemmen van gebruikers op een motie. `motion_id` mag zowel het `notubiz_id` als het `nb-`-id zijn. |
| `motion_comments` | Reacties, met `parent_comment_id` voor antwoorden. |
| `motion_signatures` | Handtekeningen onder een burgerinitiatief. |
| `motion_attachments` | Bijlagen bij een motie. |
| `motion_takeups` | Welk raadslid een motie oppakt. |
| `comment_upvotes`, `comment_downvotes` | Stemmen op reacties. |
| `profiles` | Gebruikersprofielen. Aangemaakt door de server bij de eerste aanmelding. |
| `notifications` | Meldingen per gebruiker. |
| `user_activities` | Activiteitenlog, dat meetelt voor de retentie. |
| `site_images` | Beheerbare site-afbeeldingen. |
| `dao_ideeen`, `dao_taken`, `dao_comments`, `dao_idee_votes`, `dao_comment_votes`, `dao_events` | De community-module. |

`motion_votes`, `motion_comments`, `motion_signatures` en `user_activities`
verwijzen met `motion_id` naar een motie. De code accepteert beide vormen: het
`notubiz_id` en het `nb-`-id. Doe hetzelfde in je eigen queries, anders zie je
de helft van de activiteit niet.
