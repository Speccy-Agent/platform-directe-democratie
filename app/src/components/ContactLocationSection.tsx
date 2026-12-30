
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Mail, Save, Info } from 'lucide-react'
import { CompactDatePicker } from '@/components/CompactDatePicker'
import SimplePhoneInput from '@/components/SimplePhoneInput'
import MunicipalitySelect from '@/components/MunicipalitySelect'

interface ContactLocationSectionProps {
  formData: {
    gemeente: string;
    phone_number: string;
    date_of_birth: string;
  };
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  userEmail: string;
  canChangeGemeente: boolean;
  onFieldChange: (field: string, value: any) => void;
  onSaveProfile: () => void;
}

export const ContactLocationSection: React.FC<ContactLocationSectionProps> = ({
  formData,
  hasUnsavedChanges,
  isSaving,
  userEmail,
  canChangeGemeente,
  onFieldChange,
  onSaveProfile
}) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Contact & Locatie
          </CardTitle>
          {hasUnsavedChanges && (
            <Button onClick={onSaveProfile} disabled={isSaving} size="sm">
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? 'Opslaan...' : 'Opslaan'}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label>E-mailadres</Label>
          <Input
            type="email"
            value={userEmail}
            disabled
            className="bg-gray-100"
          />
          <p className="text-xs text-muted-foreground mt-1">
            E-mailadres kan niet worden gewijzigd. Neem contact op met de beheerder voor wijzigingen.
          </p>
        </div>

        <div>
          <Label htmlFor="gemeente">Gemeente</Label>
          <MunicipalitySelect
            value={formData.gemeente}
            onValueChange={(value) => onFieldChange('gemeente', value)}
            disabled={isSaving || !canChangeGemeente}
          />
          
          {!canChangeGemeente && (
            <Alert className="mt-2 border-rule bg-surface2">
              <Info className="h-4 w-4 text-petrol" />
              <AlertDescription className="text-ink text-sm">
                Je kunt je gemeente maar één keer per 30 dagen wijzigen. Dit helpt misbruik te voorkomen.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <SimplePhoneInput
          value={formData.phone_number}
          onChange={(value) => onFieldChange('phone_number', value)}
          disabled={isSaving}
        />

        <div>
          <Label htmlFor="date_of_birth">Geboortedatum</Label>
          <CompactDatePicker
            date={formData.date_of_birth ? new Date(formData.date_of_birth) : undefined}
            onSelect={(date) => onFieldChange('date_of_birth', date ? date.toISOString() : '')}
            disabled={isSaving}
          />
        </div>
      </CardContent>
    </Card>
  )
}
