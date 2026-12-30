import React from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface ErrorsTabProps {
  errorStats: {
    uniqueErrors: Array<{ error: string; count: number; examples: string[] }>
  }
}

const ErrorsTab: React.FC<ErrorsTabProps> = ({ errorStats }) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Fout Analyse</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {errorStats.uniqueErrors.length > 0 ? (
          <div className="space-y-3">
            {errorStats.uniqueErrors.map((error, index) => (
              <Alert key={index}>
                <AlertDescription>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-red-600">{error.error}</span>
                    <Badge variant="destructive">{error.count}x</Badge>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    <strong>Voorbeelden:</strong> {error.examples.join(', ')}
                  </div>
                </AlertDescription>
              </Alert>
            ))}
          </div>
        ) : (
          <Alert>
            <AlertDescription className="text-green-600">
              ✅ Geen fouten gevonden in de CSV data!
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}

export default ErrorsTab