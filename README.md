# Threadline — decision memory for Jira

Threadline reads the comments your team already writes and keeps a live ledger of the decisions they contain:
what was decided, by whom, on which issue — and which of those commitments has since been overturned or has quietly
gone stale. It is a Forge app for Jira Cloud: a project-page ledger, an issue-panel summary, and a background
watcher that captures decisions the moment a comment is posted.

> Codegeist 2026 entry · Apps for Software Teams category.
>
> Demo video: https://youtu.be/8xNCB66E4k4

![Threadline decision ledger](docs/ledger.png)

![Reverse decisions highlighted](docs/at-risk.png)

## The problem

Teams do not lose context because nobody wrote it down. They lose it because the record is spread across
thousands of comments, and a decision made in March keeps being cited in July after someone quietly reversed it.
Jira tracks *state* (status, sprint, assignee). It does not track *commitments*: "we decided to keep the legacy
import path", "the sunset moves to June", "we are dropping model v3".

Threadline makes those commitments first-class:

- **Capture** — decision language is detected in comments (English and Korean), with the author, issue and timestamp.
- **Lifecycle** — when a later decision overturns or refines an earlier one on the same subject, the earlier one is
  marked *reversed* or *superseded* instead of silently staying "the truth".
- **Drift** — active decisions that nobody has reconfirmed for 30 days are flagged for re-confirmation.
- **Retrieval** — a project ledger you can search and filter, an issue panel that shows the decisions that apply to
  the work item you are reading, and a one-click "decision brief" for standups and handovers.
- **Capture at the source** — the issue panel lets someone record a decision inline; a Forge product event
  (`avi:jira:created:comment`) captures decisions from comments within seconds of them being written, without a scan.

## How it works

```
Jira comment  ──(avi:jira:created:comment)──▶  extract.js   decision candidates + confidence
                                                   │
JQL scan of issues + comments ─────────────────────┤
                                                   ▼
                                             ledger.js      lifecycle & drift
                                                   │
                                          Forge KVS (per project)
                                                   │
                        ┌──────────────────────────┴─────────────────────────┐
                        ▼                                                    ▼
              project page (ledger, chart)                        issue panel (context)
```

- `src/backend/text.js` — ADF flattening, sentence splitting, tokenisation (stop-word filtered), Jaccard overlap.
- `src/backend/extract.js` — decision-language matcher: explicit commitment patterns, negation ("we are not shipping…"),
  rationale and ownership signals, issue-key references. Confidence is scored, not guessed by a model, so every
  capture can be explained.
- `src/backend/ledger.js` — lifecycle rules: a later decision on the same issue with shared subject tokens overturns or
  supersedes an earlier one; explicit reversal language ("reversing that", "instead", "defer", "postpone") wins;
  confirmations reset the staleness clock.
- `src/backend/scan.js` — JQL scan (issues, then comments), dedupe, and storage of project, issue and decision state.
- `src/backend/store.js` — `@forge/kvs` persistence, keyed per project.
- `src/resolvers/*.js` — resolver functions for the two UI surfaces and the write paths (confirm, supersede, reopen,
  record a decision, post a summary comment).
- `src/triggers/on-comment.js` — real-time capture from new comments.
- `src/triggers/nightly.js` — daily re-scan of every project Threadline has seen, so drift is recomputed without anyone
  pressing a button.
- `src/frontend/*.jsx` — UI Kit 2 (native render) project page and issue panel.

No external services, no model API keys, no data leaves the Atlassian platform. The app runtime is Node.js 24 on
Forge, storage is Forge KVS, and scopes are `read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`.

## Using it

1. Install the app (installation link in the Devpost submission).
2. Open a Jira project → **Threadline** in the project navigation.
3. Press **Scan comments**. Threadline reads the project's issues and comments and builds the ledger.
4. From then on, every new comment is scanned as it is written. New decisions appear in the ledger without a rescan.
5. Use **Details** on a decision to see its source, related decisions, and to confirm, supersede or reopen it.
6. **Decision brief** copies a Markdown summary of the active and at-risk decisions.

## Development

```bash
npm install
forge login
forge deploy -e development
forge install --upgrade -e development --site <your-site>.atlassian.net --product jira
forge tunnel            # optional: live UI while developing
```

Requires Node.js 20+ and the Forge CLI (`npm i -g @forge/cli`).

## Privacy

Threadline stores decision text, issue keys, account IDs and display names of comment authors in Forge KVS, scoped to
the installation. See [PRIVACY.md](PRIVACY.md).

## License

MIT — see [LICENSE](LICENSE).
