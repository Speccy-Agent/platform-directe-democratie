
import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Info } from 'lucide-react'

interface SimplePhoneInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

const SimplePhoneInput = ({ value, onChange, disabled }: SimplePhoneInputProps) => {
  return (
    <div className="space-y-2">
      <Label htmlFor="phone">Telefoonnummer</Label>
      <Input
        id="phone"
        type="tel"
        placeholder="+31 6 12345678"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
      <Alert className="border-rule bg-surface2">
        <Info className="h-4 w-4 text-petrol" />
        <AlertDescription className="text-ink text-sm">
          In de toekomst zal de website vragen om je telefoonnummer te verifiëren. 
          Het is daarom belangrijk dat je een correct telefoonnummer invult.
        </AlertDescription>
      </Alert>
    </div>
  )
}

export default SimplePhoneInput
