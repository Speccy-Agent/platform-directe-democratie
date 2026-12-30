
import React from 'react'
import { useTheme } from '@/contexts/ThemeContext'
import { brand } from '@/config/branding'

interface ThemeAwareLogoProps {
  className?: string
  alt?: string
  width?: number
  height?: number
}

export const ThemeAwareLogo: React.FC<ThemeAwareLogoProps> = ({
  className = "h-8 w-auto",
  alt = `${brand.name} Logo`,
  width,
  height
}) => {
  const { resolvedTheme } = useTheme()
  
  // Fallback to a simple text logo if images aren't available
  const handleImageError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const target = e.target as HTMLImageElement
    target.style.display = 'none'
    // Show fallback text
    const parent = target.parentElement
    if (parent && !parent.querySelector('.logo-fallback')) {
      const fallback = document.createElement('div')
      fallback.className = 'logo-fallback text-2xl font-bold text-petrol dark:text-petrol'
      fallback.textContent = brand.name
      parent.appendChild(fallback)
    }
  }
  
  // De logo's van het merk, met optimalisatie
  const logoSrc = resolvedTheme === 'dark' 
    ? '/lovable-uploads/774470bf-88f7-47a5-9563-8693ec041c86.png' // White logo for dark theme
    : '/lovable-uploads/d20e5769-f137-4e06-bc1a-b634f0ae2b47.png'   // Black logo for light theme
  
  return (
    <picture>
      <img 
        src={logoSrc}
        alt={alt}
        className={className}
        width={width}
        height={height}
        onError={handleImageError}
        style={{ maxHeight: '32px', width: 'auto', objectFit: 'contain' }}
        loading="lazy"
        decoding="async"
      />
    </picture>
  )
}
