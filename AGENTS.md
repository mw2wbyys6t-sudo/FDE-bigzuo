# Agent Instructions — tty workstream (hard constraint)

This checkout belongs to the **tty** workstream of `FDE-bigzuo`.

## Non-negotiable branch rule

1. The only branches allowed for this work are:
   - `tty的雷霆测试分支` — the only place where all code, tests, docs and commits may be written.
   - `tty的代码` — only the base/target branch for a PR opened from `tty的雷霆测试分支`.
2. Never modify, push to, merge into, reset, or force-push `main`, `p2-design-web-backend`, `p3/complete-delegation-contract`, `p5-test-dev-wwn01`, `p5-test-pr-wwn01`, `trae/agent-ThEKTJ`, or any other branch.
3. Never use another repository. All project work stays in `FDE-bigzuo` on the two tty branches above.
4. All code and project files go to `tty的雷霆测试分支`; PRs, if any, go `tty的雷霆测试分支` → `tty的代码` (never to `main`).
5. The baseline prototype was imported read-only from `main`. Treat it as frozen reference now.
6. If a request or tool would touch any other branch/repository, stop and refuse that action.

Detailed policy: `TTY_BRANCH_POLICY.md`.

## P4 design constraints

- Four sub-agents, each bound to exactly one deterministic Skill.
- Keep the main agent simple; no hidden complex orchestration.
- Do not wire the final LLM in this stage. Keep an injectable brain hook for the owner.
- Test with a remote API only as an explicit test brain; never commit keys or call network tests by default.
- Governance red lines: no auto-close, no promise on the maintainer's behalf, safety issues never get a public draft, all writes require human confirmation.
