# Operations HQ

A static read-only overview of task evidence, projects, decisions and sources. GitHub Pages serves the validated `gh-pages` copy. The dashboard displays published snapshots and has no access to a scheduler. Check-offs stay on this device.

The ledger and item checks come from generated scripts. Project summaries and the recurring ChatGPT schedule are dated by hand. See [the working notes](CLAUDE.md) for publication and test commands.

## Design references reviewed December 16, 2026

These patterns came from product documentation. Their value here still needs a device check.

| Source | Pattern | Use in Operations HQ | Limit |
| --- | --- | --- | --- |
| [Linear filters](https://linear.app/docs/filters) | Combine search and status filters | Isolate affected tasks within one area, then clear the filters | Search covers published fields only |
| [GitHub run history](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-workflow-run-history) | Inspect the result behind a workflow | Open each group to distinguish a reported result from evidence of output | A missing record cannot establish success |
| [Grafana links](https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/manage-dashboard-links/) | Use panel links for a focused destination | Select a status or area to see its matching tasks | Filters remain in the current tab and are not shared through a URL |
