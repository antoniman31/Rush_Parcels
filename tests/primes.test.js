import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rejouer, moisComplet, aOuvrir, ouvrir, aSauver, payer, refuser, normauxGagnes, speciauxGagnes, entamer, essaisRestants, livrerJour, jourPerdu, rejouable, bandeau, ficheBon, gainValable, lignesSurprise, jetons, fichePaire, gainsParJour } from '../js/primes.js';
import { voisin } from '../js/jour.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';
import { speciauxRestants, speciauxOuverts, normaux } from '../js/indice.js';

// Minimum 5 tous les jours : 5 coups font un Express, 6 non.
const colis = Array.from({ length: 7 }, () => [{ g: '', m: 5 }]);
const neuf = (jour = {}) => ({ jour, payes: [], refus: '', ouvertes: [], tentatives: {} });
const suite = (debut, n, coups = 6) => Object.fromEntries(Array.from({ length: n }, (_, i) => [voisin(debut, i), coups]));
const total = (gains, quoi) => { const p = ouvrir(neuf(), gains); return quoi === 'normal' ? normauxGagnes(p) : speciauxGagnes(p); };

test('primes : 7, 14, 21 jours du mois puis le mois complet, dix indices spéciaux quel que soit le mois', () => {
  for (const [debut, n] of [['2027-01-01', 31], ['2027-02-01', 28], ['2028-02-01', 29], ['2027-04-01', 30]]) {
    const m = debut.slice(0, 7);
    const { gains, serie } = rejouer(neuf(suite(debut, n)), colis, voisin(debut, n - 1));
    assert.deepEqual(gains.filter((g) => !g.startsWith('paire')), [`m7:${m}`, `m14:${m}`, `m21:${m}`, `mois:${m}`]);
    assert.equal(total(gains, 'special'), 10);
    assert.equal(total(gains, 'normal'), Math.floor(n / 2));
    assert.equal(serie, n);
  }
});

test('primes : un mois entamé ne donne pas le mois complet, et le compte repart de zéro au suivant quand la série continue', () => {
  const p = neuf(suite('2027-01-20', 20)); // 12 jours en janvier, 8 en février
  const { gains, serie, compte } = rejouer(p, colis, '2027-02-08');
  assert.deepEqual(gains.filter((g) => !g.startsWith('paire')), ['m7:2027-01', 'm7:2027-02']);
  assert.deepEqual([serie, compte], [20, 8]);
});

test('primes : sept Express d’affilée donnent un indice spécial, un Standard remet à zéro', () => {
  assert.deepEqual(rejouer(neuf(suite('2027-01-20', 8, 5)), colis, '2027-01-27').gains.filter((g) => g.startsWith('exp')), ['exp:2027-01-26']);
  assert.deepEqual(rejouer(neuf({ ...suite('2027-01-20', 8, 5), '2027-01-23': 6 }), colis, '2027-01-27').gains.filter((g) => g.startsWith('exp')), []);
});

test('jour raté : la série tombe, les jours depuis la dernière prime sont perdus, et tout repart le lendemain', () => {
  const p = neuf({ ...suite('2027-01-01', 10), ...suite('2027-01-12', 4) }); // le 11 manque
  const b = rejouer(p, colis, '2027-01-15');
  assert.deepEqual([b.serie, b.record, b.compte], [4, 10, 11]); // 10 redescend à 7, puis 4 jours
  assert.equal(b.gains.filter((g) => g.startsWith('m14')).length, 0);
  assert.ok(rejouer({ ...p, jour: { ...p.jour, ...suite('2027-01-16', 3) } }, colis, '2027-01-18').gains.includes('m14:2027-01'));
});

test('jour raté : payable un ou deux jours, si la réserve suffit, une seule question par oubli', () => {
  const p = neuf(suite('2027-01-01', 10));
  assert.deepEqual(aSauver(p, '2027-01-11', 5), [], 'aujourd’hui peut encore être livré');
  assert.deepEqual(aSauver(p, '2027-01-12', 5), ['2027-01-11']);
  assert.deepEqual(aSauver(p, '2027-01-13', 5), ['2027-01-11', '2027-01-12']);
  assert.deepEqual(aSauver(p, '2027-01-13', 1), [], 'réserve trop courte');
  assert.deepEqual(aSauver(p, '2027-01-14', 5), [], 'trois jours : perdu');
  assert.deepEqual(aSauver(neuf(), '2027-01-14', 5), []);
  assert.deepEqual(aSauver(refuser(p, ['2027-01-11']), '2027-01-12', 5), []);
  // Livré aujourd'hui sans avoir répondu : la question vaut encore.
  assert.deepEqual(aSauver({ ...p, jour: { ...p.jour, '2027-01-12': 6 } }, '2027-01-12', 5), ['2027-01-11']);
});

test('jour payé : il tient la série et le mois complet, coûte un indice, ne compte pas pour 7, 14, 21', () => {
  const jour = suite('2027-01-01', 31);
  delete jour['2027-01-11'];
  const p = payer(neuf(jour), ['2027-01-11']);
  const b = rejouer(p, colis, '2027-01-31');
  assert.equal(b.serie, 31);
  assert.ok(moisComplet(p, '2027-01-05'));
  assert.ok(b.gains.includes('mois:2027-01') && b.gains.includes('m21:2027-01'));
  assert.equal(rejouer(payer(neuf({ ...suite('2027-01-01', 6), '2027-01-08': 6 }), ['2027-01-07']), colis, '2027-01-07').compte, 6);
  assert.equal(speciauxGagnes(ouvrir(p, b.gains)), 9);
});

test('payer ne fait jamais perdre un gain déjà acquis', () => {
  const jour = { ...suite('2027-01-01', 6), ...suite('2027-01-08', 5) };
  const avant = rejouer(neuf(jour), colis, '2027-01-12').gains.length;
  assert.ok(rejouer(payer(neuf(jour), ['2027-01-07']), colis, '2027-01-12').gains.length >= avant);
});

test('surprise : un gain attend d’être ouvert, et ne s’ouvre qu’une fois', () => {
  const p = neuf(suite('2027-01-01', 2));
  assert.deepEqual(aOuvrir(p, colis, '2027-01-02'), ['paire:2027-01-02']);
  assert.equal(normauxGagnes(p), 0);
  const q = ouvrir(ouvrir(p, ['paire:2027-01-02']), ['paire:2027-01-02']);
  assert.equal(normauxGagnes(q), 1);
  assert.deepEqual(aOuvrir(q, colis, '2027-01-05'), []);
  for (const [id, ok] of [['paire:2027-01-02', true], ['m7:2027-01', true], ['mois:2027-01', true], ['m8:2027-01', false], ['paire:2027-01', false], ['x', false]]) assert.equal(gainValable(id), ok, id);
});

test('quatre essais par jour : le quatrième raté perd le jour, un Express ne se rejoue plus', () => {
  const d = '2027-01-05';
  let p = entamer(neuf(), d);
  assert.equal(essaisRestants(p, d), 3);
  p = entamer(entamer(p, d), d);
  assert.equal(jourPerdu(p, d), false);
  const perdu = entamer(p, d);
  assert.deepEqual([essaisRestants(perdu, d), jourPerdu(perdu, d), essaisRestants(entamer(perdu, d), d)], [0, true, 0]);
  p = livrerJour(p, d, 7);
  assert.deepEqual([p.jour[d], p.tentatives[d].r, rejouable(p, d, 5)], [7, 3, true]);
  p = livrerJour(entamer(p, d), d, 5);
  assert.deepEqual([p.jour[d], p.tentatives[d].r, rejouable(p, d, 5), jourPerdu(p, d)], [5, 3, false, false]);
  assert.equal(rejouable(livrerJour(entamer(neuf(), d), d, 5), d, 5), false);
});

test('bandeau : les primes gagnées du mois, puis combien de jours avant la prochaine', () => {
  const p = neuf(suite('2026-12-01', 16));
  const b = bandeau(p, colis, '2026-12-01', '2026-12-17');
  assert.deepEqual(b.cases.map((c) => [c.gagnee, c.reste]), [[true, null], [true, null], [false, 5], [false, null]]);
  assert.deepEqual([b.normal, b.special], [8, 4]);
  const passe = bandeau(p, colis, '2026-12-01', '2027-01-03');
  assert.deepEqual(passe.cases.map((c) => c.reste), [null, null, null, null]);
});

const noms = { mois: 'décembre', suivant: 'janvier' };
const fiche = (p, i, date, aujourdhui, sauvables) => ficheBon(bandeau(p, colis, date, aujourdhui, sauvables), i, noms);

test('bons : secrets jusqu’à la première fois qu’on les gagne, puis connus pour de bon', () => {
  const p = neuf(suite('2026-12-10', 7));
  assert.deepEqual(bandeau(neuf(suite('2026-12-10', 3)), colis, '2026-12-13', '2026-12-13').cases.map((c) => c.connue), [false, false, false, false]);
  assert.deepEqual(bandeau(p, colis, '2027-01-02', '2027-01-02').cases.map((c) => c.connue), [true, false, false, false]);
});

test('bons : après un premier mois joué du 1er au dernier jour, plus rien de secret', () => {
  const connus = (debut, aujourdhui) => bandeau(neuf(suite(debut, 1)), colis, aujourdhui, aujourdhui).cases.every((c) => c.connue);
  assert.equal(connus('2026-12-10', '2027-01-31'), false, 'janvier n’est pas fini');
  assert.equal(connus('2026-12-10', '2027-02-01'), true);
  assert.equal(connus('2026-12-01', '2027-01-01'), true, 'commencé le 1er, le mois compte');
  assert.equal(connus('2026-12-01', '2026-12-31'), false);
});

test('fiche d’un bon : mystère, avancée, gagnée, mois perdu, mois passé', () => {
  const p = neuf(suite('2026-12-01', 9));
  assert.deepEqual(fiche(p, 1, '2026-12-10', '2026-12-10'), { sujet: 'Prime', note: '?', titre: 'Encore un peu de patience', texte: 'Livre 5 colis du jour de plus ce mois-ci pour découvrir ce qu’elle cache.' });
  assert.equal(fiche(p, 2, '2026-12-10', '2026-12-10').texte, 'Elle attend son tour\u00a0: découvre d’abord la prime des 14 jours.');
  assert.deepEqual(fiche(p, 0, '2026-12-10', '2026-12-10'), { sujet: 'Prime des 7 jours', note: 'Gagnée', titre: '2 indices spéciaux', texte: 'Ils sont dans ta réserve.', part: 1 });
  const connu = neuf({ ...suite('2026-10-01', 31), ...suite('2026-12-01', 9) });
  assert.deepEqual(fiche(connu, 1, '2026-12-10', '2026-12-10'), { sujet: 'Prime des 14 jours', note: '9 / 14', titre: '2 indices spéciaux', texte: 'Encore 5 colis du jour livrés ce mois-ci.', part: 9 / 14 });
  assert.equal(fiche(connu, 3, '2026-12-10', '2026-12-10').texte, 'Il faut livrer tous les jours de décembre.');
  assert.equal(fiche(neuf({ ...suite('2026-10-01', 31), ...suite('2026-12-02', 8) }), 3, '2026-12-10', '2026-12-10').texte, 'Raté pour décembre\u00a0: il fallait livrer tous les jours. Nouvelle chance en janvier.');
  assert.equal(fiche(neuf({ ...suite('2026-10-01', 31), ...suite('2026-12-02', 8) }), 3, '2026-12-10', '2026-12-10', ['2026-12-01']).texte, 'Il faut livrer tous les jours de décembre.', 'un jour encore rattrapable ne condamne pas le mois');
  assert.equal(fiche(connu, 2, '2026-12-25', '2026-12-25').texte, 'Plus assez de jours en décembre\u00a0: nouvelle chance en janvier.');
  assert.deepEqual(fiche(connu, 1, '2026-12-01', '2027-01-03'), { sujet: 'Prime des 14 jours', note: 'Manquée', titre: '2 indices spéciaux', texte: 'Décembre est fini.' });
  assert.deepEqual(fiche(neuf(suite('2026-12-02', 8)), 1, '2026-12-01', '2027-01-03'), { sujet: 'Prime', note: '?', titre: 'Pas encore découverte', texte: 'Décembre est fini\u00a0: gagne-la un autre mois pour la découvrir.' });
});

test('surprise : une ligne par sorte de gain, quatre au plus, et quatre jetons au plus', () => {
  const tout = lignesSurprise(['mois:2027-01', 'm7:2027-01', 'm14:2027-01', 'm21:2027-01', 'exp:2027-01-07', 'paire:2027-01-02', 'paire:2027-01-04']);
  assert.equal(tout.titre, 'Mois complet\u00a0!');
  assert.deepEqual(tout.lignes.map((l) => `${l.titre} / ${l.detail}`), ['+4 indices spéciaux / mois complet', '+6 indices spéciaux / 7, 14 et 21 jours livrés', '+1 indice spécial / 7 Express d’affilée', '+2 indices / 2 jours d’affilée']);
  assert.equal(lignesSurprise(['m14:2027-01', 'paire:2027-01-14']).titre, '14 jours livrés\u00a0!');
  assert.deepEqual(jetons(['m14:2027-01', 'paire:2027-01-14']), ['diamond', 'lightbulb', 'diamond']);
  assert.deepEqual(jetons(['paire:2027-01-14']), ['lightbulb']);
  assert.equal(jetons(['mois:2027-01', 'paire:2027-01-14']).length, 4);
  assert.ok(jetons(['mois:2027-01', 'paire:2027-01-14']).includes('lightbulb'));
});

test('réserve : les primes ouvertes donnent les spéciaux, un jour payé en retire un', () => {
  const p = { ...vide(), meilleurs: { 1: 9 } };
  assert.equal(speciauxOuverts(p), false);
  const q = { ...p, meilleurs: { 1: 9, 2: 9 } };
  assert.equal(speciauxRestants(q), 0);
  assert.equal(speciauxRestants(ouvrir(q, ['m7:2027-01'])), 2);
  assert.equal(speciauxRestants(payer(ouvrir(q, ['m7:2027-01']), ['2027-01-07'])), 1);
  assert.equal(normaux(ouvrir(q, ['paire:2027-01-02', 'paire:2027-01-04']), () => 0), 7);
});

test('sauvegarde : essais, jours payés et primes relus, validés et réunis à l’import', () => {
  const a = { ...vide(), jour: { '2027-01-05': 7 }, tentatives: { '2027-01-05': { n: 3, r: 2 } }, payes: ['2027-01-04'], ouvertes: ['paire:2027-01-05'] };
  assert.deepEqual(lire(ecrire(a)), a);
  const b = { ...vide(), tentatives: { '2027-01-05': { n: 1, r: 1 } }, payes: ['2027-01-03'], refus: '2027-01-02', ouvertes: ['m7:2027-01'] };
  const c = fusionner(a, b);
  assert.deepEqual([c.tentatives['2027-01-05'], c.payes, c.refus, c.ouvertes], [{ n: 3, r: 1 }, ['2027-01-03', '2027-01-04'], '2027-01-02', ['paire:2027-01-05', 'm7:2027-01']]);
  for (const mauvais of ['"tentatives":{"2027-01-05":{"n":5}}', '"tentatives":{"hier":{"n":1}}', '"payes":["hier"]', '"refus":"hier"', '"ouvertes":["m8:2027-01"]', '"ouvertes":[7]']) assert.throws(() => lire(`{"v":1,"meilleurs":{},${mauvais}}`), /sauvegarde/i, mauvais);
});

test('primes : la fiche des 2 jours dit ce qui reste', () => {
  assert.match(fichePaire(0).texte, /2 jours de suite/);
  assert.match(fichePaire(1).texte, /Encore 1 jour/);
  assert.equal(fichePaire(1).part, 0.5);
});

test('gains du calendrier : chaque jour porte ce qu’il a débloqué, une fois la surprise ouverte', () => {
  const p = neuf(suite('2027-01-01', 14));
  const dus = aOuvrir(p, colis, '2027-01-14');
  assert.deepEqual(gainsParJour(p, colis, '2027-01-14'), {}, 'rien d’ouvert : la case ne dévoile pas la surprise');
  const jours = gainsParJour(ouvrir(p, dus), colis, '2027-01-14');
  assert.deepEqual(jours['2027-01-02'], { normal: 1, special: 0 });
  assert.deepEqual(jours['2027-01-07'], { normal: 0, special: 2 }, 'la prime des 7 jours tombe le septième');
  assert.deepEqual(jours['2027-01-14'], { normal: 1, special: 2 }, 'les deux le même jour');
  assert.equal(jours['2027-01-01'], undefined);
});
