import React, { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DATABASE_FIELDS, FIELD_LABELS } from '@/constants/csvFields'

interface MappingTabProps {
  headers: string[]
  mappingResult: Record<string, string>
  onMappingChange: (originalHeader: string, newMapping: string) => void
  onBulkFix: () => void
}

const MappingTab: React.FC<MappingTabProps> = ({
  headers,
  mappingResult,
  onMappingChange,
  onBulkFix
}) => {
  const [localMappings, setLocalMappings] = useState(mappingResult)

  const handleMappingChange = (originalHeader: string, newMapping: string) => {
    const finalMapping = newMapping === 'UNMAPPED' ? '' : newMapping
    const newMappings = { ...localMappings, [originalHeader]: finalMapping }
    setLocalMappings(newMappings)
    onMappingChange(originalHeader, finalMapping)
  }

  const resetMappings = () => {
    setLocalMappings(mappingResult)
  }

  const getMappingStatus = (originalHeader: string) => {
    const mapped = localMappings[originalHeader]
    if (!mapped) return 'unmapped'
    if (DATABASE_FIELDS.includes(mapped)) return 'perfect'
    if (mapped.includes('_')) return 'fallback'
    return 'custom'
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>CSV Kolom naar Database Veld Mapping</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={resetMappings}>
              Reset naar Automatisch
            </Button>
            <Button variant="outline" size="sm" onClick={onBulkFix}>
              Probeer Auto-Fix
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">Col #</TableHead>
              <TableHead>CSV Header</TableHead>
              <TableHead>Huidig Gemapped Naar</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-64">Handmatig Aanpassen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {headers.map((header, index) => {
              const mappedTo = localMappings[header]
              const status = getMappingStatus(header)
              
              return (
                <TableRow key={index}>
                  <TableCell className="font-mono text-sm">{index}</TableCell>
                  <TableCell className="font-medium">{header}</TableCell>
                  <TableCell className="font-mono text-sm">
                    {mappedTo || '(niet gemapped)'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={
                      status === 'perfect' ? 'default' :
                      status === 'fallback' ? 'secondary' :
                      status === 'custom' ? 'outline' : 'destructive'
                    }>
                      {status === 'perfect' ? 'Perfect' :
                       status === 'fallback' ? 'Auto-fallback' :
                       status === 'custom' ? 'Aangepast' : 'Niet gemapped'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Select
                      value={mappedTo || 'UNMAPPED'}
                      onValueChange={(value) => handleMappingChange(header, value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Kies database veld..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UNMAPPED">Niet mappen</SelectItem>
                        {DATABASE_FIELDS.map(field => (
                          <SelectItem key={field} value={field}>
                            {FIELD_LABELS[field] || field}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export default MappingTab