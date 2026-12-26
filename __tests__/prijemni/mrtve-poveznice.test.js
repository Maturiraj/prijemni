import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

const datoteke = (mapa) => readdirSync(mapa, { withFileTypes: true, recursive: true })
  .filter((d) => d.isFile() && /\.(js|jsx|ts|tsx)$/.test(d.name))
  .map((d) => path.join(d.parentPath, d.name));
const izvor = ['app/prijemni', 'components/prijemni', 'lib/prijemni'].flatMap(datoteke).map((d) => [d, readFileSync(d, 'utf8')]);

it('učenika ne šalje na administratorsku prijavu ni na nepostojeće podsjetnike', () => {
  const pogresne = izvor.filter(([, kod]) => /['"`]\/(login|reminders)\b/.test(kod)).map(([d]) => d);
  expect(pogresne).toEqual([]);
});

it('ima samo jedan uvodni prozor', () => {
  const prozori = izvor.filter(([, kod]) => /<(PrijemniOnboarding|OnboardingWizard)\b/.test(kod)).map(([d]) => path.basename(d));
  expect(prozori).toEqual(['PrijemniListView.jsx']);
});
