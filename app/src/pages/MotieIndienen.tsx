import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/integrations/comotie-api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DatePicker } from '@/components/DatePicker'
import { FileUpload } from '@/components/FileUpload'
import { AlertTriangle, CheckCircle, FileText, Calendar, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { showErrorToast } from '@/lib/apiError'
import { POLICY_FIELDS } from '@/constants/policyFields'
import { motionTypeLabel } from '@/constants/motionFilters'
import { useMotionSubmissionLimit } from '@/hooks/useMotionSubmissionLimit'
import { DismissibleAlert } from '@/components/DismissibleAlert'
import { MotionSubmissionProgress } from '@/components/MotionSubmissionProgress'
import { UnverifiedEmailNotification } from '@/components/UnverifiedEmailNotification'

const MotieIndienen = () => {
  const navigate = useNavigate()
  const { user, userProfile, userRole, isAdmin, emailBevestigd } = useAuth()
  const { data: submissionLimit } = useMotionSubmissionLimit()

  // Het type van een ingediende motie wordt door de server bepaald uit de
  // rol van het account. De client stuurt het niet meer mee, maar toont
  // wel de naam, zodat duidelijk is wat je indient.
  const isPrivileged = isAdmin || userRole === 'moderator'
  const roleTypeLabel = userRole === 'raadslid' || userRole === 'griffier'
    ? 'Raadsmotie'
    : 'Burgermotie'

  const [formData, setFormData] = useState({
    title: '',
    short_description: '',
    full_description: '',
    category: '',
    gemeente: userProfile?.gemeente || '',
    submitter_name: userProfile?.display_name || userProfile?.full_name || '',
    party_name: userProfile?.party_name || '',
    deadline_date: '',
    video_url: '',
    required_signatures: 100
  })

  // Alleen beheerders en moderators kiezen zelf een type. Voor een burger
  // of raadslid ligt het type vast op de rol.
  const [chosenType, setChosenType] = useState('burgermotie')
  const motionType = isPrivileged ? chosenType : roleTypeLabel === 'Raadsmotie' ? 'raadsmotie' : 'burgermotie'
  // Een beheerder of moderator kiest zelf het type, dus de naam in de
  // titels volgt die keuze. Voor alle andere rollen ligt het type vast.
  const typeLabel = isPrivileged
    ? motionTypeLabel(chosenType)
    : roleTypeLabel

  const [uploadedFile, setUploadedFile] = useState<{ url: string; name: string; size: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [canSubmit, setCanSubmit] = useState(false)
  const [verificationStatus, setVerificationStatus] = useState<string>('pending')

  useEffect(() => {
    const checkSubmissionEligibility = async () => {
      if (!user) return

      const { data, error } = await supabase
        .from('profiles')
        .select('verification_status, phone_number, display_name, terms_accepted, profile_completed')
        .eq('id', user.id)
        .single()

      if (data && !error) {
        setVerificationStatus(data.verification_status || 'pending')
        
        const isVerified = data.verification_status === 'verified'
        const isProfileComplete = data.terms_accepted && 
                                data.phone_number && 
                                data.display_name &&
                                data.profile_completed

        // Een burger dient een burgermotie in. Daarvoor moet het
        // e-mailadres bevestigd zijn; voor de andere rollen blijft de
        // verificatiestatus van het profiel de voorwaarde. De server
        // controleert dit ook, dus dit is de nette vooraankondiging.
        const roleOk = isPrivileged
          ? true
          : userRole === 'burger'
            ? emailBevestigd
            : isVerified

        setCanSubmit(roleOk && isProfileComplete && (submissionLimit?.canSubmit || false))
      }
    }

    checkSubmissionEligibility()
  }, [user, submissionLimit, userRole, emailBevestigd, isPrivileged])

  useEffect(() => {
    if (userProfile) {
      setFormData(prev => ({
        ...prev,
        gemeente: userProfile.gemeente || '',
        submitter_name: userProfile.display_name || userProfile.full_name || '',
        party_name: userProfile.party_name || ''
      }))
    }
  }, [userProfile])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!canSubmit) {
      toast.error('Je profiel moet compleet en geverifieerd zijn om moties in te dienen')
      return
    }

    // De gemeente komt uit het profiel: de server dwingt dit sowieso af en
    // negeert de clientwaarde. We sturen de profielgemeente mee, maar
    // vertrouwen er niet op.
    const gemeente = userProfile?.gemeente || formData.gemeente

    if (!formData.title || !formData.short_description || !formData.full_description || !formData.category || !gemeente || !formData.deadline_date) {
      toast.error('Vul alle verplichte velden in')
      return
    }

    if (motionType === 'burgerinitiatief' && (!formData.required_signatures || formData.required_signatures < 1)) {
      toast.error('Vul het aantal benodigde handtekeningen in voor een burgerinitiatief')
      return
    }

    setLoading(true)

    try {
      const slug = formData.title
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .trim()

      const motionData = {
        title: formData.title,
        short_description: formData.short_description,
        full_description: formData.full_description,
        category: formData.category,
        type: motionType,
        status: 'Onbekend',
        gemeente: gemeente,
        author: formData.submitter_name,
        submitter_name: formData.submitter_name,
        party_name: formData.party_name,
        deadline_date: formData.deadline_date,
        days_remaining: 30,
        slug: slug,
        voting_enabled: true,
        is_draft: false,
        participant_count: 0,
        reaction_count: 0,
        video_url: formData.video_url || null,
        video_type: formData.video_url ? (
          formData.video_url.includes('youtube.com') || formData.video_url.includes('youtu.be') ? 'youtube' :
          formData.video_url.includes('vimeo.com') ? 'vimeo' : null
        ) : null,
        required_signatures: motionType === 'burgerinitiatief' ? formData.required_signatures : null
      }

      const { data: motion, error } = await supabase
        .from('motions')
        .insert(motionData)
        .select()
        .single()

      if (error) {
        // De server kan het indienen weigeren (bijv. bij een andere gemeente
        // dan je profiel); dan tonen we de Nederlandse servermelding.
        console.error('Error creating motion:', error)
        showErrorToast(error, 'Fout bij het indienen van de motie')
        return
      }

      if (uploadedFile && motion) {
        const attachmentData = {
          motion_id: motion.id,
          filename: uploadedFile.name,
          file_url: uploadedFile.url,
          file_type: uploadedFile.name.split('.').pop()?.toLowerCase() || 'unknown',
          file_size: uploadedFile.size
        }

        const { error: attachmentError } = await supabase
          .from('motion_attachments')
          .insert([attachmentData])

        if (attachmentError) {
          console.error('Error saving attachment:', attachmentError)
          showErrorToast(attachmentError, 'Motie ingediend, maar bijlage kon niet worden opgeslagen')
        }
      }

      toast.success('Motie succesvol ingediend!')
      navigate('/moties')

    } catch (error) {
      console.error('Error:', error)
      toast.error('Er is een onverwachte fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  const handleFileUploaded = (file: { url: string; name: string; size: number }) => {
    setUploadedFile(file)
  }

  const handleFileRemoved = () => {
    setUploadedFile(null)
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background animate-fade-in">
        <div className="max-w-2xl mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">Je moet ingelogd zijn</h1>
          <p>Log in om een motie in te dienen.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background animate-fade-in">
      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="space-y-6">
          <div className="text-center animate-scale-in">
            <h1 className="text-3xl font-bold mb-2">{typeLabel} Indienen</h1>
            <p className="text-muted-foreground">Dien je voorstel in voor behandeling</p>
          </div>

          {/* Submission limit progress for regular users */}
          {userRole === 'burger' && submissionLimit && !submissionLimit.isUnlimited && (
            <MotionSubmissionProgress
              submissionsThisMonth={submissionLimit.submissionsThisMonth || 0}
              maxSubmissions={3}
              isUnlimited={submissionLimit.isUnlimited}
              label="Burgermoties"
            />
          )}

          {/* Status alerts */}
          <UnverifiedEmailNotification />

          {!canSubmit && (
            <DismissibleAlert 
              className="border-orange-200 bg-orange-50 dark:bg-orange-900/20 animate-fade-in" 
              icon={<AlertTriangle className="h-4 w-4 text-orange-600" />}
            >
              <span className="text-orange-800 dark:text-orange-200">
                <strong>Profiel incompleet of niet geverifieerd</strong><br />
                Om moties in te kunnen dienen, moet je profiel compleet en geverifieerd zijn. 
                Ga naar je <a href="/profiel" className="underline hover:scale-105 transform transition-all duration-200 inline-block">profielpagina</a> om je gegevens aan te vullen.
              </span>
            </DismissibleAlert>
          )}

          {canSubmit && (
            <DismissibleAlert 
              className="border-green-200 bg-green-50 dark:bg-green-900/20 animate-fade-in" 
              icon={<CheckCircle className="h-4 w-4 text-green-600" />}
            >
              <span className="text-green-800 dark:text-green-200">
                <strong>Klaar om moties in te dienen!</strong><br />
                Je profiel is compleet en geverifieerd.
              </span>
            </DismissibleAlert>
          )}

          <Card className="animate-scale-in" style={{ animationDelay: '0.2s' }}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Nieuwe {typeLabel}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="type">Type Motie *</Label>
                    {isPrivileged ? (
                      <Select value={chosenType} onValueChange={(value) => setChosenType(value)}>
                        <SelectTrigger className="hover:scale-105 transform transition-all duration-200">
                          <SelectValue placeholder="Selecteer type motie" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="burgermotie">Burgermotie</SelectItem>
                          <SelectItem value="raadsmotie">Raadsmotie</SelectItem>
                          <SelectItem value="burgerinitiatief">Burgerinitiatief</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <div
                        id="type"
                        className="flex h-10 items-center rounded-md border border-input bg-gray-100 px-3 py-2 text-sm text-ink dark:border-rule dark:bg-surface2 dark:text-ink2"
                      >
                        {typeLabel}
                      </div>
                    )}
                    {!isPrivileged && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {roleTypeLabel === 'Raadsmotie'
                          ? 'Als raadslid of griffier dien je een raadsmotie in.'
                          : 'Als burger dien je een burgermotie in.'}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="gemeente">Gemeente *</Label>
                    <Input
                      value={formData.gemeente}
                      disabled
                      className="bg-gray-100"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Gemeente is gebaseerd op je profiel en kan niet worden gewijzigd bij het indienen van een motie.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="category">Beleidsveld *</Label>
                    <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                      <SelectTrigger className="hover:scale-105 transform transition-all duration-200">
                        <SelectValue placeholder="Selecteer beleidsveld" />
                      </SelectTrigger>
                      <SelectContent>
                        {POLICY_FIELDS.map(field => (
                          <SelectItem key={field} value={field}>
                            {field}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="deadline_date">Deadline Datum *</Label>
                    <DatePicker
                      date={formData.deadline_date ? new Date(formData.deadline_date) : undefined}
                      onDateChange={(date) => setFormData({ 
                        ...formData, 
                        deadline_date: date?.toISOString().split('T')[0] || '' 
                      })}
                      placeholder="Selecteer deadline"
                    />
                  </div>
                </div>

                {motionType === 'burgerinitiatief' && (
                  <div>
                    <Label htmlFor="required_signatures">Aantal handtekeningen benodigd *</Label>
                    <Input
                      id="required_signatures"
                      type="number"
                      min="1"
                      value={formData.required_signatures}
                      onChange={(e) => setFormData({ ...formData, required_signatures: parseInt(e.target.value) || 100 })}
                      placeholder="Aantal benodigde handtekeningen"
                      className="hover:scale-105 transform transition-all duration-200"
                      required
                    />
                  </div>
                )}

                <div>
                  <Label htmlFor="title">Titel *</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Korte, duidelijke titel voor de motie"
                    className="hover:scale-105 transform transition-all duration-200"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="short_description">Korte omschrijving * (max 800 tekens)</Label>
                  <Textarea
                    id="short_description"
                    value={formData.short_description}
                    onChange={(e) => setFormData({ ...formData, short_description: e.target.value })}
                    placeholder="Korte samenvatting van de motie"
                    rows={3}
                    maxLength={800}
                    className="hover:scale-105 transform transition-all duration-200"
                    required
                  />
                  <div className="text-sm text-gray-500 mt-1">
                    {formData.short_description.length}/800 tekens
                  </div>
                </div>

                <div>
                  <Label htmlFor="full_description">Volledige beschrijving * (max 10000 tekens)</Label>
                  <Textarea
                    id="full_description"
                    value={formData.full_description}
                    onChange={(e) => setFormData({ ...formData, full_description: e.target.value })}
                    placeholder="Uitgebreide uitleg van de motie, waarom het belangrijk is, en wat de gewenste actie is"
                    rows={6}
                    maxLength={10000}
                    className="hover:scale-105 transform transition-all duration-200"
                    required
                  />
                  <div className="text-sm text-gray-500 mt-1">
                    {formData.full_description.length}/10000 tekens
                  </div>
                </div>

                <div>
                  <Label htmlFor="video_url">Video Link (optioneel)</Label>
                  <Input
                    id="video_url"
                    value={formData.video_url}
                    onChange={(e) => setFormData({ ...formData, video_url: e.target.value })}
                    placeholder="YouTube of Vimeo link"
                    className="hover:scale-105 transform transition-all duration-200"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Voeg een YouTube of Vimeo link toe om een video aan je motie toe te voegen.
                  </p>
                </div>

                <div>
                  <Label>Bijlage (optioneel)</Label>
                  <FileUpload
                    onFileUploaded={handleFileUploaded}
                    onFileRemoved={handleFileRemoved}
                    uploadedFile={uploadedFile}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Upload een PDF of DOCX bestand om extra informatie bij je motie te voegen.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="submitter_name">Indiener</Label>
                    <Input
                      id="submitter_name"
                      value={formData.submitter_name}
                      onChange={(e) => setFormData({ ...formData, submitter_name: e.target.value })}
                      placeholder="Je naam"
                      className="hover:scale-105 transform transition-all duration-200"
                    />
                  </div>

                  {userRole === 'raadslid' && (
                    <div>
                      <Label htmlFor="party_name">Partij</Label>
                      <Input
                        id="party_name"
                        value={formData.party_name}
                        onChange={(e) => setFormData({ ...formData, party_name: e.target.value })}
                        placeholder="Naam van je partij"
                        className="hover:scale-105 transform transition-all duration-200"
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-4 pt-4">
                  <Button 
                    type="submit" 
                    disabled={loading || !canSubmit} 
                    className="flex-1 hover:scale-105 transform transition-all duration-200"
                  >
                    {loading ? 'Bezig met indienen...' : `${typeLabel} Indienen`}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => navigate('/moties')}
                    className="hover:scale-105 transform transition-all duration-200"
                  >
                    Annuleren
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}

export default MotieIndienen
