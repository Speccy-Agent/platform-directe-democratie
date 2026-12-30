
import React, { useState, useEffect } from 'react'
import { Motion } from '@/lib/supabase'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/DatePicker'
import { FileUpload } from '@/components/FileUpload'
import { supabase } from '@/integrations/comotie-api/client'
import { useMotionAttachments } from '@/hooks/useMotionAttachments'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  APP_MOTION_TYPES,
  APP_WORKFLOW_STATUSES,
  ARCHIVE_MOTION_STATUSES,
  ARCHIVE_MOTION_TYPES,
} from '@/constants/motionFilters'
import { POLICY_FIELDS } from '@/constants/policyFields'

interface EditMotionDialogProps {
  motion: Motion | null
  isOpen: boolean
  onClose: () => void
  onSave: (motion: Motion) => void
}

const EditMotionDialog = ({ motion, isOpen, onClose, onSave }: EditMotionDialogProps) => {
  const [editedMotion, setEditedMotion] = useState<Motion | null>(null)
  const [uploadedFile, setUploadedFile] = useState<{ url: string; name: string; size: number } | null>(null)
  const [shouldDeleteAttachment, setShouldDeleteAttachment] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const queryClient = useQueryClient()
  
  // Load existing attachments
  const { data: existingAttachments } = useMotionAttachments(motion?.id || '')

  // De beleidsvelden van het archief. De database kent deze waarden, dus
  // een bestaande motie behoudt bij het bewerken haar categorie.
  const policyFieldOptions = [...POLICY_FIELDS]

  // De statussen die de database kent: het archief (Aangenomen, Verworpen,
  // Ingetrokken, Onbekend) en de werkstappen die het platform zelf gebruikt.
  const statusOptions = [...ARCHIVE_MOTION_STATUSES, ...APP_WORKFLOW_STATUSES]

  // De types die de database kent: het archief schrijft "Motie" en
  // "Amendement", burgers indienen als "burgermotie", "raadsmotie" of
  // "burgerinitiatief".
  const typeOptions = [...ARCHIVE_MOTION_TYPES, ...APP_MOTION_TYPES]

  useEffect(() => {
    if (motion) {
      // Use the same logic as AdminMotionManagement table to get council member name
      const councilMemberName = motion.council_member_name || motion.author
      
      setEditedMotion({ 
        ...motion,
        council_member_name: councilMemberName
      })
      setUploadedFile(null)
      setShouldDeleteAttachment(false)
      
      // Set existing attachment if available
      if (existingAttachments && existingAttachments.length > 0) {
        const attachment = existingAttachments[0]
        setUploadedFile({
          url: attachment.file_url,
          name: attachment.filename,
          size: attachment.file_size || 0
        })
      }
    }
  }, [motion, existingAttachments])

  const validateRequiredFields = () => {
    if (!editedMotion) return false

    const required = [
      { field: editedMotion.title, name: 'Titel' },
      { field: editedMotion.category, name: 'Beleidsveld' },
      { field: editedMotion.type, name: 'Type motie' },
      { field: editedMotion.council_member_name, name: 'Naam raadslid' },
      { field: editedMotion.deadline_date, name: 'Deadline datum' },
      { field: editedMotion.short_description, name: 'Korte beschrijving' },
      { field: editedMotion.full_description, name: 'Volledige beschrijving' }
    ]

    const missing = required.filter(req => !req.field || req.field.trim() === '').map(req => req.name)
    
    if (missing.length > 0) {
      toast.error(`De volgende verplichte velden ontbreken: ${missing.join(', ')}`)
      return false
    }
    return true
  }

  const handleSave = async () => {
    if (!editedMotion) return

    if (!validateRequiredFields()) {
      return
    }

    setIsSaving(true)

    try {
      console.log('Starting save process for motion:', editedMotion.id)
      
      // Set submitter_name to "Admin" if empty and ensure both council_member_name and author are consistent
      const updatedMotion = {
        ...editedMotion,
        submitter_name: editedMotion.submitter_name || 'Admin',
        // Ensure both council_member_name and author contain the same value for consistency
        council_member_name: editedMotion.council_member_name || editedMotion.author || 'Admin',
        author: editedMotion.council_member_name || editedMotion.author || 'Admin'
      }

      // Handle attachment deletion
      if (shouldDeleteAttachment || (!uploadedFile && existingAttachments && existingAttachments.length > 0)) {
        console.log('Deleting existing attachments for motion:', editedMotion.id)
        
        const { error: deleteError } = await supabase
          .from('motion_attachments')
          .delete()
          .eq('motion_id', editedMotion.id)

        if (deleteError) {
          console.error('Error deleting existing attachments:', deleteError)
          toast.error(`Fout bij het verwijderen van bijlagen: ${deleteError.message}`)
          return
        }

        console.log('Existing attachments deleted successfully')
        toast.success('Bijlage verwijderd')
      }

      // Handle new file upload
      if (uploadedFile && !shouldDeleteAttachment) {
        console.log('Processing uploaded file:', uploadedFile.name)
        
        try {
          // Delete existing attachments first if we're uploading a new file
          if (existingAttachments && existingAttachments.length > 0) {
            const { error: deleteError } = await supabase
              .from('motion_attachments')
              .delete()
              .eq('motion_id', editedMotion.id)

            if (deleteError) {
              console.error('Error deleting existing attachments:', deleteError)
            }
          }

          // Insert the new attachment
          const attachmentData = {
            motion_id: editedMotion.id,
            filename: uploadedFile.name,
            file_url: uploadedFile.url,
            file_type: uploadedFile.name.split('.').pop()?.toLowerCase() || 'unknown',
            file_size: uploadedFile.size
          }

          console.log('Inserting attachment data:', attachmentData)

          const { error: attachmentError, data: attachmentResult } = await supabase
            .from('motion_attachments')
            .insert([attachmentData])
            .select()

          if (attachmentError) {
            console.error('Error saving attachment:', attachmentError)
            toast.error(`Fout bij het opslaan van bijlage: ${attachmentError.message}`)
            return
          }

          console.log('Attachment saved successfully:', attachmentResult)
          toast.success('Bijlage succesvol opgeslagen')
        } catch (attachmentError) {
          console.error('Unexpected error saving attachment:', attachmentError)
          toast.error('Onverwachte fout bij het opslaan van bijlage')
          return
        }
      }

      // Invalidate the attachments query to refresh the data
      await queryClient.invalidateQueries({
        queryKey: ['motion-attachments', editedMotion.id]
      })

      // Save the motion updates
      onSave(updatedMotion)
      toast.success('Motie succesvol bijgewerkt')
    } catch (error) {
      console.error('Error in handleSave:', error)
      toast.error('Fout bij het opslaan van motie')
    } finally {
      setIsSaving(false)
    }
  }

  const handleFileUploaded = (file: { url: string; name: string; size: number }) => {
    console.log('File uploaded successfully:', file)
    setUploadedFile(file)
    setShouldDeleteAttachment(false)
  }

  const handleFileRemoved = () => {
    console.log('File removed')
    setUploadedFile(null)
    setShouldDeleteAttachment(true)
  }

  if (!editedMotion) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Motie Bewerken</DialogTitle>
        </DialogHeader>
        <div className="space-y-6">
          <div>
            <Label>Titel *</Label>
            <Input
              value={editedMotion.title}
              onChange={(e) => setEditedMotion({...editedMotion, title: e.target.value})}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Datum indienen</Label>
              <DatePicker
                date={editedMotion.submission_date ? new Date(editedMotion.submission_date) : undefined}
                onDateChange={(date) => setEditedMotion({
                  ...editedMotion, 
                  submission_date: date?.toISOString().split('T')[0]
                })}
              />
            </div>
            <div>
              <Label>Deadline datum *</Label>
              <DatePicker
                date={editedMotion.deadline_date ? new Date(editedMotion.deadline_date) : undefined}
                onDateChange={(date) => setEditedMotion({
                  ...editedMotion, 
                  deadline_date: date?.toISOString().split('T')[0]
                })}
              />
            </div>
          </div>

          <div>
            <Label>Korte beschrijving * (max 800 tekens)</Label>
            <Textarea
              value={editedMotion.short_description || ''}
              onChange={(e) => setEditedMotion({...editedMotion, short_description: e.target.value})}
              rows={3}
              maxLength={800}
            />
            <div className="text-sm text-gray-500 mt-1">
              {(editedMotion.short_description || '').length}/800 tekens
            </div>
          </div>

          <div>
            <Label>Volledige beschrijving * (max 10000 tekens)</Label>
            <Textarea
              value={editedMotion.full_description || ''}
              onChange={(e) => setEditedMotion({...editedMotion, full_description: e.target.value})}
              rows={6}
              maxLength={10000}
            />
            <div className="text-sm text-gray-500 mt-1">
              {(editedMotion.full_description || '').length}/10000 tekens
            </div>
          </div>

          <div>
            <Label>Type motie *</Label>
            <Select 
              value={editedMotion.type} 
              onValueChange={(value) => setEditedMotion({...editedMotion, type: value})}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {typeOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option.charAt(0).toUpperCase() + option.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Naam indiener</Label>
              <Input
                value={editedMotion.submitter_name || 'Admin'}
                onChange={(e) => setEditedMotion({...editedMotion, submitter_name: e.target.value})}
                placeholder="Admin"
              />
            </div>
            <div>
              <Label>Naam raadslid *</Label>
              <Input
                value={editedMotion.council_member_name || ''}
                onChange={(e) => setEditedMotion({...editedMotion, council_member_name: e.target.value})}
              />
            </div>
            <div>
              <Label>Naam partij</Label>
              <Input
                value={editedMotion.party_name || ''}
                onChange={(e) => setEditedMotion({...editedMotion, party_name: e.target.value})}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Beleidsveld *</Label>
              <Select 
                value={editedMotion.category} 
                onValueChange={(value) => setEditedMotion({...editedMotion, category: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {policyFieldOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select 
                value={editedMotion.status} 
                onValueChange={(value) => setEditedMotion({...editedMotion, status: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label>YouTube video URL</Label>
            <Input
              value={editedMotion.video_url || ''}
              onChange={(e) => setEditedMotion({...editedMotion, video_url: e.target.value})}
              placeholder="https://www.youtube.com/watch?v=..."
            />
          </div>

          <div>
            <Label>Bijlage</Label>
            <FileUpload
              onFileUploaded={handleFileUploaded}
              onFileRemoved={handleFileRemoved}
              uploadedFile={uploadedFile}
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4 border-t">
            <Button variant="outline" onClick={onClose} disabled={isSaving}>
              Annuleren
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? 'Opslaan...' : 'Opslaan'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default EditMotionDialog
