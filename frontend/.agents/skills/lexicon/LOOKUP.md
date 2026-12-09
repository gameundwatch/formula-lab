# LOOKUP

How [SKILL.md](SKILL.md) looks a word up. This file is the replacement unit: to
change how words are looked up, rewrite this file only.

Current method: WebSearch (provisional).

## Looking up an unknown word

1. Search `<word> <domain>`.
2. Take the meaning the domain uses.
3. Answer with it. The URL backing it becomes `source` if the word is registered.

## Measuring `sources`

1. Search `<term> <domain>`, and each alias if needed.
2. Count the independent sources (distinct sites or authors) that use the word in
   the meaning given by `definition`.
3. Write the count to `sources`. Nothing found is `0`.
