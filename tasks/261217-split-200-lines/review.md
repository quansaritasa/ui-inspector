# Review

North star: no north-star.md exists in this repo, so the 200-line rule from
CLAUDE.md and "split with no logic change" were the standard.

## Pass 1 — split commit (HEAD~1..HEAD)

- Top-level symbols (function/const/let) before and after: identical set.
- Every src file is 200 lines or fewer (largest: cssvars.js 199).
- `ORDER` lists each new file right after its original; build and 37 tests pass.
- dist diff against the previous build: comments and blank lines only.
- Finding: the "States:" block comment was left at the end of editvars.js,
  detached from UII_STATES in editstates.js. Fixed by moving it.
