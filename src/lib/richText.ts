/** Découpe un texte en segments **gras** / *italique* (imbrication possible). */
export function richSegments(text: string): { t: string; b: boolean; i: boolean; s?: boolean }[] {
  const out: { t: string; b: boolean; i: boolean; s?: boolean }[] = [];
  let b = false;
  let i = false;
  let st = false;
  let buf = '';
  const flush = () => {
    if (buf) out.push(st ? { t: buf, b, i, s: true } : { t: buf, b, i });
    buf = '';
  };
  for (let k = 0; k < text.length; ) {
    if (text.startsWith('~~', k)) {
      flush();
      st = !st;
      k += 2;
    } else if (text.startsWith('***', k)) {
      flush();
      b = !b;
      i = !i;
      k += 3;
    } else if (text.startsWith('**', k)) {
      flush();
      b = !b;
      k += 2;
    } else if (text[k] === '*') {
      flush();
      i = !i;
      k += 1;
    } else buf += text[k++];
  }
  flush();
  return out;
}
