import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface DebugTabProps {
  headers: string[]
  sampleRows: any[]
  mappingResult: Record<string, string>
  errorStats: {
    totalRows: number
    validRows: number
    errorRows: number
    warningRows: number
  }
}

const DebugTab: React.FC<DebugTabProps> = ({
  headers,
  sampleRows,
  mappingResult,
  errorStats
}) => {
  const getMappingStatus = (originalHeader: string) => {
    const mapped = mappingResult[originalHeader]
    if (!mapped) return 'unmapped'
    return 'perfect'
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-primary">{errorStats.totalRows}</div>
            <p className="text-xs text-muted-foreground">Totaal Rijen</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">{errorStats.validRows}</div>
            <p className="text-xs text-muted-foreground">Valide Rijen</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-red-600">{errorStats.errorRows}</div>
            <p className="text-xs text-muted-foreground">Rijen met Fouten</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-yellow-600">{errorStats.warningRows}</div>
            <p className="text-xs text-muted-foreground">Rijen met Warnings</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Header Mapping Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {headers.map((header, index) => (
              <div key={index} className="p-3 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium">Kolom {index}: {header}</span>
                  <Badge variant={getMappingStatus(header) === 'perfect' ? 'default' : 'secondary'}>
                    {mappingResult[header] || 'Niet gemapped'}
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground">
                  Voorbeeld waarde: "{sampleRows[0]?.[header] || '(leeg)'}"
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default DebugTab