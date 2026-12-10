/**
 * Minimal structural checks for SVG strings, shared by the pictogram tests.
 * Not a test file itself; vitest only collects *.test.ts.
 */

/** Tag-stack checker: throws when open/close tags do not balance. */
export function assertBalanced(svg: string): void {
  const tag = /<(\/?)([A-Za-z][A-Za-z0-9-]*)((?:"[^"]*"|'[^']*'|[^"'>])*?)(\/?)>/g;
  const stack: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = tag.exec(svg)) !== null) {
    const closing = m[1] === '/';
    const name = m[2] ?? '';
    const selfClosing = m[4] === '/';
    if (closing) {
      const top = stack.pop();
      if (top !== name) throw new Error(`unbalanced markup: </${name}> closed <${top ?? 'nothing'}>`);
    } else if (!selfClosing) {
      stack.push(name);
    }
  }
  if (stack.length > 0) throw new Error(`unclosed tags: ${stack.join(', ')}`);
}

/** Every fill="…" / stroke="…" attribute value in the markup. */
export function paintValues(svg: string): string[] {
  const out: string[] = [];
  const re = /[ <](fill|stroke)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(svg)) !== null) out.push(m[2] ?? '');
  return out;
}
