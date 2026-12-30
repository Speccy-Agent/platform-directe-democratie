// LET OP: deze tekst is een sjabloon. De genoemde termijnen (12 maanden
// inactiviteit, 24 maanden reacties, 30 dagen back-up) komen uit
// api/src/avg.js en api/src/retentie.js. Pas ze aan aan je eigen
// situatie en laat ze controleren voordat je live gaat.

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { brand } from '@/config/branding'

const LAATSTE_UPDATE = '30 december 2026'

const H = ({ children }: { children: React.ReactNode }) => (
  <h3 className="mb-2 text-lg font-semibold text-ink">{children}</h3>
)

const P = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[15px] leading-relaxed text-ink2">{children}</p>
)

const UL = ({ children }: { children: React.ReactNode }) => (
  <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink2">
    {children}
  </ul>
)

/**
 * Privacyverklaring en algemene voorwaarden.
 *
 * De bewaartermijnen hieronder zijn niet vrijblijvend: `api/src/avg.js`
 * voert ze uit. Twaalf maanden inactiviteit ruimt het account op, reacties
 * blijven tot 24 maanden staan met "Account verwijderd".
 */
const PrivacyTermsContent = () => {
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-ink mb-3">
          Privacyverklaring &amp; algemene voorwaarden
        </h1>
        <p className="text-[15px] text-ink3">Laatste update: {LAATSTE_UPDATE}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Privacyverklaring</CardTitle>
        </CardHeader>
        <CardContent className="space-y-7">
          <section>
            <H>Wie verwerkt je gegevens</H>
            <P>
              {brand.name} is een particulier platform voor lokale democratie in
              Nederland. De verwerkingsverantwoordelijke is {brand.dataController},
              bereikbaar via <a className="text-petrol underline" href={`mailto:${brand.dataControllerEmail}`}>{brand.dataControllerEmail}</a>.
              {brand.name} draait op eigen infrastructuur in Nederland; je gegevens
              worden niet buiten de Europese Economische Ruimte opgeslagen.
            </P>
          </section>

          <section>
            <H>Welke gegevens we vastleggen</H>
            <P>Alleen wat nodig is om het platform te laten werken:</P>
            <UL>
              <li>
                <strong>Account:</strong> e-mailadres en een gehasht wachtwoord.
                Het wachtwoord zelf kunnen wij niet lezen.
              </li>
              <li>
                <strong>Profiel:</strong> weergavenaam, naam, gemeente,
                profielfoto en biografie. Voor een raadsling-account ook de
                partijnaam. Telefoonnummer en geboortedatum vragen we alleen
                waar dat voor verificatie of stemmen nodig is.
              </li>
              <li>
                <strong>Adresgegevens:</strong> alleen bij een burgerinitiatief.
                De initiatiefnemer kan een adres opgeven waar fysieke
                handtekeningen naartoe kunnen; dat adres is alleen zichtbaar
                voor mensen die het initiatief hebben ondertekend.
              </li>
              <li>
                <strong>Wat je doet op het platform:</strong> reacties, stemmen,
                handtekeningen, likes, opgepakte moties en ingediende moties.
              </li>
              <li>
                <strong>Technische gegevens:</strong> IP-adres en browsergegevens
                in de sessie en de serverlog, om misbruik te voorkomen en
                storingen op te sporen.
              </li>
            </UL>
            <P>
              We gebruiken geen advertentienetwerken, geen trackingcookies en
              geen analytics van derden. De enige cookie die we plaatsen is de
              sessiecookie waarmee je ingelogd blijft.
            </P>
          </section>

          <section>
            <H>Waarom we ze verwerken en op welke grondslag</H>
            <UL>
              <li>
                <strong>Uitvoering van de overeenkomst:</strong> je account,
                je profiel en het plaatsen van reacties, stemmen en moties.
              </li>
              <li>
                <strong>Toestemming:</strong> het delen van een adres bij een
                burgerinitiatief, en e-mails die je niet strikt nodig hebt voor
                je account. Toestemming kun je altijd intrekken.
              </li>
              <li>
                <strong>Gerechtvaardigd belang:</strong> beveiliging, het
                tegengaan van misbruik en het bijhouden van technische logs.
              </li>
              <li>
                <strong>Wettelijke verplichting:</strong> het bewaren van
                gegevens wanneer de wet dat eist.
              </li>
            </UL>
          </section>

          <section>
            <H>Hoe lang we ze bewaren</H>
            <UL>
              <li>
                <strong>Een account dat twaalf maanden niet is gebruikt</strong>{' '}
                wordt automatisch opgeschoond. Dertig dagen daarvoor ontvang je
                een waarschuwing per e-mail. Eén keer inloggen is genoeg om het
                account te houden.
              </li>
              <li>
                Bij die opschoning verdwijnen je account, je profiel, je
                stemmen, likes, handtekeningen, opgepakte moties, notificaties
                en activiteiten.
              </li>
              <li>
                <strong>Reacties blijven maximaal 24 maanden staan.</strong> Als
                het account weg is, blijven ze zichtbaar met de vermelding
                &ldquo;Account verwijderd&rdquo;; de koppeling met je account en
                je naam is dan verbroken.
              </li>
              <li>
                Een motie die je hebt ingediend blijft als openbaar document
                staan, met &ldquo;Account verwijderd&rdquo; als indiener wanneer
                je account is opgeschond.
              </li>
              <li>Sessies verlopen na 30 dagen; een ingelogde sessie wordt daarna niet bewaard.</li>
              <li>Een wachtwoordresetlink is één uur geldig en daarna ongeldig.</li>
              <li>Serverlogs met IP-adressen bewaren we maximaal 14 dagen.</li>
              <li>
                Back-ups van de database bewaren we maximaal 30 dagen en alleen
                voor herstel na een storing.
              </li>
            </UL>
          </section>

          <section>
            <H>Met wie we gegevens delen</H>
            <UL>
              <li>
                <strong>Publiek zichtbaar:</strong> je weergavenaam, avatar,
                gemeente, rol, partij (bij een raadslid), reacties, stemmen en
                opgepakte moties. Je e-mailadres, telefoonnummer,
                geboortedatum en adres zijn niet openbaar.
              </li>
              <li>
                <strong>Bij een burgerinitiatief:</strong> na het bereiken van
                de drempel en met toestemming van de initiatiefnemer wordt diens
                adres gedeeld met ondertekenaars, zodat zij hun fysiek
                ondertekende brief kunnen opsturen.
              </li>
              <li>
                <strong>Verwerkers:</strong> voor het versturen van e-mail
                gebruiken we een externe mailprovider. Met die partij is een
                verwerkersovereenkomst gesloten. Hosting, database en back-ups
                beheren we zelf.
              </li>
              <li>
                We verkopen geen gegevens en delen ze niet met adverteerders.
              </li>
            </UL>
          </section>

          <section>
            <H>Hoe we ze beveiligen</H>
            <UL>
              <li>Versleutelde verbinding (TLS) voor al het verkeer.</li>
              <li>Wachtwoorden opgeslagen met een moderne hash (scrypt), nooit leesbaar.</li>
              <li>Sessies in een httpOnly-cookie; wachtwoordresetlinks eenmalig en kort geldig.</li>
              <li>Toegang tot de server alleen met SSH-sleutels; wachtwoordlogin staat uit.</li>
              <li>Gevoelige velden zoals je e-mailadres en telefoonnummer zijn alleen zichtbaar voor jou en de beheerder.</li>
              <li>Dagelijkse back-ups van de database, apart van de live database bewaard.</li>
            </UL>
            <P>
              Ontdekken we een datalek waarbij jouw gegevens betrokken zijn, dan
              melden we dat binnen 72 uur bij de Autoriteit Persoonsgegevens en
              laten we het je weten als dat voor jou van belang is.
            </P>
          </section>

          <section>
            <H>Jouw rechten</H>
            <UL>
              <li>
                <strong>Inzage:</strong> download een kopie van je gegevens via
                je profiel (&ldquo;Download mijn gegevens&rdquo;).
              </li>
              <li>
                <strong>Rectificatie:</strong> pas je profielgegevens zelf aan.
              </li>
              <li>
                <strong>Verwijdering:</strong> verwijder je account via je
                profiel. Wat er dan gebeurt, staat hierboven bij de
                bewaartermijnen.
              </li>
              <li>
                <strong>Bezwaar en beperking:</strong> je kunt bezwaar maken
                tegen verwerking op grond van gerechtvaardigd belang, of vragen
                om beperking van de verwerking.
              </li>
              <li>
                <strong>Overdraagbaarheid:</strong> de download is een
                gestructureerd JSON-bestand.
              </li>
              <li>
                <strong>Klacht:</strong> je kunt een klacht indienen bij de
                Autoriteit Persoonsgegevens.
              </li>
            </UL>
            <P>
              Op een verzoek reageren we binnen 30 dagen. Stuur je verzoek naar
              {brand.dataControllerEmail}; we kunnen je vragen om je identiteit te
              bevestigen.
            </P>
          </section>

          <section>
            <H>Minderjarigen</H>
            <P>
              {brand.name} is bedoeld voor mensen vanaf 16 jaar. Ben je jonger, vraag
              dan toestemming van je ouder of voogd voordat je een account
              aanmaakt.
            </P>
          </section>

          <section>
            <H>Wijzigingen</H>
            <P>
              Deze verklaring kan veranderen als het platform verandert. De
              datum bovenaan laat zien wanneer de tekst voor het laatst is
              aangepast. Bij ingrijpende wijzigingen krijg je daarover bericht.
            </P>
          </section>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Algemene voorwaarden</CardTitle>
        </CardHeader>
        <CardContent className="space-y-7">
          <section>
            <H>Gebruik van het platform</H>
            <P>
              Door gebruik te maken van {brand.name} ga je akkoord met:
            </P>
            <UL>
              <li>respectvol en constructief gedrag;</li>
              <li>geen verspreiding van onwaarheden;</li>
              <li>geen beledigende of discriminerende inhoud;</li>
              <li>naleving van de toepasselijke wetten;</li>
              <li>een account per persoon, met correcte gegevens.</li>
            </UL>
            <P>
              We kunnen inhoud verwijderen of een account blokkeren als die
              regels worden overtreden.
            </P>
          </section>

          <section>
            <H>Accounts en rollen</H>
            <UL>
              <li>
                Een burgeraccount kan meelezen, stemmen, reageren en
                burgermoties en burgerinitiatieven indienen.
              </li>
              <li>
                Een raadslid-account vertegenwoordigt een politieke partij en
                kan bij een burgermotie aangeven die in de raadsvergadering
                mee te nemen.
              </li>
              <li>
                Voor volledig gebruik dient je account geverifieerd te zijn en
                moeten de vereiste profielgegevens ingevuld zijn.
              </li>
              <li>
                Je blijft zelf verantwoordelijk voor je inloggegevens.
              </li>
            </UL>
          </section>

          <section>
            <H>Burgerinitiatieven en handtekeningen</H>
            <UL>
              <li>
                Digitale handtekeningen op {brand.name} zijn <strong>niet juridisch
                geldig</strong>. Voor een burgerinitiatief zijn fysieke
                handtekeningen nodig.
              </li>
              <li>
                {brand.name} helpt alleen bij het bijeenbrengen en ordenen van de
                ondersteuning; het indienen bij de gemeente gebeurt door de
                initiatiefnemer.
              </li>
              <li>
                Het adres van de initiatiefnemer is alleen bedoeld voor het
                opsturen van de brief. Gebruik het nergens anders voor.
              </li>
            </UL>
          </section>

          <section>
            <H>Aansprakelijkheid en inhoud</H>
            <UL>
              <li>
                {brand.name} is een informatie- en discussieplatform en geeft geen
                juridisch advies. Aan het archief en de samenvattingen kunnen
                geen rechten worden ontleend.
              </li>
              <li>
                Moties en reacties zijn van de gebruikers die ze plaatsen.
                {brand.name} controleert ze niet vooraf en is niet verantwoordelijk
                voor de inhoud.
              </li>
              <li>
                Een raadslid dat aangeeft een motie mee te nemen, doet dat op
                eigen verantwoordelijkheid; het is geen formeel besluit van de
                gemeenteraad.
              </li>
            </UL>
          </section>

          <section>
            <H>Contact</H>
            <P>
              Voor vragen over deze voorwaarden, je gegevens of een verzoek op
              grond van de AVG mail je naar <a className="text-petrol underline" href={`mailto:${brand.dataControllerEmail}`}>{brand.dataControllerEmail}</a>.
            </P>
          </section>
        </CardContent>
      </Card>
    </div>
  )
}

export default PrivacyTermsContent
