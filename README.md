# Star Planner

A family planner web app for a child's iPad: daily homework check-off with stars, weekly after-school classes, special events with "bring / wear" lists, and a "To confirm" inbox fed from Gmail. Parents sign in with any email (magic link); everyone in the family sees the same data in real time.

- `public/`: the app (static HTML/JS, no build step). Hosted on GitHub Pages.
- `supabase/`: database schema and row-level security. Run in the Supabase SQL editor.
- `gmail/`: Google Apps Script that reads school emails and anything labeled `Planner`, and posts suggestions to the inbox. `node gmail/test.js` runs the parser tests.

Setup steps (in Chinese) are in `SETUP.md`.
