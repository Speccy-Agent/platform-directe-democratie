import React from 'react'
import { statusBadgeClass } from '@/constants/policyFields'

interface StatusFlagProps {
  status: string
}

/**
 * Het statusvlagje rechtsboven op de motiekaart.
 * Aangenomen is groen, verworpen rood, ingetrokken oranje.
 */
const StatusFlag: React.FC<StatusFlagProps> = ({ status }) => {
  // Niet tonen voor onbekende status
  if (!status || status === 'Onbekend') {
    return null
  }

  const colorClass = statusBadgeClass(status)

  return (
    <div className="absolute top-0 right-0 z-10">
      <div
        className={`${colorClass} text-xs px-3 py-1 relative`}
        style={{
          clipPath: 'polygon(0 0, 100% 0, 85% 100%, 0 100%)'
        }}
      >
        <span className="font-medium">{status}</span>
      </div>
    </div>
  )
}

export default StatusFlag
