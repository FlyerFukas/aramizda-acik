# Aramızda Kalsın

<p align="center">
  <img src=".github/kapak.gif" alt="An anonymous post about a third rejection this month, answered by four people saying ben de, me too" width="100%">
</p>

<p align="center"><b>An anonymous place to write about what did not work out, and to hear &quot;me too&quot;.</b></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-0b2545" alt="license: PolyForm Noncommercial"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Next.js-16-000000" alt="Next.js: 16"></a>
  <a href="tests/birim"><img src="https://img.shields.io/badge/unit%20tests-403%20passing-2e7d32" alt="unit tests: 403 passing"></a>
</p>

<p align="center">
  <a href="https://aramizdakalsin.app">Live app</a> · <a href="#run-it-locally">Run it locally</a> · <a href="#inside-the-code">Inside the code</a> · <a href="README.tr.md">Türkçe</a>
</p>


CVs list what went well. This app is for the rest: the job you did not get, the exam you failed, the plan that fell apart. You can write without showing your name, and readers answer with "ben de" (me too) or with their own story.

It is live in Turkish at [aramizdakalsin.app](https://aramizdakalsin.app).

## Choices behind it

- **Sample content is labelled.** Demo accounts carry an "örnek" (sample) tag, so nobody mistakes them for real people.
- **Anonymous means anonymous.** The author of an anonymous post is kept out of the page and its data, and tests cover this.
- **Email is optional.** You can sign up with a username and a password.

## Run it locally

You need Node 22, pnpm and a Postgres database on [Neon](https://neon.tech).

```bash
git clone https://github.com/FlyerFukas/between-us-app.git
cd between-us-app
pnpm install
cp .env.example .env.local     # fill in the database and auth values
pnpm db:migrate
pnpm tohum                     # sample topics and stories
pnpm dev                       # http://localhost:3300
```

Use a separate database for development. `pnpm tohum` deletes the old sample topics together with everything written under them.

## Inside the code

| Folder | What you will find |
|---|---|
| `src/app` | Pages and API routes, Next.js App Router |
| `src/lib/db` | Drizzle schema for posts, reactions, follows and moderation |
| `src/lib/auth` | Sign-up and sessions with Better Auth |
| `src/lib/bildirim` | Notifications |
| `tests` | Unit tests with Vitest, browser tests with Playwright |

```bash
pnpm exec next typegen && pnpm typecheck
pnpm test    # 403 passed
```

This is a cleaned copy of the live project. User data, internal notes and one set of adapted stories are not included. Code comments are in Turkish. Found a security problem? Please [message me](https://www.linkedin.com/in/furkanakduman/) instead of opening an issue.

## Licence

Source-available. Free for personal use, study and research under [PolyForm Noncommercial 1.0.0](LICENSE). Commercial use needs a licence, see [COMMERCIAL.md](COMMERCIAL.md).
