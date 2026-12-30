
import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { toast } from 'sonner'

interface PhoneInputProps {
  onPhoneVerified: (phoneNumber: string) => void
  disabled?: boolean
}

const PhoneInput = ({ onPhoneVerified, disabled }: PhoneInputProps) => {
  const [phoneNumber, setPhoneNumber] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const sendVerificationCode = async () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      toast.error('Voer een geldig telefoonnummer in')
      return
    }

    setLoading(true)
    // Simulatie van SMS verzending - in productie zou dit via Supabase Auth SMS gaan
    setTimeout(() => {
      setCodeSent(true)
      setLoading(false)
      toast.success('Verificatiecode verzonden!')
    }, 1000)
  }

  const verifyCode = async () => {
    if (verificationCode.length !== 6) {
      toast.error('Voer de 6-cijferige code in')
      return
    }

    setLoading(true)
    // Simulatie van code verificatie - in productie zou dit echte verificatie zijn
    setTimeout(() => {
      setLoading(false)
      if (verificationCode === '123456') { // Demo code
        toast.success('Telefoonnummer geverifieerd!')
        onPhoneVerified(phoneNumber)
      } else {
        toast.error('Ongeldige code. Probeer 123456 voor demo.')
      }
    }, 1000)
  }

  if (codeSent) {
    return (
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">
            Verificatiecode
          </label>
          <p className="text-sm text-muted-foreground mb-3">
            Voer de 6-cijferige code in die naar {phoneNumber} is verzonden
          </p>
          <div className="flex justify-center">
            <InputOTP
              maxLength={6}
              value={verificationCode}
              onChange={setVerificationCode}
            >
              <InputOTPGroup>
                <InputOTPSlot index={0} />
                <InputOTPSlot index={1} />
                <InputOTPSlot index={2} />
                <InputOTPSlot index={3} />
                <InputOTPSlot index={4} />
                <InputOTPSlot index={5} />
              </InputOTPGroup>
            </InputOTP>
          </div>
          <p className="text-xs text-muted-foreground mt-2 text-center">
            Voor demo: gebruik code 123456
          </p>
        </div>
        
        <div className="flex gap-2">
          <Button 
            onClick={verifyCode} 
            disabled={loading || verificationCode.length !== 6}
            className="flex-1"
          >
            {loading ? 'Bezig...' : 'Verifiëren'}
          </Button>
          <Button 
            variant="outline" 
            onClick={() => setCodeSent(false)}
          >
            Terug
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-1">
          Telefoonnummer
        </label>
        <Input
          type="tel"
          placeholder="+31 6 12345678"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          disabled={disabled}
        />
      </div>
      
      <Button 
        onClick={sendVerificationCode}
        disabled={loading || disabled || !phoneNumber}
        className="w-full"
      >
        {loading ? 'Bezig...' : 'Verzend Verificatiecode'}
      </Button>
    </div>
  )
}

export default PhoneInput
