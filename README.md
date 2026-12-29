# BPS Report

<img src="apps/web/public/favicon.svg" alt="BPS Report logo" width="88">

A personal daily and monthly report book for students, with review by their supervisors. Bangla first, also in English and Arabic (right to left).

**Live site:** https://personalreport-iota.vercel.app

- **Students** fill in a daily report, set monthly targets, and submit a monthly report whose totals come from the daily ones.
- **Supervisors** see submitted reports of the students assigned to them, approve or return them, and write advice.
- **Administrators** invite people, change roles, suspend access, assign supervisors and read the activity log.

## Contents

- [Screenshots](#screenshots)
  - [Home page, light and dark](#home-page-light-and-dark)
  - [Phone apps](#phone-apps)
  - [More of the website](#more-of-the-website)
- [What is in here](#what-is-in-here)
- [Try it without any setup](#try-it-without-any-setup)
- [Run it locally](#run-it-locally)
- [Check a change](#check-a-change)
- [Rules worth knowing](#rules-worth-knowing)
- [License](#license)

## Screenshots

All names and figures are made up.

### Home page, light and dark

<table>
  <tr>
    <th>Light</th>
    <th>Dark</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/web-home-light.png" alt="Home page in Bangla, light theme: today's report and the month calendar" width="440"></td>
    <td><img src="docs/screenshots/web-home-dark.png" alt="The same home page in the dark theme" width="440"></td>
  </tr>
</table>

### Phone apps

<table>
  <tr>
    <th>iPhone, home</th>
    <th>iPhone, daily report</th>
    <th>Android, home</th>
    <th>Android, monthly report</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/iphone-home-light.png" alt="iPhone app home page in the light theme" width="210"></td>
    <td><img src="docs/screenshots/iphone-daily.png" alt="iPhone app daily report form" width="210"></td>
    <td><img src="docs/screenshots/android-home-dark.png" alt="Android app home page in the dark theme" width="210"></td>
    <td><img src="docs/screenshots/android-monthly-report.png" alt="Android app monthly report in English" width="210"></td>
  </tr>
</table>

### More of the website

<table>
  <tr>
    <th>Daily report</th>
    <th>Monthly report</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/web-daily.png" alt="Daily report form in English" width="440"></td>
    <td><img src="docs/screenshots/web-monthly-report.png" alt="Monthly report with targets and totals, dark theme" width="440"></td>
  </tr>
</table>

<table>
  <tr>
    <th>Supervisor: reports to review</th>
    <th>Administrator: people</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/web-supervisor.png" alt="Supervisor page listing submitted reports" width="440"></td>
    <td><img src="docs/screenshots/web-members.png" alt="Administrator page listing members, dark theme" width="440"></td>
  </tr>
</table>

<table>
  <tr>
    <th>Arabic, right to left</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/web-home-arabic.png" alt="Home page in Arabic, laid out right to left" width="440"></td>
  </tr>
</table>

## What is in here

| Folder | Contents |
|---|---|
| `packages/shared` | Report fields, calculations, permissions and input validation used by both sides |
| `apps/api` | Express API, MongoDB, Firebase token checks |
| `apps/web` | React and Vite site, Tailwind, translations in `src/i18n/resources` |
| `apps/mobile` | Android and iPhone app around the same screens ([how to build it](apps/mobile/README.md)) |
| `docs` | [Deployment](docs/DEPLOYMENT_GUIDE.md), [status](docs/PROJECT_STATUS.md), [security log](docs/SECURITY_FINDINGS.md), [manual test list](docs/BETA_UAT_CHECKLIST.md) |

## Try it without any setup

```bash
npm install
npm run dev:demo
```

Open http://localhost:3000 and choose student, supervisor or administrator under the sign-in form. The data is made up, kept in memory and lost when you stop it. MongoDB and Firebase are not used.

## Run it locally

You need Node 22 or newer, a MongoDB database and a Firebase project with Email/Password and Google sign-in turned on.

```bash
npm install
npm run build -w packages/shared
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Fill in both `.env` files, then create the indexes and start:

```bash
npm run db:init -w apps/api
npm run dev
```

The site is on http://localhost:3000 and the API on http://localhost:4000.

No account is an administrator by default. Sign in once, then run:

```bash
npm run admin:grant -w apps/api -- you@example.org
```

## Check a change

```bash
npm run typecheck
npm test
npm run build
```

Five API tests need a real MongoDB on `127.0.0.1:27017` and are skipped without one. CI always runs them.

## Rules worth knowing

- The API decides what each role may do (`packages/shared/src/constants/permissions.ts`). The site only hides what would be refused.
- Drafts are private. A supervisor sees a monthly report only after it is submitted.
- Submitting takes a snapshot. Later changes to daily reports mark it as out of date but never alter it.
- Every save carries a revision number. If the same report was changed on another device, the second save is refused and the person can load the latest version.
- Days follow Asia/Dhaka time.
- To change text, edit all three files in `apps/web/src/i18n/resources`. Tests fail if a translation is missing, unused or misspelled.
- Colours and type sizes come from `apps/web/src/styles/tokens.css`.

## License

No license file is included, so all rights are reserved by the owner, Md. Sabbir Hossen.
