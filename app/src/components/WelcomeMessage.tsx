
import React, { useState, useEffect } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface WelcomeMessageProps {
  show: boolean
  onClose: () => void
}

const WelcomeMessage = ({ show, onClose }: WelcomeMessageProps) => {
  const [isVisible, setIsVisible] = useState(show)

  useEffect(() => {
    if (show) {
      setIsVisible(true)
      // Auto-hide after 10 seconds
      const timer = setTimeout(() => {
        setIsVisible(false)
        onClose()
      }, 10000)

      return () => clearTimeout(timer)
    }
  }, [show, onClose])

  if (!isVisible) return null

  return (
    <Alert className="border-green-200 bg-green-50 mb-6 relative">
      <CheckCircle className="h-4 w-4 text-green-600" />
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6 text-green-600 hover:text-green-800"
        onClick={() => {
          setIsVisible(false)
          onClose()
        }}
      >
        <X className="h-4 w-4" />
      </Button>
      <AlertDescription className="text-green-800 pr-8">
        <strong>Welkom!</strong> Je email is succesvol bevestigd. 
        <br />
        Om moties in te kunnen dienen en comments te plaatsen, vul je:
        <ul className="list-disc list-inside mt-2 space-y-1">
          <li>Je weergavenaam in</li>
          <li>Je telefoonnummer in</li>  
          <li>Ga akkoord met de privacy & voorwaarden</li>
        </ul>
      </AlertDescription>
    </Alert>
  )
}

export default WelcomeMessage
