import React, { useEffect, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { toast } from 'sonner'
import { MailCheck, CheckCircle2, AlertTriangle, ArrowLeft } from 'lucide-react'

/**
 * Bevestig het e-mailadres van je account.
 *
 * De link uit de bevestigingsmail brengt je hier terecht, met een token
 * in de URL. De server bevestigt het adres en het account is daarna
 * meteen helemaal klaar.
 *
 * Het token is eenmalig: dezelfde link nog eens openen is veilig, het
 * account verandert dan niet opnieuw.
 */
const EmailBevestigen = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [status, setStatus] = useState<'bezig' | 'gelukt' | 'al' | 'mislukt'>('bezig')
  const [melding, setMelding] = useState('')
  // De bevestiging mag maar één keer gebeuren: een herrender of een
  // React StrictMode-dubbelrender stuurt het verzoek niet tweemaal.
  const gestuurd = useRef(false)

  useEffect(() => {
    if (!token) {
      setStatus('mislukt')
      setMelding('Deze link mist het bevestigingstoken.')
      return
    }
    if (gestuurd.current) return
    gestuurd.current = true

    const bevestig = async () => {
      try {
        const { data, error } = await supabase.auth.confirmEmail(token)

        if (error) {
          setStatus('mislukt')
          setMelding(error.message || 'De bevestiging is mislukt.')
          return
        }

        if (data?.al_bevestigd) {
          setStatus('al')
          setMelding('Je e-mailadres is al bevestigd.')
          return
        }

        setStatus('gelukt')
        toast.success('Je e-mailadres is bevestigd!')
      } catch (err: any) {
        console.error('Bevestiging mislukt:', err)
        setStatus('mislukt')
        setMelding('De bevestiging is mislukt. Vraag een nieuwe mail aan in je profiel.')
      }
    }

    bevestig()
  }, [token])

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface flex items-center justify-center py-12 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {status === 'gelukt' || status === 'al' ? (
              <CheckCircle2 className="h-12 w-12 text-green-600" />
            ) : status === 'mislukt' ? (
              <AlertTriangle className="h-12 w-12 text-orange-600" />
            ) : (
              <MailCheck className="h-12 w-12 text-petrol" />
            )}
          </div>
          <CardTitle>
            {status === 'gelukt' && 'E-mailadres bevestigd'}
            {status === 'al' && 'Al bevestigd'}
            {status === 'mislukt' && 'Bevestiging mislukt'}
            {status === 'bezig' && 'Bezig met bevestigen...'}
          </CardTitle>
          <CardDescription className="mt-2">
            {status === 'gelukt' && 'Je account is helemaal klaar. Je kunt nu burgermoties indienen.'}
            {status === 'al' && 'Je e-mailadres was al bevestigd. Je account is helemaal klaar.'}
            {status === 'mislukt' && melding}
            {status === 'bezig' && 'Even geduld, we controleren je bevestigingslink.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === 'mislukt' && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                De link is waarschijnlijk verlopen of al gebruikt. Open je profiel en vraag een
                nieuwe bevestigingsmail aan.
              </AlertDescription>
            </Alert>
          )}

          {status === 'gelukt' && (
            <Button asChild className="w-full">
              <Link to="/motie-indienen">Burgermotie indienen</Link>
            </Button>
          )}

          <Button asChild variant="ghost" className="w-full">
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Terug naar de site
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export default EmailBevestigen
