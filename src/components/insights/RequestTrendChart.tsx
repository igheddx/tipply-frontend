import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card } from '../ui'
import { ChartTooltip } from '../charts/ChartTooltip'
import type { ShowRequestCount } from '../../services/songInsightsApi'
import { defaultShowName } from '../../utils/showName'
import { trendOf, trendText } from '../../utils/songInsights'

const axisTick = { fontSize: 12, fill: '#64748B' }
const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })
const requestsText = (n: number) => `${n} ${n === 1 ? 'request' : 'requests'}`

/** Requests in each recent show as bars, with a dashed trend line. Tap a bar for the show and its count. */
export function RequestTrendChart({ shows }: { shows: ShowRequestCount[] }) {
  if (shows.length === 0) {
    return (
      <Card title="Requests per show">
        <p className="text-sm text-ink-700">The trend appears after the first finished show.</p>
      </Card>
    )
  }

  const counts = shows.map(s => s.requests)
  const trend = counts.some(c => c > 0) ? trendOf(counts) : null
  const rows = shows.map((s, i) => ({
    id: s.showId,
    day: shortDay(s.startedAt),
    name: s.name || defaultShowName(s),
    requests: s.requests,
    trend: trend?.line[i]
  }))
  const title = shows.length === 1 ? 'Last show' : `Last ${shows.length} shows`

  return (
    <Card title="Requests per show" subtitle={`${title} · ${trendText(counts)}`}>
      <div className="h-56 w-full" aria-hidden="true">
        <ResponsiveContainer>
          <ComposedChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="#E2E8F0" />
            {/* The show's id keeps two shows on the same day apart */}
            <XAxis dataKey="id" tickFormatter={(id: string) => rows.find(r => r.id === id)?.day ?? ''} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} tick={axisTick} />
            <YAxis allowDecimals={false} domain={[0, 'auto']} width={28} tickLine={false} axisLine={false} tick={axisTick} />
            <Tooltip
              cursor={{ fill: 'rgba(8,145,166,0.08)' }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as (typeof rows)[number] | undefined
                if (!active || !row) return null
                return <ChartTooltip active label={row.name} rows={[{ label: 'Requests', value: String(row.requests) }]} />
              }}
            />
            <Bar dataKey="requests" fill="#0891A6" radius={[5, 5, 0, 0]} maxBarSize={34} isAnimationActive={false} />
            {trend && <Line dataKey="trend" stroke="#F59E0B" strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={false} isAnimationActive={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {trend && (
        <p className="mt-2 flex items-center gap-2 text-xs text-ink-500">
          <span className="inline-block w-6 border-t-2 border-dashed border-amber-500" aria-hidden="true" />
          Trend
        </p>
      )}
      <ul className="sr-only" aria-label="Requests in each show">
        {rows.map(r => (
          <li key={r.id}>{`${r.name}: ${requestsText(r.requests)}`}</li>
        ))}
      </ul>
    </Card>
  )
}
