import test from 'node:test';
import assert from 'node:assert/strict';
import { chercherMaj } from '../js/maj.js';

const ouvrier = (etats) => {
  const w = new EventTarget();
  w.state = 'installing';
  queueMicrotask(() => setTimeout(() => { for (const e of etats) { w.state = e; w.dispatchEvent(new Event('statechange')); } }));
  return w;
};
const service = (reg) => ({ getRegistration: async () => reg });

test('hors ligne, sans service worker ou en échec : dit, pas deviné', async () => {
  assert.equal(await chercherMaj(service({}), false), 'hors-ligne');
  assert.equal(await chercherMaj(undefined, true), 'echec');
  assert.equal(await chercherMaj(service({ update: async () => { throw new Error(); } }), true), 'echec');
});

test('à jour quand rien de neuf, mise à jour quand un nouveau service prend la main', async () => {
  const actif = { state: 'activated' };
  assert.equal(await chercherMaj(service({ active: actif, update: async () => {} }), true), 'a-jour');
  const reg = { active: actif, update: async () => { reg.installing = ouvrier(['installed', 'activated']); } };
  assert.equal(await chercherMaj(service(reg), true), 'mise-a-jour');
  const rate = { active: actif, update: async () => { rate.installing = ouvrier(['redundant']); } };
  assert.equal(await chercherMaj(service(rate), true), 'echec');
  // Installation assez rapide pour être déjà active au retour : c'est bien une mise à jour.
  const vite = { active: actif, update: async () => { vite.active = { state: 'activated' }; } };
  assert.equal(await chercherMaj(service(vite), true), 'mise-a-jour');
});
