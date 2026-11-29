import LegalPage from '@/components/LegalPage';

const sections = [
  {
    heading: 'About these terms',
    paragraphs: [
      'These Terms of Service ("Terms") govern your use of Waldo (waldo.community), operated by The Waldo Community Company, 401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103, USA ("Waldo", "we", "us"). By creating an account or using Waldo, you agree to these Terms and to our Privacy Policy. If you do not agree, do not use Waldo.',
    ],
  },
  {
    heading: 'Who can use Waldo',
    paragraphs: [
      'You must be at least 13 years old (or at least 16 in the European Economic Area and the United Kingdom) and able to form a binding agreement to use Waldo. You are responsible for keeping your sign-in details secure and for activity under your account. Tell us promptly if you believe your account has been compromised.',
    ],
  },
  {
    heading: 'Your content',
    paragraphs: [
      'You keep ownership of the trips, photos, descriptions, comments and other content you add to Waldo ("Your Content"). You give us a worldwide, non-exclusive, royalty-free license to host, store, copy, display and send Your Content only as needed to operate Waldo and to share it with the people and audiences you choose. This license ends when you delete Your Content or your account, except for copies kept for a limited time in backups or as required by law.',
      'You are responsible for Your Content and confirm that you have the rights needed to share it.',
    ],
  },
  {
    heading: 'Adding other people',
    paragraphs: [
      'When you add someone as a connection, import contacts, or invite someone, you confirm that you have a relationship with that person and are allowed to share their contact details with us so that Waldo can send them the updates you choose. Recipients can unsubscribe at any time, and you must not add people who have asked not to be contacted.',
    ],
  },
  {
    heading: 'Acceptable use',
    paragraphs: ['You agree not to:'],
    items: [
      'use Waldo to stalk, harass, threaten or track anyone without their knowledge and consent;',
      'post content that is unlawful, misleading, infringing, hateful or that invades someone else\'s privacy;',
      'send spam or use Waldo to contact people who have not agreed to hear from you;',
      'access other people\'s accounts or data without permission, or try to get around Waldo\'s security or limits;',
      'scrape, overload, disrupt or reverse engineer the service, except where the law allows it.',
    ],
  },
  {
    heading: 'Location information',
    paragraphs: [
      'Waldo shows locations you enter yourself; it does not track your device. Locations, dates and maps on Waldo may be approximate or out of date. Do not rely on Waldo for safety, emergency or navigation purposes.',
    ],
  },
  {
    heading: 'Third-party services',
    paragraphs: [
      'Waldo uses third-party services such as Google sign-in, Mapbox maps and, if you choose to connect it, X (Twitter). Your use of those services is also governed by their own terms, and we are not responsible for them.',
    ],
  },
  {
    heading: 'Changes to Waldo, and ending the service',
    paragraphs: [
      'Waldo is provided free of charge. We may change, suspend or discontinue all or part of Waldo at any time. If we discontinue Waldo, we will give reasonable notice where we can so that you can export your trips.',
      'You can stop using Waldo and delete your account at any time. We may suspend or close accounts that break these Terms or put other people at risk.',
    ],
  },
  {
    heading: 'Disclaimers',
    paragraphs: [
      'Waldo is provided "as is" and "as available", without warranties of any kind, whether express or implied, including warranties of merchantability, fitness for a particular purpose and non-infringement. We do not promise that Waldo will be uninterrupted, error-free or secure, or that content will be accurate.',
    ],
  },
  {
    heading: 'Limitation of liability',
    paragraphs: [
      'To the fullest extent permitted by law, Waldo and its owners, employees and suppliers will not be liable for any indirect, incidental, special, consequential or punitive damages, or for any loss of data, profits or goodwill, arising from your use of Waldo. Our total liability for any claim relating to Waldo is limited to one hundred US dollars (US$100). Some jurisdictions do not allow these limits, so they may not apply to you, and nothing in these Terms limits rights you have under consumer protection laws that cannot be waived.',
    ],
  },
  {
    heading: 'Indemnity',
    paragraphs: [
      'To the extent permitted by law, you agree to indemnify and hold Waldo harmless from claims arising out of Your Content or your breach of these Terms.',
    ],
  },
  {
    heading: 'Governing law',
    paragraphs: [
      'These Terms are governed by the laws of the State of South Dakota, USA, without regard to its conflict of laws rules. Any dispute will be brought in the state or federal courts located in South Dakota, unless the law of the country where you live gives you the right to bring a claim in your local courts.',
    ],
  },
  {
    heading: 'Changes to these terms',
    paragraphs: [
      'We may update these Terms from time to time. We will post the new version on this page with a new effective date, and if the changes are significant we will notify you by email or in the app. If you keep using Waldo after the changes take effect, you accept the updated Terms.',
    ],
  },
  {
    heading: 'Contact us',
    paragraphs: [
      'Email us at hello@waldodays.com, or write to The Waldo Community Company, 401 E 8th Street, STE 214-7921, Sioux Falls, SD 57103, USA. You can also reach us on X at @waldocommunity.',
    ],
  },
];

export default function Terms() {
  return (
    <LegalPage
      title="Terms of Service"
      effectiveDate="November 29, 2026"
      intro={[
        'Please read these terms carefully. They explain the rules for using Waldo and what you can expect from us.',
      ]}
      sections={sections}
    />
  );
}

