// JSONL object filter (Node 22, standard library only).
// Usage: node main.ts <file.jsonl>
// Keeps, byte for byte plus a trailing \n, each line that parses per
// RFC 8259 as a single JSON value whose top level is an object.
// Everything else (arrays, scalars, malformed JSON, blank lines,
// invalid UTF-8, a leading BOM) is dropped. Exit code 0.
import { readFileSync, writeSync } from 'fs';

const data = readFileSync(process.argv[2]);
// ignoreBOM keeps a BOM as U+FEFF so JSON.parse rejects the line.
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const NL = Buffer.from('\n');
const out: Buffer[] = [];

// Iterative RFC 8259 validator for a top-level object. Only used as a
// fallback if JSON.parse ever hits a stack limit on deep nesting.
function validObject(s: string): boolean {
  const n = s.length;
  let i = 0;
  const ws = () => { while (i < n && (s[i] === ' ' || s[i] === '\t' || s[i] === '\r' || s[i] === '\n')) i++; };
  const str = (): boolean => {
    if (s[i] !== '"') return false;
    i++;
    while (i < n) {
      const c = s[i++];
      if (c === '"') return true;
      if (c === '\\') {
        const e = s[i++];
        if (e === 'u') {
          for (let k = 0; k < 4; k++) if (!/[0-9a-fA-F]/.test(s[i++] ?? '')) return false;
        } else if (!'"\\/bfnrt'.includes(e ?? '')) return false;
      } else if (c < ' ') return false;
    }
    return false;
  };
  const num = (): boolean => {
    if (s[i] === '-') i++;
    if (s[i] === '0') i++;
    else if (s[i] >= '1' && s[i] <= '9') { while (s[i] >= '0' && s[i] <= '9') i++; }
    else return false;
    if (s[i] === '.') {
      i++;
      if (!(s[i] >= '0' && s[i] <= '9')) return false;
      while (s[i] >= '0' && s[i] <= '9') i++;
    }
    if (s[i] === 'e' || s[i] === 'E') {
      i++;
      if (s[i] === '+' || s[i] === '-') i++;
      if (!(s[i] >= '0' && s[i] <= '9')) return false;
      while (s[i] >= '0' && s[i] <= '9') i++;
    }
    return true;
  };
  ws();
  if (s[i] !== '{') return false;
  const stack: string[] = ['o'];
  i++;
  // state: K = key or } (just after {), k = key (after ,), : = colon,
  // V = value, v = value or ] (just after [), A = after a value
  let state = 'K';
  while (stack.length) {
    ws();
    const c = s[i];
    if (state === 'K' || state === 'k') {
      if (c === '}' && state === 'K') { stack.pop(); i++; state = 'A'; }
      else if (str()) state = ':';
      else return false;
    } else if (state === ':') {
      if (c !== ':') return false;
      i++; state = 'V';
    } else if (state === 'V' || state === 'v') {
      if (c === ']' && state === 'v') { stack.pop(); i++; state = 'A'; }
      else if (c === '{') { stack.push('o'); i++; state = 'K'; }
      else if (c === '[') { stack.push('a'); i++; state = 'v'; }
      else if (c === '"') { if (!str()) return false; state = 'A'; }
      else if (c === 't') { if (!s.startsWith('true', i)) return false; i += 4; state = 'A'; }
      else if (c === 'f') { if (!s.startsWith('false', i)) return false; i += 5; state = 'A'; }
      else if (c === 'n') { if (!s.startsWith('null', i)) return false; i += 4; state = 'A'; }
      else if (num()) state = 'A';
      else return false;
    } else { // A
      const top = stack[stack.length - 1];
      if (c === ',') { i++; state = top === 'o' ? 'k' : 'V'; }
      else if ((c === '}' && top === 'o') || (c === ']' && top === 'a')) { stack.pop(); i++; }
      else return false;
    }
  }
  ws();
  return i === n;
}

let start = 0;
for (let i = 0; i <= data.length; i++) {
  if (i !== data.length && data[i] !== 10) continue;
  const line = data.subarray(start, i);
  start = i + 1;
  // Gate: first non-whitespace byte must be '{' (JSON ws: space, tab, CR;
  // LF is the line separator). Anything else cannot be an object.
  let j = 0;
  while (j < line.length && (line[j] === 32 || line[j] === 9 || line[j] === 13)) j++;
  if (line[j] !== 123) continue;
  let text: string;
  try {
    text = decoder.decode(line); // strict UTF-8; BOM/invalid bytes drop
  } catch {
    continue;
  }
  let keep = false;
  try {
    const v = JSON.parse(text);
    keep = v !== null && typeof v === 'object' && !Array.isArray(v);
  } catch (e) {
    if (e instanceof RangeError) keep = validObject(text);
  }
  if (keep) out.push(line, NL);
}
const buf = Buffer.concat(out);
let off = 0;
while (off < buf.length) off += writeSync(1, buf, off, buf.length - off);
