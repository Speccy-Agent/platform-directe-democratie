
import React from 'react'
import { Progress } from '@/components/ui/progress'

interface SignatureProgressBarProps {
  signatures_count: number
  required_signatures: number
}

const SignatureProgressBar: React.FC<SignatureProgressBarProps> = ({ 
  signatures_count, 
  required_signatures 
}) => {
  console.log('✍️ SignatureProgressBar render:', { signatures_count, required_signatures })

  const percentage = Math.min((signatures_count / required_signatures) * 100, 100)
  const remaining = Math.max(required_signatures - signatures_count, 0)

  return (
    <div className="space-y-2">
      <Progress 
        value={percentage} 
        className="h-3 bg-gray-200 dark:bg-surface2" 
      />
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{signatures_count} van {required_signatures} handtekeningen</span>
        <span>{remaining} nog nodig</span>
      </div>
    </div>
  )
}

export default SignatureProgressBar
