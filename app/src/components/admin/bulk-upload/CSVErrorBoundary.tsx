import React, { Component, ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
  onRetry?: () => void
}

interface State {
  hasError: boolean
  error?: Error
}

class CSVErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('CSV Upload Error:', error, errorInfo)
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: undefined })
    if (this.props.onRetry) {
      this.props.onRetry()
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <Alert className="border-destructive">
          <AlertDescription className="space-y-4">
            <div>
              <h3 className="font-semibold text-destructive">Er is een fout opgetreden bij het verwerken van de CSV</h3>
              <p className="text-sm text-muted-foreground mt-2">
                Dit kan gebeuren bij zeer grote bestanden of bestanden met ongeldige data.
              </p>
              {this.state.error && (
                <details className="mt-2">
                  <summary className="text-xs cursor-pointer">Technische details</summary>
                  <pre className="text-xs mt-1 p-2 bg-muted rounded">
                    {this.state.error.message}
                  </pre>
                </details>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={this.handleRetry}
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Probeer Opnieuw
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )
    }

    return this.props.children
  }
}

export default CSVErrorBoundary