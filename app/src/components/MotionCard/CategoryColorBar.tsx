import React from 'react'
import { policyFieldColor } from '@/constants/policyFields'

interface CategoryColorBarProps {
  category: string
}

/**
 * De gekleurde balk bovenop een motiekaart. De kleur hoort bij het
 * beleidsveld van de motie.
 */
const CategoryColorBar: React.FC<CategoryColorBarProps> = ({ category }) => {
  const color = policyFieldColor(category)

  return (
    <div
      className="h-2 w-full rounded-t-lg"
      style={{ backgroundColor: color }}
      title={category}
    />
  )
}

export default CategoryColorBar
