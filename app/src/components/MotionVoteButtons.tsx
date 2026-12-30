
import React from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ThumbsUp, ThumbsDown } from 'lucide-react'

interface MotionVoteButtonsProps {
  motionId: string
}

const MotionVoteButtons: React.FC<MotionVoteButtonsProps> = ({ motionId }) => {
  return (
    <Card className="mb-6">
      <CardContent className="pt-6">
        <div className="flex gap-4 justify-center">
          <Button variant="outline" className="flex-1 text-green-600 hover:bg-green-50">
            <ThumbsUp className="w-4 h-4 mr-2" />
            Voor
          </Button>
          <Button variant="outline" className="flex-1 text-red-600 hover:bg-red-50">
            <ThumbsDown className="w-4 h-4 mr-2" />
            Tegen
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export default MotionVoteButtons
