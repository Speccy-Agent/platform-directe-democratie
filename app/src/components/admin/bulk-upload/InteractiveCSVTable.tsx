import React from 'react'
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useInteractiveCSVTable } from '@/hooks/useInteractiveCSVTable'
import CSVTableHeader from './CSVTableHeader'
import CSVTableRow from './CSVTableRow'

interface ParsedRow {
  rowIndex: number
  errors: string[]
  warnings: string[]
  title: string
  author: string
  gemeente: string
  category: string
  type: string
  status: string
  [key: string]: any
}

interface InteractiveCSVTableProps {
  rows: ParsedRow[]
  onRowUpdate: (rowIndex: number, updatedRow: ParsedRow) => void
  onBulkFix: () => void
}

const InteractiveCSVTable: React.FC<InteractiveCSVTableProps> = ({ 
  rows, 
  onRowUpdate, 
  onBulkFix 
}) => {
  const {
    selectedRows,
    getRowStatus,
    updateRowField,
    autoFixSingleRow,
    resetRow,
    toggleRowSelection,
    selectAllRows,
    bulkFixSelected
  } = useInteractiveCSVTable(rows, onRowUpdate)

  const errorRowsCount = rows.filter(row => row.errors.length > 0).length
  const warningRowsCount = rows.filter(row => row.warnings.length > 0).length

  const handleBulkFixSelected = () => {
    bulkFixSelected(onBulkFix)
  }

  return (
    <div className="space-y-4">
      <CSVTableHeader
        selectedRows={selectedRows}
        totalRows={rows.length}
        errorRowsCount={errorRowsCount}
        warningRowsCount={warningRowsCount}
        onSelectAll={selectAllRows}
        onBulkFixSelected={handleBulkFixSelected}
        onBulkFix={onBulkFix}
      />

      <div className="max-h-96 overflow-y-auto border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <input
                  type="checkbox"
                  checked={selectedRows.size === rows.length}
                  onChange={(e) => selectAllRows(e.target.checked)}
                />
              </TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Rij</TableHead>
              <TableHead>Titel</TableHead>
              <TableHead>Gemeente</TableHead>
              <TableHead>Categorie</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Acties</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, 20).map((row, index) => {
              const status = getRowStatus(row)
              return (
                <CSVTableRow
                  key={index}
                  row={row}
                  index={index}
                  status={status}
                  isSelected={selectedRows.has(index)}
                  onToggleSelection={() => toggleRowSelection(index)}
                  onUpdateField={(field, value) => updateRowField(index, field, value)}
                  onAutoFix={() => autoFixSingleRow(index)}
                  onReset={() => resetRow(index)}
                />
              )
            })}
          </TableBody>
        </Table>
      </div>

      {rows.length > 20 && (
        <p className="text-sm text-muted-foreground">
          Eerste 20 rijen getoond van {rows.length} totaal
        </p>
      )}
    </div>
  )
}

export default InteractiveCSVTable