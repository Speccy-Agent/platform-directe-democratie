
import React from 'react'
import { Progress } from '@/components/ui/progress'
import { FileText } from 'lucide-react'

interface MotionSubmissionProgressProps {
  submissionsThisMonth: number
  maxSubmissions: number
  isUnlimited?: boolean
  /** De naam van het type, in het meervoud: "Burgermoties". */
  label?: string
  /** De naam van het type in het enkelvoud: "Burgermotie". */
  singularLabel?: string
}

export const MotionSubmissionProgress: React.FC<MotionSubmissionProgressProps> = ({
  submissionsThisMonth,
  maxSubmissions,
  isUnlimited = false,
  label = 'Moties',
  singularLabel
}) => {
  if (isUnlimited) return null

  const progressPercentage = (submissionsThisMonth / maxSubmissions) * 100
  const remainingSubmissions = Math.max(0, maxSubmissions - submissionsThisMonth)
  // "Nog 1 burgermotie mogelijk" leest beter dan "Nog 1 burgermoties mogelijk".
  const singular = singularLabel ?? label.replace(/s$/, '')
  const remainingLabel = remainingSubmissions === 1 ? singular : label

  return (
    <div className="border border-rule bg-surface2 dark:bg-surface2 rounded-lg p-4 animate-fade-in">
      <div className="flex items-start gap-3">
        <FileText className="h-5 w-5 text-petrol mt-0.5 flex-shrink-0" />
        <div className="flex-1 space-y-3">
          <div>
            <h3 className="font-medium text-ink dark:text-ink2">
              {label} indienen deze maand
            </h3>
            <p className="text-sm text-petrol dark:text-petrol mt-1">
              Je hebt {submissionsThisMonth} van {maxSubmissions} {label.toLowerCase()} ingediend
            </p>
          </div>
          
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-petrol dark:text-petrol">Voortgang</span>
              <span className="font-medium text-ink dark:text-ink2">
                {submissionsThisMonth}/{maxSubmissions}
              </span>
            </div>
            <Progress 
              value={progressPercentage} 
              className="h-2 bg-surface2 dark:bg-surface2"
            />
            <p className="text-xs text-petrol dark:text-petrol">
              {remainingSubmissions > 0 
                ? `Nog ${remainingSubmissions} ${remainingLabel.toLowerCase()} mogelijk deze maand`
                : 'Maandlimiet bereikt'
              }
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
