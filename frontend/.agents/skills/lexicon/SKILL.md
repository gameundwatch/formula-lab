---
name: lexicon
description: Read and maintain the vocabulary in terms.csv, scoped by where this skill is installed (~/.claude for all projects, <repo>/.claude for one repo). Use when the lexicon hook names a registered word in the prompt, when a word's meaning gets agreed in conversation, when the user and you turn out to mean different things by a word, when a domain-specific term you do not know comes up, or when the user runs /lexicon to list, edit or delete entries.
---

# lexicon

A vocabulary shared by the user and the AI. One row is one meaning of one word in
one domain.

## The database

The install location decides the scope. The CSV is not part of the skill.

| Skill installed at | Database | Scope |
| --- | --- | --- |
| `~/.claude/skills/lexicon/` | `~/.claude/lexicon/terms.csv` | Every project (root) |
| `<repo>/.claude/skills/lexicon/` | `<repo>/.claude/lexicon/terms.csv` | That repo only |

The hook message names the absolute path of the CSV it matched. If the CSV is
absent, create it with the header line.

| Column | Content |
| --- | --- |
| `term` | The word |
| `domain` | The field of knowledge or work in which the meaning holds. Never a project or repo name |
| `definition` | One sentence |
| `aliases` | Other spellings or translations, `;`-separated |
| `source` | Where the meaning comes from: the conversation log path the hook gives, or a URL, or a file path |
| `sources` | Count of independent sources using the word in this meaning in this domain. `0` = coined |
| `created` | `YYYY-MM-DD` |
| `updated` | `YYYY-MM-DD` |

The key is `(term, domain)`. Read and write with a CSV parser (Python `csv`), never
by hand-splitting on commas.

## Reading

When the hook names words, read their rows before answering. Pick the row whose
`domain` matches the current conversation. If none matches, say which meaning you
assumed.

## What to register

Technical terms, and expressions whose meaning is fixed only inside a domain
(in `開発`, `push` means `git push`). Register one when its meaning is agreed or
adopted in conversation, including when a mismatch of meaning is found.

Not every noun. A word used in its ordinary sense is not in scope.

`domain` names a field, not a project. Which project a row applies to is set by
which CSV holds it, never by a column. When one word means different things in
different fields of the same repo, give each meaning its own row and field.

## Which CSV to write

| Installed | Meaning holds | Write to |
| --- | --- | --- |
| Root only | — | Root CSV |
| Repo only | — | Repo CSV. Never write outside the repo |
| Both | Only in this repo | Repo CSV |
| Both | Across projects | Root CSV |

Unclear whether it holds across projects: ask the user.

## Writing

Write without asking. After writing, report it in one line.

| State | Action |
| --- | --- |
| `(term, domain)` absent | Add a row. `created` = `updated` = today |
| `(term, domain)` present | Rewrite the row. Set `updated`. Keep `created` |
| The word is another spelling of an existing row | Add it to that row's `aliases` |

Measure `sources` with [LOOKUP.md](LOOKUP.md) when a row is created and when its
`definition` changes.

**Never delete a row** outside an explicit `/lexicon` instruction.

Write `definition` in the language of the conversation.

## Words you do not know

Follow [LOOKUP.md](LOOKUP.md). Register the result only once the conversation
adopts it.

## /lexicon

| Invocation | Action |
| --- | --- |
| `/lexicon` | Show all rows as a table |
| `/lexicon <word or domain>` | Show the rows whose `term`, `aliases` or `domain` match |
| An edit or delete instruction | Apply it. Deletion happens only here |
