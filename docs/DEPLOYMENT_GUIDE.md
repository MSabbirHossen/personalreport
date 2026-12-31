# Deployment

The site is static files. The API is a Node 22 server. Both can run on Vercel (`vercel.json` at the root routes `/api` to the API), or the API can run as a container anywhere.

## 1. Before the first release

1. **MongoDB**: create a production database on a replica set, with its own user, network access limited to the API, and automatic backups. Test one restore.
2. **Firebase**: create a production project.
   - Turn on Email/Password and Google sign-in.
   - Add the site's domain under Authentication, Settings, Authorized domains.
   - Set a password policy of at least 8 characters.
   - Check the wording of the verification and password reset emails.
   - Publish `firestore.rules` and `storage.rules`. Both refuse everything, because the app uses neither service.
3. **Environment variables**: set those below in the host's secret store, never in Git.

### API

| Variable | Needed | Notes |
|---|---|---|
| `NODE_ENV` | yes | `production` |
| `MONGODB_URI` | yes | A localhost address is refused in production |
| `MONGODB_DB_NAME` | no | Defaults to `reportbd` |
| `CORS_ORIGIN` | yes | The site's exact address. Separate several with commas. `*` is refused. For the phone app also add `capacitor://localhost,https://localhost` |
| `TRUST_PROXY` | behind a proxy | `true` on Cloud Run, Render, Railway or behind Nginx. On by default on Vercel. If wrong, everyone shares one rate limit |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | yes | From a service account key |
| `PORT` | no | Defaults to `4000` |

Never set `ALLOW_DEV_MOCK_AUTH` in production. The API refuses to start with it.

### Site (read at build time)

`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`.

Leave `VITE_API_BASE_URL` empty when the site and API share a domain. If the API has its own domain, set it, and also add that domain to `connect-src` in the `Content-Security-Policy` of both `vercel.json` files. The current one, `personalreport-api.vercel.app`, is already there. The same applies to `frame-src` if Firebase uses a custom sign-in domain.

## 2. Prepare the database

```bash
npm run db:init -w apps/api
```

It is safe to repeat. It stops with an error if a student already has the same supervisor assigned twice; end the extra assignment and run it again.

If an earlier version was ever online, look through `memberships` for administrators you do not recognise. That version gave administrator rights based on the email address.

## 3. Release

**Vercel**: import the repository with the root folder as the project root and add the variables.

**Container** (API only):

```bash
docker build -f apps/api/Dockerfile -t bps-report-api .
```

```bash
docker run --env-file production.env -p 4000:4000 bps-report-api
```

Then sign in once on the live site and make yourself administrator, using the production database settings:

```bash
npm run admin:grant -w apps/api -- you@example.org
```

## 4. Check the release

- On the API's own address, `/health` answers `"status":"ok"` and `/health/ready` answers `"status":"ready"` (the database is reachable). The live one is https://personalreport-api.vercel.app/health/ready.
- If the site and API share a domain, use `/api/health` and `/api/health/ready` there instead. Where they do not, as on the live site, those paths answer 404 on the site.
- Sign in with Google and with email. The browser console shows no Content Security Policy errors.
- Go through [the manual test list](BETA_UAT_CHECKLIST.md).

## 5. Keep it healthy

- Watch https://personalreport-api.vercel.app/health/ready with an uptime monitor. Have it look for the text `"status":"ready"`, not only for a 200 answer.
- Logs are one JSON object per line. Alert on `"level":"error"`. Every error answer carries a `requestId` that matches a log line.
- Rate limits are counted in MongoDB, so they hold across several API instances.

## 6. Go back

Redeploy the previous Vercel deployment or image tag. This version adds indexes and a `rateLimits` collection but changes no existing fields, so the older code can read the data. Restore a backup only if data was damaged.
