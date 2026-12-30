
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Shield, Save } from 'lucide-react'

interface PrivacySettingsSectionProps {
  formData: {
    terms_accepted: boolean;
  };
  isSaving: boolean;
  onFieldChange: (field: string, value: any) => void;
  onSaveTerms: () => void;
}

export const PrivacySettingsSection: React.FC<PrivacySettingsSectionProps> = ({
  formData,
  isSaving,
  onFieldChange,
  onSaveTerms
}) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Privacy & Voorwaarden
          </CardTitle>
          <Button onClick={onSaveTerms} disabled={isSaving} size="sm">
            <Save className="w-4 h-4 mr-2" />
            {isSaving ? 'Opslaan...' : 'Opslaan'}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="text-base font-medium">Algemene voorwaarden</div>
            <div className="text-sm text-muted-foreground">
              Ik ga akkoord met de algemene voorwaarden en het privacy beleid
            </div>
          </div>
          <Switch
            checked={formData.terms_accepted}
            onCheckedChange={(checked) => onFieldChange('terms_accepted', checked)}
          />
        </div>
        
        <div className="text-sm text-muted-foreground">
          Door deze voorwaarden te accepteren kun je moties indienen en stemmen. 
          Lees onze{' '}
          <a href="/privacy-voorwaarden" target="_blank" className="text-petrol hover:underline">
            privacy voorwaarden
          </a>{' '}
          voor meer informatie.
        </div>
      </CardContent>
    </Card>
  )
}
