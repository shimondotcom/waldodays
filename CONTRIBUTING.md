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

Waldo is open source under the GNU AGPL-3.0. By opening a pull request you agree that:

1. the contribution is your own work, or you have the right to submit it; and
2. it is licensed under the AGPL-3.0, like the rest of Waldo, and you also license it to
   Ageless Industries, LLC under the Apache License, Version 2.0, so the hosted version and any
   future license change can include it.

## Security

Please don't open a public issue for a security problem. Email the address on
[waldodays.com/privacy](https://waldodays.com/privacy) instead.
