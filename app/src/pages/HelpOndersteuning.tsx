import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CheckCircle, AlertTriangle, FileText, Users, Vote, PenTool } from 'lucide-react'
import { brand } from '@/config/branding'

const HelpOndersteuning = () => {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface py-8 animate-fade-in">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-ink mb-4">
            Help & Ondersteuning
          </h1>
          <p className="text-lg text-gray-600 dark:text-ink2">
            Alles wat je moet weten over het gebruik van {brand.name}
          </p>
        </div>

        <div className="space-y-6">
          {/* Platform Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Wat is {brand.name}?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-ink2">
                {brand.name} is een digitaal platform waar burgers, raadsleden en andere betrokkenen 
                kunnen participeren in de lokale democratie. Je kunt hier een burgermotie indienen, 
                stemmen op voorstellen en burgerinitiatieven ondertekenen.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <div className="text-center p-4 bg-surface2 dark:bg-surface2 rounded-lg">
                  <Vote className="w-8 h-8 mx-auto mb-2 text-petrol" />
                  <h3 className="font-semibold text-ink dark:text-ink">Burgermotie</h3>
                  <p className="text-sm text-petrol dark:text-ink2">
                    Voorstellen van burgers waar anderen op kunnen stemmen
                  </p>
                  <p className="mt-2 text-xs text-ink3">
                    Dit is wat je als burger indient.
                  </p>
                </div>
                <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <FileText className="w-8 h-8 mx-auto mb-2 text-green-600" />
                  <h3 className="font-semibold text-green-900 dark:text-green-100">Raadsmotie</h3>
                  <p className="text-sm text-green-700 dark:text-green-200">
                    Officiële moties van raadsleden voor stemming
                  </p>
                  <p className="mt-2 text-xs text-green-800/70 dark:text-green-200/70">
                    Dit is wat een raadslid of griffier indient.
                  </p>
                </div>
                <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                  <PenTool className="w-8 h-8 mx-auto mb-2 text-purple-600" />
                  <h3 className="font-semibold text-purple-900 dark:text-purple-100">Burgerinitiatief</h3>
                  <p className="text-sm text-purple-700 dark:text-purple-200">
                    Initiatieven die handtekeningen verzamelen
                  </p>
                  <p className="mt-2 text-xs text-purple-800/70 dark:text-purple-200/70">
                    Wordt door de gemeente ingediend en door burgers ondertekend.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Burgerinitiatief Process */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PenTool className="w-5 h-5" />
                Burgerinitiatief: Van Digitaal naar Fysiek
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-amber-900 dark:text-amber-100 mb-2">
                      Belangrijk: Digitale handtekeningen zijn niet definitief!
                    </h4>
                    <p className="text-amber-800 dark:text-amber-200 text-sm">
                      Digitale handtekeningen op {brand.name} zijn een eerste stap. Voor officiële indiening 
                      bij de gemeente zijn fysieke handtekeningen vereist.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-ink">Het volledige proces:</h4>
                
                <div className="space-y-4">
                  <div className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-petrol-fill text-white rounded-full flex items-center justify-center text-sm font-bold">1</div>
                    <div>
                      <h5 className="font-medium text-ink">Burgerinitiatief aanmaken</h5>
                      <p className="text-sm text-ink2">
                        Als initiatiefnemer maak je een burgerinitiatief aan en ga je <strong>akkoord met het delen van jouw adresgegevens</strong> met ondertekenaars.
                      </p>
                      <Badge variant="outline" className="mt-1">Vereist: Initiatiefnemer adres consent</Badge>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-petrol-fill text-white rounded-full flex items-center justify-center text-sm font-bold">2</div>
                    <div>
                      <h5 className="font-medium text-ink">Digitale handtekeningen verzamelen</h5>
                      <p className="text-sm text-ink2">
                        Burgers kunnen digitaal ondertekenen op het platform. <strong>Minimum vereist: 250 handtekeningen</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-bold">3</div>
                    <div>
                      <h5 className="font-medium text-ink">Deadline bereikt + Minimum behaald</h5>
                      <p className="text-sm text-ink2">
                        Na 250 digitale handtekeningen én het bereiken van de deadline ontvangen ondertekenaars het <strong>adres van de initiatiefnemer</strong> en kunnen zij een PDF downloaden.
                      </p>
                      <Badge variant="outline" className="mt-1">Adres + PDF beschikbaar</Badge>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-bold">4</div>
                    <div>
                      <h5 className="font-medium text-ink">Fysieke handtekeningen verzamelen</h5>
                      <p className="text-sm text-ink2">
                        <strong>Ondertekenaar verantwoordelijkheid:</strong> Download de PDF, onderteken fysiek, en stuur de brief op naar het 
                        <strong> adres van de initiatiefnemer</strong>. Ga zorgvuldig om met de ontvangen adresgegevens.
                      </p>
                      <Badge variant="destructive" className="mt-1">Verplicht voor geldigheid</Badge>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-purple-600 text-white rounded-full flex items-center justify-center text-sm font-bold">5</div>
                    <div>
                      <h5 className="font-medium text-ink">Initiatiefnemer verzamelt & dient in</h5>
                      <p className="text-sm text-ink2">
                        De initiatiefnemer ontvangt alle fysieke brieven thuis en dient het burgerinitiatief in bij de gemeente met alle handtekeningen.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* User Responsibilities */}
          <Card>
            <CardHeader>
              <CardTitle>Verantwoordelijkheden</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h4 className="font-semibold text-ink mb-2">Als Initiatiefnemer:</h4>
                  <ul className="space-y-1 text-sm text-ink2">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      Akkoord gaan met delen van jouw adresgegevens
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      Fysieke brieven thuis ontvangen en verzamelen
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      Officiële indiening bij gemeente met alle handtekeningen
                    </li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-ink mb-2">Als Ondertekenaar:</h4>
                  <ul className="space-y-1 text-sm text-ink2">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      Akkoord gaan met zorgvuldig gebruik van adresgegevens
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      PDF downloaden en brief fysiek ondertekenen
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />
                      Brief opsturen naar adres van initiatiefnemer
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Legal Information */}
          <Card>
            <CardHeader>
              <CardTitle>Juridische aspecten</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-surface2 dark:bg-surface2 p-4 rounded-lg">
                <h4 className="font-semibold text-ink dark:text-ink mb-2">
                  Waarom fysieke handtekeningen?
                </h4>
                <p className="text-ink dark:text-ink2 text-sm">
                  Nederlandse wetgeving vereist voor burgerinitiatieven authentieke, verificeerbare 
                  handtekeningen. Digitale handtekeningen op {brand.name} dienen als organisatiemiddel, 
                  maar hebben geen juridische waarde voor officiële indiening.
                </p>
              </div>
              
              <div className="space-y-2">
                <h4 className="font-semibold text-ink">Privacy & Adresgegevens:</h4>
                <ul className="text-sm text-ink2 space-y-1">
                  <li>• <strong>Initiatiefnemers</strong> delen hun adres met ondertekenaars (met toestemming)</li>
                  <li>• <strong>Ondertekenaars</strong> ontvangen het adres van de initiatiefnemer</li>
                  <li>• Ondertekenaars moeten zorgvuldig omgaan met ontvangen adresgegevens</li>
                  <li>• Adres wordt uitsluitend gebruikt voor opsturen ondertekende brief</li>
                  <li>• Misbruik van adresgegevens kan juridische gevolgen hebben</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Contact */}
          <Card>
            <CardHeader>
              <CardTitle>Contact & Ondersteuning</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-ink2 mb-4">
                Heb je vragen over het platform of het proces? Neem contact op:
              </p>
              <div className="bg-gray-50 dark:bg-surface p-4 rounded-lg">
                <p className="text-sm text-ink2">
                  Voor technische ondersteuning en vragen over het platform kun je contact opnemen 
                  via de gemeentelijke website of het contact formulier.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default HelpOndersteuning