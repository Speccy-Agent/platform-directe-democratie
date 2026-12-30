import React from 'react'
import { TableCell, TableRow } from '@/components/ui/table'
import CSVTableCell from './CSVTableCell'
import StatusCell from './StatusCell'
import ActionCell from './ActionCell'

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

interface CSVTableRowProps {
  row: ParsedRow
  index: number
  status: 'error' | 'warning' | 'valid'
  isSelected: boolean
  onToggleSelection: () => void
  onUpdateField: (field: string, value: string) => void
  onAutoFix: () => void
  onReset: () => void
}

const CSVTableRow: React.FC<CSVTableRowProps> = ({
  row,
  index,
  status,
  isSelected,
  onToggleSelection,
  onUpdateField,
  onAutoFix,
  onReset
}) => {
  const getRowClassName = () => {
    switch (status) {
      case 'error': return 'bg-red-50 dark:bg-red-950/20'
      case 'warning': return 'bg-yellow-50 dark:bg-yellow-950/20'
      case 'valid': return 'bg-green-50 dark:bg-green-950/20'
      default: return ''
    }
  }

  return (
    <TableRow className={getRowClassName()}>
      <TableCell>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggleSelection}
        />
      </TableCell>
      <StatusCell status={status} />
      <TableCell className="font-mono text-xs">{row.rowIndex + 1}</TableCell>
      <TableCell className="max-w-xs truncate" title={row.title}>
        {row.title}
      </TableCell>
      <CSVTableCell
        type="gemeente"
        value={row.gemeente}
        onValueChange={(value) => onUpdateField('gemeente', value)}
      />
      <CSVTableCell
        type="category"
        value={row.category}
        onValueChange={(value) => onUpdateField('category', value)}
      />
      <CSVTableCell
        type="type"
        value={row.type}
        onValueChange={(value) => onUpdateField('type', value)}
      />
      <CSVTableCell
        type="status"
        value={row.status}
        onValueChange={(value) => onUpdateField('status', value)}
      />
      <ActionCell onAutoFix={onAutoFix} onReset={onReset} />
    </TableRow>
  )
}

export default CSVTableRow