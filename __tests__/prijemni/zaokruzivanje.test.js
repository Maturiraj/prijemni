import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { naDesetinku } from '@/lib/prijemni/broj';

it('zbroj na granici desetinke ne gubi je zbog ostataka računanja', () => {
  expect(naDesetinku(586.3499999999999)).toBe(586.3);
  expect(naDesetinku(586.3999999999999)).toBe(586.4);
  let x = 7;
  const slucajno = (n) => (x = (x * 48271) % 2147483647) % n;
  for (let i = 0; i < 20000; i++) {
    // Postoci na dvije decimale kao cijeli brojevi daju točan zbroj bez ostataka.
    const dijelovi = [160, 80, 80, 600].map((max) => [slucajno(10001), max]);
    const tocno = dijelovi.reduce((z, [p, max]) => z + p * max, 0);
    expect(naDesetinku(dijelovi.reduce((z, [p, max]) => z + (p / 100 / 100) * max, 0))).toBe(Math.floor(tocno / 1000) / 10);
  }
});

it('postotak iz upute za Medicinu stvarno doseže prag provjere', () => {
  const [, prag, max, posto] = readFileSync('lib/prijemni/sluzbeno.js', 'utf8').match(/najmanje (\d+) od (\d+) bodova \(([\d,]+) %\)/);
  expect((Number(posto.replace(',', '.')) / 100) * max).toBeGreaterThanOrEqual(Number(prag));
});
