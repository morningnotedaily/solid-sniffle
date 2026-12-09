# Privacy policy — Threadline

Threadline is an Atlassian Forge app that runs on Atlassian's platform. This policy describes what the app stores and why.

## What the app stores

For each Jira site where Threadline is installed, it stores in Forge KVS (Atlassian-hosted key-value storage, within the
site's own Forge storage namespace):

- text of comments that contain a decision statement, and the issue key the comment belongs to;
- the author's Atlassian account ID and display name, and the comment timestamp;
- the app's own derived state: decision status, risk flags, and confirmation timestamps.

The app also reads issue summaries, statuses and comments through the Jira REST API using the scopes granted at
install time: `read:jira-work`, `read:jira-user` and `storage:app`. `write:jira-work` is used only when a user
explicitly asks the app to post a comment.

## What the app does not do

- It does not send data to any server outside Atlassian's platform. There are no third-party analytics, no external APIs,
  no model providers.
- It does not read or store attachments, issue descriptions beyond summaries, or data from products it is not installed on.
- It does not sell or share data with third parties.

## Retention and deletion

Data lives in Forge KVS for the lifetime of the installation. Uninstalling the app from a site removes the app's
storage for that site. Individual decisions can be superseded or reopened from the UI, and the project ledger can be
reset by uninstalling and reinstalling the app.

## Contact

Support and privacy questions: open an issue at https://github.com/morningnotedaily/threadline/issues

_Last updated: 2026-12-09_
