# Project status

Updated 2026-12-24.

## Works

Sign-in, invitations, daily reports, monthly plans, monthly reports, review, advice, notifications, member management, supervisor assignment, activity log, data download, account deletion, printing, three languages, light and dark themes.

## Checked how

- Automated tests cover the calculations, API rules, permissions and translations.
- Screens were opened in a browser with made-up data at phone, tablet and desktop widths.

## Not checked yet

- Real Google and email sign-in against a production Firebase project
- The container image and the Vercel deployment themselves
- Printing on paper, and screen readers
- The Bangla and Arabic wording, by a native reader

## Known limits

- Everyone belongs to one organization (`org_default`). The data model allows more, but there is no screen to create or switch between them.
- Invitations are links that the administrator sends. The app sends no email of its own.
- Notifications appear only inside the app.
- There is no offline mode.
