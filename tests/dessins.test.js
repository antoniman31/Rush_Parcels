import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau, jouer, coupsPossibles, estExpress } from '../js/engine.js';
import { dessinCaisse, dessinExpress, dessinSecond, variantes, refDe, REFS } from '../js/dessins.js';
import { CATEGORIES } from '../js/habillages.js';

const ids = (cle) => CATEGORIES.find((c) => c.cle === cle).choix.map((h) => h.id);

const NOMBRE = { 2: 13, 3: 5 }; // le plus de caisses de cette taille dans un même niveau
const plateaux = ['levels', 'levels-palettes', 'levels-fragiles', 'levels-doubles', 'levels-2', 'levels-palettes-2', 'levels-fragiles-2', 'levels-doubles-2', 'levels-jour'].flatMap((f) => {
  const trouves = [];
  JSON.parse(readFileSync(new URL(`../${f}.json`, import.meta.url)), (cle, v) => { if (cle === 'g') trouves.push(v); return v; });
  return trouves;
});

test('treize dessins à 2 cases et cinq à 3 cases par habillage, tous différents', () => {
  for (const id of ids('caisse')) {
    for (const long of [2, 3]) {
      assert.equal(new Set(Array.from({ length: NOMBRE[long] }, (_, v) => dessinCaisse(id, long, v, false))).size, NOMBRE[long], `${id} ${long}`);
    }
  }
});

test('aucun niveau du jeu ne montre deux fois la même caisse', () => {
  assert.ok(plateaux.length >= 1171, `${plateaux.length} plateaux lus`);
  for (const id of ids('caisse')) {
    for (const g of plateaux) {
      const pieces = lireNiveau(g);
      const choix = variantes(pieces, g, id);
      const vus = pieces.flatMap((p, i) => (p.fixe || estExpress(p) ? [] : [`${p.long}/${choix[i]}`]));
      assert.equal(new Set(vus).size, vus.length, `${id} ${g}`);
      assert.ok(pieces.every((p, i) => p.fixe || estExpress(p) || choix[i] < NOMBRE[p.long] || refDe(id, p.long, choix[i])), `${id} ${g}`);
      // Une réf et la caisse dont elle reprend le dessin ne se côtoient jamais.
      const origines = pieces.flatMap((p, i) => (p.fixe || estExpress(p) ? [] : [`${p.long}/${refDe(id, p.long, choix[i])?.origine ?? choix[i]}`]));
      assert.equal(new Set(origines).size, origines.length, `${id} ${g}`);
    }
  }
});

test('le mélange change d’un niveau à l’autre, jamais pendant la partie ; tous les dessins servent', () => {
  const g = plateaux[42];
  const pieces = lireNiveau(g);
  const choix = variantes(pieces, g, 'carton');
  assert.deepEqual(variantes(jouer(pieces, coupsPossibles(pieces)[0]), g, 'carton'), choix, 'partie reprise en cours de route');
  const servis = { 2: new Set(), 3: new Set() };
  for (const autre of plateaux) {
    const p = lireNiveau(autre);
    variantes(p, autre, 'carton').forEach((v, i) => { if (v !== null && v < NOMBRE[p[i].long]) servis[p[i].long].add(v); });
  }
  assert.deepEqual([servis[2].size, servis[3].size], [13, 5]);
});

test('chimie : la malle de plutonium est de tous les niveaux, à une place qui varie', () => {
  const places = new Set();
  for (const g of plateaux) {
    const pieces = lireNiveau(g);
    const choix = variantes(pieces, g, 'chimie');
    const la = pieces.findIndex((p, i) => choix[i] !== null && dessinCaisse('chimie', p.long, choix[i], false).includes('PLUTONIUM'));
    assert.ok(la > 0, g);
    places.add(la);
  }
  assert.ok(places.size > 5, `${places.size} places`);
});

test('les huit colis express diffèrent ; debout, le dessin est tourné', () => {
  assert.equal(new Set(ids('colis').map((id) => dessinExpress(id))).size, 8);
  assert.match(dessinCaisse('carton', 3, 0, false), /viewBox="0 0 180 56"/);
  assert.match(dessinCaisse('carton', 3, 0, true), /viewBox="0 0 56 180".*rotate\(90\)/s);
});

test('carton : pas de pastille ronde rouge sur les adhésifs', () => {
  for (let variante = 0; variante < 13; variante++) assert.doesNotMatch(dessinCaisse('carton', 2, variante, false), /<circle[^>]*fill="#c81e14"/);
});

test('second colis express : même habillage, couleurs inversées', () => {
  const d = dessinExpress;
  for (const id of ['orange', 'confidentiel', 'avion', 'medical', 'douane', 'danger', 'recommande', 'prioritaire']) {
    const [un, deux] = [d(id), dessinSecond(id)];
    assert.notEqual(deux, un, id);
    // Corps couleur papier, et la couleur de l'habillage passe sur l'adhésif.
    const fond = un.match(/fill="(#[0-9a-f]{6})"/)[1];
    assert.ok(!deux.startsWith(un.slice(0, un.indexOf(fond))) || deux.match(/fill="(#[0-9a-f]{6})"/)[1] !== fond, id);
    assert.ok(deux.includes(fond), id);
  }
});

test('colis express : huit constructions différentes, dans une boîte au trait des caisses', () => {
  // Sans les couleurs, deux colis seulement recolorés donneraient le même dessin.
  const nu = (d) => d.replace(/#[0-9a-f]{3,6}/g, '');
  assert.equal(new Set(ids('colis').map((id) => nu(dessinExpress(id)))).size, 8);
  for (const id of ids('colis')) assert.match(dessinExpress(id), /<rect x="1" y="1" width="116" height="54" fill="#[0-9a-f]{6}" rx="7" stroke="#[0-9a-f]{6}" stroke-width="2"/, id);
});

test('colis express : les deux mêmes chevrons, au même endroit, sur les huit ; aucune caisse n’en porte', () => {
  const chevrons = 'M62 15l13 13-13 13M80 15l13 13-13 13';
  for (const id of ids('colis')) for (const d of [dessinExpress(id), dessinSecond(id)]) assert.equal(d.split(chevrons).length, 3, id); // le trait et son contour
  for (const id of ids('caisse')) for (const long of [2, 3]) for (let v = 0; v < NOMBRE[long]; v++) assert.ok(!dessinCaisse(id, long, v, false).includes('l13 13-13 13'), `${id} ${long}/${v}`);
});

test('réf : deux caisses par univers, une à 2 cases et une à 3, toutes différentes des caisses normales', () => {
  assert.equal(REFS.length, 52);
  const univers = [...new Set(REFS.map((x) => x.univers))];
  assert.equal(univers.length, 26);
  for (const u of univers) assert.deepEqual(REFS.filter((x) => x.univers === u).map((x) => x.long).sort(), [2, 3], u);
  const tous = ids('caisse').flatMap((id) => [2, 3].flatMap((long) => Array.from({ length: NOMBRE[long] + REFS.filter((x) => x.famille === id && x.long === long).length }, (_, v) => dessinCaisse(id, long, v, false))));
  assert.equal(new Set(tous).size, 8 * 18 + 52);
  assert.equal(refDe('carton', 2, 0), undefined);
});

test('réf : chacune sort dans le jeu, une à deux par niveau en moyenne, jamais à la place du plutonium', () => {
  const servies = new Set();
  let total = 0, poses = 0;
  for (const id of ids('caisse')) {
    for (const g of plateaux) {
      const pieces = lireNiveau(g);
      const ici = variantes(pieces, g, id).flatMap((v, i) => (v === null ? [] : refDe(id, pieces[i].long, v) ?? []));
      for (const x of ici) servies.add(x.id);
      total += ici.length;
      poses++;
    }
  }
  assert.equal(servies.size, 52);
  assert.ok(total / poses > 1 && total / poses < 2, `${total / poses} par niveau`);
  assert.ok(!REFS.some((x) => x.famille === 'chimie' && x.long === 2 && x.origine === 5));
});

test('valises : plus de poignée, et une étiquette de Toulouse sur trois d’entre elles', () => {
  const valises = [2, 3].flatMap((long) => Array.from({ length: NOMBRE[long] }, (_, v) => dessinCaisse('bagage', long, v, false)));
  for (const d of valises) assert.doesNotMatch(d, /width="32" height="8" fill="none"|width="28" height="7"/);
  assert.equal(valises.filter((d) => d.includes('TLSE')).length, 3);
});
