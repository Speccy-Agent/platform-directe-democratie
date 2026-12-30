import React from 'react'
import { ExternalLink, CheckCircle2, CircleDashed, Loader } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { TASK_STATUS_LABELS } from '@/lib/communityFormat'
import { CommunityTask } from '@/types/community'

interface CommunityTaskBlockProps {
  task: CommunityTask
}

/**
 * Toont de taak die bij een idee hoort: titel, status en een link naar de
 * live implementatie (als die er is).
 */
export const CommunityTaskBlock = ({ task }: CommunityTaskBlockProps) => {
  const icon =
    task.status === 'klaar' ? (
      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
    ) : task.status === 'in_progress' ? (
      <Loader className="h-4 w-4 animate-spin text-petrol dark:text-petrol" />
    ) : (
      <CircleDashed className="h-4 w-4 text-ink3" />
    )

  return (
    <Card className="border-rule bg-surface2/40 dark:border-rule dark:bg-surface2">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          {icon}
          Taak bij dit idee
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="font-medium text-ink">{task.titel}</p>

        {task.beschrijving && (
          <p className="text-sm text-ink2">{task.beschrijving}</p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Badge
            variant="outline"
            className={
              task.status === 'klaar'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                : task.status === 'in_progress'
                  ? 'border-rule bg-surface2 text-petrol dark:border-rule dark:bg-surface2 dark:text-ink2'
                  : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-rule dark:bg-surface/60 dark:text-ink2'
            }
          >
            {TASK_STATUS_LABELS[task.status]}
          </Badge>

          {task.live_url && (
            <a
              href={task.live_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-medium text-petrol hover:text-petrol2 dark:text-petrol dark:hover:text-petrol2"
            >
              Bekijk live implementatie
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default CommunityTaskBlock
