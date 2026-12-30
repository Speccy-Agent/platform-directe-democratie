import React from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Wand2 } from 'lucide-react'

interface CSVTableHeaderProps {
  selectedRows: Set<number>
  totalRows: number
  errorRowsCount: number
  warningRowsCount: number
  onSelectAll: (checked: boolean) => void
  onBulkFixSelected: () => void
  onBulkFix: () => void
}

const CSVTableHeader: React.FC<CSVTableHeaderProps> = ({
  selectedRows,
  totalRows,
  errorRowsCount,
  warningRowsCount,
  onSelectAll,
  onBulkFixSelected,
  onBulkFix
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">Interactieve CSV Preview - Corrigeer Fouten</h3>
        <div className="flex items-center gap-2">
          {selectedRows.size > 0 && (
            <Button onClick={onBulkFixSelected} size="sm" variant="outline">
              <Wand2 className="w-4 h-4 mr-2" />
              Fix Geselecteerde ({selectedRows.size})
            </Button>
          )}
          <Button onClick={onBulkFix} size="sm">
            <Wand2 className="w-4 h-4 mr-2" />
            Auto-fix Alles
          </Button>
        </div>
      </div>

      {(errorRowsCount > 0 || warningRowsCount > 0) && (
        <div className="flex gap-4 text-sm">
          {errorRowsCount > 0 && (
            <Badge variant="destructive">
              {errorRowsCount} rijen met fouten
            </Badge>
          )}
          {warningRowsCount > 0 && (
            <Badge variant="secondary">
              {warningRowsCount} rijen met waarschuwingen  
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}

export default CSVTableHeader