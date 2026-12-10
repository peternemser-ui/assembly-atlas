import { describe, expect, it } from 'vitest';
import { detectFormat } from '@atlas/ingest';

const enc = new TextEncoder();

describe('detectFormat — content sniffing matrix', () => {
  const cases: Array<[string | Uint8Array, ReturnType<typeof detectFormat>]> = [
    // pdf: magic bytes, string or binary
    ['%PDF-1.7\n…', 'pdf'],
    [enc.encode('%PDF-1.4\n1 0 obj'), 'pdf'],
    // json: leading { or [
    ['{"schemaVersion":1}', 'json'],
    ['  [1, 2, 3]', 'json'],
    [enc.encode('{"id":"x"}'), 'json'],
    // html: < opening a tag, doctype, comment, or closing tag
    ['<!DOCTYPE html><html></html>', 'html'],
    ['<html lang="en"><body></body></html>', 'html'],
    ['<div>steps</div>', 'html'],
    ['<?xml version="1.0"?><page/>', 'html'],
    // yaml: document marker or bare key: first line
    ['---\nid: x\n', 'yaml'],
    ['schemaVersion: 1\nid: x\n', 'yaml'],
    ['id:\n  nested: true\n', 'yaml'],
    // markdown: the convention, plus plain prose fallback
    ['# Survey Drone Sensor Boom\n\n## Steps\n1. Go.\n', 'markdown'],
    ['Step one: attach the legs.\n', 'markdown'], // "Step one" has a space before ":" → not a yaml key
    ['just some prose\nacross lines\n', 'markdown'],
    ['- 4x Side panel (P1)\n', 'markdown'],
  ];

  for (const [source, expected] of cases) {
    const label = typeof source === 'string' ? JSON.stringify(source.slice(0, 30)) : '<bytes>';
    it(`${label} → ${expected}`, () => {
      expect(detectFormat(source)).toBe(expected);
    });
  }
});

describe('detectFormat — filename extensions', () => {
  it('uses a recognized extension when content is ambiguous', () => {
    expect(detectFormat('anything at all', 'notes.md')).toBe('markdown');
    expect(detectFormat('anything at all', 'doc.yml')).toBe('yaml');
    expect(detectFormat('anything at all', 'doc.yaml')).toBe('yaml');
    expect(detectFormat('anything at all', 'doc.json')).toBe('json');
    expect(detectFormat('anything at all', 'page.htm')).toBe('html');
    expect(detectFormat('anything at all', 'page.HTML')).toBe('html');
    expect(detectFormat('anything at all', 'list.txt')).toBe('markdown');
  });

  it('lets PDF magic bytes win over a wrong extension', () => {
    expect(detectFormat(enc.encode('%PDF-1.4\n'), 'manual.txt')).toBe('pdf');
  });

  it('ignores unknown extensions and falls back to content', () => {
    expect(detectFormat('{"a":1}', 'export.backup')).toBe('json');
    expect(detectFormat('# Title', 'export.backup')).toBe('markdown');
  });
});
