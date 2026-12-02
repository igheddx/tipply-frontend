import { useState } from 'react'
import { Tabs } from '../ui'
import PerformerSongRequests from '../PerformerSongRequests'
import { AdminPerformerShows } from './AdminPerformerShows'
import { AdminSongInsights } from '../insights/AdminSongInsights'
import { accountTerms } from '../../utils/accountTerms'

/**
 * What opens under an account in the admin table: a performer's shows (the live view), their song requests by calendar day,
 * or their song insights.
 * A service pro or business takes no songs, so only their shifts or service days show.
 */
export function AdminPerformerPanel({ profileId, collectingFor }: { profileId: string; collectingFor?: string }) {
  const [view, setView] = useState<'shows' | 'day' | 'insights'>('shows')
  const terms = accountTerms(collectingFor)
  if (!terms.performer) return <AdminPerformerShows profileId={profileId} collectingFor={terms.kind} />
  return (
    <div className="space-y-4">
      <Tabs
        active={view}
        onChange={id => setView(id as 'shows' | 'day' | 'insights')}
        items={[
          { id: 'shows', label: 'Shows' },
          { id: 'day', label: 'By day' },
          { id: 'insights', label: 'Song insights' }
        ]}
      />
      {view === 'shows' && <AdminPerformerShows profileId={profileId} />}
      {view === 'day' && <PerformerSongRequests profileId={profileId} />}
      {view === 'insights' && <AdminSongInsights profileId={profileId} />}
    </div>
  )
}
