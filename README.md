# Platform directe democratie

Deze repository bevat **CoMotie**, een platform dat gemeentelijke moties
verzamelt en publiek inzichtelijk maakt. Je zoekt niet op woorden maar op
onderwerp: elke motie krijgt één hoofdbeleidsveld en de volledige lijst
beleidsvelden daarnaast, zodat een onderwerp als "Bouwen en wonen" alle moties
oplevert die er echt over gaan. Bezoekers kunnen stemmen, reageren en een
motie ondertekenen, en de site toont de status van een motie (ingediend,
aangenomen, verworpen) met de bron erbij.

Deze repository is de publieke versie: de code, het schema en de
documentatie, zonder de gegevens en zonder de ophaalautomatisering. Een fork
kan ermee starten en de eigen naam voeren.

## Snel starten

Vereist **Node 22 of hoger**: de API gebruikt `node:sqlite` uit de standaard-
bibliotheek. De API heeft **geen npm-dependencies**, dus er is niets te
installeren in `api/`.

```bash
git clone <repo-url> platform-directe-democratie && cd platform-directe-democratie
cp .env.example api/.env
node api/src/server.js
cd app && npm ci --legacy-peer-deps && npm run dev
```

Die `--legacy-peer-deps` is nodig: `package.json` vraagt `date-fns@^4.1.0`,
terwijl `react-day-picker@8.10.1` `date-fns@^2.28.0 || ^3.0.0` wil. npm weigert
die combinatie standaard. Met de vlag installeert het gewoon.

De API luistert op `http://127.0.0.1:8787` (zie `PORT` en `HOST` in `api/.env`),
de frontend op `http://localhost:8080`. De database `api/data/comotie.db` wordt
bij de eerste start aangemaakt en is dan leeg. In `api/.env` staat
`COMOTIE_MAIL_MODE=console`: mails worden dan gelogd in plaats van verstuurd,
zodat aanmelden en bevestigen werkt zonder SMTP-relay.

De frontend praat standaard met `/api` op de eigen oorsprong. Draait de API
lokaal, zet dan in `app/.env`:

```
VITE_COMOTIE_API=http://127.0.0.1:8787/api
```

Om te zien wat de site doet met inhoud:

```bash
node tools/seed_demo.mjs --write
```

En om te lezen wat er nog niet is ingesteld:

```bash
node tools/fork-check.mjs
```

## Architectuur in het kort

| Onderdeel | Wat het is |
|---|---|
| `api/` | Node + SQLite. Geen dependencies, eigen auth (scrypt + httpOnly-cookie), eigen SMTP-client. Start met `node api/src/server.js`. |
| `app/` | React + Vite + Tailwind. Praat met de API via `app/src/integrations/comotie-api/`. |
| `api/tools/generate_schema.py` | Schema-generator: `api/tools/schema.json` → `api/src/schema.sql`. De API draait de resulterende DDL bij elke start. |

## Je eigen naam

De naam, het domein, de mailadressen en de verwerkingsverantwoordelijke staan op
één plek: `api/src/branding.js` en `app/src/config/branding.ts`. Beide lezen
uit de omgeving, met de huidige CoMotie-waarden als default. Een fork zet de
env-vars en voert meteen de eigen naam. Wat je moet vervangen, en wat er
daarnaast aan beeldmateriaal en kleur hoort, staat in `docs/BRANDING.md`.

## Data erin krijgen

De database is leeg na de eerste start. `docs/DATA.md` beschrijft het
datacontract: de tabellen, de verplichte velden en de waarden die de interface
verwacht. `tools/import_motions.mjs` zet een JSON- of CSV-bestand met eigen
moties in de database, `tools/seed_demo.mjs` zet drie verzonnen moties neer om
de site te leren kennen. Beide doen standaard niets (`--dry-run`) en schrijven
alleen met `--write`.

## Wat er niet in zit

De scraper die de gemeentemoties bij de bron ophaalt (NotuBiz/ORI) zit er niet
in, en ook de agent-automatisering rond de community-module (promptbank, queue,
workers) en de monitoring-agent niet. Die horen bij de eigen omgeving en bij
bronnen waarvoor afspraken gelden; ze zijn geen onderdeel van het platform.
Een fork vult de database zelf, via `tools/import_motions.mjs` of met een eigen
koppeling. De community-module zelf (`api/src/dao.js` en de `dao_*`-tabellen)
werkt wel gewoon.

## Licentie

De code valt onder de **GNU Affero General Public License versie 3
(AGPL-3.0)**; de volledige tekst staat in `LICENSE`. De **merknaam CoMotie** en
het logo vallen niet onder die licentie. Een eigen versie onder een eigen naam
draagt de eigen naam. Zie `NOTICE.md`.

## Disclaimer

Een fork is een eigen project. Het is geen officiële dienst van CoMotie en geen
gemeentelijke instantie. Wie zo'n versie publiceert, is zelf verantwoordelijk
voor de inhoud, voor de bronvermelding van de moties en voor wat er met de
gegevens van bezoekers gebeurt.
