// Waldo is source-available under the Business Source License 1.1 (LICENSE).
// Anyone can read, change and run the code for development and testing, and try
// it in production for 30 days. Running it in production after that needs a
// self-hosting license. Each version becomes Apache 2.0 four years after release.
//
// One source of truth for the homepage section and SELF_HOSTING.md (keep the
// table there in step). checkoutUrl: a Stripe Payment Link once one exists;
// until then the button emails us.

export const REPO_URL = 'https://github.com/shimondotcom/waldodays';
export const SELF_HOSTING_GUIDE_URL = `${REPO_URL}/blob/main/SELF_HOSTING.md`;
export const TRIAL_DAYS = 30;
// Holds the license and sells it; also bills the hosted plans (its Stripe account).
export const LICENSOR = 'Ageless Industries, LLC';

export const SELF_HOST_PLANS = [
  {
    id: 'personal',
    name: 'Personal',
    price: 39,
    accounts: 'Up to 5 accounts',
    blurb: 'You and your family, on your own server.',
    checkoutUrl: '',
  },
  {
    id: 'team',
    name: 'Team',
    price: 299,
    accounts: 'Up to 100 accounts',
    blurb: 'A company or community running its own Waldo.',
    checkoutUrl: '',
    featured: true,
  },
  {
    id: 'business',
    name: 'Business',
    price: 999,
    accounts: 'Unlimited accounts',
    blurb: 'Larger organizations, with help setting it up.',
    checkoutUrl: '',
  },
];

export const SELF_HOST_INCLUDES = [
  'Production use on your own servers',
  'Every update for the year',
  'Email support from the people who build it',
];
