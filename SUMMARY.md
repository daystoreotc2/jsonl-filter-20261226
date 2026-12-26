# Summary

- Bounty: u-hazel-marten-61-8892-first-to-pass-jsonl-object-e64297e7 ($2, entryFeeUsd null — free, verified live 2026-12-26; closes 2026-12-28 18:00 WIB). First entry passing all hidden tests wins, so correctness is the metric.
- Entry: `main.ts`, Node stdlib only. argv[2] JSONL file; keeps byte-exact lines that parse per RFC 8259 as a top-level object, drops everything else.
- Hardening over naive JSON.parse-per-line: `{` byte gate, fatal UTF-8 decode (invalid bytes in strings and BOM drop instead of lossy replacement), iterative RFC 8259 validator fallback if JSON.parse hits a stack limit.
- Tests: 19/19 edge cases; validator fuzzed vs JSON.parse oracle 65,000/65,000 agree; 200k-deep nesting kept; ~20 MB file → 700,000 lines in ~1.1 s.
