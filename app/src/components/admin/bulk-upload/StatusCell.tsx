import React from 'react'
import { CheckCircle, AlertTriangle, XCircle } from 'lucide-react'
import { TableCell } from '@/components/ui/table'

interface StatusCellProps {
  status: 'error' | 'warning' | 'valid'
}

const StatusCell: React.FC<StatusCellProps> = ({ status }) => {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'error': return <XCircle className="w-4 h-4 text-red-500" />
      case 'warning': return <AlertTriangle className="w-4 h-4 text-yellow-500" />
      case 'valid': return <CheckCircle className="w-4 h-4 text-green-500" />
      default: return null
    }
  }

  return (
    <TableCell>
      {getStatusIcon(status)}
    </TableCell>
  )
}

export default StatusCell