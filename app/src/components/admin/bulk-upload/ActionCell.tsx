import React from 'react'
import { Button } from '@/components/ui/button'
import { TableCell } from '@/components/ui/table'
import { Wand2, RotateCcw } from 'lucide-react'

interface ActionCellProps {
  onAutoFix: () => void
  onReset: () => void
}

const ActionCell: React.FC<ActionCellProps> = ({ onAutoFix, onReset }) => {
  return (
    <TableCell>
      <div className="flex gap-1">
        <Button 
          size="sm" 
          variant="ghost"
          onClick={onAutoFix}
          title="Auto-fix deze rij"
        >
          <Wand2 className="w-3 h-3" />
        </Button>
        <Button 
          size="sm" 
          variant="ghost"
          onClick={onReset}
          title="Reset naar origineel"
        >
          <RotateCcw className="w-3 h-3" />
        </Button>
      </div>
    </TableCell>
  )
}

export default ActionCell