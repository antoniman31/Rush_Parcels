import test from 'node:test';
import assert from 'node:assert/strict';
import { medailles, PAGES } from '../js/medailles.js';
import { vide } from '../js/progression.js';
import { icone } from '../js/icones.js';

const cent = (m) => Array.from({ length: 100 }, () => ({ m }));
const lots = { niveaux: [...cent(4).slice(1), { m: 31 }], palettes: cent(4), fragiles: cent(4), doubles: cent(4), colis: Array.from({ length: 7 }, () => [{ m: 5 }]) };
const jour = '2027-01-04';
const gagnees = (p) => medailles({ ...vide(), ...p }, lots, jour).filter((m) => m.gagnee).map((m) => m.id);
const suite = (n, c) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, c]));

test('quarante médailles, dix par page, toutes différentes et avec leur icône', () => {
  const l = medailles(vide(), lots, jour);
  assert.equal(l.length, 40);
  assert.equal(new Set(l.map((m) => m.id)).size, 40);
  for (const [page] of PAGES) assert.equal(l.filter((m) => m.page === page).length, 10, page);
  for (const nom of [...l.map((m) => m.icone), ...PAGES.map(([, , i]) => i)]) assert.doesNotMatch(icone(nom), /undefined/, nom);
  assert.ok(l.every((m) => !m.gagnee && m.fait === 0));
  assert.ok(l.every((m) => m.detail?.length > m.texte.length), 'le détail en dit plus que la case');
});

test('livraisons : le colis du jour compte dans les totaux, pas dans les modes bouclés', () => {
  assert.deepEqual(gagnees({ meilleurs: { 1: 99 } }), ['colis-1']);
  assert.ok(gagnees({ meilleurs: suite(49, 99), jour: { [jour]: 99 } }).includes('colis-50'));
  const tout = gagnees({ meilleurs: suite(100, 99) });
  assert.ok(tout.includes('tournees') && !tout.includes('niveaux'));
});

test('Express : chapitre parfait, un par mode, minimums de 20 et 30', () => {
  assert.ok(!gagnees({ palettes: suite(19, 4) }).includes('parfaite'));
  assert.ok(gagnees({ palettes: suite(20, 4) }).includes('parfaite'));
  const quatre = { meilleurs: suite(20, 4), palettes: suite(20, 4), fragiles: suite(20, 4), doubles: suite(20, 4) };
  assert.ok(gagnees(quatre).includes('parfaites') && gagnees(quatre).includes('polyvalent'));
  assert.ok(!gagnees(quatre).includes('casse-tete'));
  assert.deepEqual(gagnees({ meilleurs: { 100: 31 } }), ['colis-1', 'express-1', 'casse-tete', 'genie']);
  assert.ok(!gagnees({ meilleurs: { 100: 32 } }).includes('genie'));
});

test('défis : jours d’affilée, dimanche, séries du camion, sans faute', () => {
  const jours = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`2026-12-${25 + i}`, 9]));
  assert.ok(gagnees({ jour: jours }).includes('jours-7'));
  assert.ok(!gagnees({ jour: jours, rattrapes: ['2026-12-28'] }).includes('jours-7'), 'un jour rattrapé ne fait pas la série');
  assert.ok(!gagnees({ jour: { '2026-12-27': 6 } }).includes('dimanche'));
  assert.ok(gagnees({ jour: { '2026-12-27': 5 } }).includes('dimanche'));
  assert.ok(!gagnees({ jour: { '2026-12-28': 5 } }).includes('dimanche'));
  assert.deepEqual(gagnees({ series: { 'tournees-1': 9, 'palettes-1': 9, 'fragiles-1': 9, 'doubles-1': 9 } }), ['camion-1', 'chauffeur']);
  assert.deepEqual(gagnees({ sans: { tournees: 99, doubles: 99 } }), []);
  assert.deepEqual(gagnees({ sans: { doubles: 100 } }), ['sans-faute']);
});

test('exploits : parcours, Express d’affilée, niveaux durs et compteurs', () => {
  const c = (o) => ({ compteurs: { ...vide().compteurs, ...o } });
  const quatre = (n) => ({ sans: { tournees: n, palettes: n, fragiles: n, doubles: n } });
  assert.ok(!gagnees(quatre(24)).includes('quatre-routes'));
  assert.ok(gagnees(quatre(25)).includes('quatre-routes') && !gagnees(quatre(99)).includes('grand-chelem'));
  assert.ok(gagnees(quatre(100)).includes('grand-chelem'));
  assert.deepEqual(gagnees(c({ affilee: 25 })), ['affilee-10', 'affilee-25']);
  assert.deepEqual(gagnees(c({ affilee: 50 })), ['affilee-10', 'affilee-25', 'affilee-50']);
  assert.deepEqual(gagnees(c({ temps: 36e6 - 1 })), []);
  assert.deepEqual(gagnees(c({ temps: 36e6 })), ['pointeuse']);
  assert.deepEqual(gagnees(c({ coups: 10000 })), ['manutention']);
  assert.deepEqual(gagnees(c({ jours: { '2027-01-01': 30 } })), ['grosse-journee']);
  assert.deepEqual(gagnees(c({ jours: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`j${i}`, 0])) })), ['assidu']);
  const durs = { ...lots, palettes: cent(20) };
  const liste = (n) => medailles({ ...vide(), palettes: suite(n, 20) }, durs, jour).find((m) => m.id === 'cerveau');
  assert.deepEqual([liste(9).fait, liste(9).gagnee, liste(10).gagnee], [9, false, true]);
});
