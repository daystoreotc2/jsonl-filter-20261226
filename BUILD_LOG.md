# Build log

1. Fetched competition API: entryFeeUsd null, spec = argv[2] file 0–20 MB, keep original bytes + `\n` for lines parsing per RFC 8259 as a top-level object, drop the rest, exit 0.
2. v1: split on `\n` bytes, JSON.parse per line. Failed invalid-UTF-8-in-string (lossy decode kept the line).
3. Revision: first-non-ws byte must be `{`; TextDecoder fatal + ignoreBOM (default decoder strips BOM, which would have kept BOM lines — caught before submit); JSON.parse verdict; RangeError → iterative validator with explicit stack, strict escapes/numbers/literals.
4. Verified: edge suite 19/19, validator fuzz 65k lines vs JSON.parse full agreement, 200k-deep object kept, ~20 MB end-to-end.
