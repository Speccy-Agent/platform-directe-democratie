
import React, { useState, useRef, useEffect } from 'react'

interface ScrollingDescriptionProps {
  description: string
  className?: string
}

const ScrollingDescription: React.FC<ScrollingDescriptionProps> = ({ description, className }) => {
  const [isHovered, setIsHovered] = useState(false)
  const [animationDuration, setAnimationDuration] = useState(3)
  const textRef = useRef<HTMLParagraphElement>(null)
  
  useEffect(() => {
    if (textRef.current && description) {
      const textHeight = textRef.current.scrollHeight
      const visibleHeight = 4.2 * parseFloat(getComputedStyle(textRef.current).lineHeight)
      
      if (textHeight > visibleHeight) {
        // Calculate duration based on text length for consistent speed
        const scrollDistance = textHeight - visibleHeight
        const duration = Math.max(3, (scrollDistance / 40)) // Minimum 3s, then 40px per second
        setAnimationDuration(duration)
      }
    }
  }, [description])
  
  return (
    <div 
      className={`relative overflow-hidden ${className}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <p 
        ref={textRef}
        className={`text-sm text-muted-foreground whitespace-pre-wrap ${
          isHovered ? 'animate-scroll-text' : ''
        }`}
        style={{
          lineHeight: '1.4',
          maxHeight: '4.2em', // 3 lines
          animationDuration: isHovered ? `${animationDuration}s` : undefined,
          animationIterationCount: isHovered ? 'infinite' : undefined,
          animationTimingFunction: 'linear'
        }}
      >
        {description}
      </p>
    </div>
  )
}

export default ScrollingDescription
