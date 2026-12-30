import React from 'react'
import { CheckCircle, XCircle, AlertTriangle } from 'lucide-react'

interface ParsedRow {
  rowIndex: number
  errors: string[]
  warnings: string[]
}

interface CSVParseResultProps {
  validRows: ParsedRow[]
  errorRows: ParsedRow[]
  warningRows: ParsedRow[]
}

const CSVParseResult: React.FC<CSVParseResultProps> = ({ validRows, errorRows, warningRows }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-4 border rounded-lg bg-green-50 dark:bg-green-950/20">
        <div className="flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <span className="font-medium">Valide Rijen</span>
        </div>
        <p className="text-2xl font-bold text-green-600">{validRows.length}</p>
      </div>
      
      {warningRows.length > 0 && (
        <div className="p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-950/20">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-yellow-600" />
            <span className="font-medium">Waarschuwingen</span>
          </div>
          <p className="text-2xl font-bold text-yellow-600">{warningRows.length}</p>
        </div>
      )}
      
      {errorRows.length > 0 && (
        <div className="p-4 border rounded-lg bg-red-50 dark:bg-red-950/20">
          <div className="flex items-center gap-2">
            <XCircle className="w-5 h-5 text-red-600" />
            <span className="font-medium">Fouten</span>
          </div>
          <p className="text-2xl font-bold text-red-600">{errorRows.length}</p>
        </div>
      )}
    </div>
  )
}

export default CSVParseResult