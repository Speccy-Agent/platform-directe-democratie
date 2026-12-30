import React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface MotionTextProps {
  /** De tekst van de motie: officieel of burgervriendelijk */
  content: string
  className?: string
}

/**
 * Zet de tekst van een motie om naar markdown.
 *
 * De officiele tekst is opgeslagen als platte tekst met bullets als
 * "• " en kopregels als "We stellen vast dat:". Voor echte opmaak
 * worden die omgezet naar markdown-lijsten en vetgedrukte kopjes.
 */
export const naarMarkdown = (tekst: string): string => {
  if (!tekst) return ''
  const regels = tekst.split('\n')
  const blokken: string[] = []
  let huidig = ''

  const flush = () => {
    if (huidig.trim()) {
      blokken.push(huidig.trim())
    }
    huidig = ''
  }

  regels.forEach((regel, index) => {
    const trimmed = regel.trim()
    if (!trimmed) {
      flush()
      return
    }
    // opsomming: "• tekst" -> markdown-lijst
    if (trimmed.startsWith('\u2022 ')) {
      flush()
      blokken.push('- ' + trimmed.slice(2).trim())
      return
    }
    // kopregel: een korte regel die op een dubbele punt eindigt
    if (trimmed.endsWith(':') && trimmed.length < 70) {
      flush()
      blokken.push('**' + trimmed + '**')
      return
    }
    // de titel (eerste regel) krijgt een eigen alinea
    if (index === 0) {
      flush()
      blokken.push(trimmed)
      return
    }
    if (huidig) {
      huidig += ' ' + trimmed
    } else {
      huidig = trimmed
    }
  })
  flush()

  return blokken.join('\n\n').trim()
}

/**
 * Toont de tekst van een motie. Markdown wordt echt gerenderd, dus
 * kopjes, vetgedrukte tekst en lijstjes verschijnen zoals ze bedoeld
 * zijn in plaats van als losse sterretjes.
 */
const MotionText = ({ content, className = '' }: MotionTextProps) => {
  return (
    <div className={`motion-text ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => (
            <p className="mb-3 last:mb-0 leading-relaxed">{children}</p>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-foreground">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => (
            <ul className="mb-3 ml-5 list-disc space-y-1 marker:text-muted-foreground">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3 ml-5 list-decimal space-y-1">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => (
            <h1 className="text-lg font-bold mb-3 mt-5 first:mt-0">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-base font-bold mb-2 mt-4 first:mt-0">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-sm font-bold mb-2 mt-3 first:mt-0">{children}</h3>
          ),
          h4: ({ children }) => (
            <h4 className="text-sm font-semibold mb-2 mt-3 first:mt-0">{children}</h4>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-4 border-muted pl-4 italic text-muted-foreground mb-3">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="bg-muted px-1 py-0.5 rounded text-xs font-mono">{children}</code>
          ),
          pre: ({ children }) => (
            <pre className="bg-muted p-3 rounded text-xs font-mono overflow-x-auto mb-3">
              {children}
            </pre>
          ),
          hr: () => <hr className="my-4 border-muted" />,
          a: ({ children, href }) => (
            <a
              href={href}
              className="underline underline-offset-2 hover:text-primary"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </a>
          )
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

export default MotionText
