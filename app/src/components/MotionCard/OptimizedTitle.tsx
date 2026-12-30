
import React from 'react'

interface OptimizedTitleProps {
  title: string
  motionId: string
}

const OptimizedTitle: React.FC<OptimizedTitleProps> = ({ title }) => {
  return (
    <h3 className="font-semibold text-lg leading-tight text-card-foreground line-clamp-2">
      {title}
    </h3>
  )
}

export default OptimizedTitle
