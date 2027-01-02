# How work moves

One agent builds a task, the other reviews it, and the owner decides what gets
built and what gets merged.

| Step | Who |
| --- | --- |
| Propose tasks in `backlog/` | Either agent, or the owner |
| Change a task from `proposed` to `ready` | The owner |
| Pick from mockups before a large design change | The owner |
| Build it on a branch, test first | The task's `owner`, Claude by default |
| Open a draft pull request | The builder |
| Review it | The tool that did not build it |
| Mark it ready, once approved and the checks are green | The builder |
| Merge | The owner |
| Check that the merged version is live | The builder |

## The review

Every pull request says under **Review** who approved which commit, or why it is
still waiting. It stays a draft until then. Antigravity runs on the owner's
computer, so a pull request may wait for that computer to be on.

With `allowStandInReview` set to `true` in `pipeline.json`, a separate Claude run
may review Claude's work when Antigravity can't. It is recorded as a stand-in.

## Checks

List them in `pipeline.json`, quickest first:

```json
"checks": [{ "name": "tests", "command": "npm test" }]
```

`scripts/check.ps1` runs them all, here and on GitHub.

## Claude's review on GitHub (optional)

This gives every pull request an extra review, even when no computer is on. For
work that Claude built, it does not take the place of Antigravity's review, unless
`allowStandInReview` is `true`.

1. Install the [Claude GitHub App](https://github.com/apps/claude) on this
   repository.
2. Run `claude setup-token` and save the result as the repository secret
   `CLAUDE_CODE_OAUTH_TOKEN`.
3. Add the repository variable `CLAUDE_ENABLED` with the value `true`.
