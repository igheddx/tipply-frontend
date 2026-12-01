/**
 * The words the portal uses for an account, by who it collects tips for:
 * - "self": a performer (a musician, artist or speaker), with a stage name and an audience;
 * - "service": one person tipped for their service (a bartender, server, barista, stylist or driver);
 * - "team": a business or team (a food truck, café, shop or crew).
 * Only a performer is ever called one, and only a performer has songs and the Live screen.
 */
export type CollectingFor = 'self' | 'service' | 'team'

/** A known value; anything else (or nothing) is a performer, as on the server */
export function toCollectingFor(value?: string | null): CollectingFor {
  return value === 'team' || value === 'service' ? value : 'self'
}

export function accountTerms(collectingFor?: string | null) {
  const kind = toCollectingFor(collectingFor)
  const pick = <T,>(performer: T, service: T, team: T): T => (kind === 'team' ? team : kind === 'service' ? service : performer)
  return {
    kind,
    /** Performer only: song requests, the song catalog, the Live screen, "show" wording */
    performer: kind === 'self',
    /** Business or team only: headcount and equal shares */
    team: kind === 'team',
    /** Name shown on the tipping page */
    nameLabel: pick('Stage name', 'Display name', 'Business or team name'),
    nameHint: pick('The name your audience sees.', 'The name your guests see on your tipping page.', 'The name your guests see on your tipping page.'),
    namePlaceholder: pick('Your stage name', 'The name guests know you by', 'Your business or team name'),
    nameAndBioTitle: pick('Stage name and bio', 'Name and bio', 'Name and bio'),
    bioHint: pick(
      'A short line about you. It appears on your tipping page.',
      'A short line about you, such as where you work. It appears on your tipping page.',
      'A short line about your business or team. It appears on your tipping page.'
    ),
    bioPlaceholder: pick('Tell your audience a little about you', 'For example, where you work', 'Tell your guests a little about you'),
    /** Heading above the small preview of the tipping page */
    previewHeading: pick('How fans see you', 'How guests see you', 'How guests see you'),
    /** The tipping page's own title for this account */
    tipTitle: (name: string) => (kind === 'team' ? `Thank the team at ${name}` : `Tip ${name}`),
    /** Used when no name has been entered yet */
    fallbackName: pick('Performer', 'Your name', 'Your business'),
    /** Who tips: guests of a business or service pro, fans of a performer */
    tippers: pick('Fans', 'Guests', 'Guests'),
    audience: pick('audience', 'guests', 'guests'),
    /** One stretch of collecting tips: a performer's show, a service pro's shift, a business's service day */
    session: pick('show', 'shift', 'service day'),
    sessions: pick('shows', 'shifts', 'service days'),
    Session: pick('Show', 'Shift', 'Service day'),
    Sessions: pick('Shows', 'Shifts', 'Service days'),
    /** Label for the running session in the live view */
    tonight: pick('Tonight', 'Today', 'Today'),
    /** Prompt to say where the session is */
    wherePrompt: pick('Add where you’re playing', 'Add where you’re working', 'Add where you’re set up'),
    whereTitle: pick('Where are you playing?', 'Where are you working?', 'Where are you set up?'),
    /** A person who comes back: another night for a performer, another day otherwise */
    returnUnit: pick('night', 'day', 'day')
  }
}
