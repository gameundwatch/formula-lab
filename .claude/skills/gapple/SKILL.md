---
name: gapple
description: Read and maintain docs/gapple/features.yaml, the one file that holds a project's features, bugs and technical debt, both shipped and not yet shipped. Use whenever the user wants to add, record, postpone, look up, prioritise or close a feature, a bug or a debt item, asks what is left to do or which version something shipped in, mentions an old issue number, or prepares a release; also when you find a bug or put work off while doing something else. Triggers include "gapple", "機能を追加したい", "バグを記録して", "後回しにする", "未実装は何", "次に何をやる", "この機能はどの版で入った", "リリースの準備" and /gapple.
---

# gapple

One file holds everything the project wants to change or has changed. There is no
plan per version and no second list, because the same item in two places drifts
apart.

| In scope | Example |
| --- | --- |
| Features, bugs and technical debt, shipped or not | "Record this bug", "What is left to do?" |
| Why an item waits, and options already rejected | "Put it off", "Why did we not do this?" |
| The version an item shipped in | "When did this get in?" |
| Old issue numbers that other files still use | "What was ISSUE-009?" |

Out of scope: the release itself, and decisions that belong to no item.

## The file

`docs/gapple/features.yaml`, counted from the root of the repository. The data belongs to
the project, not to this skill. If it is absent, create the directory and the file,
with a comment that points here, followed by the first item.

`docs/gapple/index.html` is reserved for a page generated from the YAML. Nothing
generates it yet. The YAML stays the only source: never write items into the HTML
or read them from it.

It is a YAML list. One item:

```yaml
- id: keep-filter-after-reload
  type: bug
  title: The search filter is lost on reload
  version: null
  priority: low
  problem: |
    Reloading the page clears the filter, so the same conditions have to be
    entered again.
  goal:
    - The filter is the same before and after a reload
  notes: |
    Keep it in the URL rather than in local storage, so that a link carries it too.
  links:
    - https://github.com/owner/repo/pull/41
  aliases: [ISSUE-009]
```

| Key | Required | Content |
| --- | --- | --- |
| `id` | yes | English kebab-case, verb first. Never changes once given: other files point at it |
| `type` | yes | `feature`, `bug` or `debt` |
| `title` | yes | A short name |
| `version` | yes | The version it shipped in, e.g. `v1.2.0`. `null` = not shipped |
| `priority` | while `version` is `null` | `high`, `medium` or `low`. Removed when it ships |
| `breaking` | no | `true` if it breaks backward compatibility. Otherwise leave the key out |
| `problem` | yes | What is missing or what goes wrong |
| `goal` | yes | A list. What must be true for it to count as shipped |
| `notes` | no | Cause, constraints, options rejected and why, why it waits |
| `links` | no | A list of URLs or paths from the root: decisions, pull requests, documents |
| `aliases` | no | A list of old numbers or names that other files still use |

| `type` | Holds when |
| --- | --- |
| `feature` | Something that could not be done becomes possible |
| `bug` | Something that should work does not |
| `debt` | It works, but safety or upkeep is weak |

Items are ordered by version, and those not shipped come last.

## Write as if it has not shipped

Write `problem`, `goal` and `notes` from the moment before the change, for shipped
items too. "A file over 10 MB cannot be uploaded", not "the limit was removed".
The text then stays true to why the work was done, and shipping an item never means
rewriting it.

Write in the language of the project's existing documents.

## The script

`scripts/gapple.py` in this skill's directory reads the file and never writes it.
Edit the YAML by hand, so that its comments survive. It needs Python 3 and PyYAML.

| Command | Result |
| --- | --- |
| `gapple.py list [--open] [--type T] [--priority P] [--version V]` | One line per item, the most urgent open item first |
| `gapple.py find <word>` | Full text of the items whose id, alias or text match |
| `gapple.py check` | Every broken rule of this page, with exit code 1 |

Run `check` after every edit. Some YAML mistakes are silent: ` #` in an unquoted
value starts a comment and cuts the rest away, and a repeated key drops the first.

## Adding

1. `find` first. If the item exists, extend it instead of adding a second one.
2. Put it among the open items with `version: null` and a `priority`. If the user
   gave no priority, choose one and say so.
3. Do not write a planned version. The version is known when the work ships, and a
   plan written here has to be moved each time it slips.

Put an item off by leaving it open with the reason in `notes`. Do not delete it:
the reason is what stops the same discussion from starting again.

A decision that belongs to no item goes where the project records decisions.

## Shipping

Before the release, for each item it contains:

1. Compare the result with `goal`. If a part is not met, split that part into a new
   open item and say so.
2. Set `version` to the version being released, remove `priority`, and add `breaking:
   true` if it applies.
3. Move the item after the last one of that version, before the open items.

Leave the text as it is, apart from facts in `notes` that turned out wrong.

## Referring to an item

From code and other documents, use the `id`. Versions and section numbers move; the
id does not. When an item absorbs an older numbered list, keep the number in
`aliases`, so that a reference nobody updated still leads here.

## /gapple

| Invocation | Action |
| --- | --- |
| `/gapple` | Show the open items as a table |
| `/gapple <word>` | Show the matching items |
| An instruction to add, change or ship | Do it, run `check`, and report the ids touched |
