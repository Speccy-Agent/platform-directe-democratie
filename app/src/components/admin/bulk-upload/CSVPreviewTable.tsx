import React from 'react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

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
}

interface CSVPreviewTableProps {
  validRows: ParsedRow[]
}

const CSVPreviewTable: React.FC<CSVPreviewTableProps> = ({ validRows }) => {
  if (validRows.length === 0) return null

  return (
    <div>
      <h3 className="font-medium mb-4">Preview Valide Moties ({validRows.length})</h3>
      <div className="max-h-80 overflow-y-auto border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rij</TableHead>
              <TableHead>Titel</TableHead>
              <TableHead>Auteur</TableHead>
              <TableHead>Gemeente</TableHead>
              <TableHead>Categorie</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Waarschuwingen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {validRows.slice(0, 10).map((row, index) => (
              <TableRow key={index}>
                <TableCell className="font-mono text-xs">{row.rowIndex + 1}</TableCell>
                <TableCell className="font-medium max-w-xs truncate">{row.title}</TableCell>
                <TableCell>{row.author}</TableCell>
                <TableCell>{row.gemeente}</TableCell>
                <TableCell>{row.category}</TableCell>
                <TableCell>{row.type}</TableCell>
                <TableCell>{row.status}</TableCell>
                <TableCell>
                  {row.warnings.length > 0 ? (
                    <span className="text-yellow-600 text-xs">{row.warnings.join(', ')}</span>
                  ) : (
                    <span className="text-green-600 text-xs">OK</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {validRows.length > 10 && (
        <p className="text-sm text-muted-foreground mt-2">En {validRows.length - 10} meer valide rijen...</p>
      )}
    </div>
  )
}

export default CSVPreviewTable