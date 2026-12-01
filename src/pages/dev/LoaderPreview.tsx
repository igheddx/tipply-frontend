import { Spin } from 'antd'
import { Button } from '../../components/ui/Button'
import { SectionLoader } from '../../components/ui/SectionLoader'
import { TipwavePulse, type PulseSize } from '../../components/ui/TipwavePulse'

const SIZES: PulseSize[] = ['sm', 'md', 'lg']

/** Development only (/dev/loader): every size of the Tipwave Pulse on a light and a dark background. Not part of any build. */
export default function LoaderPreview() {
  return (
    <div className="grid min-h-screen md:grid-cols-2">
      {(['Light', 'Dark'] as const).map(theme => (
        <section key={theme} className={`space-y-6 p-6 ${theme === 'Dark' ? 'portal-dark' : 'bg-surface'}`}>
          <h1 className="text-lg font-bold text-ink-900">{theme}</h1>
          {SIZES.map(size => (
            <div key={size} className="flex items-center gap-6 rounded-2xl bg-white p-5">
              <span className="w-8 text-sm font-semibold text-ink-700">{size}</span>
              <TipwavePulse size={size} />
              <TipwavePulse size={size} label="Loading your tips…" showLabel />
            </div>
          ))}
          <div className="flex flex-wrap gap-3 rounded-2xl bg-white p-5">
            <Button loading>Save changes</Button>
            <Button variant="secondary" loading>Check Stripe</Button>
            <Button variant="dangerSolid" loading>Delete</Button>
            <Button icon="wifi" loading keepLabel>Connecting…</Button>
          </div>
          <div className="flex flex-wrap gap-3 rounded-2xl bg-white p-5">
            <Button>Save changes</Button>
            <Button variant="secondary">Check Stripe</Button>
            <Button variant="dangerSolid">Delete</Button>
          </div>
          <SectionLoader label="Loading section…" className="h-32 rounded-2xl bg-slate-100" />
          {/* Ant Design tables and spinners (admin screens) */}
          <div className="rounded-2xl bg-white p-5">
            <Spin size="small" />
            <Spin spinning>
              <div className="h-24 rounded-xl bg-slate-100" />
            </Spin>
          </div>
        </section>
      ))}
    </div>
  )
}
