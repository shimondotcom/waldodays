import LegalPage from '@/components/LegalPage';

const sections = [
  {
    heading: 'Who we are',
    paragraphs: [
      'Waldo (waldo.community) is operated by The Waldo Community Company, 401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103, USA ("Waldo", "we", "us"). We are responsible for the personal information described in this policy.',
    ],
  },
  {
    heading: 'Information you give us',
    items: [
      'Account details: your email address, name, and password (stored only in hashed form). If you sign in with Google, we receive your name, email address and profile picture from Google.',
      'Profile details: display name, username, profile photo, home city and its approximate coordinates, time zone, default visibility and notification preferences.',
      'Trips: the cities and countries you add, dates, approximate map coordinates (or precise ones if you choose), descriptions, photos, and who each trip is visible to.',
      'Connections: the names, email addresses and, if you add them, phone numbers and home cities of people you add as connections or import from a contact list.',
      'Comments you post and messages you send through Waldo.',
      'If you connect an X (Twitter) account: your X username and user ID and the access tokens needed to update your X profile location when you ask us to.',
    ],
  },
  {
    heading: 'Information about people who aren\'t Waldo users',
    paragraphs: [
      'When a Waldo user adds you as a connection, we store the details they provide (such as your name and email address) so we can send you the updates they chose to share with you. If you share your home city through a link a user sends you, we store that city and its approximate coordinates for that user. Every update email includes an unsubscribe link, and you can contact us at any time to have your details removed.',
    ],
  },
  {
    heading: 'Information collected automatically',
    paragraphs: [
      'Our hosting and infrastructure providers keep standard technical logs (such as IP address, browser type and the time of a request) to operate and secure the service. Waldo stores a sign-in session in your browser\'s local storage so you stay signed in. We do not use advertising cookies or third-party advertising trackers.',
    ],
  },
  {
    heading: 'How we use information',
    items: [
      'To run Waldo: show your trips, map and timeline, and share them with the people and audiences you choose.',
      'To send emails you or other users have asked for, such as arrival updates to connections, trip reminders, invitations, "you\'re both in the same city" alerts, sign-in links and password resets.',
      'To look up places when you search for a city, and to display maps.',
      'To keep Waldo secure, prevent abuse, fix problems, and comply with the law.',
    ],
    paragraphs: [
      'We do not sell your personal information and we do not use it for advertising.',
    ],
  },
  {
    heading: 'What others can see',
    paragraphs: [
      'You control the visibility of each trip. Public trips appear on your public profile page (for example waldo.community/u/your-username) and can be viewed by anyone with the link, and a summary of your public location may be shown in embeds you choose to use. Trips shared with connections are visible to, or emailed to, the connections you have added. Private trips are visible only to you. Your display name and profile photo may be shown to your connections.',
    ],
  },
  {
    heading: 'Service providers',
    paragraphs: [
      'We use the following providers to operate Waldo. They process information on our behalf and only as needed to provide their service:',
    ],
    items: [
      'Supabase: database, sign-in, file storage and server functions (data stored in the European Union, Frankfurt region).',
      'Vercel: website hosting.',
      'Resend: sending email.',
      'Mapbox: maps and city search (receives the place names you search for).',
      'Google: optional sign-in with Google.',
      'X (Twitter): only if you choose to connect your X account.',
    ],
  },
  {
    heading: 'How long we keep information',
    paragraphs: [
      'We keep your information while your account is active. If you delete your account from your profile page, we delete your trips and connections and remove your name, username and photo from your profile; we may keep a minimal record (such as your email address) to prevent misuse, and copies may remain in backups for a limited time. You can ask us to delete everything, including that record. Information about people you added as connections is deleted when you remove them or delete your account.',
    ],
  },
  {
    heading: 'Your choices and rights',
    paragraphs: [
      'You can view and edit your profile and trips, change each trip\'s visibility, export your trips as a CSV file, remove connections, and delete your account at any time in the app. Depending on where you live (for example in the European Economic Area, the United Kingdom or California), you may also have the right to access, correct, delete or receive a copy of your personal information, to object to or restrict certain processing, and to complain to your local data protection authority. To exercise these rights, contact us using the details below.',
    ],
  },
  {
    heading: 'International transfers',
    paragraphs: [
      'Waldo is operated from the United States and uses providers in the United States and the European Union. Your information may be processed in countries other than your own. Where required, we rely on appropriate safeguards, such as standard contractual clauses offered by our providers.',
    ],
  },
  {
    heading: 'Security',
    paragraphs: [
      'We use encryption in transit, access controls that limit each user to their own data, and reputable infrastructure providers. No service is perfectly secure, so please use a strong, unique password.',
    ],
  },
  {
    heading: 'Children',
    paragraphs: [
      'Waldo is not intended for children under 13 (or under 16 in the European Economic Area and the United Kingdom). We do not knowingly collect personal information from them. If you believe a child has given us personal information, contact us and we will delete it.',
    ],
  },
  {
    heading: 'Changes to this policy',
    paragraphs: [
      'We may update this policy from time to time. We will post the new version on this page with a new effective date, and if the changes are significant we will notify you by email or in the app. If Waldo is discontinued, we will give notice before deleting account data.',
    ],
  },
  {
    heading: 'Contact us',
    paragraphs: [
      'Email us at hello@waldodays.com, or write to The Waldo Community Company, 401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103, USA. You can also reach us on X at @waldocommunity.',
    ],
  },
];

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      effectiveDate="November 29, 2026"
      intro={[
        'Waldo is a location journal: you record the cities you visit and choose who to share them with. This policy explains what information we collect, how we use it, and the choices you have.',
      ]}
      sections={sections}
    />
  );
}
