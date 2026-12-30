import React from 'react'
import { Edit, Trash2 } from 'lucide-react'
import { TableCell, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import InlineTitleEditor from '@/components/InlineTitleEditor'
import { Motion } from '@/lib/supabase'

interface MotionTableRowProps {
  motion: Motion
  isSelected: boolean
  onSelectChange: (motionId: string, checked: boolean) => void
  onUpdateField: (motionId: string, field: string, value: string | boolean) => void
  onEdit: (motion: Motion) => void
  onDelete: (motionId: string) => void
  formatDate: (dateString?: string) => string
  policyFieldOptions: string[]
  statusOptions: string[]
  /** De typewaarden die in de data voorkomen. */
  typeOptions: string[]
}

const MotionTableRow: React.FC<MotionTableRowProps> = ({
  motion,
  isSelected,
  onSelectChange,
  onUpdateField,
  onEdit,
  onDelete,
  formatDate,
  policyFieldOptions,
  statusOptions,
  typeOptions,
}) => {
  return (
    <TableRow>
      <TableCell>
        <Checkbox
          checked={isSelected}
          onCheckedChange={(checked) => onSelectChange(motion.id, checked as boolean)}
        />
      </TableCell>
      <TableCell className="max-w-[200px]">
        <InlineTitleEditor
          title={motion.title}
          motionId={motion.id}
          onSave={(newTitle) => onUpdateField(motion.id, 'title', newTitle)}
        />
      </TableCell>
      <TableCell>
        <Select 
          value={motion.category} 
          onValueChange={(value) => onUpdateField(motion.id, 'category', value)}
        >
          <SelectTrigger className="w-[120px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {policyFieldOptions.map((option) => (
              <SelectItem key={option} value={option} className="text-xs">
                {option.length > 20 ? option.substring(0, 17) + '...' : option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Select 
          value={motion.type} 
          onValueChange={(value) => onUpdateField(motion.id, 'type', value)}
        >
          <SelectTrigger className="w-[100px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {typeOptions.map((option) => (
              <SelectItem key={option} value={option} className="text-xs">
                {option.charAt(0).toUpperCase() + option.slice(1)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Select 
          value={motion.status} 
          onValueChange={(value) => onUpdateField(motion.id, 'status', value)}
        >
          <SelectTrigger className="w-[100px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((option) => (
              <SelectItem key={option} value={option} className="text-xs">
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell className="max-w-[120px] truncate text-xs">
        {motion.council_member_name || motion.author}
      </TableCell>
      <TableCell className="text-xs">
        {formatDate(motion.deadline_date)}
      </TableCell>
      <TableCell>
        <Select 
          value={motion.is_draft ? 'concept' : 'gepubliceerd'} 
          onValueChange={(value) => onUpdateField(motion.id, 'is_draft', value === 'concept')}
        >
          <SelectTrigger className="w-[100px] h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="gepubliceerd" className="text-xs">Gepubliceerd</SelectItem>
            <SelectItem value="concept" className="text-xs">Concept</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Badge variant={motion.voting_enabled ? 'default' : 'secondary'} className="text-xs">
          {motion.voting_enabled ? 'Actief' : 'Inactief'}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onEdit(motion)}
            className="h-7 w-7 p-0"
          >
            <Edit className="w-3 h-3" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onDelete(motion.id)}
            className="h-7 w-7 p-0"
          >
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

export default MotionTableRow