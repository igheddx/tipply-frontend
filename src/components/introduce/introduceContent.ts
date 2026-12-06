// The words for the "Introduce Tipwave" resource. Kept apart from the screen so the wording is easy to review and change.

export interface Script {
  id: string
  title: string
  when: string
  /** A label shown above the script when it only fits some shows */
  note?: string
  /** The script up to the place where the optional Stripe sentence goes */
  lead: string
  /** The rest of the script */
  rest: string
}

/** The optional reassurance. The exact words: it says who processes the payment, and nothing more. */
export const STRIPE_LINE = 'Payments are securely processed by Stripe.'

/** The full script, with or without the optional Stripe sentence */
export const scriptText = (s: Pick<Script, 'lead' | 'rest'>, withStripe: boolean) =>
  withStripe ? `${s.lead} ${STRIPE_LINE} ${s.rest}` : `${s.lead} ${s.rest}`

export const INTRO_NOTE = 'Make these words your own. Mention only the tipping options and features you offer.'

export const SCRIPTS: Script[] = [
  {
    id: 'simple',
    title: 'Simple introduction',
    when: 'A natural break after your first few songs.',
    lead: 'Thanks for spending your evening with me! If you’re enjoying the music and would like to leave a tip, I appreciate it. You can use cash, Venmo, Cash App, or try Tipwave—just scan the Tipwave QR code, choose your amount, and watch this device light up when your tip comes through.',
    rest: 'Whichever way you choose, thank you for supporting live music!'
  },
  {
    id: 'moment',
    title: 'Make it an audience moment',
    when: 'When you want to show the audience how the device works.',
    lead: 'See this little light up here? You get to make that happen! It’s called Tipwave. Scan its QR code, send a tip, and you’ll light it up right here onstage.',
    rest: 'That’s how I know you’re showing some love! Cash, Venmo, and Cash App are welcome too—you’ll find the different QR codes on the table.'
  },
  {
    id: 'requests',
    title: 'Invite song requests',
    when: 'When song requests are enabled.',
    note: 'For shows with song requests enabled.',
    lead: 'What do you want to hear tonight? Scan the Tipwave QR code to browse my song list, send a request, and leave a tip.',
    rest: 'When your tip comes through, this device lights up! You can also send a tip without requesting a song. And if cash, Venmo, or Cash App is your preference, those options are here too. I’ll get to as many requests as I can!'
  }
]

export interface Reminder {
  id: string
  when: string
  text: string
}

export const REMINDERS: Reminder[] = [
  { id: 'lights', when: 'When the device lights up', text: 'There it is! Thank you for the love!' },
  { id: 'short', when: 'A short reminder', text: 'If you’d like to leave a tip, the QR codes are on your table. Thank you for supporting the music!' },
  { id: 'request', when: 'A song-request reminder', text: 'Got a song in mind? Requests are open through Tipwave—the QR code is on your table!' },
  { id: 'secure', when: 'If someone asks “Is it secure?”', text: 'Payments through Tipwave are securely processed by Stripe.' },
  { id: 'end', when: 'At the end of the show', text: 'To everyone who tipped, requested a song, sang along, or spent the evening with us—thank you!' }
]

export interface Practice {
  title: string
  text: string
}

export const PRACTICES: Practice[] = [
  { title: 'Connect first', text: 'Introduce Tipwave at a natural break after your first few songs. Let the audience experience your performance first.' },
  { title: 'Point it out', text: 'Show people where the device and QR codes are. Explain the simple connection: scan, tip, and watch it light up.' },
  {
    title: 'Keep every tipping option welcome',
    text: 'Mention the methods you actually accept. If you display multiple QR codes, label each separately: Tipwave, Venmo, and Cash App. Each code opens its own service.'
  },
  {
    title: 'Reassure customers when helpful',
    text: 'You can mention that payments are securely processed by Stripe during your first introduction or when someone asks. There’s no need to repeat it throughout the show.'
  },
  {
    title: 'Acknowledge the moment',
    text: 'A quick smile or thank-you when the light appears helps connect the tip with your appreciation. Avoid announcing names or amounts without permission.'
  },
  {
    title: 'Keep reminders brief',
    text: 'Use natural breaks and welcome newcomers between sets. Avoid repeating a full pitch after every song or interrupting the music for every tip.'
  },
  {
    title: 'Set expectations for requests',
    text: 'If requests are enabled, explain that you’ll play what you can. A tip does not guarantee a particular song or immediate performance.'
  },
  { title: 'Make it sound like you', text: 'Adapt the scripts to your personality, audience, and venue. Use “we” or “us” if you perform as a group.' },
  {
    title: 'Check before the show',
    text: 'Confirm the device is connected, the QR code opens the correct performer page, and the request settings match how you want to run the show.'
  }
]

export const DEVICE_NOTE =
  'The scripts that mention a light apply when you use a Tipwave device. Cash, Venmo and Cash App do not light the device.'

/** Said under the "Is it secure?" answer: it covers Tipwave payments only */
export const SECURE_SCOPE = 'This describes payments made through Tipwave, not separate payments through Venmo or Cash App.'
