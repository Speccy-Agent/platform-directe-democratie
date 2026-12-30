import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import MarkdownEditor from '@/components/MarkdownEditor'

interface ReplyFormProps {
  onSubmit: (text: string) => void
  onCancel: () => void
  placeholder: string
  categoryColor?: string
  isLoading?: boolean
}

const ReplyForm = ({ onSubmit, onCancel, placeholder, categoryColor, isLoading }: ReplyFormProps) => {
  const [text, setText] = useState('')

  const handleSubmit = () => {
    if (text.trim()) {
      onSubmit(text)
      setText('')
    }
  }

  return (
    <div className="space-y-2">
      <MarkdownEditor
        value={text}
        onChange={setText}
        placeholder={placeholder}
        rows={2}
        disabled={isLoading}
      />
      <div className="flex justify-end space-x-2">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={onCancel}
          disabled={isLoading}
          className="h-7 px-3 text-xs"
        >
          Annuleren
        </Button>
        <Button 
          size="sm"
          onClick={handleSubmit}
          disabled={!text.trim() || isLoading}
          className="text-white h-7 px-3 text-xs"
          style={{ backgroundColor: categoryColor || '#3B82F6' }}
        >
          {isLoading ? 'Bezig...' : 'Reageren'}
        </Button>
      </div>
    </div>
  )
}

export default ReplyForm