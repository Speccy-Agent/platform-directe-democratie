
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface MotionDescriptionProps {
  description: string
}

const MotionDescription: React.FC<MotionDescriptionProps> = ({ description }) => {
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Beschrijving</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="prose max-w-none">
          <p className="whitespace-pre-wrap">{description}</p>
        </div>
      </CardContent>
    </Card>
  )
}

export default MotionDescription
