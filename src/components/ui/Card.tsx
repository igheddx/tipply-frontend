import type { ReactNode } from 'react'

interface CardProps {
  title?: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  children?: ReactNode
  className?: string
  /** Remove the inner padding, e.g. for tables that run edge to edge */
  flush?: boolean
}

export function Card({ title, subtitle, actions, children, className = '', flush = false }: CardProps) {
  const hasHeader = title || subtitle || actions
  return (
    <section className={`rounded-2xl border border-slate-100 bg-white shadow-card ${className}`}>
      {hasHeader && (
        <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-3 px-5 pt-5">
          {/* The text keeps at least 12rem; wide actions (a row of buttons) drop below it on a phone instead of squeezing it */}
          <div className="min-w-0 flex-1 basis-48">
            {title && <h2 className="text-base font-bold text-ink-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={flush ? 'pt-4' : `px-5 pb-5 ${hasHeader ? 'pt-4' : 'pt-5'}`}>{children}</div>
    </section>
  )
}
