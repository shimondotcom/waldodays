# Contributing to Waldo

Thanks for helping. Bug reports, fixes and small improvements are all welcome.

- **Issues:** say what you did, what you expected and what happened. Never paste keys, tokens or
  other people's personal data.
- **Pull requests:** keep each one to one change, and run the checks that touch your change:
  ```bash
  npm run lint
  node scripts/test-calendar-trips.mjs
  node scripts/test-day-assignments.mjs
  node scripts/test-day-record.mjs
  node scripts/test-residency-rules.mjs
  ```
- **Big changes:** open an issue first, so we can agree on the approach before you build it.

## Your contribution's license

Waldo is offered under the Business Source License and sold as self-hosting licenses, and each
version later becomes Apache 2.0. For that to keep working, by opening a pull request you agree
that:

1. the contribution is your own work, or you have the right to submit it; and
2. you license it to Ageless Industries, LLC under the Apache License, Version 2.0, and allow
   it to distribute it under Waldo's current and future licenses, including commercial ones.

People whose contributions are merged can ask for a free Personal self-hosting license.

## Security

Please don't open a public issue for a security problem. Email the address on
[waldodays.com/privacy](https://waldodays.com/privacy) instead.
