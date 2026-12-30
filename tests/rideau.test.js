import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAME, BAS, BARRE, DUREES, compterLames, places, crans, montee, descente } from '../js/rideau.js';

const REGLAGES = [{ n: 31, bas: BAS, lisere: 2.9 }, { n: 13, bas: BARRE, lisere: 2 }];
const instants = Array.from({ length: 401 }, (_, i) => i / 400);

test('rideau fermé : les lames se touchent et le bas est à sa place ; rangé, plus rien ne dépasse', () => {
  for (const r of REGLAGES) {
    assert.deepEqual(places(0, r), Array.from({ length: r.n + 1 }, (_, i) => i * LAME));
    assert.ok(places(1, r).every((y, i) => y + (i === r.n ? r.bas : LAME) <= 1e-9), JSON.stringify(places(1, r)));
  }
});

test('rideau qui se lève : les lames se rangent une par une, du bas vers le haut, sans trou ni croisement', () => {
  for (const r of REGLAGES) for (const o of instants) {
    const y = places(o, r);
    for (let i = 1; i <= r.n; i++) assert.ok(y[i] > y[i - 1] && y[i] - y[i - 1] <= LAME + 1e-9, `${o} ${i}`);
    // Seules les lames du bas bougent : la première immobile, toutes celles du dessus le sont.
    const bouge = y.slice(0, r.n).map((v, i) => v < i * LAME - 1e-9);
    assert.equal(bouge.indexOf(false) > 0 && bouge.lastIndexOf(true) > bouge.indexOf(false), false, `${o}`);
  }
});

test('rideau : la montée ne redescend jamais, la descente finit posée au sol', () => {
  for (const n of [6.5, 13, 15.5]) {
    let avant = -1;
    for (const x of instants) { const { ouverture } = montee(x, n); assert.ok(ouverture >= avant - 1e-9, `${n} ${x}`); avant = ouverture; }
    assert.ok(Math.abs(crans(1, Math.round(n)) - 1) < 1e-9);
    assert.ok(montee(1, n).ouverture > 0.98);
    assert.deepEqual(montee(0, n).ouverture, 0);
    const fin = descente(1, n);
    assert.ok(fin.ouverture === 0 && Math.abs(fin.decalage) < 1e-9);
    for (const x of instants) assert.ok(descente(x, n).decalage <= 1e-9, 'le rebond monte, il ne s’enfonce pas');
  }
});

test('rideau : assez de lames pour toutes les hauteurs', () => {
  for (let h = 100; h < 1400; h += 7) for (const bas of [BAS, BARRE]) {
    const n = compterLames(h, bas);
    assert.ok(n * LAME + bas >= h && (n - 1) * LAME + bas < h, `${h}`);
  }
});

test('rideau : durées choisies par Antoni, et mêmes mesures dans la feuille de style', () => {
  assert.deepEqual([DUREES.lancement, DUREES.chapitre, DUREES.camion], [2500, 6000, 600]);
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`--lames: repeating-linear-gradient\\(to top,.* 22px ${LAME}px\\)`));
  assert.match(css, new RegExp(`\\.pied-rideau \\{ height: ${BAS}px`));
  assert.match(css, new RegExp(`\\.decompte::before \\{[^}]*inset: 0 0 ${BARRE}px`));
});
