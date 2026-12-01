import { test, expect } from 'bun:test';
import { classify } from './classifier';
import { parseCSV } from '../../web/lib/csv';
test('unknown text abstains',()=>{expect(classify('','zzqqxx zzqqxx').label).toBe('incertain');});
test('scores are finite with bounded evidence',()=>{const r=classify('Free cash prize','Claim your free money now buy now limited time offer credit card required');expect(r.score).toBeGreaterThanOrEqual(0);expect(r.score).toBeLessThanOrEqual(1);expect(r.terms.length).toBeLessThanOrEqual(8);});
test('CSV handles quoted commas and newlines',()=>{expect(parseCSV('subject,body\n"Hello, team","A message with\na second line"')[0]).toEqual({subject:'Hello, team',body:'A message with\na second line'});});
test('CSV rejects incorrect headers and unterminated quotes',()=>{expect(()=>parseCSV('text\nhello')).toThrow();expect(()=>parseCSV('body\n"hello')).toThrow();});