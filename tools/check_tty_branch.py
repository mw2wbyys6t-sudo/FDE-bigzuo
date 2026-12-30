"""Guard for the tty-only branch rule.

Usage:
    python tools/check_tty_branch.py

Exits 0 only when the current git branch is one of the two branch names
explicitly allowed for this workstream. Exits 1 otherwise.

This is intentionally tiny and dependency-free so it can be called from any
shell, hook, or agent before a write/push operation.
"""

from __future__ import annotations

import subprocess
import sys

ALLOWED = {"tty的代码", "tty的雷霆测试分支"}
WRITABLE = {"tty的雷霆测试分支"}


def current_branch() -> str:
    completed = subprocess.run(
        ["git", "rev-parse", "--abbrev-ref", "HEAD"],
        check=True,
        capture_output=True,
        text=True,
    )
    return completed.stdout.strip()


def main() -> int:
    try:
        branch = current_branch()
    except (OSError, subprocess.CalledProcessError) as exc:
        print(f"[tty-branch-guard] 无法读取当前 git 分支：{exc}", file=sys.stderr)
        return 1

    if branch not in ALLOWED:
        print(
            "[tty-branch-guard] 拒绝操作：当前分支 "
            f"{branch!r} 不在允许的白名单 {sorted(ALLOWED)} 中。",
            file=sys.stderr,
        )
        return 1

    if branch not in WRITABLE:
        print(
            "[tty-branch-guard] 当前是 PR 目标分支 "
            f"{branch!r}；请只在 tty的雷霆测试分支 写入代码。",
            file=sys.stderr,
        )
        return 1

    print(f"[tty-branch-guard] OK：{branch}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
