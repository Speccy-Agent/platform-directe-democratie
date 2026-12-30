
import React, { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { toast } from 'sonner'
import { Eye, EyeOff } from 'lucide-react'
import MunicipalitySelect from '@/components/MunicipalitySelect'
import { brand } from '@/config/branding'
import { useActiveSiteImage } from '@/hooks/useActiveSiteImage'
import {
  API_SELF_SERVICE_ROLES,
  SIGNUP_ROLES,
  ensureProfileRole,
  getRoleDefinition,
  type RoleId,
} from '@/constants/roles'

const Auth = () => {
  const { imageUrl: authBackgroundUrl, loading: imageLoading } = useActiveSiteImage('auth_background');
  
  // Fallback image URL
  const fallbackImageUrl = '/lovable-uploads/0f0c80b1-ccbf-451f-b1d9-a1f588350cbb.png';
  const backgroundImageUrl = authBackgroundUrl || fallbackImageUrl;
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [userRole, setUserRole] = useState<RoleId>('burger')
  const [gemeente, setGemeente] = useState('')
  const [partyName, setPartyName] = useState('')
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [isLogin, setIsLogin] = useState(false)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    if (user) {
      const redirectTo = searchParams.get('redirect') || '/'
      navigate(redirectTo, { replace: true })
    }
  }, [user, navigate, searchParams])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) throw error
        toast.success('Succesvol ingelogd!')
      } else {
        // Validation
        if (password !== confirmPassword) {
          toast.error('Wachtwoorden komen niet overeen')
          return
        }
        if (password.length < 8) {
          toast.error('Wachtwoord moet minimaal 8 karakters lang zijn')
          return
        }
        if (!termsAccepted) {
          toast.error('Je moet de algemene voorwaarden accepteren')
          return
        }
        if (!fullName || !gemeente) {
          toast.error('Vul alle verplichte velden in')
          return
        }
        const role = getRoleDefinition(userRole)
        if (!role || !role.selectableAtSignup) {
          toast.error('Kies een geldig accounttype')
          return
        }
        if (role.requiresPartyName && !partyName) {
          toast.error('Partijnaam is verplicht voor raadsleden')
          return
        }
        
        
        const metadata = {
          full_name: fullName,
          username: username,
          // De gekozen rol gaat ongewijzigd mee; ensureProfileRole()
          // zet alleen onbekende waarden terug op 'burger'.
          user_role: ensureProfileRole(userRole),
          gemeente: gemeente,
          party_name: role.requiresPartyName ? partyName : null,
          terms_accepted: true,
          profile_completed: true
        }

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: metadata
          }
        })

        if (error) {
          // Is dit account al eerder aangemaakt? Dan is alleen het
          // wachtwoord nodig om in te loggen.
          if (/al geregistreerd/i.test(error.message || '')) {
            const { error: loginError } = await supabase.auth.signInWithPassword({
              email: email.trim(),
              password,
            })
            if (loginError) throw loginError
            toast.success('Welkom terug! Je bent ingelogd.')
            return
          }
          throw new Error(error.message || 'Het aanmaken van het account is mislukt.')
        }

        // Het account is direct bevestigd en meteen actief; de sessie
        // staat al in de cookie.
        toast.success('Account aangemaakt! Je bent direct ingelogd.')
      }
    } catch (error: any) {
      console.error('Auth error:', error)
      toast.error(error.message || 'Er is een fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div 
      className="min-h-screen flex items-center justify-center bg-cover bg-center bg-no-repeat relative"
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.4), rgba(0, 0, 0, 0.4)), url('${backgroundImageUrl}')`
      }}
    >
      <div className="w-full max-w-md mx-4">
        <Card className="backdrop-blur-md bg-white/90 dark:bg-surface/90 shadow-2xl border border-white/20">
          <CardHeader className="text-center pb-4">
            <CardTitle className="text-2xl font-bold text-ink">
              {isLogin ? 'Inloggen' : 'Account Aanmaken'}
            </CardTitle>
            <CardDescription className="text-ink2">
              {isLogin ? `Welkom terug bij ${brand.name}` : 'Maak een gratis account aan om mee te doen'}
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <Label htmlFor="email">E-mailadres *</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="je@email.com"
                  className="bg-white/50 dark:bg-surface/50"
                />
              </div>
              
              <div>
                <Label htmlFor="password">Wachtwoord *</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Wachtwoord"
                    className="bg-white/50 dark:bg-surface/50 pr-10"
                  />
                  <button
                    type="button"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-ink3" />
                    ) : (
                      <Eye className="h-4 w-4 text-ink3" />
                    )}
                  </button>
                </div>
                {isLogin && (
                  <div className="mt-1 text-right">
                    <Link
                      to="/wachtwoord-reset"
                      className="text-xs text-petrol hover:text-petrol2 dark:text-petrol dark:hover:text-petrol2 underline underline-offset-2"
                    >
                      Wachtwoord vergeten?
                    </Link>
                  </div>
                )}
              </div>

              {!isLogin && (
                <>
                  <div>
                    <Label htmlFor="confirmPassword">Bevestig wachtwoord *</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        placeholder="Bevestig wachtwoord"
                        className="bg-white/50 dark:bg-surface/50 pr-10"
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-ink3" />
                        ) : (
                          <Eye className="h-4 w-4 text-ink3" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="username">Gebruikersnaam</Label>
                    <Input
                      id="username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Gebruikersnaam (optioneel)"
                      className="bg-white/50 dark:bg-surface/50"
                    />
                  </div>

                  <div>
                    <Label htmlFor="fullName">Volledige naam *</Label>
                    <Input
                      id="fullName"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      placeholder="Voor- en achternaam"
                      className="bg-white/50 dark:bg-surface/50"
                    />
                  </div>

                  <div>
                    <Label htmlFor="gemeente">Gemeente *</Label>
                    <div className="bg-white/50 dark:bg-surface/50 rounded-md border">
                      {/* Alleen gemeenten waarvoor er moties in het archief
                          staan: dat is dezelfde lijst als in de navbardropdown.
                          Anders zou iemand na de registratie een lege lijst
                          zien. */}
                      <MunicipalitySelect
                        lijst="archief"
                        value={gemeente}
                        onValueChange={setGemeente}
                        placeholder="Selecteer gemeente"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="userRole">Account type *</Label>
                    <Select value={userRole} onValueChange={(value: RoleId) => setUserRole(value)}>
                      <SelectTrigger className="bg-white/50 dark:bg-surface/50">
                        <SelectValue placeholder="Selecteer account type" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-surface">
                        {SIGNUP_ROLES.map((role) => (
                          <SelectItem key={role.id} value={role.id}>
                            {role.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-ink3 mt-1">
                      {getRoleDefinition(userRole)?.description}
                    </p>
                    {!API_SELF_SERVICE_ROLES.includes(userRole) && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                        Dit accounttype wordt na je aanmelding door een beheerder bevestigd.
                      </p>
                    )}
                  </div>

                  {getRoleDefinition(userRole)?.requiresPartyName && (
                    <div>
                      <Label htmlFor="partyName">Partijnaam *</Label>
                      <Input
                        id="partyName"
                        type="text"
                        value={partyName}
                        onChange={(e) => setPartyName(e.target.value)}
                        required
                        placeholder="Naam van je politieke partij"
                        className="bg-white/50 dark:bg-surface/50"
                      />
                    </div>
                  )}

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="terms"
                      checked={termsAccepted}
                      onCheckedChange={(checked) => setTermsAccepted(checked as boolean)}
                    />
                    <Label htmlFor="terms" className="text-sm text-ink2">
                      Ik ga akkoord met de algemene voorwaarden *
                    </Label>
                  </div>
                </>
              )}

              <Button 
                type="submit" 
                className="w-full bg-petrol-fill hover:bg-petrol-fill-hover text-white font-semibold py-2 px-4 rounded-lg"
                disabled={loading}
              >
                {loading ? 'Bezig...' : (isLogin ? 'Inloggen' : 'Account Aanmaken')}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setIsLogin(!isLogin)}
                className="text-sm text-petrol hover:text-petrol2 dark:text-petrol dark:hover:text-petrol2"
              >
                {isLogin 
                  ? 'Nog geen account? Maak er een aan' 
                  : 'Al een account? Log in'
                }
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default Auth
