# Je eigen naam: wat een fork vervangt

CoMotie is de naam van het platform waar deze code vandaan komt. Alles wat de
naam, het domein, de mailadressen en de verwerkingsverantwoordelijke in
gebruikersgerichte tekst zet, loopt via twee bestanden:

- `api/src/branding.js` — leest uit `process.env`
- `app/src/config/branding.ts` — leest uit `import.meta.env` (Vite)

Beide hebben de huidige CoMotie-waarden als default, zodat een deploy zonder
env-vars niets verandert. Een fork zet de env-vars en heeft de eigen naam.
Deze pagina beschrijft wat er nog meer bij een eigen naam hoort: beeldmateriaal,
kleur en de componenten die het merk dragen.

## 1. De env-vars

In `api/.env`:

| Variabele | Betekenis | Default in de code |
|---|---|---|
| `BRAND_NAME` | De naam zoals hij in de interface en in mails komt | `CoMotie` |
| `BRAND_PUBLIC_URL` | Publiek adres, zonder slash aan het eind. Voor canonicals, sitemap, JSON-LD en links in mails | `https://comotie.nl` |
| `BRAND_DOMAIN` | Domein zonder `https://`. Voor Message-ID en EHLO van de mailclient | `comotie.nl` |
| `BRAND_CONTACT_EMAIL` | Contactadres voor bezoekers | `info@comotie.nl` |
| `BRAND_NOREPLY_EMAIL` | Afzender van uitgaande mail | `noreply@comotie.nl` |
| `BRAND_DATA_CONTROLLER` | Wie verwerkingsverantwoordelijke is in de privacypagina | `CoMotie` |
| `BRAND_DATA_CONTROLLER_EMAIL` | Contactadres voor privacyvragen | `info@comotie.nl` |

In `app/.env` (Vite bake't deze waarden bij de build):

| Variabele | Betekenis | Default in de code |
|---|---|---|
| `VITE_BRAND_NAME` | De naam in titel, kop en footer | `CoMotie` |
| `VITE_BRAND_PUBLIC_URL` | Publiek adres voor canonical en og:url | `https://comotie.nl` |
| `VITE_BRAND_CONTACT_EMAIL` | Contactadres, ook in `mailto:`-links | `info@comotie.nl` |
| `VITE_BRAND_DATA_CONTROLLER` | Verwerkingsverantwoordelijke in de privacypagina | `CoMotie` |
| `VITE_BRAND_DATA_CONTROLLER_EMAIL` | Contactadres voor privacyvragen | `info@comotie.nl` |
| `VITE_BRAND_TWITTER` | De X/Twitter-handle in de `twitter:site`-tag. Zet bewust leeg als je geen account hebt | `@comotie` |

Twee mailvariabelen dragen de naam ook in hun eigen waarde:

- `COMOTIE_MAIL_FROM` — default is `${BRAND_NAME} <${BRAND_NOREPLY_EMAIL}>`.
  Zet je een eigen waarde, dan moet de weergavenaam daarin jouw naam zijn.
- `COMOTIE_MAIL_REPLY_TO` — default is `BRAND_CONTACT_EMAIL`.
- `COMOTIE_PUBLIC_URL` — optioneel; overschrijft `BRAND_PUBLIC_URL` voor de
  links in mails. Leeg laten is genoeg.

Een `.env.example` met alle variabelen, ook de niet-branding-variabelen, staat
in de root.

## 2. Beeldmateriaal in `app/public/`

| Bestand | Wat het is | Vervangen of verwijderen |
|---|---|---|
| `comotie-logo.png` | Standaardbeeld in de SEO-metadata (`app/src/components/SEO.tsx`, og:image) | **Vervangen.** Het bestand is in deze repo een tekstplaceholder met de tekst `[Logo file will be uploaded by user]`; zonder eigen logo
  toont de pagina dus geen plaatje. |
| `comotie-logo-white.png` | Verwijst naar een wit logo voor donkere achtergrond | **Vervangen.** In deze repo een tekstbestand met een pad naar een oude upload, dus het wordt als afbeelding getoond noch geladen. |
| `comotie-logo-black.png` | Donker logo voor lichte achtergrond | **Vervangen.** Idem: tekstbestand met een oud pad. |
| `assets/logo-black-small.webp` | Klein logo, donker, 512×512 | **Vervangen** door je eigen logo. |
| `assets/logo-dark-optimized.webp` | Geoptimaliseerd logo, donkere variant, 512×512 | **Vervangen.** |
| `assets/logo-light-optimized.webp` | Geoptimaliseerd logo, lichte variant, 512×512 | **Vervangen.** |
| `assets/logo-white-small.webp` | Klein logo, wit, 512×512 | **Vervangen.** |
| `assets/hero-bg-optimized.webp` | Achtergrond van de hero, 1920×1080, landschap | Vervangen als de sfeer niet past; mag blijven. |
| `assets/hero-council-optimized.webp` | Beeld bij de raadsblok in de hero, 1920×1080 | Vervangen als de sfeer niet past; mag blijven. |
| `holo/assets/holo3d/comotie.sdf` | 3D-model (sign distance field, 630 KB) van het logo, gebruikt door `HoloSeal.tsx` | **Vervangen of verwijderen.** Het is letterlijk het CoMotie-logo als ruimtelijk object; zonder eigen model is het merk-logo op de homepage te zien. |
| `holo/seal-static.png` | Statisch wegvalbeeld van dezelfde 3D-seal (343 KB) | **Vervangen of verwijderen**, samen met het sdf-model. |
| `media/comotie-volksverhaal.mp4` + `media/comotie-volksverhaal-poster.jpg` | Uitlegvideo van de homepage (2:25, 17 MB) met de titel "CoMotie, een volksverhaal". Vertelt het verhaal van dit platform | **Verwijderen** of vervangen door eigen uitleg. De video is CoMotie-specifiek. `ExplainerVideo.tsx` toont dan een lege plek; haal de component dan uit de homepage of zet er eigen materiaal in. |
| `polder/hero-panorama.jpg` | Polderpanorama, fallback voor de hero | **Vervangen of verwijderen.** Sfeerbeeld, geen logo, maar het hoort bij het poldergroene ontwerp (zie sectie 3). |
| `polder/flock.js` | Animatie van de vogelvlucht in de hero | Mag blijven of weg; niet merkgebonden. |
| `lovable-uploads/*.png` (16 bestanden, 6,9 MB) | Oude uploads uit het ontwerptijdperk. `ThemeAwareLogo.tsx`, `Auth.tsx` en `useBrowserNotifications.ts` gebruiken er drie als logo, zij-afbeelding en notificatie-icoon | **Vervangen.** De logo-verwijzingen in `ThemeAwareLogo.tsx` (regels 36–37), `Auth.tsx` (regel 28) en `useBrowserNotifications.ts` (regels 59–60) wijzen hierheen. Wie opruimt moet die vier paden tegelijk aanpassen. |
| `favicon.ico` | Favicon | **Vervangen.** |

Beeld dat je verwijdert en waarnaar nog wordt verwezen levert een 404 op de
pagina op; pas de verwijzing in dezelfde beweging aan.

## 3. Kleuren

Het palet heet "04 - poldergroen". Het staat op twee plekken:

- `app/src/index.css` — de HSL-waarden als CSS-variabelen (`--paper`,
  `--petrol`, `--groen`, `--ink`, `--rule`, enzovoort), met de hex-waarde als
  commentaar erachter.
- `app/tailwind.config.ts` — de Tailwind-tokens die naar die variabelen wijzen:
  `paper`, `surface`, `surface2`, `petrol`, `petrol2`, `petrol-fill`,
  `donker`, `groen`, `groen-soft`, `ink`, `ink2`, `ink3`, `rule` en de
  `hero-*`-tokens.

Een eigen palet is één keer `--groen` en `--petrol` in `index.css` verzetten.
De merkkleuren van de beleidsvelden staan apart, in
`app/src/constants/policyFields.ts`; die horen bij de taxonomie, niet bij de
huisstijl.

## 4. Fonts

`app/index.html` laadt Outfit (display: koppen, hero) en Inter (body) van
Google Fonts. `app/tailwind.config.ts` koppelt ze aan `font-display` en
`font-sans`. Vervangen betekent: de `<link>` in `index.html` aanpassen en de
`fontFamily` in `tailwind.config.ts`. Wie geen externe verzoeken wil, zet de
fontbestanden lokaal in `app/public/` en verwijst daarheen.

## 5. Componenten die het merk dragen

| Component | Wat er merkgebonden aan is |
|---|---|
| `app/src/components/HoloSeal.tsx` | Laadt het 3D-logo (`comotie.sdf`) en het statische beeld. Vervangen of van de pagina halen. |
| `app/src/components/ExplainerVideo.tsx` | De video "CoMotie, een volksverhaal", met eigen kop en poster. |
| `app/src/components/ThemeAwareLogo.tsx` | Kiest het logo per thema; de paden staan in het bestand, inclusief de fallback-tekst. |
| `app/src/components/Footer.tsx` | De `mailto:`-link en de naam in de voettekst (nu via `brand`). |
| `app/src/components/SEO.tsx` | Het standaardbeeld `comotie-logo.png` en de sitenaam in de metadata. |
| `app/src/components/PrivacyTermsContent.tsx` | De verwerkingsverantwoordelijke en het privacyadres, plus de termijnen. De termijnen staan er met een waarschuwing boven: het zijn sjablonen die je aan je eigen situatie aanpast. |
| `app/index.html` | Titel, auteur, canonical, og/twitter-tags en JSON-LD. |

## 6. Wat bewust blijft staan

Kleine-letter-identifiers zijn geen branding, maar techniek. Ze blijven zoals ze
zijn, ook na een rename:

- cookie-namen `comotie_session` en `comotie_refresh` — hernoemen logt alle
  bestaande sessies uit;
- env-varnamen (`COMOTIE_MAIL_*`, `COMOTIE_DATA_DIR`, `COMOTIE_PUBLIC_URL`);
- de database `api/data/comotie.db`;
- de log-prefix `[comotie-api]`;
- `app/src/lib/supabase.ts` en het woord `supabase` in de frontend (het is de
  naam van de adapterlaag, niet van de site);
- commentaar in de code.

## 7. Controle

Na het zetten van de env-vars:

```bash
node tools/fork-check.mjs
```

Die meldt of `BRAND_NAME` nog op de default staat, of mail op console staat en
of er data in de database zit. Daarnaast is dit de grep die laat zien waar de
naam nog in gebruikersgerichte tekst staat:

```bash
grep -rn "CoMotie" api/src app/src app/index.html
```

Alleen `api/src/branding.js` en `app/src/config/branding.ts` horen daarin nog
voor te komen. De rest van de treffers is tekst om te vervangen.
