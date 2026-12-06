// The words for "Display your Tipwave QR code", shown to businesses and individuals (service pros). Performers have the stage scripts instead.

export type DisplayKind = 'service' | 'team'

export interface SignWords {
  headline: string
  line: string
  thanks?: string
}

/** The sign's own words. The business wording says "our team" only because the account is set up to collect tips for a business or team. */
export const SIGN: Record<DisplayKind, SignWords> = {
  team: { headline: 'Enjoyed your service?', line: 'Scan to leave a tip for our team.', thanks: 'Thank you for your appreciation!' },
  service: { headline: 'Thank you for your support!', line: 'Scan to leave a tip. Always appreciated.' }
}

export const DEVICE_SIGN_LINE = 'Your tip lights it up!'

/** Who receives the tip, from how the account is set up (Profile.collectingFor) */
export const recipientLine = (kind: DisplayKind, name: string) =>
  kind === 'team'
    ? `${name} is set up to collect tips for a business or team, so the sign says “our team”.`
    : `${name} is set up to collect tips for you as one person, so the sign speaks for one person.`

export interface DisplayPractice {
  title: string
  text: string
  points?: string[]
  /** Shown only to accounts with a device */
  deviceOnly?: boolean
  /** An extra sentence for accounts with a device */
  deviceText?: string
}

export const DISPLAY_PRACTICES: DisplayPractice[] = [
  {
    title: 'Place it where the interaction naturally ends',
    text: 'Put the QR code near the pickup point, service counter, or other location customers already pass after receiving service. Keep it visible without blocking service or making customers feel they must tip before receiving help.',
    points: [
      'Coffee truck: near the drink pickup area.',
      'Service counter: beside the handoff area.',
      'Individual provider: on a small tabletop sign or service station where the customer finishes.'
    ]
  },
  {
    title: 'Make scanning easy',
    text: 'Face the code toward customers. Use a clear, high-contrast print with an uncluttered border. Keep the whole code visible, flat, and free of glare. Avoid curved wrapping that distorts the code. Print larger when customers will scan from farther away.',
    points: ['There is no one right size. Test the printed sign from where the customer will stand, using more than one phone.']
  },
  {
    title: 'Make the recipient clear',
    text: 'Display the business or individual’s name. Use wording that accurately explains who the tip supports, and avoid generic or misleading claims.'
  },
  {
    title: 'Keep the device visible and secure',
    deviceOnly: true,
    text: 'Choose a stable, dry surface where the customer can see the light. When practical, place the QR sign near the device so the connection is clear.',
    points: [
      'Keep it away from drinks, spills, heat, edges, and busy handoff areas.',
      'Keep cables secured and out of walkways.',
      'Avoid blocking staff access, customer movement, or accessible counter space.'
    ]
  },
  {
    title: 'Keep other tipping methods available',
    text: 'If cash, Venmo, or Cash App are accepted, they can stay available alongside Tipwave. Label each service’s separate QR code.',
    deviceText: 'Another service’s payment does not trigger the Tipwave device.'
  },
  {
    title: 'Let the customer choose',
    text: 'A clear display is usually enough. Avoid repeatedly asking for tips, watching customers complete the payment, or making service depend on tipping.'
  },
  {
    title: 'Check before service starts',
    text: 'Do these without sending a real tip.',
    points: [
      'Scan the displayed QR code and confirm it opens the correct account’s tipping page.',
      'Check that the page is ready to take tips.',
      'Check that the sign is readable and the QR is not damaged.'
    ]
  }
]

/** Extra check for device users, added to "Check before service starts" */
export const DEVICE_CHECK = 'With a device, confirm it is connected and lights up using “Test the light” on the Devices screen.'

export const ASK = {
  device: 'That’s Tipwave. You can scan the code if you’d like to leave a tip, and the device lights up when it comes through.',
  appOnly: 'That’s our Tipwave QR code. You can scan it if you’d like to leave a tip.'
}
