import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DATABASE_FIELDS, FIELD_LABELS } from '@/constants/csvFields'

interface PreviewTabProps {
  sampleRows: any[]
}

const PreviewTab: React.FC<PreviewTabProps> = ({ sampleRows }) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Voorbeeld Data (Eerste 5 Rijen)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Rij</TableHead>
                {DATABASE_FIELDS.map(field => (
                  <TableHead key={field} className="min-w-32">
                    {FIELD_LABELS[field] || field}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sampleRows.slice(0, Math.min(5, sampleRows.length)).map((row, index) => (
                <TableRow key={index}>
                  <TableCell className="font-mono">{index + 1}</TableCell>
                  {DATABASE_FIELDS.map(field => (
                    <TableCell key={field} className="text-sm max-w-32 truncate">
                      {row[field] || '(leeg)'}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

export default PreviewTab