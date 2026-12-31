# Security log

What was found and how it was fixed. "Test" names the file in `apps/api/src/tests` that would fail if the problem came back. The original, longer entries for 1 to 22 are in the Git history of this file.

## Audit of 2026-10-24

| # | Problem | Severity | Fix | Test |
|---|---|---|---|---|
| 1 | The token `mock-token` signed anyone in | Critical | Works only in development, with `ALLOW_DEV_MOCK_AUTH` | authAndSecurity |
| 2 | When a token could not be verified, it was read without checking its signature | High | Only tokens that Firebase verifies are accepted | authAndSecurity |
| 3 | Without Firebase set up, any text was accepted as an identity | High | The API answers 500, and refuses to start in production | securityHardening |
| 4 | A new account became a student of the default organization | High | No role without an invitation or an administrator | authAndSecurity |
| 5 | Suspended accounts kept working | Medium | Checked on every request | authAndSecurity |
| 6 | A database failure looked like an invalid token | Medium | Answers 503 | authAndSecurity |
| 7 | Any website could call the API with credentials | Medium | Only the addresses in `CORS_ORIGIN` | authAndSecurity |
| 8 | A supervisor could review students of another supervisor | Medium | The assignment is checked | authAndSecurity |
| 9 | `.env.example` files were ignored by Git | Low | Allowed. Real `.env` files stay ignored | – |
| 10 | Saving on two devices could overwrite the newer version | Medium | Every save carries a revision number (see 33) | studentReportingAndOutcomes |
| 11 | Editing a day changed a report that was already submitted | Medium | Submitting takes a snapshot | studentReportingAndOutcomes |
| 12 | Two reviews at the same moment could overwrite each other | High | The second is refused | supervisorAndNotifications |
| 13 | Notifications were not tied to their recipient, and could repeat | High | The server chooses recipients, with one notification per event | supervisorAndNotifications |
| 14 | Secrets could be written to the activity log | High | Hidden before saving. Nobody can add, change or delete entries through the API | auditAndAdmin |
| 15 | An index refused a second notification without a key | Medium | The index covers only notifications with a key | realMongoIntegration |
| 16 | No limits on repeated requests | High | Limits per person or address | securityHardening |
| 17 | Secrets nested inside other data were not hidden | Medium | All levels are checked | securityHardening |
| 18 | Secrets under an ordinary name were not hidden | Medium | Tokens and private keys are recognised by their content | securityHardening |
| 19 | Request counters stayed in memory for ever | Low | Old ones are removed every five minutes | securityHardening |
| 20 | The tests could have emptied a database with "test" in its name | Medium | Only named test databases | realMongoIntegration |
| 21 | The container did not build or start, and could include `.env` files | High | Fixed, and secrets are left out | CI |
| 22 | The tests could have run against a remote database | High | Only local addresses, never in production | realMongoIntegration |

## Review of 2026-12-24

| # | Problem | Severity | Fix |
|---|---|---|---|
| 23 | Certain email addresses, and any address containing "admin", became administrators at sign-in | Critical | Roles come only from memberships. `admin:grant` creates the first administrator |
| 24 | An invitation could be accepted by an account with a different or unconfirmed email | High | The confirmed email must match the invitation |
| 25 | Accepting an invitation could lift a suspension or replace existing roles | High | Suspended members are refused, and roles are added |
| 26 | Reviewers could read monthly reports that were still drafts | High | Drafts are left out of every reviewer endpoint |
| 27 | Query values were passed to MongoDB unchecked, so operators could widen a search | High | All input is validated, and metric ids and dates are restricted |
| 28 | Rate limits were counted per process, and different limits shared a counter | Medium | Counted in MongoDB, separately per limit |
| 29 | Some error answers contained database details | Medium | Generic answers with a request id. Details go to the log |
| 30 | The sign-in token was copied to `localStorage` | Medium | Only the Firebase SDK holds it |
| 31 | The site sent no Content Security Policy or HSTS header | Medium | Set in both `vercel.json` files |
| 32 | Firebase Storage accepted uploads that the app never uses | Low | Rules refuse everything |

## Review of 2026-12-31

| # | Problem | Severity | Fix |
|---|---|---|---|
| 33 | The first save of a day, plan or report on a second device replaced the one already stored | High | A save without a revision number is refused when something is stored |
| 34 | Supervisors received the student's daily entries, phone number, address and blood group, though no screen showed them | High | Only the totals, name and email are sent |
| 35 | A former supervisor could go on writing to the student, and received the start of the student's replies | Medium | The assignment is checked at each reply |
| 36 | An administrator could look up the name of someone in another organization by id | Low | Only members of the same organization |
| 37 | Allowing one localhost address on the live API allowed all of them | Medium | Only the exact addresses in `CORS_ORIGIN` |
| 38 | A deleted person's name, email, IP address and device stayed in shared records | Medium | Removed with the account |
| 39 | Two packages had known problems (`minimatch`, `tar`) | Medium | Updated |

Tests for 23 to 29 and 33 to 38 are in `accessControl.test.ts` and `authAndSecurity.test.ts`.
