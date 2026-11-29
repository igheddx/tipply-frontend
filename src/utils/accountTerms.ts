/**
 * The words the portal uses for an account, by who it collects tips for. A person (a musician, artist or speaker) is a performer
 * with a stage name and an audience; a business or team (a food truck, café, shop or crew) must never be called a performer.
 */
export type CollectingFor = 'self' | 'team'

export function accountTerms(collectingFor?: string | null) {
  const team = collectingFor === 'team'
  return {
    team,
    /** Name shown on the tipping page */
    nameLabel: team ? 'Business or team name' : 'Stage name',
    nameHint: team ? 'The name your guests see on your tipping page.' : 'The name your audience sees.',
    namePlaceholder: team ? 'Your business or team name' : 'Your stage name',
    nameAndBioTitle: team ? 'Name and bio' : 'Stage name and bio',
    bioHint: team ? 'A short line about your business or team. It appears on your tipping page.' : 'A short line about you. It appears on your tipping page.',
    bioPlaceholder: team ? 'Tell your guests a little about you' : 'Tell your audience a little about you',
    /** Heading above the small preview of the tipping page */
    previewHeading: team ? 'How guests see you' : 'How fans see you',
    /** The tipping page's own title for this account */
    tipTitle: (name: string) => (team ? `Thank the team at ${name}` : `Tip ${name}`),
    /** Used when no name has been entered yet */
    fallbackName: team ? 'Your business' : 'Performer',
    /** Who tips: guests of a business, fans of a performer */
    tippers: team ? 'Guests' : 'Fans',
    audience: team ? 'guests' : 'audience',
    /** One stretch of collecting tips: a performer's show, a business's service day */
    session: team ? 'service day' : 'show',
    sessions: team ? 'service days' : 'shows',
    Session: team ? 'Service day' : 'Show',
    Sessions: team ? 'Service days' : 'Shows',
    /** Label for the running session in the live view */
    tonight: team ? 'Today' : 'Tonight',
    /** Prompt to say where the session is */
    wherePrompt: team ? 'Add where you’re set up' : 'Add where you’re playing',
    whereTitle: team ? 'Where are you set up?' : 'Where are you playing?',
    /** A person who comes back: another night for a performer, another day for a business */
    returnUnit: team ? 'day' : 'night'
  }
}
