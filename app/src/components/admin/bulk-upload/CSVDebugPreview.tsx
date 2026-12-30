import React from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

interface CSVDebugPreviewProps {
  headers: string[]
  sampleRow?: any
  mappingResult?: Record<string, string>
}

const CSVDebugPreview: React.FC<CSVDebugPreviewProps> = ({ 
  headers, 
  sampleRow, 
  mappingResult 
}) => {
  return (
    <div className="border border-dashed border-rule bg-surface2/50 rounded-lg p-4">
      <h3 className="text-sm font-medium text-ink mb-4">
        CSV Debug Preview
      </h3>
      <div className="space-y-4">
        {/* Headers Preview */}
        <div>
          <h4 className="text-xs font-medium text-gray-700 mb-2">
            Detected Headers ({headers.length})
          </h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {headers.map((header, index) => {
              const mappedTo = mappingResult?.[header]
              return (
                <div key={index} className="flex items-center justify-between p-2 bg-surface rounded border">
                  <span className="font-mono text-gray-600">Col {index}:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{header}</span>
                    {mappedTo && mappedTo !== header && (
                      <>
                        <span className="text-ink3">→</span>
                        <Badge variant="secondary" className="text-xs">
                          {mappedTo}
                        </Badge>
                      </>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Sample Row Preview */}
        {sampleRow && (
          <div>
            <h4 className="text-xs font-medium text-gray-700 mb-2">
              Sample Row Data
            </h4>
            <div className="grid grid-cols-1 gap-1 text-xs">
              {Object.entries(sampleRow).map(([key, value]) => {
                if (key === 'errors' || key === 'warnings' || key === 'rowIndex') return null
                return (
                  <div key={key} className="flex items-center justify-between p-2 bg-surface rounded border">
                    <span className="font-medium text-petrol">{key}:</span>
                    <span className="font-mono text-gray-800 max-w-32 truncate">
                      {value ? `"${value}"` : '(empty)'}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Mapping Issues */}
        {mappingResult && (
          <Alert>
            <AlertDescription className="text-xs">
              {(() => {
                const unmappedHeaders = headers.filter(h => {
                  const mapped = mappingResult[h]
                  return mapped && mapped.includes('_') && !mapped.match(/^(short_description|full_description|submitter_name|council_member_name|party_name|video_url|deadline_date|submission_date|required_signatures)$/)
                })
                
                if (unmappedHeaders.length > 0) {
                  return (
                    <div className="text-amber-600">
                      ⚠️ Enkele headers konden niet automatisch worden gemapped: {unmappedHeaders.join(', ')}
                    </div>
                  )
                }
                
                return (
                  <div className="text-green-600">
                    ✅ Alle headers zijn succesvol gemapped.
                  </div>
                )
              })()}
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  )
}

export default CSVDebugPreview