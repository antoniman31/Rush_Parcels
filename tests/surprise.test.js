import { test } from 'node:test';
import assert from 'node:assert/strict';
import { image, DUREES_SURPRISE } from '../js/surprise.js';

const trace = (nom) => `<path d="${nom}"/>`;
test('surprise : colis fermé sans indice visible, puis tous sortis à la fin, sans aucun nombre cassé', () => {
  for (const noms of [['lightbulb'], ['diamond', 'diamond'], ['diamond', 'lightbulb', 'diamond'], ['diamond', 'diamond', 'lightbulb', 'diamond']]) {
    for (const phase of ['arrivee', 'attente', 'ouverture']) {
      for (let t = 0; t <= DUREES_SURPRISE.ouverture + DUREES_SURPRISE.fin; t += 0.05) {
        const i = image(phase, t, noms, trace);
        assert.doesNotMatch(i.svg, /NaN|undefined|Infinity/, `${phase} ${t}`);
        for (const v of [i.rayons, i.cri, i.aide, i.fiche]) assert.ok(v >= 0 && v <= 1, `${phase} ${t} ${v}`);
        if (phase !== 'ouverture') assert.equal(i.svg.includes('class="jeton"'), false);
      }
    }
    const fin = image('ouverture', DUREES_SURPRISE.ouverture, noms, trace);
    assert.equal(fin.svg.split('class="jeton"').length - 1, noms.length);
    assert.equal(fin.fiche, 1);
  }
});
