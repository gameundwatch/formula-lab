#!/usr/bin/env python3
"""Read docs/gapple/features.yaml: list, find, check. Never writes. Rules: ../SKILL.md"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.exit("PyYAML is missing. Install it with: python3 -m pip install pyyaml")

TYPES = ("feature", "bug", "debt")
PRIORITIES = ("high", "medium", "low")
REQUIRED = ("id", "type", "title", "version", "problem", "goal")
OPTIONAL = ("priority", "breaking", "notes", "links", "aliases")
TEXTS = ("title", "problem", "notes")
LISTS = ("goal", "links", "aliases")
ID = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
VERSION = re.compile(r"v?(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?")


class Loader(yaml.SafeLoader):
    """SafeLoader that refuses a repeated key instead of keeping the last one."""


def mapping(loader, node):
    seen = set()
    for key, _ in node.value:
        if key.value in seen:
            raise yaml.constructor.ConstructorError(
                None, None, f"repeated key '{key.value}'", key.start_mark
            )
        seen.add(key.value)
    return yaml.SafeLoader.construct_mapping(loader, node, deep=True)


Loader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, mapping)


def repo_root():
    found = subprocess.run(
        ["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True
    )
    return Path(found.stdout.strip()) if found.returncode == 0 else Path.cwd()


def version_key(version):
    """Sort key. A pre-release comes before its release; open items come last."""
    if version is None:
        return (1,)
    major, minor, patch, pre = VERSION.fullmatch(version).groups()
    return (0, int(major), int(minor), int(patch), pre is None, pre or "")


def cut_by_comment(text):
    """Line numbers where an unquoted value is cut short by ' #'."""
    lines, tokens = text.split("\n"), yaml.scan(text, Loader=yaml.SafeLoader)
    return sorted(
        token.end_mark.line + 1
        for token in tokens
        if isinstance(token, yaml.ScalarToken)
        and token.plain
        and re.match(r"\s+#", lines[token.end_mark.line][token.end_mark.column :])
    )


def check(items, text, root):
    errors = [
        f"line {n}: ' #' starts a comment and cuts the value; quote it"
        for n in cut_by_comment(text)
    ]
    ids, last = set(), None
    for number, item in enumerate(items, 1):
        if not isinstance(item, dict):
            errors.append(f"item {number}: not a mapping")
            continue
        name = item.get("id") or f"item {number}"

        def err(message):
            errors.append(f"{name}: {message}")

        for key in REQUIRED:
            if key not in item:
                err(f"'{key}' is missing")
        for key in item:
            if key not in REQUIRED + OPTIONAL:
                err(f"unknown key '{key}'")
        if "id" in item and not (
            isinstance(item["id"], str) and ID.fullmatch(item["id"])
        ):
            err("id is not kebab-case")
        if name in ids:
            err("id is used twice")
        ids.add(name)
        if "type" in item and item["type"] not in TYPES:
            err(f"type is not one of {', '.join(TYPES)}")
        if "breaking" in item and item["breaking"] is not True:
            err("breaking is either true or left out")
        for key in TEXTS:
            if key in item and not (isinstance(item[key], str) and item[key].strip()):
                err(f"'{key}' is not text")
        for key in LISTS:
            if key not in item:
                continue
            value = item[key]
            if not (
                isinstance(value, list)
                and value
                and all(isinstance(v, str) and v.strip() for v in value)
            ):
                err(f"'{key}' is not a list of text (quote a value that contains ': ')")
            elif key == "links":
                for link in value:
                    path = link.split("#")[0]
                    if "://" not in link and not (root / path).exists():
                        err(f"link does not exist: {link}")

        version = item.get("version")
        if version is None:
            if "version" in item and item.get("priority") not in PRIORITIES:
                err(f"an open item needs a priority: {', '.join(PRIORITIES)}")
        elif not (isinstance(version, str) and VERSION.fullmatch(version)):
            err(f"version is not X.Y.Z: {version}")
            continue
        elif "priority" in item:
            err("a shipped item has no priority")
        key = version_key(version)
        if last is not None and key < last:
            err("out of order: sort by version, open items last")
        last = key
    return errors


def line(item):
    state = item["version"] or f"open/{item.get('priority', '?')}"
    mark = "  (breaking)" if item.get("breaking") else ""
    return f"{state:<12} {item['type']:<8} {item['id']:<32} {item['title']}{mark}"


def matches(item, word):
    word = word.lower()
    if any(word == str(a).lower() for a in [item["id"], *item.get("aliases", [])]):
        return 2
    return 1 if word in yaml.safe_dump(item, allow_unicode=True, width=10**6).lower() else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--file", type=Path, help="default: docs/gapple/features.yaml")
    commands = parser.add_subparsers(dest="command", required=True)
    lister = commands.add_parser("list")
    lister.add_argument("--open", action="store_true")
    lister.add_argument("--type", choices=TYPES)
    lister.add_argument("--priority", choices=PRIORITIES)
    lister.add_argument("--version")
    finder = commands.add_parser("find")
    finder.add_argument("word")
    commands.add_parser("check")
    args = parser.parse_args()

    root = repo_root()
    path = args.file or root / "docs" / "gapple" / "features.yaml"
    if not path.exists():
        sys.exit(f"{path} does not exist")
    text = path.read_text(encoding="utf-8")
    try:
        items = yaml.load(text, Loader=Loader) or []
    except yaml.YAMLError as error:
        sys.exit(f"{path} is not valid YAML\n{error}")
    if not isinstance(items, list):
        sys.exit(f"{path} is not a list of items")

    errors = check(items, text, root)
    if args.command == "check":
        print("\n".join(errors) if errors else f"ok: {len(items)} items")
        sys.exit(1 if errors else 0)
    if errors:
        sys.exit("The file breaks the rules. Run 'check' and fix it first:\n" + "\n".join(errors))

    if args.command == "list":
        shown = [
            i
            for i in items
            if (not args.open or i["version"] is None)
            and (not args.type or i["type"] == args.type)
            and (not args.priority or i.get("priority") == args.priority)
            and (not args.version or i["version"] == args.version)
        ]
        shown.sort(
            key=lambda i: (0, PRIORITIES.index(i["priority"]))
            if i["version"] is None
            else (1, 0)
        )
        print("\n".join(map(line, shown)) or "no items")
    else:
        # An exact id or alias wins over a word that only appears in the text
        ranks = [(matches(i, args.word), i) for i in items]
        best = max((rank for rank, _ in ranks), default=0)
        shown = [i for rank, i in ranks if rank == best and best > 0]
        for item in shown:
            print(yaml.safe_dump([item], allow_unicode=True, sort_keys=False, width=10**6))
        if not shown:
            sys.exit("no match")


if __name__ == "__main__":
    main()
