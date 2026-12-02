import type { ReactNode } from 'react'

/**
 * Shows the text of the terms. The text is simple on purpose: "#", "##" and "###" headings, "- " lists, "---" rules, **bold** and
 * paragraphs. It is turned into elements here and never into HTML, so nothing typed into the text can run as code.
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i} className="font-semibold text-ink-900">{part.slice(2, -2)}</strong> : part
  )
}


export function parseTerms(body: string): ({ kind: 'h1' | 'h2' | 'h3'; text: string } | { kind: 'rule' } | { kind: 'p'; text: string } | { kind: 'ul'; items: string[] })[] {
  const out: ReturnType<typeof parseTerms> = []
  let paragraph: string[] = []
  let list: string[] = []
  const flush = () => {
    if (paragraph.length) out.push({ kind: 'p', text: paragraph.join('\n') })
    if (list.length) out.push({ kind: 'ul', items: list })
    paragraph = []
    list = []
  }
  for (const raw of body.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { flush(); continue }
    if (/^---+$/.test(line.trim())) { flush(); out.push({ kind: 'rule' }); continue }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading) { flush(); out.push({ kind: (`h${heading[1].length}` as 'h1' | 'h2' | 'h3'), text: heading[2] }); continue }
    if (/^-\s+/.test(line)) {
      if (paragraph.length) flush()
      list.push(line.replace(/^-\s+/, ''))
      continue
    }
    if (list.length) flush()
    paragraph.push(line)
  }
  flush()
  return out
}

export function TermsText({ body }: { body: string }) {
  const blocks = parseTerms(body)
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink-700">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'h1': return <h2 key={i} className="text-lg font-bold text-ink-900">{b.text}</h2>
          case 'h2': return <h3 key={i} className="pt-2 text-base font-bold text-ink-900">{b.text}</h3>
          case 'h3': return <h4 key={i} className="pt-1 text-sm font-semibold text-ink-900">{b.text}</h4>
          case 'rule': return <hr key={i} className="border-slate-200" />
          case 'ul': return <ul key={i} className="list-disc space-y-1.5 pl-5">{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>
          default: return <p key={i} className="whitespace-pre-line">{inline(b.text)}</p>
        }
      })}
    </div>
  )
}

export const formatEffective = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })
