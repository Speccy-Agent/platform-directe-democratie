
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface MotionAttachmentsProps {
  motionId: string
}

const MotionAttachments: React.FC<MotionAttachmentsProps> = ({ motionId }) => {
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Bijlagen</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">Geen bijlagen beschikbaar.</p>
      </CardContent>
    </Card>
  )
}

export default MotionAttachments
