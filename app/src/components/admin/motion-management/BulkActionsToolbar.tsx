import React from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'

interface BulkActionsToolbarProps {
  selectedCount: number
  onClearSelection: () => void
  onBulkUpdate: (field: string, value: string | boolean) => void
  onBulkDelete: () => void
  statusOptions: string[]
  policyFieldOptions: string[]
}

const BulkActionsToolbar: React.FC<BulkActionsToolbarProps> = ({
  selectedCount,
  onClearSelection,
  onBulkUpdate,
  onBulkDelete,
  statusOptions,
  policyFieldOptions
}) => {
  if (selectedCount === 0) return null

  return (
    <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{selectedCount} motie(s) geselecteerd</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClearSelection}
        >
          Deselecteer alles
        </Button>
      </div>
      
      <div className="flex items-center gap-2">
        {/* Bulk Status Update */}
        <Select onValueChange={(value) => onBulkUpdate('status', value)}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Status wijzigen" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Bulk Category Update */}
        <Select onValueChange={(value) => onBulkUpdate('category', value)}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Beleidsveld wijzigen" />
          </SelectTrigger>
          <SelectContent>
            {policyFieldOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option.length > 25 ? option.substring(0, 22) + '...' : option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Bulk Publication Status */}
        <Select onValueChange={(value) => onBulkUpdate('is_draft', value === 'concept')}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Publicatie wijzigen" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="gepubliceerd">Gepubliceerd</SelectItem>
            <SelectItem value="concept">Concept</SelectItem>
          </SelectContent>
        </Select>

        {/* Bulk Delete */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              <Trash2 className="w-4 h-4 mr-2" />
              Verwijder ({selectedCount})
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Bevestig bulk verwijdering</AlertDialogTitle>
              <AlertDialogDescription>
                Weet je zeker dat je {selectedCount} motie(s) wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuleren</AlertDialogCancel>
              <AlertDialogAction onClick={onBulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Verwijderen
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}

export default BulkActionsToolbar