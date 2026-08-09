#!/usr/bin/env python3
"""Local session-state helper for the Adaptive Focus Locker BigBang pack."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
STATE_PATH = ROOT / "06_Tasks" / "SESSION_STATE.json"
VALID_STATUSES = {"pending", "in_progress", "completed", "blocked"}


def load_state() -> dict[str, Any]:
    try:
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise SystemExit(f"State file not found: {STATE_PATH}") from exc
    except json.JSONDecodeError as exc:
        raise SystemExit(f"Invalid JSON in {STATE_PATH}: {exc}") from exc


def save_state(state: dict[str, Any]) -> None:
    state["updated_at"] = datetime.now(timezone.utc).isoformat()
    STATE_PATH.write_text(json.dumps(state, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def validate(state: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    sessions = state.get("sessions", {})
    gates = state.get("gates", {})
    for sid, item in sessions.items():
        if item.get("status") not in VALID_STATUSES:
            errors.append(f"{sid}: invalid status {item.get('status')!r}")
        prompt = ROOT / item.get("prompt", "")
        if not prompt.is_file():
            errors.append(f"{sid}: prompt file missing: {prompt}")
        for dep in item.get("depends_on", []):
            if dep not in sessions:
                errors.append(f"{sid}: unknown dependency {dep}")
        for gate in item.get("requires_gates", []):
            if gate not in gates:
                errors.append(f"{sid}: unknown gate {gate}")
    return errors


def blockers_for(state: dict[str, Any], sid: str) -> list[str]:
    item = state["sessions"][sid]
    blockers: list[str] = []
    for dep in item.get("depends_on", []):
        if state["sessions"][dep]["status"] != "completed":
            blockers.append(f"dependency {dep} is {state['sessions'][dep]['status']}")
    for gate in item.get("requires_gates", []):
        if not bool(state["gates"][gate].get("value")):
            blockers.append(f"gate {gate} is false")
    return blockers


def next_eligible(state: dict[str, Any], through: str | None = None, track: str | None = None) -> tuple[str | None, list[str]]:
    limit = int(through[1:]) if through else 999
    pending_blockers: list[str] = []
    for sid in sorted(state["sessions"]):
        if int(sid[1:]) > limit:
            continue
        item = state["sessions"][sid]
        if track and item.get("track") != track:
            continue
        if item["status"] == "in_progress":
            return sid, []
        if item["status"] != "pending":
            continue
        blockers = blockers_for(state, sid)
        if not blockers:
            return sid, []
        pending_blockers.append(f"{sid}: " + "; ".join(blockers))
    return None, pending_blockers


def command_validate(_: argparse.Namespace) -> int:
    state = load_state()
    errors = validate(state)
    if errors:
        print("INVALID")
        for error in errors:
            print(f"- {error}")
        return 1
    print("VALID")
    print(f"State: {STATE_PATH.relative_to(ROOT)}")
    print(f"Sessions: {len(state['sessions'])}")
    return 0


def command_status(_: argparse.Namespace) -> int:
    state = load_state()
    errors = validate(state)
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1
    print("SESSION  STATUS       TITLE")
    print("-------  -----------  -----")
    for sid in sorted(state["sessions"]):
        item = state["sessions"][sid]
        print(f"{sid:<7}  {item['status']:<11}  {item['title']}")
    sid, blockers = next_eligible(state)
    print()
    if sid:
        item = state["sessions"][sid]
        print(f"Next eligible: {sid} - {item['title']}")
        print(f"Prompt: {item['prompt']}")
    else:
        print("No eligible pending session.")
        for blocker in blockers:
            print(f"- {blocker}")
    print("\nGates:")
    for name, gate in state["gates"].items():
        print(f"- {name}: {bool(gate.get('value'))}")
    return 0


def command_next(args: argparse.Namespace) -> int:
    state = load_state()
    errors = validate(state)
    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1
    sid, blockers = next_eligible(state, through=args.through, track=args.track)
    if sid is None:
        if args.json:
            print(json.dumps({"eligible": False, "blockers": blockers}, indent=2))
        else:
            print("No eligible pending session.")
            for blocker in blockers:
                print(f"- {blocker}")
        return 2
    item = state["sessions"][sid]
    prompt_path = ROOT / item["prompt"]
    if args.path_only:
        print(prompt_path)
    elif args.json:
        print(json.dumps({
            "eligible": True,
            "session": sid,
            "title": item["title"],
            "status": item["status"],
            "prompt": str(prompt_path),
            "relative_prompt": item["prompt"],
        }, indent=2))
    else:
        print(f"{sid} - {item['title']}")
        print(item["prompt"])
    return 0


def command_compose(args: argparse.Namespace) -> int:
    state = load_state()
    sid, blockers = next_eligible(state, through=args.through, track=args.track)
    if sid is None:
        print("No eligible session can run. Inspect these blockers:")
        for blocker in blockers:
            print(f"- {blocker}")
        return 2
    item = state["sessions"][sid]
    prompt_path = ROOT / item["prompt"]
    report_path = ROOT / "06_Tasks" / "Session_Reports" / f"{sid}_REPORT.md"
    content = f"""Run exactly one BigBang session: {sid} - {item['title']}.

Repository root: {ROOT}
Authoritative session prompt: {prompt_path}
Human checklist: {ROOT / '06_Tasks' / 'TASKS.md'}
Machine-readable state: {STATE_PATH}
Required report: {report_path}

First read the repository-level agent instructions, then read the authoritative session prompt from disk. Do not ask the user to paste that prompt. Implement only this session. Run its required tests, record exact results, update TASKS.md and SESSION_STATE.json, and stop after this session. Do not mark the session completed unless every acceptance output is evidenced. Never fabricate hardware evidence or set a hardware gate true without a real measurement/test record.
"""
    if args.include_prompt:
        content += "\n--- AUTHORITATIVE SESSION PROMPT ---\n" + prompt_path.read_text(encoding="utf-8")
    if args.output:
        output = Path(args.output)
        if not output.is_absolute():
            output = ROOT / output
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(content, encoding="utf-8")
        print(output)
    else:
        print(content)
    return 0


def require_session(state: dict[str, Any], sid: str) -> dict[str, Any]:
    sid = sid.upper()
    if sid not in state["sessions"]:
        raise SystemExit(f"Unknown session: {sid}")
    return state["sessions"][sid]


def command_mark(args: argparse.Namespace) -> int:
    state = load_state()
    sid = args.session.upper()
    item = require_session(state, sid)
    new_status = args.status
    if new_status == "in_progress":
        blockers = blockers_for(state, sid)
        if blockers and not args.force:
            raise SystemExit("Cannot start session:\n- " + "\n- ".join(blockers))
        item["started_at"] = datetime.now(timezone.utc).isoformat()
    if new_status == "completed":
        item["completed_at"] = datetime.now(timezone.utc).isoformat()
    if new_status == "blocked":
        if not args.reason:
            raise SystemExit("--reason is required when marking blocked")
        item["blocked_reason"] = args.reason
    elif "blocked_reason" in item:
        item.pop("blocked_reason")
    item["status"] = new_status
    if args.evidence:
        item["evidence"] = args.evidence
    save_state(state)
    print(f"{sid}: {new_status}")
    return 0


def command_gate(args: argparse.Namespace) -> int:
    state = load_state()
    if args.name not in state["gates"]:
        raise SystemExit(f"Unknown gate: {args.name}")
    value = args.value.lower() in {"1", "true", "yes", "pass", "passed"}
    if value and not args.evidence:
        raise SystemExit("A true/PASS gate requires --evidence")
    state["gates"][args.name]["value"] = value
    state["gates"][args.name]["evidence"] = args.evidence
    save_state(state)
    print(f"{args.name}: {value}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)

    p = sub.add_parser("validate")
    p.set_defaults(func=command_validate)

    p = sub.add_parser("status")
    p.set_defaults(func=command_status)

    p = sub.add_parser("next")
    p.add_argument("--through", choices=[f"S{i:02d}" for i in range(1, 21)])
    p.add_argument("--track", choices=["software", "wifi", "hardware", "integration"])
    p.add_argument("--path-only", action="store_true")
    p.add_argument("--json", action="store_true")
    p.set_defaults(func=command_next)

    p = sub.add_parser("compose")
    p.add_argument("--through", choices=[f"S{i:02d}" for i in range(1, 21)])
    p.add_argument("--track", choices=["software", "wifi", "hardware", "integration"])
    p.add_argument("--include-prompt", action="store_true")
    p.add_argument("--output")
    p.set_defaults(func=command_compose)

    p = sub.add_parser("mark")
    p.add_argument("session")
    p.add_argument("status", choices=sorted(VALID_STATUSES))
    p.add_argument("--reason")
    p.add_argument("--evidence")
    p.add_argument("--force", action="store_true")
    p.set_defaults(func=command_mark)

    p = sub.add_parser("set-gate")
    p.add_argument("name")
    p.add_argument("value")
    p.add_argument("--evidence")
    p.set_defaults(func=command_gate)

    return parser


def main() -> int:
    args = build_parser().parse_args()
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
