import React, { useState } from 'react'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Bold, Italic, List, Hash, Quote, Eye, EyeOff } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface MarkdownEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  disabled?: boolean
}

const MarkdownEditor = ({ value, onChange, placeholder, rows = 3, disabled }: MarkdownEditorProps) => {
  const [showPreview, setShowPreview] = useState(false)

  const insertFormatting = (before: string, after: string = '') => {
    const textarea = document.getElementById('markdown-textarea') as HTMLTextAreaElement
    if (!textarea) return

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = value.substring(start, end)
    
    const newText = value.substring(0, start) + before + selectedText + after + value.substring(end)
    onChange(newText)
    
    // Restore cursor position
    setTimeout(() => {
      textarea.focus()
      textarea.setSelectionRange(start + before.length, start + before.length + selectedText.length)
    }, 0)
  }

  const formatButtons = [
    { icon: Bold, action: () => insertFormatting('**', '**'), label: 'Vet (Ctrl+B)' },
    { icon: Italic, action: () => insertFormatting('*', '*'), label: 'Cursief (Ctrl+I)' },
    { icon: Hash, action: () => insertFormatting('## '), label: 'Kop' },
    { icon: List, action: () => insertFormatting('- '), label: 'Lijst' },
    { icon: Quote, action: () => insertFormatting('> '), label: 'Citaat' },
  ]

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) {
      switch (e.key) {
        case 'b':
          e.preventDefault()
          insertFormatting('**', '**')
          break
        case 'i':
          e.preventDefault()
          insertFormatting('*', '*')
          break
      }
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between border rounded-t-md px-3 py-2 bg-muted/50">
        <div className="flex items-center space-x-1">
          {formatButtons.map((button, index) => (
            <Button
              key={index}
              variant="ghost"
              size="sm"
              onClick={button.action}
              disabled={disabled}
              className="h-7 w-7 p-0"
              title={button.label}
            >
              <button.icon className="h-3 w-3" />
            </Button>
          ))}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowPreview(!showPreview)}
          className="h-7 px-2 text-xs"
        >
          {showPreview ? (
            <>
              <EyeOff className="h-3 w-3 mr-1" />
              Bewerken
            </>
          ) : (
            <>
              <Eye className="h-3 w-3 mr-1" />
              Voorbeeld
            </>
          )}
        </Button>
      </div>

      {showPreview ? (
        <div className="min-h-[80px] p-3 border border-t-0 rounded-b-md bg-background">
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {value || '*Geen inhoud om weer te geven*'}
            </ReactMarkdown>
          </div>
        </div>
      ) : (
        <Textarea
          id="markdown-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          disabled={disabled}
          onKeyDown={handleKeyDown}
          className="border-t-0 rounded-t-none focus-visible:ring-0 focus-visible:ring-offset-0"
        />
      )}

      <div className="text-xs text-muted-foreground">
        <span className="font-medium">Opmaak tips:</span> **vet**, *cursief*, ## kop, - lijst, &gt; citaat
      </div>
    </div>
  )
}

export default MarkdownEditor