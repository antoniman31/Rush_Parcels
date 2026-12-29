import test from 'node:test';
import assert from 'node:assert/strict';
import { medailles, PAGES, PAGES_REF } from '../js/medailles.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';
import { UNIVERS, raconter, trouver, devoiler } from '../js/refs.js';
import { REFS } from '../js/dessins.js';
import { icone } from '../js/icones.js';

const cent = (m) => Array.from({ length: 100 }, () => ({ m }));
const lots = { niveaux: [...cent(4).slice(1), { m: 31 }], palettes: cent(4), fragiles: cent(4), doubles: cent(4), colis: Array.from({ length: 7 }, () => [{ m: 5 }]) };
const jour = '2027-01-04';
const gagnees = (p) => medailles({ ...vide(), ...p }, lots, jour).filter((m) => m.gagnee).map((m) => m.id);
const suite = (n, c) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, c]));

test('soixante-seize médailles, toutes différentes et avec leur icône : 40 du jeu, 26 d’univers, 10 de réf trouvées', () => {
  const l = medailles(vide(), lots, jour);
  assert.equal(l.length, 76);
  assert.equal(new Set(l.map((m) => m.id)).size, 76);
  assert.equal(new Set(l.map((m) => m.nom)).size, 76);
  for (const [page] of PAGES) assert.equal(l.filter((m) => m.page === page).length, 10, page);
  assert.deepEqual(PAGES_REF.map(([page]) => l.filter((m) => m.page === page).length), [9, 9, 8, 10]);
  for (const nom of [...l.map((m) => m.icone), ...[...PAGES, ...PAGES_REF].map(([, , i]) => i)]) assert.doesNotMatch(icone(nom), /undefined/, nom);
  assert.ok(l.every((m) => !m.gagnee && m.fait === 0));
  assert.ok(l.every((m) => m.detail?.length > m.texte.length), 'le détail en dit plus que la case');
  assert.equal(l.filter((m) => m.cachee).length, 8 + 26);
});

test('réf : chaque univers a ses deux caisses, sa médaille et une phrase par caisse', () => {
  assert.deepEqual(Object.keys(UNIVERS).sort(), [...new Set(REFS.map((r) => r.univers))].sort());
  const noms = Object.values(UNIVERS).map(([nom]) => nom);
  assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, 'fr')), 'ordre alphabétique');
  const phrases = REFS.map((r) => raconter(vide(), r).texte);
  assert.equal(new Set(phrases).size, REFS.length);
  assert.ok(phrases.every((p) => /[.»] Encore 2 réf dans cet univers/.test(p)));
});

test('réf : la première dévoile l’univers, la seconde gagne la médaille, un nombre gagne les paliers', () => {
  const [a, b] = REFS.filter((r) => r.univers === 'dc').map((r) => r.id);
  const dc = (p) => medailles(p, lots, jour).find((m) => m.id === 'ref-dc');
  let p = trouver(vide(), a);
  assert.deepEqual([dc(p).fait, dc(p).gagnee, dc(p).cachee], [1, false, false]);
  assert.equal(trouver(p, a), p, 'une réf déjà trouvée ne compte pas deux fois');
  p = trouver(p, b);
  assert.deepEqual([dc(p).gagnee, dc(p).cachee], [true, false]);
  assert.match(raconter(p, REFS.find((r) => r.id === a)).texte, /Univers complet\.$/);
  const paliers = (n) => gagnees({ refs: REFS.slice(0, n).map((r) => r.id) }).filter((id) => id.startsWith('refs-')).length;
  assert.deepEqual([0, 1, 9, 10, 51, 52].map(paliers), [0, 1, 1, 2, 9, 10]);
  assert.equal(medailles({ ...vide(), fragiles: suite(100, 99) }, lots, jour).find((m) => m.id === 'fragiles').cachee, false, 'gagnée : visible');
});

test('réf et médailles dévoilées : sauvegardées, réunies à l’import, refusées si inconnues', () => {
  const p = devoiler(trouver(vide(), 'dc-2'), 'genie');
  assert.deepEqual([lire(ecrire(p)).refs, lire(ecrire(p)).revelees], [['dc-2'], ['genie']]);
  const reuni = fusionner(p, devoiler(trouver(trouver(vide(), 'dc-2'), 'halo-3'), 'ref-halo'));
  assert.deepEqual([reuni.refs, reuni.revelees], [['dc-2', 'halo-3'], ['genie', 'ref-halo']]);
  for (const faux of [{ refs: ['x'] }, { refs: 'dc-2' }, { revelees: ['colis-1'] }]) assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, ...faux })), /illisible/);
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

test('consignes courtes : rien de répété, une phrase ou deux', () => {
  const l = medailles(vide(), lots, jour);
  for (const m of l) {
    assert.doesNotMatch(m.detail, /quel que soit|L’avancée montre|appuie longtemps/, m.id);
    assert.ok(m.detail.split(/[.!?](?:\s|$)/).filter(Boolean).length <= 2, m.detail);
  }
});
