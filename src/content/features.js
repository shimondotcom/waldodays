// The feature pages: one per main thing Waldo does, so the homepage can stay
// short. Plain data with no JSX: used by src/pages/Feature.jsx, the homepage,
// the menu and footer, the sitemap (api/sitemap.js) and by
// scripts/prerender-features.mjs, which gives each page its own title and
// description for search engines and link previews.
// Adding a page also needs a rewrite in vercel.json.
//
// art: the illustration, by name (ART in src/pages/Feature.jsx).
// title: [plain part, emphasised part].

export const FEATURES = [
  {
    path: '/arrival-emails',
    name: 'Arrival emails',
    summary: 'A short email to the people you choose when you land, and a link that shows your city.',
    icon: 'Plane',
    art: 'profile',
    title: ['Your people hear', 'when you land.'],
    intro: 'Pick who should know. When you arrive in a new city they get one short email, and anyone with your profile link can see where you are now.',
    description: 'A profile link that shows the city you’re in, and a short email to the people you pick when you land somewhere new.',
    steps: [
      ['Add your people', 'By hand, or from your contacts. They get one email explaining what to expect.'],
      ['Share your link', 'Put it in your bio, on LinkedIn or on your website.'],
      ['Land somewhere', 'Everyone you added gets “Miguel is now in Lisbon”.'],
    ],
    faq: [
      ['Do they need an account?', 'No. They need an email inbox or a web browser. Every arrival email has a one-click unsubscribe.'],
      ['Can strangers sign up for my emails?', 'They can ask on your profile page. Nobody gets your arrival emails that way until you approve them.'],
      ['Does the link show my past trips?', 'No. It shows the city you’re in now, or the last one you were in.'],
      ['What does it cost?', 'Nothing. Your profile link and arrival emails are free.'],
    ],
  },
  {
    path: '/email-signature',
    name: 'Email signature',
    summary: 'One line under your name with the city you’re in. It changes when you do.',
    icon: 'Mail',
    art: 'signature',
    title: ['Like “Sent from my iPhone”,', 'but where you are.'],
    intro: 'Add one line to your email signature that shows the city you’re in. The people you write to know which time zone you’re in and whether you’re in town.',
    description: 'A live line in your email signature that shows the city you’re in and updates itself as you travel. Free, with no tracking.',
    steps: [
      ['Copy it from Waldo', 'Open Share and press Copy signature.'],
      ['Paste it into your mail settings', 'Works in Gmail, Outlook and Apple Mail.'],
      ['Travel', 'The line changes when your city does. You never edit it again.'],
    ],
    faq: [
      ['Does it track who opens my email?', 'No. The line is an image with no cookies and no per-message id, so nobody can tell who opened what or when.'],
      ['What does an old email show?', 'Where you are now. The image is fetched when someone opens the email, so it isn’t frozen at the day you sent it.'],
      ['What does it cost?', 'Nothing. The email signature is free.'],
    ],
  },
  {
    path: '/city-sync',
    name: 'Slack, X and GitHub',
    summary: 'Your Slack status and your profile location, set to your city for you.',
    icon: 'RefreshCw',
    art: 'sync',
    title: ['Change city once.', 'Your profiles follow.'],
    intro: 'Connect Slack, X or GitHub and Waldo keeps your city up to date there. Teammates and followers see where you are without asking.',
    description: 'Waldo keeps your Slack status, X location and GitHub location set to the city you’re in.',
    steps: [
      ['Connect an account', 'Pick Slack, X or GitHub under Share and approve it there.'],
      ['Waldo sets your city', 'Like “Lisbon, Portugal”, with the flag in Slack.'],
      ['It changes when you travel', 'Turn updates off or disconnect any time.'],
    ],
    points: [
      ['Slack status', 'Free', 'Your city sits next to your name in every channel and DM. If you typed your own status, like “In a meeting”, Waldo leaves it alone.'],
      ['X location', 'Waldo Plus', 'Replaces the location on your X profile. It’s a Plus feature because X charges for every update.'],
      ['GitHub location', 'Free', 'Replaces the location on your GitHub profile. Waldo can’t see your code.'],
    ],
    faq: [
      ['Who can see it?', 'Everyone in your Slack workspace sees your status. Your X and GitHub locations are public, like the rest of those profiles.'],
      ['What happens when I disconnect?', 'In Slack, Waldo takes its status off. X and GitHub keep the last city until you change it there.'],
      ['Can Waldo post for me?', 'No. Waldo changes your status or location and never posts or sends messages.'],
      ['What about LinkedIn?', 'Not today. LinkedIn only lets approved partners change a profile’s location. You can put your Waldo profile link there instead.'],
    ],
  },
  {
    path: '/day-counting',
    name: 'Day counting',
    summary: 'Days in every country and US state, against the tax and visa rules you follow.',
    icon: 'CalendarDays',
    art: 'days',
    title: ['Know how many days', 'you have left.'],
    intro: 'Waldo counts your days in every country and US state from the trips in your calendar, including the ones you’ve planned, and warns you before you reach a limit.',
    description: 'Count your days per country and US state from Google Calendar, with days left for the 183-day rule, FEIE, US substantial presence and Schengen 90/180.',
    plus: true,
    steps: [
      ['Connect Google Calendar', 'Flights, hotel stays and trips become days. Add or fix any day by hand.'],
      ['Pick the rules you follow', 'See days used and days left, planned trips included.'],
      ['Get a warning in time', 'An email at 30, 14 and 7 days before a limit.'],
    ],
    points: [
      ['Israel', null, '183 days in a year, and the 30 + 425 day test.'],
      ['United States', null, 'FEIE 330 full days abroad, and substantial presence.'],
      ['Schengen', null, '90 days in any 180, with your last safe day.'],
      ['For your accountant', null, 'Every stay as a PDF report, or every day as a spreadsheet.'],
    ],
    faq: [
      ['Is this tax advice?', 'No. Waldo counts days so you can plan and keep a record. Residency also depends on things like where your home and family are, so check with an advisor.'],
      ['Can anyone else see my days?', 'No. Day counts and trips are only ever visible to you.'],
      ['What if a day is missing?', 'A gap of a week or less is filled with the last place you were. Longer gaps show as “Not logged” until you fill them in.'],
    ],
  },
  {
    path: '/what-people-see',
    name: 'What people see',
    summary: 'The city and country, never your street, your trips or a live dot on a map.',
    icon: 'Lock',
    art: 'privacy',
    title: ['Your city,', 'not your blue dot.'],
    intro: 'Live location apps are for family. Waldo is for everyone else: coworkers, clients and friends who just need to know which city you’re in.',
    description: 'Waldo shares the city and country you’re in. No live location, no trip dates, no calendar details.',
    compare: true,
    points: [
      ['City-level only', null, 'Waldo keeps the city and dates, never GPS tracks, addresses or your meeting details.'],
      ['You choose who', null, 'Only people you add get arrival emails. Anyone who asks through your profile waits for your OK.'],
      ['Delete any time', null, 'Remove a trip, a person, your calendar or your whole account and everything with it.'],
    ],
    faq: [
      ['Who sees my city?', 'Anyone who gets an email with your signature line, anyone with your profile link, the people you add for arrival emails, and whoever can see the accounts you connect: your Slack workspace, or anyone on X or GitHub. You choose which of these to turn on.'],
      ['Can people see where I’ve been?', 'Not unless you want them to. You can add stamps for the countries and US states you’ve stayed in to your profile. They never show cities or dates, you can leave any place out, and it’s off until you turn it on.'],
      ['What does Waldo read in my calendar?', 'It reads events to find flights, stays and places, and keeps only the cities and dates. It can’t change your calendar.'],
      ['Do you sell my data?', 'No. There are no ads either. Waldo Plus pays for Waldo.'],
    ],
  },
  {
    path: '/open-source',
    name: 'Open source',
    summary: 'All the code is on GitHub. Read it, or run your own copy for free.',
    icon: 'Github',
    art: 'repo',
    title: ['Read the code.', 'Run your own.'],
    intro: 'All of Waldo is on GitHub: the app, the database rules, the calendar matching and every email. Use it here on waldodays.com, or run it on your own servers for free.',
    description: 'Waldo is 100% open source under the GNU AGPL-3.0. Read every line on GitHub or self-host it for free.',
    openSource: true,
    faq: [
      ['Can my company run its own copy?', 'Yes, for free, with no limit on accounts. If you run a changed copy as a service for other people, share your changes under the same license.'],
      ['Why pay for the hosted version?', 'You don’t have to. waldodays.com is the same code, kept up to date and backed up, with nothing to set up. Waldo Plus there pays for running it.'],
    ],
  },
];

// The four things Waldo does, shown as cards on the homepage and first in the
// menu, in the order most people care about: email before Slack and GitHub.
export const HOME_FEATURES = FEATURES.slice(0, 4);

// Everything in the menu and the footer's feature list. Open source is for
// developers, so it's only linked at the very bottom of the footer.
export const MENU_FEATURES = FEATURES.filter((f) => !f.openSource);

export const featureTitle = (f) => `${f.name} – Waldo`;
