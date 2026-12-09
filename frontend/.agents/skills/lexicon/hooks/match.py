#!/usr/bin/env python3
"""UserPromptSubmit hook: name the registered words found in the prompt.

Matches the prompt against `term` and `aliases` of the terms.csv that belongs to
this install, and prompts the lexicon skill. It does not read definitions.
It also passes the conversation log path, which becomes `source` on a write.

Install at <X>/.claude/skills/lexicon/ -> reads <X>/.claude/lexicon/terms.csv.
The path is taken as invoked (symlinks are not resolved).
"""
import csv
import json
import os
import re
import sys
from pathlib import Path

SKILL_DIR = Path(os.path.abspath(__file__)).parent.parent
CSV_PATH = SKILL_DIR.parent.parent / "lexicon" / "terms.csv"


def contains(prompt: str, word: str) -> bool:
    if word.isascii():
        return re.search(r"(?<![A-Za-z0-9_])" + re.escape(word) + r"(?![A-Za-z0-9_])",
                         prompt, re.IGNORECASE) is not None
    return word in prompt


def main() -> int:
    try:
        data = json.load(sys.stdin)
        prompt = data.get("prompt", "")
        transcript = data.get("transcript_path", "")
    except (json.JSONDecodeError, AttributeError):
        return 0

    hits = []
    if prompt and CSV_PATH.exists():
        with CSV_PATH.open(newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                words = [row.get("term", "")] + (row.get("aliases") or "").split(";")
                if any(w.strip() and contains(prompt, w.strip()) for w in words):
                    hits.append(f'{row["term"]} ({row.get("domain", "")})')

    lines = []
    if hits:
        lines.append(f"[lexicon] {CSV_PATH} に登録済みの語が発言に含まれる: "
                     + ", ".join(hits)
                     + "。lexicon スキルで該当行を読んでから応答する。")
    if transcript:
        lines.append(f"[lexicon] {CSV_PATH} に会話から語を書き込むときの source: "
                     + transcript)
    if not lines:
        return 0

    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "UserPromptSubmit",
        "additionalContext": "\n".join(lines),
    }}, ensure_ascii=False))
    return 0

if __name__ == "__main__":
    sys.exit(main())
