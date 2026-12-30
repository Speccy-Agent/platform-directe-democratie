import React, { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { format } from 'date-fns'
import { nl } from 'date-fns/locale'
import { AlertCircle, ArrowLeft, Lightbulb } from 'lucide-react'
import SEO from '@/components/SEO'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { useMutation } from '@tanstack/react-query'
import { createCommunityIdea } from '@/lib/communityApi'
import { showErrorToast } from '@/lib/apiError'
import { toast } from 'sonner'
import { brand } from '@/config/branding'

const schema = z.object({
  titel: z
    .string()
    .trim()
    .min(5, 'Geef een titel van minimaal 5 tekens')
    .max(140, 'De titel mag maximaal 140 tekens zijn'),
  body: z
    .string()
    .trim()
    .min(20, 'Leg je idee uit in minimaal 20 tekens')
    .max(4000, 'De toelichting mag maximaal 4000 tekens zijn'),
  deadline: z.string().min(1, 'Kies een deadline voor de stemming'),
  quorum: z.coerce
    .number({ invalid_type_error: 'Vul een getal in' })
    .int('Het quorum moet een heel getal zijn')
    .min(1, 'Het quorum moet minimaal 1 zijn')
    .max(1000, 'Het quorum kan maximaal 1000 zijn'),
  drempel_pct: z.coerce
    .number({ invalid_type_error: 'Vul een getal in' })
    .int('De drempel moet een heel getal zijn')
    .min(1, 'De drempel moet minimaal 1% zijn')
    .max(100, 'De drempel kan maximaal 100% zijn'),
})

type IdeaFormValues = z.infer<typeof schema>

const defaultDeadline = (days: number) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return format(date, 'yyyy-MM-dd')
}

const CommunityNewIdea = () => {
  const navigate = useNavigate()
  const { user, loading, canParticipateCommunity } = useAuth()

  const defaultValues = useMemo<IdeaFormValues>(
    () => ({
      titel: '',
      body: '',
      deadline: defaultDeadline(14),
      quorum: 10,
      drempel_pct: 50,
    }),
    [],
  )

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<IdeaFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  const createIdea = useMutation({
    mutationFn: (values: IdeaFormValues) =>
      createCommunityIdea({
        titel: values.titel,
        body: values.body,
        deadline: values.deadline,
        quorum: values.quorum,
        drempel_pct: values.drempel_pct,
      }),
    onSuccess: (idea) => {
      toast.success('Je idee is ingediend en staat nu open voor stemming')
      if (idea?.id) {
        navigate(`/community/idee/${idea.id}`)
      } else {
        navigate('/community')
      }
    },
    onError: (error: Error) => {
      showErrorToast(error, 'Er ging iets mis bij het indienen van je idee')
    },
  })

  if (!loading && !user) {
    return (
      <div className="min-h-screen bg-paper">
        <SEO title={`Idee indienen - Community - ${brand.name}`} description={`Dien een idee in bij de ${brand.name}-community.`} />
        <div className="mx-auto max-w-2xl px-4 py-16">
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-petrol dark:text-petrol" />
              <h1 className="text-xl font-semibold text-ink">
                Log in om een idee in te dienen
              </h1>
              <p className="text-sm text-ink2">
                Iedereen in de community mag een idee indienen. Daarvoor heb je een account nodig,
                zodat iedereen maximaal één keer kan stemmen.
              </p>
              <div className="flex justify-center gap-3">
                <Button asChild>
                  <Link to="/auth">Inloggen</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/community">Terug naar de community</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-paper">
      <SEO
        title={`Idee indienen - Community - ${brand.name}`}
        description={`Dien een idee in bij de ${brand.name}-community en start een stemming.`}
        url="/community/nieuw"
      />

      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
          <Link to="/community">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Terug naar de community
          </Link>
        </Button>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Lightbulb className="h-5 w-5 text-petrol dark:text-petrol" />
              Nieuw community-idee
            </CardTitle>
            <p className="text-sm text-ink2">
              Je idee gaat open voor stemming. De community bepaalt of het idee wordt
              doorgevoerd; {brand.name} houdt toezicht op de uitvoering.
            </p>
          </CardHeader>

          <CardContent>
            {!canParticipateCommunity() && (
              <p className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                Bevestig je e-mailadres om een idee in te dienen.{' '}
                <Link to="/profiel" className="font-medium underline">
                  Bevestig je e-mailadres
                </Link>
              </p>
            )}
            <form onSubmit={handleSubmit((values) => createIdea.mutate(values))} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="titel">Titel *</Label>
                <Input
                  id="titel"
                  placeholder="Bijvoorbeeld: een overzicht van alle openbare vergunningen"
                  {...register('titel')}
                  aria-invalid={Boolean(errors.titel)}
                />
                {errors.titel && (
                  <p className="text-sm text-red-600 dark:text-red-400">{errors.titel.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="body">Toelichting *</Label>
                <Textarea
                  id="body"
                  rows={6}
                  placeholder="Leg uit wat je wilt, waarom het belangrijk is en hoe het er in de praktijk uit kan zien."
                  {...register('body')}
                  aria-invalid={Boolean(errors.body)}
                />
                {errors.body && (
                  <p className="text-sm text-red-600 dark:text-red-400">{errors.body.message}</p>
                )}
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="deadline">Deadline stemming *</Label>
                  <Input id="deadline" type="date" {...register('deadline')} aria-invalid={Boolean(errors.deadline)} />
                  {errors.deadline && (
                    <p className="text-sm text-red-600 dark:text-red-400">{errors.deadline.message}</p>
                  )}
                  <p className="text-xs text-ink3">
                    Standaard 14 dagen: {format(new Date(defaultDeadline(14)), 'd MMMM yyyy', { locale: nl })}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quorum">Quorum (stemmen)</Label>
                  <Input id="quorum" type="number" min={1} max={1000} {...register('quorum')} aria-invalid={Boolean(errors.quorum)} />
                  {errors.quorum && (
                    <p className="text-sm text-red-600 dark:text-red-400">{errors.quorum.message}</p>
                  )}
                  <p className="text-xs text-ink3">
                    Minimaal aantal stemmen voor een geldige uitslag (standaard 10).
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="drempel_pct">Drempel (%)</Label>
                  <Input id="drempel_pct" type="number" min={1} max={100} {...register('drempel_pct')} aria-invalid={Boolean(errors.drempel_pct)} />
                  {errors.drempel_pct && (
                    <p className="text-sm text-red-600 dark:text-red-400">{errors.drempel_pct.message}</p>
                  )}
                  <p className="text-xs text-ink3">
                    Percentage "voor" dat nodig is (standaard 50%).
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <Button asChild variant="outline">
                  <Link to="/community">Annuleren</Link>
                </Button>
                <Button type="submit" disabled={createIdea.isPending || !canParticipateCommunity()}>
                  {createIdea.isPending ? 'Bezig met indienen…' : 'Idee indienen'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default CommunityNewIdea
