# Sync contract

The public page follows this file. Since Dec 23 2026 the Claudex sync task runs on the same two-run schedule. The Drive doc "Operations HQ — sync contract (paste)" is superseded. Do not apply it.

## Two runs a day

Jack cut the Claudex sync from five runs a day to two on Dec 23 2026.

- 6:55 AM and 6:55 PM ET. Both read every Claude task from the scheduler, switched-off tasks included, and rewrite the task table.
- Both also do the deep pass: doc fingerprints, repo SHAs, and OPS items.

## Do not retry a blind spot

Scheduled runs cannot fully read pull requests. Say that once. Do not leave an open blocker that tells the next run to retry.

A task that stores no result stays Unknown. That is its normal state. Do not list those tasks as an open blocker.

## Device acceptance

A release that does not change layout does not reopen a phone check. A layout change is one check-off. Only Jack can clear it.

## Prompt size

An edit to the sync prompt must make that prompt shorter. Do not copy rules that already live in `CLAUDE.md`.

## What the page does now

On a weekday, once a market task's first fire has passed, an OK from before that fire is shown as Unknown. It stays Unknown after midnight. A snapshot taken after the fire still counts.

Market tasks are the ones in Investing and Your updates. The page reads their days and times from the schedule in the ledger, never from their names. Keep the usual wording, such as `Mon-Fri 8:24 AM` or `Mon-Fri hourly 8:35 AM-4:35 PM`. A market task with a schedule the page cannot read shows Unknown on weekdays.

The site checks for a 6:55 AM source at its daily 7:10 AM Eastern publish. Evening syncs feed the next refresh. The site does not expect a second publish. A snapshot older than 26 hours still marks every OK as Unknown.
