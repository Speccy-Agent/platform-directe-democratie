
import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuth } from '@/contexts/AuthContext'
import { useMotionSignatures, useAddSignature, useRemoveSignature } from '@/hooks/useMotionSignatures'
import { supabase } from '@/integrations/comotie-api/client'
import { toast } from 'sonner'
import { PenTool, Users, CheckCircle, XCircle, Download } from 'lucide-react'
import { Motion } from '@/lib/supabase'

interface BurgerinitiatiefSigningSectionProps {
  motion: Motion
}

export const BurgerinitiatiefSigningSection: React.FC<BurgerinitiatiefSigningSectionProps> = ({ motion }) => {
  const { user, userProfile } = useAuth()
  const { data: signatures = [], refetch } = useMotionSignatures(motion.id)
  const addSignature = useAddSignature()
  const removeSignature = useRemoveSignature()
  
  const [addressConsent, setAddressConsent] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)

  const hasUserSigned = signatures.some(sig => sig.user_id === user?.id)
  const signatureCount = signatures.length
  const requiredSignatures = motion.required_signatures || 250
  const progressPercentage = Math.min((signatureCount / requiredSignatures) * 100, 100)
  const isGoalReached = signatureCount >= requiredSignatures
  
  // Check if deadline is reached (simplified for now - would need motion deadline logic)
  const isDeadlineReached = motion.days_remaining <= 0

  // Het aantal handtekeningen verversen. Vroeger gebeurde dat via een
  // realtime-kanaal; nu draait alle data op de eigen API, dus pollen we.
  useEffect(() => {
    const interval = setInterval(() => {
      refetch()
    }, 15000)

    return () => {
      clearInterval(interval)
    }
  }, [motion.id, refetch])

  const handleSign = () => {
    if (hasUserSigned) {
      removeSignature.mutate(motion.id)
      return
    }

    // Zonder gemeente in het profiel kan de server de handtekening
    // sowieso weigeren; dat melden we meteen duidelijk.
    if (!userProfile?.gemeente) {
      toast.error('Je profiel heeft nog geen gemeente. Vul je profiel eerst aan.')
      return
    }

    if (addressConsent) {
      addSignature.mutate(motion.id)
      setAddressConsent(false) // Reset consent after signing
    }
  }

  const handleDownloadPDF = async () => {
    if (!isGoalReached || !isDeadlineReached || !addressConsent) return
    
    setIsDownloading(true)
    try {
      const response = await supabase.functions.invoke('generate-burgerinitiatief-pdf', {
        body: { motionId: motion.id }
      })
      
      if (response.data) {
        const blob = new Blob([response.data], { type: 'text/html' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `burgerinitiatief-${motion.slug || motion.id}-handtekeningen.html`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (error) {
      console.error('Error downloading PDF:', error)
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <Card className="animate-scale-in" style={{ animationDelay: '0.3s' }}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PenTool className="w-5 h-5" />
          Handtekeningen Verzamelen
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Progress section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span className="font-medium">
                {signatureCount.toLocaleString()} van {requiredSignatures.toLocaleString()} handtekeningen
              </span>
            </div>
            {isGoalReached && (
              <div className="flex items-center gap-1 text-green-600">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-medium">Doel bereikt!</span>
              </div>
            )}
          </div>
          
          <Progress 
            value={progressPercentage} 
            className="w-full h-3"
          />
          
          <p className="text-sm text-muted-foreground">
            {isGoalReached 
              ? "Het benodigde aantal handtekeningen is bereikt!" 
              : `Nog ${(requiredSignatures - signatureCount).toLocaleString()} handtekeningen nodig`
            }
          </p>
        </div>

        {/* Signing section */}
        {user ? (
          <div className="space-y-4">
            {!hasUserSigned && (
              <div className="space-y-3">
                <div className="bg-surface2 dark:bg-surface2 p-3 rounded-lg border border-rule dark:border-rule">
                  <div className="flex items-start space-x-2">
                    <Checkbox 
                      id="address-consent" 
                      checked={addressConsent}
                      onCheckedChange={(checked) => setAddressConsent(checked === true)}
                    />
                    <label htmlFor="address-consent" className="text-sm text-ink dark:text-ink2">
                      Ik ga akkoord met het <strong>ontvangen van adresgegevens van de initiatiefnemer</strong> en 
                      verklaar dat ik deze gegevens <strong>zorgvuldig en verantwoordelijk</strong> zal gebruiken, 
                      uitsluitend voor het opsturen van mijn ondertekende brief. Ik deel deze gegevens niet met derden.
                    </label>
                  </div>
                </div>
              </div>
            )}
            
            <Button
              onClick={handleSign}
              disabled={addSignature.isPending || removeSignature.isPending || (!hasUserSigned && !addressConsent)}
              className={`w-full ${
                hasUserSigned 
                  ? 'bg-red-600 hover:bg-red-700' 
                  : 'bg-green-600 hover:bg-green-700'
              } hover:scale-105 transform transition-all duration-200`}
            >
              {addSignature.isPending || removeSignature.isPending ? (
                'Bezig...'
              ) : hasUserSigned ? (
                <>
                  <XCircle className="w-4 h-4 mr-2" />
                  Handtekening Intrekken
                </>
              ) : (
                <>
                  <PenTool className="w-4 h-4 mr-2" />
                  Digitaal Ondertekenen
                </>
              )}
            </Button>
            
            {hasUserSigned && (
              <div className="space-y-3">
                <p className="text-sm text-green-600 text-center">
                  ✓ Je hebt dit burgerinitiatief ondertekend
                </p>
                
                {isGoalReached && isDeadlineReached && (
                  <div className="space-y-3">
                    <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
                      <p className="text-green-800 dark:text-green-200 text-sm font-medium mb-2">
                        🎉 Het minimum aantal handtekeningen is bereikt en de deadline is verstreken!
                      </p>
                      <p className="text-green-700 dark:text-green-300 text-sm">
                        Je kunt nu het formulier downloaden om fysiek te ondertekenen en op te sturen.
                      </p>
                    </div>
                    
                    <div className="bg-surface2 dark:bg-surface2 p-3 rounded-lg border border-rule dark:border-rule">
                      <div className="flex items-start space-x-2">
                        <Checkbox 
                          id="download-consent" 
                          checked={addressConsent}
                          onCheckedChange={(checked) => setAddressConsent(checked === true)}
                        />
                        <label htmlFor="download-consent" className="text-sm text-ink dark:text-ink2">
                          Ik bevestig opnieuw dat ik <strong>zorgvuldig zal omgaan met de adresgegevens</strong> van de 
                          initiatiefnemer die in het downloadformulier staan vermeld.
                        </label>
                      </div>
                    </div>
                    
                    <Button
                      onClick={handleDownloadPDF}
                      disabled={!addressConsent || isDownloading}
                      className="w-full bg-petrol-fill hover:bg-petrol-fill-hover"
                    >
                      {isDownloading ? (
                        'Bezig met downloaden...'
                      ) : (
                        <>
                          <Download className="w-4 h-4 mr-2" />
                          Download Handtekeningenformulier
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center space-y-3">
            <p className="text-muted-foreground">
              Log in om dit burgerinitiatief te ondertekenen
            </p>
            <Button variant="outline" asChild>
              <a href="/auth">Inloggen</a>
            </Button>
          </div>
        )}

        {/* Info section */}
        <div className="space-y-3">
          <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg">
            <p className="mb-2">
              Door dit burgerinitiatief te ondertekenen steun je het voorstel. 
              Als het benodigde aantal handtekeningen wordt bereikt, wordt het 
              initiatief voorgelegd aan de gemeente voor behandeling.
            </p>
          </div>
          
          <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg border border-amber-200 dark:border-amber-800">
            <div className="text-xs text-amber-800 dark:text-amber-200">
              <p className="font-semibold mb-1">⚠️ Belangrijk te weten:</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>Je digitale handtekening is <strong>niet juridisch geldig</strong></li>
                <li>Na 250 handtekeningen + deadline bereikt krijg je het <strong>adres van de initiatiefnemer</strong></li>
                <li>Je downloadt een formulier en ondertekent deze fysiek</li>
                <li>Je stuurt de brief op naar het <strong>adres van de initiatiefnemer</strong></li>
                <li>Alleen fysieke handtekeningen tellen voor officiële indiening</li>
              </ul>
              <p className="mt-2 text-xs">
                <a href="/help-ondersteuning" className="text-amber-700 dark:text-amber-300 underline">
                  Lees meer over het volledige proces →
                </a>
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
