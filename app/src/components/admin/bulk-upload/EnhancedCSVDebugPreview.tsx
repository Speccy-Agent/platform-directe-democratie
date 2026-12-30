import React from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { FileText, Settings, Bug, Eye } from 'lucide-react'
import MappingTab from './tabs/MappingTab'
import DebugTab from './tabs/DebugTab'
import PreviewTab from './tabs/PreviewTab'
import ErrorsTab from './tabs/ErrorsTab'

interface EnhancedCSVDebugPreviewProps {
  headers: string[]
  sampleRows: any[]
  mappingResult: Record<string, string>
  errorStats: {
    totalRows: number
    validRows: number
    errorRows: number
    warningRows: number
    uniqueErrors: Array<{ error: string; count: number; examples: string[] }>
  }
  onMappingChange: (originalHeader: string, newMapping: string) => void
  onBulkFix: () => void
}

const EnhancedCSVDebugPreview: React.FC<EnhancedCSVDebugPreviewProps> = ({
  headers,
  sampleRows,
  mappingResult,
  errorStats,
  onMappingChange,
  onBulkFix
}) => {
  return (
    <div className="w-full max-w-7xl mx-auto">
      <Tabs defaultValue="mapping" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="mapping" className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            Kolom Mapping
          </TabsTrigger>
          <TabsTrigger value="debug" className="flex items-center gap-2">
            <Bug className="w-4 h-4" />
            Debug Details
          </TabsTrigger>
          <TabsTrigger value="preview" className="flex items-center gap-2">
            <Eye className="w-4 h-4" />
            Data Preview
          </TabsTrigger>
          <TabsTrigger value="errors" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Fout Analyse
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mapping" className="space-y-4">
          <MappingTab
            headers={headers}
            mappingResult={mappingResult}
            onMappingChange={onMappingChange}
            onBulkFix={onBulkFix}
          />
        </TabsContent>

        <TabsContent value="debug" className="space-y-4">
          <DebugTab
            headers={headers}
            sampleRows={sampleRows}
            mappingResult={mappingResult}
            errorStats={errorStats}
          />
        </TabsContent>

        <TabsContent value="preview" className="space-y-4">
          <PreviewTab sampleRows={sampleRows} />
        </TabsContent>

        <TabsContent value="errors" className="space-y-4">
          <ErrorsTab errorStats={errorStats} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default EnhancedCSVDebugPreview