// Text of the Privacy Policy and Terms of Service.
// Plain data with no imports: used by the React pages (src/pages/Privacy.jsx, Terms.jsx)
// and by scripts/prerender-legal.mjs, which writes static HTML copies at build time so the
// full text is in the page source for crawlers (e.g. Google's OAuth verification check).
// Section shape: { id, heading, paragraphs?: string[], items?: string[], after?: string[] }

// Set VITE_CONTACT_EMAIL (Vercel env, or .env.local) to the address people should write to.
// Read from import.meta.env in the app and from process.env in scripts/prerender-legal.mjs.
const envContact =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_CONTACT_EMAIL) ||
  (typeof process !== 'undefined' && process.env && process.env.VITE_CONTACT_EMAIL);
export const CONTACT_EMAIL = envContact || 'hello@waldodays.com';
export const COMPANY =
  'Ageless Industries, LLC, 401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103, USA';
export const EFFECTIVE_DATE = 'December 24, 2026';

const contactSection = {
  id: 'contact',
  heading: 'Contact us',
  paragraphs: [
    `Email us at ${CONTACT_EMAIL}, or write to ${COMPANY}. You can also reach us on X at @waldocommunity.`,
  ],
};

export const privacy = {
  path: '/privacy',
  title: 'Privacy Policy',
  description:
    'How Waldo collects, uses, stores, shares and deletes your information, including data from Google, accounts you connect such as Slack, X and GitHub, and the Waldo iPhone app.',
  intro: [
    'Waldo lets people know which city you are in. It keeps a record of the cities you were in and when, from your Google Calendar if you connect it, from the iPhone app if you turn on automatic logging, and from trips you add yourself. On the day you arrive somewhere, it emails the people you choose. If you connect them, it also keeps your city up to date in Slack, on X and on GitHub. This policy explains what information we collect, how we use it, who can see it, and the choices you have.',
  ],
  sections: [
    {
      id: 'who-we-are',
      heading: 'Who we are',
      paragraphs: [
        `Waldo (waldodays.com) is operated by ${COMPANY} ("Waldo", "we", "us"). We are responsible for the personal information described in this policy.`,
      ],
    },
    {
      id: 'google-sign-in',
      heading: 'Signing up with Google',
      paragraphs: [
        'New Waldo accounts are created with Google. When you sign up or sign in with Google, we ask Google for the sign-in scopes "openid", "email" and "profile", from which we receive your name, your email address, your profile picture and a Google account identifier. Connecting Google Calendar is optional: only if you choose it, when you sign up or later in the app, do we also ask for read-only access to your Google Calendar ("calendar.events.readonly" and "calendar.calendarlist.readonly").',
        'We use your name, email address and picture only to create your Waldo account, sign you in, and show your name and picture on your profile. How Waldo uses your calendar is described in the next section. Only if you choose to import people from Google Contacts do we ask, separately, for read-only access to your contacts (described below). We do not request or access your Gmail, Google Drive, Google Photos or any other Google data. Accounts created before Google sign-up was required can keep signing in with email.',
      ],
    },
    {
      id: 'google-user-data',
      heading: 'Google user data',
      paragraphs: [
        'This section describes specifically how Waldo handles the information it receives from Google ("Google user data"): your name, email address, profile picture and Google account identifier, and, if you connect them or import them, your Google Calendar events and your Google contacts.',
        'Google Calendar (optional): if you connect it, Waldo uses read-only access to your calendar events ("calendar.events.readonly") and your list of calendars ("calendar.calendarlist.readonly"); it never creates, changes or deletes anything in your calendar. Waldo reads events from about a year back to a year ahead to work out where you were each day: flights, hotel stays, trips, and the addresses of meetings and other events you attend (video-call links and phone numbers are ignored). Event locations are sent to Mapbox to find the city they are in. From all of this Waldo keeps only cities and dates, which it adds to your journal, and a one-way hash of each looked-up location with the city it resolved to, so the same place is not sent to Mapbox again. Event titles, descriptions, addresses, attendees and other details are read for this purpose but are not stored and are never shown to anyone. Days you add or edit yourself are never changed by the calendar. We keep a refresh token so Waldo can check your calendar for new trips about every two hours, and we may check it when a trip ends to see where you are going next. You can disconnect at any time from Settings (your profile page), which deletes the token and revokes access; trips already added stay in your journal until you delete them. Because Waldo works from your calendar, you will be asked to connect a calendar again to keep using it.',
        'Google Contacts (optional): only when you choose Connections → Import → Google Contacts, Waldo asks for read-only access to your contacts ("contacts.readonly") and to the people you have emailed ("contacts.other.readonly"); it never creates, changes or deletes anything in your Google account. This access is one-off: the access token is used once to read your contacts and is not stored, and no refresh token is requested. From your contacts Waldo keeps only each person\'s name and email address (not phone numbers, addresses, photos, notes or any other details), so that you can choose who to add, then and later, without importing again. Importing does not add or contact anyone. This saved list is visible only to you and is never emailed, shared or used for anything else: nobody on it is contacted unless you pick them and add them as a connection. Importing from Google again replaces the contacts you imported from Google. You can delete it at any time from Connections → Import → "Remove imported contacts from Waldo", and it is deleted when you delete your account.',
      ],
      items: [
        'How we use it: only to create and sign in to your Waldo account, to find your trips in your calendar, to let you choose people from your Google contacts to add as connections, to identify you to connections you choose, and to display your name and profile picture in Waldo. We do not use Google user data for advertising, for building advertising profiles, for credit or lending decisions, or to train AI or machine learning models.',
        'How we store it: in our authentication and database provider, Supabase, protected by encryption in transit and access controls. Google Calendar tokens are stored in a table only our servers can read and are used only to read your calendar to find trips. Google identity tokens are used only during sign-in and are not stored. Google Contacts access tokens are used only during the import and are not stored; the names and email addresses you import are kept in a table only our servers can read and are shown only to you.',
        'How we share it: we do not sell Google user data or transfer it to data brokers or advertisers. We share it only with the service providers that run Waldo (listed below) as needed to provide the service, when you choose to show your name or picture to your connections or on your public profile, or when required by law.',
        `How we delete it: you can delete your account from your profile page at any time, and you can remove Waldo's access from your Google Account settings (myaccount.google.com/permissions). To have all Google user data removed, including the email address we keep after account deletion, email ${CONTACT_EMAIL}; we complete these requests within 30 days.`,
      ],
      after: [
        "Waldo's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy (developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.",
      ],
    },
    {
      id: 'connected-accounts',
      heading: 'Slack, X and GitHub',
      paragraphs: [
        'You can connect Slack, X or GitHub so that Waldo keeps your city up to date there. This is optional, and Waldo does nothing on these services until you connect them.',
      ],
      items: [
        'What we send: only the city and country you are in now, or were in last. In Slack, Waldo sets your status to it, with the country\'s flag. On X and GitHub, it replaces the location on your profile. We never send your trips, dates, calendar or exact location.',
        'What we read: in Slack, your current status, so that we leave a status you typed yourself alone; we do not keep a status you typed. On X, your account ID, username and display name. On GitHub, your account ID and username. GitHub\'s permission for this would also let an app read and change other parts of your profile; Waldo uses it only for what is described here. It does not give Waldo access to your code.',
        'What we store: which account you connected (its ID and username or, in Slack, your user ID and the workspace\'s ID and name), the access tokens the service gives us, the last city we set, and any error from the last update. The tokens are in tables only our servers can read.',
        'Who can see it: everyone in your Slack workspace can see your status. Your X and GitHub profiles are public.',
        'How to stop: turn updates off or disconnect at any time from Share. When you disconnect, we ask the service to cancel Waldo\'s access and delete the tokens and account details we stored. In Slack, we also clear the status Waldo set. X and GitHub keep the last city until you change it there.',
      ],
      after: [
        'What these services do with your status or profile is covered by their own privacy policies.',
      ],
    },
    {
      id: 'phone-location',
      heading: 'Location from the Waldo iPhone app',
      paragraphs: [
        'The Waldo website does not use your device\'s location. The Waldo iPhone app can log which city you are in automatically, but only if you turn this on and allow it in your iPhone\'s settings.',
      ],
      items: [
        'When it checks: when you open the app, when you move about 5 km from the last check, and a few times a day in the background, even when the app is closed. It does not follow your location continuously.',
        'What stays on your phone: the exact position from the last check, and any checks waiting to be sent. They are used to work out where you spent the night, and are not sent to Waldo.',
        'What Apple receives: the app uses Apple\'s location services to turn a position into a city name, so Apple receives that position.',
        'What Waldo stores: the city, state or region, country and dates of places where you spend the night, with coordinates rounded to about 1 km. When you first turn logging on, the city you are in that day is saved too, unless you already have a trip for it. These trips get your default visibility setting, or are private if you have not set one. Cities you only pass through are not saved.',
        'How to stop: turn automatic logging off in the app, or turn off location for Waldo in your iPhone\'s settings. Trips already logged stay until you delete them.',
      ],
    },
    {
      id: 'phone-photos',
      heading: 'Photos on your iPhone',
      paragraphs: [
        'The Waldo iPhone app can check your days against your photos, to find places you have not logged. It does this only when you start it and allow Waldo to access your photos.',
      ],
      items: [
        'What it reads: the date and the saved location of your photos and videos. It does not open, copy or upload the photos themselves.',
        'What stays on your phone: your photos, their exact locations and times, and anything found that you did not confirm. Locations are matched to countries, states and cities on the phone, and are not sent to Waldo, Apple or anyone else for this.',
        'What Waldo stores, after you have seen it and tapped Save: the stays you confirmed (city, state, country and dates), and the days a photo backs up (the date and the country or US state). These stays are private: nobody is emailed about them, and they do not change the city people see. If you show your travel history on your profile, their countries and US states appear there.',
        'How to stop: turn off Photos for Waldo in your iPhone\'s settings. You can delete saved stays like any other trip, and all of this is deleted when you delete your account.',
      ],
    },
    {
      id: 'payments',
      heading: 'Payments',
      paragraphs: [
        'Payments for Waldo Plus are handled by Stripe. When you start checkout, we send Stripe your email address, your name and your Waldo account ID. You enter your card details on Stripe\'s page: Waldo never receives or stores your card number. We store your Stripe customer and subscription IDs, your plan, whether it is active, whether you pay monthly or yearly, when it renews or ends, and whether you have cancelled.',
        'Stripe also uses some information for its own purposes, such as preventing fraud and meeting legal requirements, as described in its privacy policy (stripe.com/privacy).',
      ],
    },
    {
      id: 'information-you-give-us',
      heading: 'Information you give us',
      items: [
        'Account details: your email address and name, and a password if you choose one (stored only in hashed form). If you sign in with Google, see the sections above.',
        'Profile details: display name, username, profile photo, home city and its approximate coordinates, time zone, default visibility and notification preferences.',
        'Updates: the photos and text you post, when you sent each one, and who you sent it to.',
        'Trips: the cities and countries you add, the dates and length of each stay, approximate map coordinates (or precise ones if you choose), notes and descriptions, photos, and who each trip is visible to. If you use day counting, also the tax and visa rules you follow and your alert settings.',
        'Connections and followers: the names, email addresses and, if you add them, phone numbers and home cities of people you add as connections; and the names and email addresses of contacts you import from Google (see Google user data above) or from a contacts file you upload, which are kept, visible only to you, so you can choose who to add. Imported contacts are not contacted unless you add them, and you can remove them at any time from Connections → Import; and the email addresses of people who choose to follow your public profile for updates.',
        'Comments you post and messages you send through Waldo.',
        'Phone contacts (optional, Waldo app for iPhone and Android, or Chrome\'s contact picker on Android): only after you allow Waldo to access your contacts, Waldo reads each contact\'s name and email addresses (not phone numbers, addresses, photos, notes or anything else) and keeps them, visible only to you, so you can choose who to add. In the app, the list is refreshed from your phone when you open Waldo, at most about twice a day, so it stays current; each refresh replaces the previous one. Nobody on it is added or contacted unless you pick them. You can stop this at any time by turning off Contacts for Waldo in your phone\'s settings, delete the list from Connections → Import → "Remove imported contacts from Waldo", and it is deleted when you delete your account.',
      ],
    },
    {
      id: 'non-users',
      heading: "Information about people who aren't Waldo users",
      paragraphs: [
        'When a Waldo user adds you as a connection, we store the details they provide (such as your name and email address) so we can send you the updates they chose to share with you. If you share your home city through a link a user sends you, we store that city and its approximate coordinates for that user. Every update email includes an unsubscribe link, and you can contact us at any time to have your details removed.',
      ],
    },
    {
      id: 'automatic',
      heading: 'Information collected automatically',
      paragraphs: [
        "The Waldo website does not read your device's location. The iPhone app does only if you turn on automatic logging (see above). Our hosting and infrastructure providers keep standard technical logs (such as IP address, browser type and the time of a request) to operate and secure the service. Waldo stores a sign-in session in your browser's local storage so you stay signed in. We use Vercel Web Analytics to count visits to the website: it records things like the page, the referring site, approximate location, browser and device type, without third-party cookies. We do not use advertising cookies or third-party advertising trackers.",
      ],
    },
    {
      id: 'how-we-use',
      heading: 'How we use information',
      items: [
        'To run Waldo: show your trips, map and timeline, and share them with the people and audiences you choose.',
        'To send emails you or other users have asked for, such as arrival updates to connections and followers, trip reminders, digests, invitations, "you\'re both in the same city" alerts, sign-in links and password resets.',
        'To look up places when you search for a city, and to display maps.',
        'To count your days per country and state, and email you before a limit you follow, if you use Waldo Plus.',
        'To keep your city up to date in Slack, on X and on GitHub, if you connect them.',
        'To take payment for Waldo Plus and manage your subscription.',
        'To keep Waldo secure, prevent abuse, fix problems, and comply with the law.',
      ],
      after: [
        'We do not sell your personal information, we do not share it for advertising, and we do not use it to show you ads.',
      ],
    },
    {
      id: 'who-can-see',
      heading: 'Who can see your information',
      paragraphs: [
        'Your trips are private. No page lists them for anyone else.',
      ],
      items: [
        'Your People: the connections you add, and people whose request to follow you, you approve, get an email on the day you arrive somewhere new, naming the city.',
        'Your profile page (waldodays.com/u/your-username), email signature and embed widget show only the city and country you are in now, or were in last. Anyone with the link or the image can see that line. They never list your past or upcoming trips.',
        'Travel history, if you turn it on: your profile page also shows the countries and US states where you have spent at least one night, without cities or dates. It is off until you turn it on from your profile page, where you can also hide a place or turn it off again.',
        'Embed widget: if you add the Waldo embed code to another website, that site shows that same current-location line to its visitors. You can remove the embed at any time.',
        'Accounts you connect: people who can see your Slack status, or your X or GitHub profile, see the city Waldo sets there.',
      ],
      after: [
        'Your display name and profile photo may be shown to your connections and on your public profile. Waldo staff can access account data only when needed to operate the service, provide support or comply with the law.',
      ],
    },
    {
      id: 'service-providers',
      heading: 'Where your data is stored and processed',
      paragraphs: [
        'We use the following providers to operate Waldo. They process information on our behalf and only as needed to provide their service:',
      ],
      items: [
        'Supabase: database, sign-in (authentication), file and photo storage and server functions. Data is stored in the European Union (Frankfurt region).',
        'Vercel: website hosting and website analytics.',
        'Resend: sending email notifications, sign-in links and password resets.',
        'Mapbox: maps and city search (receives the place names you search for and the locations of your calendar events, to find the city each is in).',
        'Google: sign-in with Google and, if you choose them, read-only access to Google Calendar and Google Contacts.',
        'Stripe: payments and subscriptions for Waldo Plus.',
        'Apple: turning your position into a city name in the iPhone app, if you turn on automatic logging.',
      ],
      after: [
        'Slack, X and GitHub receive your city only if you connect them (see above).',
      ],
    },
    {
      id: 'retention',
      heading: 'Deleting your account, and how long we keep information',
      paragraphs: [
        'We keep your information while your account is active. You can delete your account at any time from your profile page in Waldo (Profile → Delete Account).',
        `When you delete your account, we immediately delete your trips, your connections and any contacts you imported, and remove your display name, username and photo from your profile. If you connected Google Calendar, we also revoke Waldo's access and delete your calendar tokens. If you connected Slack, GitHub or X, we do the same for them. If you have Waldo Plus, your subscription ends right away and you are not charged again. We keep a minimal record (your email address and the name from sign-in) to prevent misuse, unless you ask us to remove it: email ${CONTACT_EMAIL} and we will delete everything within 30 days. Deleted data is removed from our backups within 30 days. Information about people you added as connections is deleted when you remove them or delete your account. Stripe keeps its own payment records after your account is deleted, as described in its privacy policy. Server logs kept by our providers are deleted on their standard schedules, normally within 30 days.`,
      ],
    },
    {
      id: 'your-rights',
      heading: 'Your choices and rights',
      paragraphs: [
        "You can view and edit your profile and trips, export your trips as a CSV file, remove connections, disconnect Google Calendar, Slack, X and GitHub, and delete your account at any time in the app. Depending on where you live (for example in the European Economic Area, the United Kingdom or California), you may also have the right to access, correct, delete or receive a copy of your personal information, to object to or restrict certain processing, and to complain to your local data protection authority. To exercise these rights, contact us using the details below.",
      ],
    },
    {
      id: 'international',
      heading: 'International transfers',
      paragraphs: [
        'Waldo is operated from the United States and uses providers in the United States and the European Union. Your information may be processed in countries other than your own. Where required, we rely on appropriate safeguards, such as standard contractual clauses offered by our providers.',
      ],
    },
    {
      id: 'security',
      heading: 'Security',
      items: [
        'All connections to Waldo use HTTPS (TLS encryption in transit), and our providers encrypt stored data at rest.',
        'Database access rules (row level security) limit each user to their own data and to what others have chosen to share with them.',
        'Passwords are stored only in hashed form; service keys are kept on the server and never sent to your browser.',
        'Administrative access is limited to the people who run Waldo.',
      ],
      after: [
        'No service is perfectly secure. If we learn of a security incident affecting your information, we will notify you as required by law. Please use a strong, unique password.',
      ],
    },
    {
      id: 'children',
      heading: 'Children',
      paragraphs: [
        'Waldo is not intended for children under 13 (or under 16 in the European Economic Area and the United Kingdom). We do not knowingly collect personal information from them. If you believe a child has given us personal information, contact us and we will delete it.',
      ],
    },
    {
      id: 'changes',
      heading: 'Changes to this policy',
      paragraphs: [
        'We may update this policy from time to time. We will post the new version on this page with a new effective date, and if the changes are significant we will notify you by email or in the app. If Waldo is discontinued, we will give notice before deleting account data.',
      ],
    },
    contactSection,
  ],
};

export const terms = {
  path: '/terms',
  title: 'Terms of Service',
  description: 'The rules for using Waldo and what you can expect from us.',
  intro: [
    'Please read these terms carefully. They explain the rules for using Waldo and what you can expect from us.',
  ],
  sections: [
    {
      id: 'about',
      heading: 'About these terms',
      paragraphs: [
        `These Terms of Service ("Terms") govern your use of Waldo (waldodays.com), operated by ${COMPANY} ("Waldo", "we", "us"). By creating an account or using Waldo, you agree to these Terms and to our Privacy Policy (waldodays.com/privacy). If you do not agree, do not use Waldo.`,
      ],
    },
    {
      id: 'eligibility',
      heading: 'Who can use Waldo',
      paragraphs: [
        'You must be at least 13 years old (or at least 16 in the European Economic Area and the United Kingdom) and able to form a binding agreement to use Waldo. You are responsible for keeping your sign-in details secure and for activity under your account. Tell us promptly if you believe your account has been compromised.',
      ],
    },
    {
      id: 'your-content',
      heading: 'Your content',
      paragraphs: [
        'You keep ownership of the trips, photos, notes, comments and other content you add to Waldo ("Your Content"). You give us a worldwide, non-exclusive, royalty-free license to host, store, copy, display and send Your Content only as needed to operate Waldo and to share it with the people and audiences you choose, including on your public profile and in embeds you add to other websites. This license ends when you delete Your Content or your account, except for copies kept for a limited time in backups or as required by law.',
        'You are responsible for Your Content and confirm that you have the rights needed to share it. We may remove content that breaks these Terms.',
      ],
    },
    {
      id: 'adding-people',
      heading: 'Adding other people',
      paragraphs: [
        'When you add someone as a connection, import contacts, or invite someone, you confirm that you have a relationship with that person and are allowed to share their contact details with us so that Waldo can send them the updates you choose. Recipients can unsubscribe at any time, and you must not add people who have asked not to be contacted.',
      ],
    },
    {
      id: 'acceptable-use',
      heading: 'Acceptable use',
      paragraphs: ['You agree not to:'],
      items: [
        'use Waldo to stalk, harass, threaten or track anyone without their knowledge and consent;',
        "post content that is unlawful, misleading, infringing, hateful, sexually explicit or that invades someone else's privacy, including other people's locations or photos without their permission;",
        'impersonate anyone or create accounts by automated means;',
        'send spam or use Waldo to contact people who have not agreed to hear from you;',
        "access other people's accounts or data without permission, or try to get around Waldo's security or limits;",
        'scrape, overload, disrupt or reverse engineer the service, except where the law allows it.',
      ],
    },
    {
      id: 'location',
      heading: 'Location information',
      paragraphs: [
        'Waldo shows locations from trips you add, from your calendar if you connect it and, if you turn on automatic logging in the iPhone app, from your phone. It shows cities, not live positions. Locations, dates and maps on Waldo may be approximate or out of date. Do not rely on Waldo for safety, emergency or navigation purposes. Think carefully before making your current location public.',
      ],
    },
    {
      id: 'third-party',
      heading: 'Third-party services',
      paragraphs: [
        'Waldo uses third-party services such as Google sign-in, Mapbox maps and Stripe payments, and can update your Slack, X and GitHub accounts if you connect them. Your use of those services is also governed by their own terms, and we are not responsible for them.',
      ],
    },
    {
      id: 'termination',
      heading: 'Account termination, and changes to Waldo',
      paragraphs: [
        'You can stop using Waldo and delete your account at any time from your profile page. If you have Waldo Plus, deleting your account ends it right away, without a refund for the time left; to keep Plus until the end of the period you paid for, cancel it and delete your account later.',
        'We may suspend or close your account, with or without notice, if you break these Terms, if your use puts other people or Waldo at risk, or if required by law. Where reasonable, we will tell you why and give you a chance to export your trips.',
        'Waldo has a free plan and a paid plan, Waldo Plus. Waldo Plus renews automatically until you cancel; you can cancel any time from your profile and keep Plus until the end of the period you paid for. Payments for Waldo Plus are taken by Ageless Industries, LLC, which appears on your card statement. We may change, suspend or discontinue all or part of Waldo at any time. If we discontinue Waldo, we will give reasonable notice where we can so that you can export your trips.',
        'Sections of these Terms that by their nature should survive termination (such as Your Content licence limits, disclaimers, limitation of liability, indemnity and governing law) continue to apply.',
      ],
    },
    {
      id: 'disclaimers',
      heading: 'Disclaimers',
      paragraphs: [
        'Waldo is provided "as is" and "as available", without warranties of any kind, whether express or implied, including warranties of merchantability, fitness for a particular purpose and non-infringement. We do not promise that Waldo will be uninterrupted, error-free or secure, or that content will be accurate. We are not responsible for content posted by other users.',
      ],
    },
    {
      id: 'liability',
      heading: 'Limitation of liability',
      paragraphs: [
        'To the fullest extent permitted by law, Waldo and its owners, employees and suppliers will not be liable for any indirect, incidental, special, consequential or punitive damages, or for any loss of data, profits or goodwill, arising from your use of Waldo. Our total liability for any claim relating to Waldo is limited to one hundred US dollars (US$100). Some jurisdictions do not allow these limits, so they may not apply to you, and nothing in these Terms limits rights you have under consumer protection laws that cannot be waived.',
      ],
    },
    {
      id: 'indemnity',
      heading: 'Indemnity',
      paragraphs: [
        'To the extent permitted by law, you agree to indemnify and hold Waldo harmless from claims arising out of Your Content or your breach of these Terms.',
      ],
    },
    {
      id: 'law',
      heading: 'Governing law',
      paragraphs: [
        'These Terms are governed by the laws of the State of South Dakota, USA, without regard to its conflict of laws rules. Any dispute will be brought in the state or federal courts located in South Dakota, unless the law of the country where you live gives you the right to bring a claim in your local courts.',
      ],
    },
    {
      id: 'changes',
      heading: 'Changes to these terms',
      paragraphs: [
        'We may update these Terms from time to time. We will post the new version on this page with a new effective date, and if the changes are significant we will notify you by email or in the app. If you keep using Waldo after the changes take effect, you accept the updated Terms.',
      ],
    },
    contactSection,
  ],
};

export const legalPages = [privacy, terms];
