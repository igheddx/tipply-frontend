import { useCallback, useEffect, useState } from 'react'
import { Banner, Button, Card, Modal, SectionLoader, StatCard, StatusChip, Tabs, useFeedback } from '../ui'
import { TERMS_REPORT_PAGE, termsApi, type TermsFilter, type TermsReportPage, type TermsReportRow, type TermsVersion, type TermsVersionRow } from '../../services/termsApi'
import { formatEffective } from './TermsText'

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '–'

const sourceText = (s: string | null) => (s === 'signup' ? 'At sign-up' : s === 'update' ? 'After an update' : '–')

/** A cell that starts with = + - or @ would be read as a formula by a spreadsheet */
/** Today's date as 2026-12-02 */
const today = () => new Date().toISOString().split('T')[0]

const csvCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

const FILTERS: { id: TermsFilter; label: string }[] = [
  { id: 'all', label: 'Everyone' },
  { id: 'current', label: 'Agreed to current' },
  { id: 'outstanding', label: 'Not yet' }
]

/** Admin, Settings, Terms: who agreed to which version and when, the versions, and where a new version is published. */
export function AdminTerms() {
  const { toast, confirm } = useFeedback()
  const [filter, setFilter] = useState<TermsFilter>('all')
  const [search, setSearch] = useState('')
  const [typed, setTyped] = useState('')
  const [page, setPage] = useState<TermsReportPage | null>(null)
  const [rows, setRows] = useState<TermsReportRow[]>([])
  const [versions, setVersions] = useState<TermsVersionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const [report, list] = await Promise.all([termsApi.adminReport(filter, search, 0), termsApi.adminVersions()])
    if (report.error || !report.data) {
      setError(report.error || 'The report could not be loaded.')
    } else {
      const data = report.data as TermsReportPage
      setPage(data)
      setRows(data.rows)
    }
    if (list.data) setVersions(list.data as TermsVersionRow[])
    setLoading(false)
  }, [filter, search])

  useEffect(() => { void load() }, [load])

  // Search waits for a pause in typing
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(typed.trim()), 350)
    return () => window.clearTimeout(id)
  }, [typed])

  const more = async () => {
    setLoadingMore(true)
    const result = await termsApi.adminReport(filter, search, rows.length)
    if (result.data) setRows(prev => [...prev, ...(result.data as TermsReportPage).rows])
    else toast(result.error || 'More could not be loaded.', 'error')
    setLoadingMore(false)
  }

  const exportCsv = async () => {
    setExporting(true)
    try {
      const all: TermsReportRow[] = []
      let total = 0
      do {
        const result = await termsApi.adminReport(filter, search, all.length, 200)
        if (!result.data) throw new Error(result.error || 'failed')
        const data = result.data as TermsReportPage
        total = data.total
        if (data.rows.length === 0) break
        all.push(...data.rows)
      } while (all.length < total)
      const lines = [['Name', 'Email', 'Account', 'Agreed to version', 'Agreed at (UTC)', 'Where', 'On current version'].map(csvCell).join(',')]
      for (const r of all) {
        lines.push([r.name, r.email, r.accountKind, r.acceptedVersion ?? '', r.acceptedAt ?? '', r.source ?? '', r.upToDate ? 'Yes' : 'No'].map(csvCell).join(','))
      }
      const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `terms-agreements-${today()}.csv`
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      toast('The export could not be made. Please try again.', 'error')
    } finally {
      setExporting(false)
    }
  }

  const current = versions.find(v => v.isCurrent)
  const left = page ? page.total - rows.length : 0

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard variant="inline" icon="id-card" label="Current version" value={current?.version ?? '–'} caption={current ? `Effective ${formatEffective(current.effectiveDate)}` : 'None published'} />
        <StatCard
          variant="inline"
          icon="users"
          label="Agreed to current"
          value={page ? `${page.upToDate} of ${page.accounts}` : '–'}
          caption="Performers, service pros, businesses, venues"
        />
        <Card className="flex items-center justify-center">
          <Button onClick={() => setPublishing(true)}>Publish a new version</Button>
        </Card>
      </div>

      <Card title="Who agreed" subtitle="Every account that has to agree, with the newest version each agreed to.">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs active={filter} onChange={id => setFilter(id as TermsFilter)} items={FILTERS} />
          <div className="flex gap-2">
            <input
              type="search"
              value={typed}
              onChange={e => setTyped(e.target.value)}
              placeholder="Search name or email"
              aria-label="Search by name or email"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm sm:w-60"
            />
            <Button variant="secondary" onClick={exportCsv} loading={exporting}>Export CSV</Button>
          </div>
        </div>

        {error && <Banner tone="error" title="Could not load">{error}</Banner>}
        {loading ? (
          <SectionLoader label="Loading the report…" className="h-40 rounded-2xl bg-slate-100" />
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-500">{filter === 'outstanding' ? 'Everyone has agreed to the current version.' : 'No accounts match.'}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-ink-500">
                  <th className="py-2 pr-3 font-semibold">Name</th>
                  <th className="py-2 pr-3 font-semibold">Account</th>
                  <th className="py-2 pr-3 font-semibold">Version</th>
                  <th className="py-2 pr-3 font-semibold">Agreed</th>
                  <th className="py-2 font-semibold">Where</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(r => (
                  <tr key={r.profileId}>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-ink-900">{r.name}</div>
                      <div className="break-all text-xs text-ink-500">{r.email}</div>
                    </td>
                    <td className="py-3 pr-3 text-ink-700">{r.accountKind}</td>
                    <td className="py-3 pr-3">
                      {r.acceptedVersion ? (
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink-900">{r.acceptedVersion}</span>
                          {!r.upToDate && <StatusChip kind="processing" label="Older" />}
                        </span>
                      ) : (
                        <StatusChip kind="offline" label="Not yet" />
                      )}
                    </td>
                    <td className="py-3 pr-3 text-ink-700">{when(r.acceptedAt)}</td>
                    <td className="py-3 text-ink-700">{sourceText(r.source)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {page && !loading && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-500">
            <span>Showing {rows.length} of {page.total}</span>
            {left > 0 && (
              <Button variant="secondary" size="sm" onClick={more} loading={loadingMore}>
                Show {Math.min(left, TERMS_REPORT_PAGE)} more
              </Button>
            )}
          </div>
        )}
      </Card>

      <Card title="Versions" subtitle="A published version is never changed. A new one asks everyone to agree again at their next sign-in.">
        <ul className="divide-y divide-slate-100">
          {versions.map(v => (
            <li key={v.version} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span className="flex items-center gap-2">
                <span className="font-semibold text-ink-900">Version {v.version}</span>
                {v.isCurrent && <StatusChip kind="active" label="Current" />}
              </span>
              <span className="text-ink-500">
                Effective {formatEffective(v.effectiveDate)} · published {when(v.publishedAt)} · {v.agreed} agreed
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {publishing && (
        <PublishTerms
          onClose={() => setPublishing(false)}
          onPublished={() => {
            setPublishing(false)
            toast('Published. Everyone will be asked to agree at their next sign-in.', 'success')
            void load()
          }}
          confirm={confirm}
        />
      )}
    </div>
  )
}

function PublishTerms({ onClose, onPublished, confirm }: { onClose: () => void; onPublished: () => void; confirm: ReturnType<typeof useFeedback>['confirm'] }) {
  const [version, setVersion] = useState('')
  const [effective, setEffective] = useState(today())
  const [summary, setSummary] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Start from the current text, so a change is an edit and not a rewrite
  useEffect(() => {
    let live = true
    termsApi.adminCurrent().then(r => {
      if (!live) return
      const current = r.data as TermsVersion | undefined
      if (current) {
        setSummary(current.summary.join('\n'))
        setBody(current.body)
      }
      setLoading(false)
    }).catch(() => live && setLoading(false))
    return () => { live = false }
  }, [])

  const publish = async () => {
    setError('')
    if (!version.trim()) { setError('Give the new version a name, such as 1.1.'); return }
    const ok = await confirm({
      title: `Publish version ${version.trim()}?`,
      body: 'Every performer, service pro, business and venue will be asked to read and agree to it at their next sign-in, and cannot use the portal until they do. A published version cannot be changed.',
      confirmLabel: 'Publish'
    })
    if (!ok) return
    setBusy(true)
    const result = await termsApi.publish({ version: version.trim(), effectiveDate: effective, summary, body })
    setBusy(false)
    if (result.error) setError(result.error)
    else onPublished()
  }

  const field = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-ink-900'
  return (
    <Modal
      open
      wide
      title="Publish a new version"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={publish} loading={busy} disabled={loading}>Publish</Button>
        </>
      }
    >
      {loading ? (
        <SectionLoader label="Loading the current text…" className="h-40 rounded-2xl bg-slate-100" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-ink-700">
              Version name
              <input className={`${field} mt-1 h-11`} value={version} onChange={e => setVersion(e.target.value)} placeholder="For example 1.1" maxLength={50} />
            </label>
            <label className="block text-sm font-semibold text-ink-700">
              Effective date
              <input type="date" className={`${field} mt-1 h-11`} value={effective} onChange={e => setEffective(e.target.value)} />
            </label>
          </div>
          <label className="block text-sm font-semibold text-ink-700">
            The short version
            <span className="block text-xs font-normal text-ink-500">One point per line. People read these first.</span>
            <textarea className={`${field} mt-1`} rows={5} value={summary} onChange={e => setSummary(e.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-ink-700">
            Full text
            <span className="block text-xs font-normal text-ink-500"># Heading, ## Section, ### Subsection, - list item, --- line, **bold**. A blank line starts a new paragraph.</span>
            <textarea className={`${field} mt-1 font-mono text-xs leading-relaxed`} rows={16} value={body} onChange={e => setBody(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
        </div>
      )}
    </Modal>
  )
}
