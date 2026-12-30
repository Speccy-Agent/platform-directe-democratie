
import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Card, CardContent } from '@/components/ui/card'
import MunicipalitySelect from '@/components/MunicipalitySelect'
import { toast } from 'sonner'
import { supabase } from '@/integrations/comotie-api/client'
import { Plus } from 'lucide-react'
import { POLICY_FIELDS } from '@/constants/policyFields'

interface CreateMotionDialogProps {
  onMotionCreated?: () => void | Promise<void>
}

const CreateMotionDialog: React.FC<CreateMotionDialogProps> = ({ onMotionCreated }) => {
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    short_description: '',
    full_description: '',
    category: '',
    type: '',
    gemeente: '',
    author: '',
    submitter_name: '',
    party_name: ''
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.title || !formData.short_description || !formData.full_description || !formData.category || !formData.type || !formData.gemeente) {
      toast.error('Vul alle verplichte velden in')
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
        type: formData.type,
        status: 'Onbekend',
        gemeente: formData.gemeente,
        author: formData.author || 'Admin',
        submitter_name: formData.submitter_name,
        party_name: formData.party_name,
        days_remaining: 30, // Will be automatically calculated by trigger
        slug: slug,
        voting_enabled: true,
        is_draft: false,
        participant_count: 0,
        reaction_count: 0
      }

      const { error } = await supabase
        .from('motions')
        .insert(motionData)

      if (error) {
        console.error('Error creating motion:', error)
        toast.error('Fout bij het aanmaken van de motie')
        return
      }

      toast.success('Motie succesvol aangemaakt!')
      setIsOpen(false)
      setFormData({
        title: '',
        short_description: '',
        full_description: '',
        category: '',
        type: '',
        gemeente: '',
        author: '',
        submitter_name: '',
        party_name: ''
      })

      // Call the callback if provided
      if (onMotionCreated) {
        await onMotionCreated()
      }

    } catch (error) {
      console.error('Error:', error)
      toast.error('Er is een onverwachte fout opgetreden')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Nieuwe Motie
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white/95 dark:bg-surface/95 backdrop-blur-sm border border-gray-200/50 dark:border-rule/50">
        <DialogHeader>
          <DialogTitle>Nieuwe Motie Aanmaken</DialogTitle>
        </DialogHeader>
        <Card className="border-0 shadow-none bg-transparent">
          <CardContent className="p-0">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="type">Type Motie *</Label>
                  <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger className="bg-white/80 dark:bg-surface/80">
                      <SelectValue placeholder="Selecteer type motie" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="burgermotie">Burgermotie</SelectItem>
                      <SelectItem value="burgerinitiatief">Burgerinitiatief</SelectItem>
                      <SelectItem value="raadsmotie">Raadsmotie</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="gemeente">Gemeente *</Label>
                  <MunicipalitySelect
                    value={formData.gemeente}
                    onValueChange={(value) => setFormData({ ...formData, gemeente: value })}
                    placeholder="Selecteer gemeente"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="category">Beleidsveld *</Label>
                <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                  <SelectTrigger className="bg-white/80 dark:bg-surface/80">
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
                <Label htmlFor="title">Titel *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Korte, duidelijke titel voor de motie"
                  required
                  className="bg-white/80 dark:bg-surface/80"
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
                  required
                  className="bg-white/80 dark:bg-surface/80"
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
                  placeholder="Uitgebreide uitleg van de motie"
                  rows={6}
                  maxLength={10000}
                  required
                  className="bg-white/80 dark:bg-surface/80"
                />
                <div className="text-sm text-gray-500 mt-1">
                  {formData.full_description.length}/10000 tekens
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="author">Auteur</Label>
                  <Input
                    id="author"
                    value={formData.author}
                    onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                    placeholder="Naam van de auteur"
                    className="bg-white/80 dark:bg-surface/80"
                  />
                </div>

                <div>
                  <Label htmlFor="submitter_name">Indiener</Label>
                  <Input
                    id="submitter_name"
                    value={formData.submitter_name}
                    onChange={(e) => setFormData({ ...formData, submitter_name: e.target.value })}
                    placeholder="Naam van de indiener"
                    className="bg-white/80 dark:bg-surface/80"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="party_name">Partij</Label>
                  <Input
                    id="party_name"
                    value={formData.party_name}
                    onChange={(e) => setFormData({ ...formData, party_name: e.target.value })}
                    placeholder="Naam van de partij"
                    className="bg-white/80 dark:bg-surface/80"
                  />
                </div>

              </div>

              <div className="flex gap-4 pt-4">
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading ? 'Bezig met aanmaken...' : 'Motie Aanmaken'}
                </Button>
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setIsOpen(false)}
                  className="bg-white/80 dark:bg-surface/80"
                >
                  Annuleren
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </DialogContent>
    </Dialog>
  )
}

export default CreateMotionDialog
