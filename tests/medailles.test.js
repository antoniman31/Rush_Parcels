import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { medailles, COTES, IDENTIFIANTS, suivante } from '../js/medailles.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';
import { UNIVERS, raconter, trouver, devoiler } from '../js/refs.js';
import { REFS } from '../js/dessins.js';
import { icone } from '../js/icones.js';

const f = (nom) => JSON.parse(readFileSync(new URL(`../${nom}.json`, import.meta.url)));
const deux = (nom) => [...f(nom), ...f(`${nom}-2`)];
const lots = { niveaux: deux('levels'), palettes: deux('levels-palettes'), fragiles: deux('levels-fragiles'), doubles: deux('levels-doubles'), colis: Array.from({ length: 7 }, () => [{ m: 5 }]) };
const jour = '2027-01-04';
const toutes = (p) => medailles({ ...vide(), ...p }, lots, jour);
const gagnees = (p) => toutes(p).filter((m) => m.gagnee).map((m) => m.nom);
// Des niveaux livrés au minimum, plus « trop » coups.
const livrer = (lot, n, debut = 1, trop = 0) => Object.fromEntries(Array.from({ length: n }, (_, i) => [debut + i, lot[debut + i - 1].m + trop]));
const MODES = [['meilleurs', 'niveaux', 20], ['palettes', 'palettes', 20], ['fragiles', 'fragiles', 15], ['doubles', 'doubles', 20]];

test('136 médailles, toutes différentes, avec leur icône : 40 par dépôt, 10 par défi, 26 d’univers', () => {
  const l = toutes({});
  assert.equal(l.length, 136);
  for (const cle of ['id', 'nom']) assert.equal(new Set(l.map((m) => m[cle])).size, 136, cle);
  assert.deepEqual(COTES.map((c) => c.nom), ['Dépôt 1', 'Dépôt 2', 'Missions', 'Réfs']);
  assert.deepEqual(COTES.map((c) => c.pages.map(({ id }) => l.filter((m) => m.page === id).length)), [[10, 10, 10, 10], [10, 10, 10, 10], [10, 10, 10], [9, 9, 8]]);
  assert.deepEqual(COTES[0].pages.map((p) => p.icone), COTES[1].pages.map((p) => p.icone), 'mêmes icônes dans les deux dépôts');
  for (const nom of [...l.map((m) => m.icone), ...COTES.flatMap((c) => [c.icone, ...c.pages.map((p) => p.icone)])]) assert.doesNotMatch(icone(nom), /undefined/, nom);
  assert.ok(l.every((m) => !m.gagnee && m.fait === 0));
  assert.ok(l.every((m) => m.detail?.length > m.texte.length), 'le détail en dit plus que la case');
  assert.deepEqual([...new Set(l.filter((m) => m.cachee).map((m) => m.page))], ['univers-1', 'univers-2', 'univers-3'], 'seules les réf sont cachées');
  assert.deepEqual(l.map((m) => m.id).filter((id) => !IDENTIFIANTS.includes(id)), []);
});

test('réf : chaque univers a ses deux caisses, sa médaille et une phrase par caisse', () => {
  assert.deepEqual(Object.keys(UNIVERS).sort(), [...new Set(REFS.map((r) => r.univers))].sort());
  const noms = Object.values(UNIVERS).map(([nom]) => nom);
  assert.deepEqual(noms, [...noms].sort((a, b) => a.localeCompare(b, 'fr')), 'ordre alphabétique');
  const phrases = REFS.map((r) => raconter(vide(), r).texte);
  assert.equal(new Set(phrases).size, REFS.length);
  assert.ok(phrases.every((p) => /[.»] Encore 2 réfs dans cet univers/.test(p)));
});

test('réf : la première dévoile l’univers, la seconde gagne la médaille', () => {
  const [a, b] = REFS.filter((r) => r.univers === 'dc').map((r) => r.id);
  const dc = (p) => medailles(p, lots, jour).find((m) => m.id === 'ref-dc');
  let p = trouver(vide(), a);
  assert.deepEqual([dc(p).fait, dc(p).gagnee, dc(p).cachee], [1, false, false]);
  assert.equal(trouver(p, a), p, 'une réf déjà trouvée ne compte pas deux fois');
  p = trouver(p, b);
  assert.deepEqual([dc(p).gagnee, dc(p).cachee], [true, false]);
  assert.match(raconter(p, REFS.find((r) => r.id === a)).texte, /Univers complet\.$/);
  assert.equal(toutes({ refs: REFS.map((r) => r.id) }).filter((m) => m.gagnee).length, 26, 'plus de médaille au nombre de réf');
});

test('réf et médailles dévoilées : sauvegardées, réunies à l’import, refusées si mal écrites, oubliées si elles n’existent plus', () => {
  const p = devoiler(trouver(vide(), 'dc-2'), 'ref-dc');
  assert.deepEqual([lire(ecrire(p)).refs, lire(ecrire(p)).revelees], [['dc-2'], ['ref-dc']]);
  const reuni = fusionner(p, devoiler(trouver(trouver(vide(), 'dc-2'), 'halo-3'), 'ref-halo'));
  assert.deepEqual([reuni.refs, reuni.revelees], [['dc-2', 'halo-3'], ['ref-dc', 'ref-halo']]);
  const vieux = lire('{"v":1,"meilleurs":{"1":2},"revelees":["genie","ref-dc"],"acquises":["affilee-50","nouveau-depart","refs-10"]}');
  assert.deepEqual([vieux.revelees, vieux.acquises, vieux.meilleurs], [['ref-dc'], ['nouveau-depart'], { 1: 2 }]);
  for (const faux of [{ refs: ['x'] }, { refs: 'dc-2' }, { revelees: ['<b>'] }, { revelees: 'x' }, { acquises: [3] }]) assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, ...faux })), /illisible/);
});

test('dépôts : les dix objectifs de chaque mode, chaque dépôt pour lui-même', () => {
  for (const [champ, nomLot, dur] of MODES) for (const d of [1, 2]) {
    const [lot, debut] = [lots[nomLot], (d - 1) * 100 + 1];
    const page = COTES[d - 1].pages[MODES.findIndex(([c]) => c === champ)].id;
    const faits = (scores) => { const l = toutes({ [champ]: scores }).filter((m) => m.fait); assert.ok(l.every((m) => m.page === page), `${page} : rien ailleurs`); return toutes({ [champ]: scores }).filter((m) => m.page === page).map((m) => m.gagnee); };
    const [oui, non] = [true, false];
    assert.deepEqual(faits(livrer(lot, 19, debut, 1)), [oui, non, non, non, non, non, non, non, non, non], page);
    assert.deepEqual(faits(livrer(lot, 60, debut, 1)), [oui, oui, oui, non, non, non, non, non, non, non], page);
    assert.deepEqual(faits(livrer(lot, 100, debut, 1)), [oui, oui, oui, oui, non, non, non, non, non, non], page);
    assert.deepEqual(faits({ ...livrer(lot, 100, debut, 1), ...livrer(lot, 9, debut) }).slice(4), [non, non, non, non, non, non], page);
    assert.deepEqual(faits({ ...livrer(lot, 100, debut, 1), ...livrer(lot, 20, debut) }).slice(4, 8), [oui, non, non, oui], page);
    assert.deepEqual(faits(livrer(lot, 100, debut)), Array(10).fill(oui), page);
    assert.equal(faits({ [debut + 99]: lot[debut + 98].m })[9], oui, `${page} : le dernier niveau`);
    const durs = lot.map((x, i) => [i + 1, x.m]).filter(([n, m]) => n >= debut && n < debut + 100 && m >= dur);
    assert.equal(faits(Object.fromEntries(durs.slice(0, 4)))[8], non);
    assert.equal(faits(Object.fromEntries(durs.slice(0, 5)))[8], oui);
  }
});

test('défis : colis du jour', () => {
  const jours = (n, c = 9) => Object.fromEntries(Array.from({ length: n }, (_, i) => [new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), c]));
  assert.deepEqual(gagnees({ jour: jours(7) }), ['Premier jour', 'Semaine pleine']);
  assert.deepEqual(gagnees({ jour: Object.fromEntries(Object.entries(jours(7)).filter(([d]) => d !== '2025-01-04')) }), ['Premier jour'], 'un jour raté casse la série');
  assert.ok(gagnees({ jour: Object.fromEntries(Object.entries(jours(8)).filter(([d]) => d !== '2025-01-04')), payes: ['2025-01-04'] }).includes('Semaine pleine'), 'un jour payé la tient');
  assert.deepEqual(gagnees({ jour: jours(30) }), ['Premier jour', 'Semaine pleine', 'Quinzaine', 'Mois plein', 'Abonné']);
  assert.ok(gagnees({ jour: jours(365) }).includes('Ancien') && gagnees({ jour: jours(100) }).includes('Cent jours'));
  assert.deepEqual(gagnees({ jour: { '2026-12-26': 5 } }), ['Premier jour', 'Samedi Express']);
  assert.deepEqual(gagnees({ jour: { '2026-12-27': 5 } }), ['Premier jour']);
  assert.ok(gagnees({ jour: jours(100, 5) }).includes('Aube parfaite') && !gagnees({ jour: jours(9, 5) }).includes('Réveil Express'));
});

test('défis : camion, les trois dépôts comptent, chaque terminus pour le sien', () => {
  const s = (cles) => ({ series: Object.fromEntries(cles.map((k) => [k, 9000])) });
  const toutesSeries = (suffixe) => ['tournees', 'palettes', 'fragiles', 'doubles'].flatMap((m) => Array.from({ length: 20 }, (_, i) => `${m}${suffixe}-${i + 1}`));
  assert.deepEqual(gagnees(s(['tournees@1+2-1'])), ['Premier départ']);
  assert.deepEqual(gagnees(s(['tournees-1', 'palettes@2-1', 'fragiles@1+2-1', 'doubles-1'])), ['Premier départ', 'Chauffeur']);
  assert.deepEqual(gagnees(s(['tournees-20'])), ['Premier départ', 'Côte finale']);
  assert.ok(!gagnees(s(toutesSeries('').slice(10, 30))).includes('Ligne bouclée'), 'vingt séries à cheval sur deux modes');
  const [un, deuxieme, mixte] = ['', '@2', '@1+2'].map((x) => gagnees(s(toutesSeries(x))));
  assert.deepEqual([un.includes('Terminus 1'), un.includes('Terminus 2'), un.length], [true, false, 9]);
  assert.deepEqual([deuxieme.includes('Terminus 1'), deuxieme.includes('Terminus 2')], [false, true]);
  assert.deepEqual([mixte.includes('Terminus 1'), mixte.includes('Terminus 2'), mixte.includes('Longue route')], [false, false, true]);
});

test('défis : Sans faute, le meilleur dépôt compte, chaque grand chelem pour le sien', () => {
  const quatre = (n, suffixe = '') => ({ sans: Object.fromEntries(['tournees', 'palettes', 'fragiles', 'doubles'].map((m) => [m + suffixe, n])) });
  assert.deepEqual(gagnees({ sans: { tournees: 9 } }), []);
  assert.deepEqual(gagnees({ sans: { 'doubles@1+2': 100 } }), ['Échauffement', 'Sang-froid', 'Mi-parcours', 'Trois quarts', 'Sans faute']);
  assert.ok(gagnees(quatre(25)).includes('Quatre routes') && !gagnees(quatre(49)).includes('Quatre moitiés'));
  assert.ok(gagnees({ sans: { tournees: 10, 'palettes@2': 10, 'fragiles@1+2': 10, doubles: 10 } }).includes('Quatre essais'));
  assert.deepEqual([['', 1], ['@2', 2], ['@1+2', 0]].map(([x]) => gagnees(quatre(100, x)).filter((n) => n.startsWith('Grand'))), [['Grand chelem 1'], ['Grand chelem 2'], []]);
});

test('consignes courtes : rien de répété, une phrase ou deux', () => {
  const l = medailles(vide(), lots, jour);
  for (const m of l) {
    assert.doesNotMatch(m.detail, /quel que soit|L’avancée montre|appuie longtemps/, m.id);
    assert.ok(m.detail.split(/[.!?](?:\s|$)/).filter(Boolean).length <= 2, m.detail);
  }
});

test('suivante : le palier d’après dans la même famille, rien quand elle est finie ou pour une médaille seule', () => {
  const toutes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: `d1-tournees-${n}`, page: 'd1-tournees', gagnee: n === 1 }));
  assert.equal(suivante('d1-tournees-1', toutes).id, 'd1-tournees-2');
  assert.equal(suivante('d1-tournees-4', toutes), null);
  assert.equal(suivante('d1-tournees-5', toutes).id, 'd1-tournees-6');
  assert.equal(suivante('d1-tournees-8', toutes), null);
  const jour = [1, 2, 3].map((n) => ({ id: `jour-${n}`, page: 'jour', gagnee: false }));
  assert.equal(suivante('jour-2', jour).id, 'jour-3');
  assert.equal(suivante('univers-x', [{ id: 'univers-x', page: 'univers-1' }]), null);
});
