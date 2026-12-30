import React, { useEffect, useState } from 'react'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { Mail, ArrowLeft, KeyRound, CheckCircle2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

/**
 * Wachtwoord resetten.
 *
 * Twee vormen:
 *  1. de gebruiker komt via de link uit de mail: er staat een token in
 *     de URL, dan kan meteen een nieuw wachtwoord gekozen worden;
 *  2. de gebruiker vult alleen een e-mailadres in, dan verstuurt de
 *     server een mail met zo'n link.
 */
const ResetPassword = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    // Met een token in de link is de mail-stap al achter de rug.
    if (token) setSent(true)
  }, [token])

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email) {
      toast.error('Vul je email adres in')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email)

      if (error) throw error

      setSent(true)
      toast.success('Als dat adres bekend is, is er een mail verstuurd.')
    } catch (error: any) {
      console.error('Reset password error:', error)
      toast.error(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password.length < 8) {
      toast.error('Het wachtwoord moet minimaal 8 tekens lang zijn')
      return
    }
    if (password !== confirmPassword) {
      toast.error('De twee wachtwoorden zijn niet gelijk')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.resetPassword(token, password)

      if (error) throw error

      setDone(true)
      toast.success('Je wachtwoord is gewijzigd. Je kunt nu inloggen.')
    } catch (error: any) {
      console.error('Reset password confirm error:', error)
      toast.error(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-surface flex items-center justify-center p-4 animate-fade-in">
      <Card className="w-full max-w-md animate-scale-in">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Wachtwoord Resetten</CardTitle>
          <CardDescription>
            {done
              ? 'Je wachtwoord is gewijzigd.'
              : token
                ? 'Kies een nieuw wachtwoord voor je Comotie-account.'
                : 'Vul je email adres in, dan sturen we je een link om je wachtwoord te resetten.'}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {done ? (
            <div className="text-center space-y-4">
              <div className="text-green-600 dark:text-green-400 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                Wachtwoord gewijzigd
              </div>
              <Button asChild className="w-full">
                <Link to="/auth">Naar het inloggen</Link>
              </Button>
            </div>
          ) : token ? (
            <form onSubmit={handleSetPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password" className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4" />
                  Nieuw wachtwoord
                </Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="minimaal 8 tekens"
                  className="hover:scale-105 transform transition-all duration-200"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4" />
                  Herhaal wachtwoord
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="herhaal je wachtwoord"
                  className="hover:scale-105 transform transition-all duration-200"
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full hover:scale-105 transform transition-all duration-200"
                disabled={loading}
              >
                {loading ? 'Bezig...' : 'Wachtwoord wijzigen'}
              </Button>

              <p className="text-sm text-muted-foreground text-center">
                Deze link kan maar één keer gebruikt worden. Een zelf
                aangevraagde link is 1 uur geldig; een link van een
                beheerder is 24 uur geldig.
              </p>
            </form>
          ) : sent ? (
            <div className="text-center space-y-4">
              <div className="text-green-600 dark:text-green-400">
                ✓ Er is een mail verstuurd naar {email}
              </div>
              <p className="text-sm text-muted-foreground">
                Open de mail en volg de link om je wachtwoord te resetten. De link is
                één uur geldig.
              </p>
              <Button variant="ghost" asChild>
                <Link to="/auth" className="flex items-center justify-center gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  Terug naar inloggen
                </Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleRequest} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email adres
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="je@email.com"
                  className="hover:scale-105 transform transition-all duration-200"
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full hover:scale-105 transform transition-all duration-200"
                disabled={loading}
              >
                {loading ? 'Bezig met versturen...' : 'Reset Link Versturen'}
              </Button>
            </form>
          )}

          {!done && !token && (
            <div className="mt-6 text-center">
              <Button variant="ghost" asChild className="hover:scale-105 transform transition-all duration-200">
                <Link to="/auth" className="flex items-center gap-2">
                  <ArrowLeft className="w-4 h-4" />
                  Terug naar inloggen
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default ResetPassword
