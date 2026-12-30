
import React, { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface DismissibleAlertProps {
  children: React.ReactNode
  className?: string
  icon?: React.ReactNode
  onDismiss?: () => void
  defaultDismissed?: boolean
}

export const DismissibleAlert: React.FC<DismissibleAlertProps> = ({ 
  children, 
  className, 
  icon, 
  onDismiss,
  defaultDismissed = false 
}) => {
  const [isDismissed, setIsDismissed] = useState(defaultDismissed)

  if (isDismissed) return null

  const handleDismiss = () => {
    setIsDismissed(true)
    onDismiss?.()
  }

  return (
    <Alert className={`relative ${className || ''}`}>
      {icon}
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-2 right-2 h-6 w-6 hover:bg-transparent"
        onClick={handleDismiss}
      >
        <X className="h-4 w-4" />
      </Button>
      <AlertDescription className="pr-10 whitespace-normal leading-relaxed">
        {children}
      </AlertDescription>
    </Alert>
  )
}
