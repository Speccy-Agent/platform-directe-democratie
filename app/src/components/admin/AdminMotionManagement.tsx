import React, { useState, useEffect } from 'react'
import { supabase } from '@/integrations/comotie-api/client'
import { useQueryClient } from '@tanstack/react-query'
import { Motion } from '@/lib/supabase'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import CompactMotiesFilters from '@/components/CompactMotiesFilters'
import EditMotionDialog from '@/components/EditMotionDialog'
import CreateMotionDialog from '@/components/admin/CreateMotionDialog'
import BulkUploadDialog from '@/components/admin/BulkUploadDialog'
import BulkActionsToolbar from './motion-management/BulkActionsToolbar'
import MotionTableRow from './motion-management/MotionTableRow'
import { toast } from 'sonner'
import {
  APP_WORKFLOW_STATUSES,
  ARCHIVE_MOTION_STATUSES,
  buildStatusOptions,
  buildTypeOptions,
  FILTER_ALL,
  matchesFilter,
  normaliseValue,
} from '@/constants/motionFilters'
import { POLICY_FIELDS } from '@/constants/policyFields'

const AdminMotionManagement = () => {
  const queryClient = useQueryClient()
  const [motions, setMotions] = useState<Motion[]>([])
  const [filteredMotions, setFilteredMotions] = useState<Motion[]>([])
  const [editingMotion, setEditingMotion] = useState<Motion | null>(null)
  const [selectedMotions, setSelectedMotions] = useState<Set<string>>(new Set())
  
  // Filter states
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState('Nieuwste eerst')
  const [typeFilter, setTypeFilter] = useState(FILTER_ALL)
  const [policyFieldFilter, setPolicyFieldFilter] = useState(FILTER_ALL)
  const [statusFilter, setStatusFilter] = useState(FILTER_ALL)

  // De beheerder moet precies de waarden zien die de database kent. Die
  // komen uit de data zelf, plus de canonieke waarden die het archief en
  // de app gebruiken. Zo is elke bestaande motie in de rijselectie te
  // herkennen, en is er geen sprake van een filter die nooit iets oplevert.
  const typeOptions = React.useMemo(() => buildTypeOptions(motions), [motions])
  const statusOptions = React.useMemo(() => buildStatusOptions(motions, true), [motions])

  // De statussen die een beheerder handmatig kan zetten: het archief
  // (Aangenomen, Verworpen, Ingetrokken, Onbekend) en de werkstappen van
  // het platform zelf.
  const bulkStatusOptions = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const s of [...ARCHIVE_MOTION_STATUSES, ...APP_WORKFLOW_STATUSES]) {
      map.set(s.toLowerCase(), s)
    }
    for (const m of motions) {
      const s = (m.status || '').trim()
      if (s && !map.has(s.toLowerCase())) map.set(s.toLowerCase(), s)
    }
    return Array.from(map.values())
  }, [motions])

  // De beleidsvelden komen uit de data, plus de vaste lijst van Breda.
  const policyFieldOptions = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const f of POLICY_FIELDS) map.set(f.toLowerCase(), f)
    for (const m of motions) {
      const c = (m.category || '').trim()
      if (c && !map.has(c.toLowerCase())) map.set(c.toLowerCase(), c)
    }
    return Array.from(map.values())
  }, [motions])

  useEffect(() => {
    fetchMotions()
  }, [])

  // Filter and sort motions
  useEffect(() => {
    let filtered = [...motions]

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(motion =>
        motion.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        motion.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        motion.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
        motion.author.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    // Apply type filter
    if (typeFilter !== FILTER_ALL) {
      filtered = filtered.filter(motion => matchesFilter(motion.type, typeFilter))
    }

    // Apply policy field filter
    if (policyFieldFilter !== FILTER_ALL) {
      const gezocht = normaliseValue(policyFieldFilter)
      filtered = filtered.filter(motion => {
        if (normaliseValue(motion.category) === gezocht) return true
        if (!motion.policy_fields) return false
        try {
          const velden: string[] = JSON.parse(motion.policy_fields)
          return velden.some((veld) => normaliseValue(veld) === gezocht)
        } catch {
          return false
        }
      })
    }

    // Apply status filter
    if (statusFilter !== FILTER_ALL) {
      filtered = filtered.filter(motion => matchesFilter(motion.status, statusFilter))
    }

    // Apply sorting
    switch (sortBy) {
      case 'Nieuwste eerst':
        filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        break
      case 'Oudste eerst':
        filtered.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
        break
      case 'Titel A-Z':
        filtered.sort((a, b) => a.title.localeCompare(b.title))
        break
      case 'Titel Z-A':
        filtered.sort((a, b) => b.title.localeCompare(a.title))
        break
    }

    setFilteredMotions(filtered)
  }, [motions, searchTerm, sortBy, typeFilter, policyFieldFilter, statusFilter])

  const fetchMotions = async () => {
    const { data, error } = await supabase
      .from('motions')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching motions:', error)
      toast.error('Fout bij het ophalen van moties')
    } else {
      // Transform the data to match our Motion interface
      const transformedMotions: Motion[] = (data || []).map(motion => ({
        ...motion,
        video_type: motion.video_type as 'youtube' | 'vimeo' | null
      }))
      setMotions(transformedMotions)
    }
  }

  const updateMotionField = async (motionId: string, field: string, value: string | boolean) => {
    const { error } = await supabase
      .from('motions')
      .update({ [field]: value })
      .eq('id', motionId)

    if (error) {
      console.error('Error updating motion:', error)
      toast.error('Fout bij het bijwerken van motie')
    } else {
      toast.success('Motie bijgewerkt')
      fetchMotions()
      queryClient.invalidateQueries({ queryKey: ['motions'] })
    }
  }

  const handleEditMotion = async (editedMotion: Motion) => {
    const { error } = await supabase
      .from('motions')
      .update({
        title: editedMotion.title,
        category: editedMotion.category,
        status: editedMotion.status,
        voting_enabled: editedMotion.voting_enabled,
        submission_date: editedMotion.submission_date,
        deadline_date: editedMotion.deadline_date,
        short_description: editedMotion.short_description,
        full_description: editedMotion.full_description,
        type: editedMotion.type,
        submitter_name: editedMotion.submitter_name || 'Admin',
        council_member_name: editedMotion.council_member_name,
        party_name: editedMotion.party_name,
        video_url: editedMotion.video_url,
        // Ensure both council_member_name and author are consistent
        author: editedMotion.council_member_name || editedMotion.author || 'Admin',
        description: editedMotion.short_description || editedMotion.full_description
      })
      .eq('id', editedMotion.id)

    if (error) {
      console.error('Error updating motion:', error)
      toast.error('Fout bij het bijwerken van motie')
    } else {
      toast.success('Motie bijgewerkt')
      fetchMotions()
      queryClient.invalidateQueries({ queryKey: ['motions'] })
      setEditingMotion(null)
    }
  }

  const deleteMotion = async (motionId: string) => {
    if (!confirm('Weet je zeker dat je deze motie wilt verwijderen?')) return

    const { error } = await supabase
      .from('motions')
      .delete()
      .eq('id', motionId)

    if (error) {
      console.error('Error deleting motion:', error)
      toast.error('Fout bij het verwijderen van motie')
    } else {
      toast.success('Motie verwijderd')
      fetchMotions()
      queryClient.invalidateQueries({ queryKey: ['motions'] })
    }
  }

  const formatDate = (dateString?: string) => {
    if (!dateString) return '-'
    return new Date(dateString).toLocaleDateString('nl-NL')
  }

  // Bulk operations handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedMotions(new Set(filteredMotions.map(m => m.id)))
    } else {
      setSelectedMotions(new Set())
    }
  }

  const handleSelectMotion = (motionId: string, checked: boolean) => {
    const newSelected = new Set(selectedMotions)
    if (checked) {
      newSelected.add(motionId)
    } else {
      newSelected.delete(motionId)
    }
    setSelectedMotions(newSelected)
  }

  const bulkDeleteMotions = async () => {
    if (selectedMotions.size === 0) return

    const { error } = await supabase
      .from('motions')
      .delete()
      .in('id', Array.from(selectedMotions))

    if (error) {
      console.error('Error bulk deleting motions:', error)
      toast.error('Fout bij het verwijderen van moties')
    } else {
      toast.success(`${selectedMotions.size} moties verwijderd`)
      setSelectedMotions(new Set())
      fetchMotions()
      queryClient.invalidateQueries({ queryKey: ['motions'] })
    }
  }

  const bulkUpdateField = async (field: string, value: string | boolean) => {
    if (selectedMotions.size === 0) return

    const { error } = await supabase
      .from('motions')
      .update({ [field]: value })
      .in('id', Array.from(selectedMotions))

    if (error) {
      console.error('Error bulk updating motions:', error)
      toast.error('Fout bij het bijwerken van moties')
    } else {
      toast.success(`${selectedMotions.size} moties bijgewerkt`)
      setSelectedMotions(new Set())
      fetchMotions()
      queryClient.invalidateQueries({ queryKey: ['motions'] })
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Moties Beheer</CardTitle>
          <div className="flex gap-2">
            <BulkUploadDialog onUploadComplete={fetchMotions} />
            <CreateMotionDialog onMotionCreated={fetchMotions} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <CompactMotiesFilters 
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            sortBy={sortBy}
            setSortBy={setSortBy}
            typeFilter={typeFilter}
            setTypeFilter={setTypeFilter}
            policyFieldFilter={policyFieldFilter}
            setPolicyFieldFilter={setPolicyFieldFilter}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            typeOptions={typeOptions}
            statusOptions={statusOptions}
          />

          <BulkActionsToolbar
            selectedCount={selectedMotions.size}
            onClearSelection={() => setSelectedMotions(new Set())}
            onBulkUpdate={bulkUpdateField}
            onBulkDelete={bulkDeleteMotions}
            statusOptions={bulkStatusOptions}
            policyFieldOptions={policyFieldOptions}
          />
          
          <div className="overflow-x-auto">
            <Table className="min-w-full">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">
                    <Checkbox
                      checked={selectedMotions.size === filteredMotions.length && filteredMotions.length > 0}
                      onCheckedChange={handleSelectAll}
                    />
                  </TableHead>
                  <TableHead className="min-w-[200px]">Titel</TableHead>
                  <TableHead className="min-w-[120px]">Beleidsveld</TableHead>
                  <TableHead className="min-w-[100px]">Type</TableHead>
                  <TableHead className="min-w-[100px]">Status</TableHead>
                  <TableHead className="min-w-[120px]">Raadslid</TableHead>
                  <TableHead className="min-w-[100px]">Deadline</TableHead>
                  <TableHead className="min-w-[100px]">Publicatie</TableHead>
                  <TableHead className="min-w-[80px]">Stemmen</TableHead>
                  <TableHead className="min-w-[120px]">Acties</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMotions.map((motion) => (
                  <MotionTableRow
                    key={motion.id}
                    motion={motion}
                    isSelected={selectedMotions.has(motion.id)}
                    onSelectChange={handleSelectMotion}
                    onUpdateField={updateMotionField}
                    onEdit={setEditingMotion}
                    onDelete={deleteMotion}
                    formatDate={formatDate}
                    policyFieldOptions={policyFieldOptions}
                    statusOptions={bulkStatusOptions}
                    typeOptions={typeOptions.map((option) => option.value)}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Motion Dialog */}
      <EditMotionDialog
        motion={editingMotion}
        isOpen={!!editingMotion}
        onClose={() => setEditingMotion(null)}
        onSave={handleEditMotion}
      />
    </>
  )
}

export default AdminMotionManagement
