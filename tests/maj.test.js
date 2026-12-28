import test from 'node:test';
import assert from 'node:assert/strict';
import { chercherMaj, surveillerMaj } from '../js/maj.js';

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

test('surveiller : la première installation ne compte pas, un retour dans l’appli cherche', async () => {
  const essai = (controller) => {
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const s = Object.assign(new EventTarget(), { controller, recherches: 0, getRegistration: async () => ({ update: async () => { s.recherches += 1; throw new Error('hors ligne'); } }) });
    let pretes = 0;
    surveillerMaj(s, doc, () => { pretes += 1; });
    return { doc, s, change: () => { s.dispatchEvent(new Event('controllerchange')); return pretes; } };
  };
  const neuf = essai(null);
  assert.equal(neuf.change(), 0);
  assert.equal(neuf.change(), 1);
  const { doc, s, change } = essai({});
  assert.equal(change(), 1);
  doc.dispatchEvent(new Event('visibilitychange'));
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  await new Promise((ok) => setTimeout(ok));
  assert.equal(s.recherches, 1, 'au retour seulement, et un échec se tait');
  surveillerMaj(undefined, doc, () => {}); // navigateur sans service worker
});
