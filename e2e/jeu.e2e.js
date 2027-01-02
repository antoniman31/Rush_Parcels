import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { servir } from '../tools/serveur.mjs';
import { lireNiveau, coupsPossibles, jouer, deplacer, estResolu, filer, estExpress } from '../js/engine.js';
import { series } from '../js/chrono.js';
import { resoudre } from '../js/solver.js';
import { CATEGORIES } from '../js/habillages.js';
import { teintesExpress } from '../js/dessins.js';
import { medailles } from '../js/medailles.js';
import { vide, CONSIGNES } from '../js/progression.js';
import { UNIVERS } from '../js/refs.js';
import niveaux from '../levels.json' with { type: 'json' };
import palettes from '../levels-palettes.json' with { type: 'json' };
import fragiles from '../levels-fragiles.json' with { type: 'json' };
import doubles from '../levels-doubles.json' with { type: 'json' };
import colisJour from '../levels-jour.json' with { type: 'json' };
import { colisDu } from '../js/jour.js';

const colisDuJour = (date) => colisDu(colisJour, date);

const TOUTES = JSON.stringify(medailles(vide(), { niveaux, palettes: niveaux, fragiles: niveaux, doubles: niveaux, colis: Array(7).fill([{ m: 3 }]) }, '2026-12-28').map((m) => m.id));

// Hors des essais des paliers, tous les modes sont ouverts, sans annonce ni cadeau : le contexte porte un cookie, le serveur retouche la règle.
function sansPaliers(chemin, corps, req) {
  // Ouvert ou fermé en ligne, le jeu est essayé en entier : seul l'essai de la maintenance (cookie « maintenance=oui ») voit l'écran.
  if (chemin === '/js/maintenance.js') return String(corps).replace(/MAINTENANCE = \w+/, `MAINTENANCE = ${Boolean(req.headers.cookie?.includes('maintenance=oui'))}`);
  // Le rideau du lancement couvrirait l'accueil pendant plus de deux secondes : seuls ses essais le voient (cookie « lancement=oui »).
  if (chemin === '/js/app.js') {
    let texte = String(corps);
    const remplacer = (avant, apres) => { assert.equal(texte.split(avant).length, 2, avant); texte = texte.replace(avant, apres); };
    if (!req.headers.cookie?.includes('lancement=oui')) remplacer("if (vu === '1' ||", 'if (true ||');
    // Un parcours posé à la main (99 colis passés) survit au lancement, pour ses seuls essais (cookie « parcours=garde »).
    if (req.headers.cookie?.includes('parcours=garde')) {
      remplacer('const clos = cloreSans();', 'const clos = null;');
      remplacer("if (!enSans && ecran !== 'reglages' && Object.keys(parcours).length) cloreSans();", '');
    }
    return texte;
  }
  // Les deux indices normaux du colis du jour viennent avec son ouverture : sans paliers, ils fausseraient tous les comptes.
  if (chemin === '/js/indice.js' && req.headers.cookie?.includes('paliers=non')) { const texte = String(corps); assert.equal(texte.split('NORMAUX_DU_JOUR = 2').length, 2); return texte.replace('NORMAUX_DU_JOUR = 2', 'NORMAUX_DU_JOUR = 0'); }
  // Sans paliers, le camion et le Sans faute sont ouverts en entier, comme les modes.
  if (chemin === '/js/defis.js' && req.headers.cookie?.includes('paliers=non')) { const texte = String(corps); assert.equal(texte.split('seriesOuvertes = (p, mode, lot) =>').length, 2); return texte.replace('seriesOuvertes = (p, mode, lot) =>', 'seriesOuvertes = (p, mode, lot) => 20 ||'); }
  if (chemin !== '/js/paliers.js' || !req.headers.cookie?.includes('paliers=non')) return corps;
  return [['atteint = (p, id) =>', 'atteint = () => true ||'], ['aAnnoncer = (p, manques = 0) =>', 'aAnnoncer = () => undefined &&'], ['offrir = (p, id) =>', 'offrir = (p, id) => p ||'], ['rushOuvert = (p, manques = 0) =>', 'rushOuvert = () => true ||'], ['collectionOuverte = (express) =>', 'collectionOuverte = () => true ||'], ['nouveau = (p, id) =>', 'nouveau = () => false &&']].reduce((texte, [avant, apres]) => {
    assert.equal(texte.split(avant).length, 2, avant);
    return texte.replace(avant, apres);
  }, String(corps));
}

let serveur, navigateur, url;
before(async () => {
  serveur = await servir(0, sansPaliers);
  url = `http://127.0.0.1:${serveur.address().port}/`;
  navigateur = await chromium.launch();
});
after(async () => {
  await navigateur?.close();
  serveur?.close();
});

// Largeur d'un téléphone étroit, au doigt ; toute erreur de page fait échouer le test.
async function ouvrir(chemin = '', options = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, ...options });
  const page = await contexte.newPage();
  // Hors des tests du tutoriel, on part d'un joueur qui l'a déjà vu : sinon le niveau 1 n'accepte qu'un coup.
  if (!options.tuto) await page.addInitScript(() => localStorage.getItem('rush-parcels') ?? localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["tuto","tuto-pal","tuto-fra","tuto-dou"]}'));
  // Médailles déjà annoncées, sauf dans leurs tests : sinon leur fiche s'ouvrirait par-dessus les autres essais.
  if (!options.medailles) await page.addInitScript((ids) => localStorage.getItem('rush-parcels-medailles-2') ?? localStorage.setItem('rush-parcels-medailles-2', ids), TOUTES);
  // De même pour les articles de la collection : 9999 Express déjà annoncés.
  if (!options.habits) await page.addInitScript(() => localStorage.getItem('rush-parcels-habits') ?? localStorage.setItem('rush-parcels-habits', '9999'));
  // Rappel de sauvegarde repoussé : les essais aux dates anciennes verraient sinon sa fiche par-dessus.
  if (!options.rappel) await page.addInitScript(() => localStorage.getItem('rush-parcels-export') ?? localStorage.setItem('rush-parcels-export', '{"vu":"9999-12-31"}'));
  if (!options.paliers) await contexte.addCookies([{ name: 'paliers', value: 'non', url }]);
  if (options.lancement) await contexte.addCookies([{ name: 'lancement', value: 'oui', url }]);
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  // Les niveaux se chargent après la page : sans attendre un écran, une fiche d'erreur ou la maintenance, un essai lirait du vide.
  for (const geste of ['goto', 'reload']) {
    const faire = page[geste].bind(page);
    page[geste] = async (...x) => { const r = await faire(...x); await page.waitForSelector('main > section:not([hidden]), #question[open], #maintenance:not([hidden])', { state: 'attached', timeout: 5000 }); return r; };
  }
  await page.goto(url + chemin);
  return { page, erreurs, fermer: async () => { assert.deepEqual(erreurs, []); await contexte.close(); } };
}

async function glisser(page, pieces, { piece, delta }, miroir = false) {
  const cible = page.locator('.piece').nth(piece);
  const cadre = await cible.boundingBox();
  const pas = (await page.locator('#plateau').evaluate((e) => e.clientWidth)) / 6;
  const x = cadre.x + cadre.width / 2;
  const y = cadre.y + cadre.height / 2;
  const v = pieces[piece].vertical;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (v ? 0 : (miroir ? -delta : delta) * pas), y + (v ? delta * pas : 0), { steps: 4 });
  await page.mouse.up();
}

async function resoudreNiveau(page, n) {
  let pieces = lireNiveau(niveaux[n - 1].g);
  for (const coup of resoudre(pieces)) {
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
  }
}

// Depuis un plateau en cours, l'accueil passe par la fiche de sortie.
async function versAccueil(page) {
  await page.locator('#retour').click();
  await page.locator('#question-non').click();
}

// Les réglages sont en accordéon : on ouvre la section avant de toucher à son contenu.
async function deplier(page, titre) {
  const s = page.locator('#ecran-reglages details').filter({ has: page.locator('summary b', { hasText: new RegExp(`^${titre}$`) }) });
  await s.waitFor();
  if (!(await s.evaluate((d) => d.open))) await s.locator('summary').click();
}

test('résoudre au minimum : tampon Express, niveau suivant ouvert, progression gardée', async () => {
  const { page, fermer } = await ouvrir('#tournees');
  const niveau2 = page.getByRole('button', { name: /^Niveau 2,/ });
  assert.equal(await niveau2.isDisabled(), true);
  await page.getByRole('button', { name: /^Niveau 1,/ }).click();
  await resoudreNiveau(page, 1);
  await page.locator('#victoire').waitFor();
  // Tout le panneau tient à l'écran, et les caisses restent nettes.
  await page.locator('#victoire').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  const bas = await page.locator('#rejouer').boundingBox();
  assert.ok(bas.y + bas.height <= 740, `Rejouer sous l’écran : ${bas.y + bas.height}`);
  assert.equal(await page.locator('.piece').nth(1).evaluate((e) => getComputedStyle(e).opacity), '1');
  assert.equal(await page.locator('#tampon').textContent(), 'Express');
  await page.reload();
  // Le niveau rouvert est à rejouer : le quitter propose la liste.
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.locator('#question-milieu').click();
  assert.equal(await niveau2.isDisabled(), false);
  await page.getByRole('button', { name: 'Niveau 1, livré, tampon Express' }).waitFor();
  await fermer();
});

test('annuler, recommencer et clavier', async () => {
  const { page, fermer } = await ouvrir('#tournees');
  await page.getByRole('button', { name: /^Niveau 1,/ }).click();
  const depart = lireNiveau(niveaux[0].g);
  const [coup] = resoudre(depart);
  const piece = page.locator('.piece').nth(coup.piece);
  const avant = await piece.boundingBox();
  await glisser(page, depart, coup);
  assert.equal(await page.locator('#coups').textContent(), '1');
  await page.getByRole('button', { name: 'Annuler' }).click();
  assert.equal(await page.locator('#coups').textContent(), '0'); // le coup est rendu
  await page.waitForTimeout(200);
  assert.deepEqual(await piece.boundingBox(), avant);
  await piece.press(depart[coup.piece].vertical ? (coup.delta < 0 ? 'ArrowUp' : 'ArrowDown') : coup.delta < 0 ? 'ArrowLeft' : 'ArrowRight');
  assert.equal(await page.locator('#coups').textContent(), '1');
  await page.locator('#recommencer').click();
  await page.locator('#question-oui').click(); // « Confirmer Recommencer » est actif d’office
  await page.locator('#coups', { hasText: '0' }).waitFor();
  assert.equal(await page.locator('#coups').textContent(), '0');
  await fermer();
});

// Une zone tactile plus haute que son cadre (les indices spéciaux fermés) se vérifie en touchant 23,5 px au-dessus et au-dessous du milieu.
const deborde = (e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [-23.5, 23.5].every((d) => document.elementFromPoint(x + width / 2, y + height / 2 + d) === e); };

test('les cibles tactiles font au moins 48 px sur les trois écrans', async () => {
  const { page, fermer } = await ouvrir();
  for (const chemin of ['', '#tournees', '#jeu/1', '#reglages']) {
    await page.goto(url + chemin);
    await page.locator('section:not([hidden])').waitFor();
    for (const b of await page.locator('button:visible:not(.piece)').all()) {
      const c = await b.boundingBox();
      assert.ok(c.width >= 47.9 && (c.height >= 47.9 || await b.evaluate(deborde)), `${chemin} ${await b.innerHTML()} ${c.width}x${c.height}`);
    }
  }
  // Une caisse fait une case moins son jeu de 4 px : la case, elle, doit atteindre 48 px.
  await page.goto(`${url}#jeu/1`);
  assert.ok((await page.locator('#plateau').evaluate((e) => e.clientWidth)) / 6 >= 48);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'défilement horizontal');
  await fermer();
});

test('thème, mention, version et double appui sur le logo', async () => {
  const { page, fermer } = await ouvrir('#reglages', { colorScheme: 'light' });
  const fond = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  assert.equal(await fond(), 'rgb(241, 230, 212)');
  await deplier(page, 'Affichage');
  await page.getByRole('button', { name: 'Sombre' }).click();
  assert.equal(await fond(), 'rgb(32, 22, 11)');
  await page.reload();
  assert.equal(await fond(), 'rgb(32, 22, 11)');
  assert.equal(await page.locator('#mention').textContent(), 'Fait par AntoniMan31/Claude Code');
  await deplier(page, 'À propos');
  assert.match(await page.locator('#version').textContent(), /^version \S+/);
  const logo = page.locator('#logo');
  await logo.click();
  await logo.click();
  assert.equal(await logo.getAttribute('data-couleur'), 'origine');
  await fermer();
});

test('effacer télécharge d’abord une sauvegarde, que l’import restaure', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await resoudreNiveau(page, 1);
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Ma progression');
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  // La sauvegarde est proposée, pas imposée : la fiche reste ouverte après.
  const [telechargement] = await Promise.all([page.waitForEvent('download'), page.locator('#question-sauver').click()]);
  const chemin = await telechargement.path();
  await page.locator('#question-oui').click();
  // Changer d'écran au même instant montrerait encore l'ancien compte : un doigt ne va pas si vite, l'essai si.
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem('rush-parcels')).meilleurs).length === 0);
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .bande-chapitre i', { hasText: /^0 \/ 20$/ }).waitFor({ timeout: 5000 });
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Ma progression');
  // Lecture ralentie exprès : sans attendre la fin de l'import, le test échouait une fois de temps en temps.
  await page.evaluate(() => {
    const lire = File.prototype.text;
    File.prototype.text = function () { return new Promise((ok) => setTimeout(ok, 500)).then(() => lire.call(this)); };
  });
  await page.locator('#fichier').setInputFiles(chemin);
  // Le champ est vidé quand l'import est fini.
  await page.waitForFunction(() => document.querySelector('#fichier').value === '');
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .bande-chapitre i', { hasText: /^1 \/ 20$/ }).waitFor({ timeout: 5000 });
  await fermer();
});

test('une sauvegarde abîmée se voit à l’écran et est mise de côté', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{oups'));
  await page.reload();
  await page.locator('#question[open]', { hasText: 'Progression illisible' }).waitFor({ timeout: 5000 });
  assert.equal(await page.evaluate(() => localStorage.getItem('rush-parcels-abimee')), '{oups');
  await fermer();
});

test('suivre les indices : ombre et consigne visibles, pas de tampon Express', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  let pieces = lireNiveau(niveaux[0].g);
  for (let n = 0; n < niveaux[0].m; n++) {
    await page.getByRole('button', { name: 'Indice' }).click();
    await page.locator('#question-oui').click();
    await page.locator('.fantome').waitFor();
    assert.equal(await page.locator('#guide-titre').textContent(), 'Indice');
    assert.match(await page.locator('#guide-texte').textContent(), /^\d cases? vers l[ea] \w+\.$/); // le coup, sans numéro de caisse
    assert.match(await page.locator('#guide-lu').textContent(), /^(Colis express|Caisse \d+)\s: $/);
    assert.equal(await page.locator('#guide-bouton').isVisible(), false);
    const coup = resoudre(pieces)[0];
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
    assert.equal(await page.locator('.fantome').count(), 0);
  }
  assert.equal(await page.locator('#tampon').textContent(), 'Standard');
  await fermer();
});

test('accueil : le carton reprend la partie', async () => {
  const { page, fermer } = await ouvrir();
  await reglage(page, { meilleurs: { 81: niveaux[80].m } }); // un colis livré au cinquième chapitre : il est ouvert
  await page.getByRole('button', { name: /Tournées/ }).click();
  // Une page par chapitre : le cinquième s’atteint par la barre du bas.
  await page.locator('#chapitres button').nth(4).click();
  await page.getByRole('heading', { name: 'Tournée 5' }).waitFor();
  await page.locator('#retour').click();
  await page.getByRole('button', { name: /^livrer le niveau/i }).click();
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.locator('#titre').textContent(), 'Niveau 1');
  await fermer();
});

test('palettes : ouvert dès le départ, progression à part', async () => {
  const palettes = (await import('../levels-palettes.json', { with: { type: 'json' } })).default;
  const { page, fermer } = await ouvrir();
  await page.getByRole('button', { name: /Palettes/ }).click();
  await page.getByRole('button', { name: /^Niveau 1,/ }).click();
  await page.locator('#plateau .palette').first().waitFor();
  // Présent dans la page ne veut pas dire visible : l'image doit se charger.
  await page.evaluate(async () => {
    const image = new Image();
    image.src = getComputedStyle(document.querySelector('.palette')).backgroundImage.slice(5, -2);
    await image.decode();
  });
  // Aucun libellé ne dépasse de son bouton.
  for (const b of await page.locator('#actions button').all()) {
    assert.ok(await b.evaluate((e) => e.scrollWidth <= e.clientWidth), await b.textContent());
  }
  let pieces = lireNiveau(palettes[0].g);
  for (const coup of resoudre(pieces)) {
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
  }
  assert.equal(await page.locator('#tampon').textContent(), 'Express');
  await page.getByRole('button', { name: 'Retour' }).click();
  // La liste se redessine après le changement d'adresse : on attend le texte au lieu de le lire aussitôt.
  await page.locator('#liste-palettes .bande-chapitre i', { hasText: /^1 \/ 20$/ }).waitFor({ timeout: 5000 });
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .bande-chapitre i', { hasText: /^0 \/ 20$/ }).waitFor({ timeout: 5000 });
  await fermer();
});

test('indices limités : le compteur baisse, le cinquième Express en rend un, à zéro rien n’est montré', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  // Quatre Express déjà dans la tournée : celui du niveau 1 sera le cinquième.
  await reglage(page, { meilleurs: Object.fromEntries([2, 3, 4, 5].map((n) => [n, niveaux[n - 1].m])) });
  await page.locator('.piece').first().waitFor();
  const bouton = page.locator('#indice');
  assert.equal(await bouton.getAttribute('aria-label'), 'Indice, 3 normaux');
  await bouton.click();
  await page.locator('#question-oui').click();
  await page.locator('.fantome').waitFor();
  await bouton.click(); // même position : déjà payé, donc sans question
  assert.equal(await page.locator('#question').isVisible(), false);
  assert.equal(await bouton.getAttribute('aria-label'), 'Indice, 2 normaux');
  await page.locator('#recommencer').isDisabled();
  await resoudreNiveau(page, 1);
  await page.reload();
  // L'essai aidé n'a pas donné d'Express ; on le rejoue sans indice.
  await resoudreNiveau(page, 1);
  await page.locator('#victoire.posee').waitFor();
  assert.match(await page.locator('#res-lignes').innerText(), /\+1 indice\s+Record battu\s: 3 → 2/); // l'essai aidé comptait un coup de plus
  assert.equal(await bouton.getAttribute('aria-label'), 'Indice, 3 normaux');
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"utilises":3,"vus":["tuto"]}'));
  await page.reload();
  await bouton.click();
  assert.equal(await page.locator('.fantome').count(), 0);
  assert.equal(await page.locator('#question-titre').textContent(), 'Plus d’indice');
  await fermer();
});

test('colis du jour : depuis l’accueil, à la date de Paris, avec série', async () => {
  const colis = (await import('../levels-jour.json', { with: { type: 'json' } })).default;
  const { colisDu, dateParis } = await import('../js/jour.js');
  const { page, fermer } = await ouvrir();
  const n = colisDu(colis, dateParis(new Date()));
  await page.getByRole('button', { name: /Colis du jour/ }).click();
  await page.locator('#jouer-jour:visible, #jouer-talon:visible').click();
  await page.locator('#plateau .piece').first().waitFor();
  let pieces = lireNiveau(n.g);
  for (const coup of resoudre(pieces)) {
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
  }
  assert.equal(await page.locator('#tampon').textContent(), 'Express');
  assert.equal(await page.locator('#suivant').isVisible(), false);
  // Retour mène au calendrier, puis à l'accueil.
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.locator('#serie', { hasText: '1 j' }).waitFor({ timeout: 5000 });
  await page.locator('#retour').click();
  await page.locator('#mode-jour', { hasText: 'série\u00a0: 1' }).waitFor({ timeout: 5000 });
  await fermer();
});

test('sons et vibrations : joués au coup, coupés par les réglages', async () => {
  const { page, fermer } = await ouvrir();
  // Le navigateur d'essai ne fait ni bruit ni vibration : on compte les demandes.
  await page.addInitScript(() => {
    window.appels = { son: 0, vibre: 0 };
    navigator.vibrate = () => { window.appels.vibre += 1; return true; };
    const creer = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () { window.appels.son += 1; return creer.call(this); };
  });
  const jouerUnCoup = async () => {
    await page.goto(`${url}#tournees`);
    await page.reload();
    await page.getByRole('button', { name: /^Niveau 1,/ }).click();
    const depart = lireNiveau(niveaux[0].g);
    await glisser(page, depart, resoudre(depart)[0]);
    return page.evaluate(() => window.appels);
  };
  const avec = await jouerUnCoup();
  assert.ok(avec.son > 0 && avec.vibre > 0, JSON.stringify(avec));
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Sons et vibrations');
  await page.getByRole('button', { name: /^Sons/ }).last().click();
  await page.getByRole('button', { name: 'Vibrations' }).click();
  assert.deepEqual(await jouerUnCoup(), { son: 0, vibre: 0 });
  await fermer();
});

test('tutoriel : pas à pas au niveau 1, seul le coup montré est accepté, puis plus jamais', async () => {
  const { page, fermer } = await ouvrir('', { tuto: true });
  await page.goto(`${url}#jeu/1`);
  await page.locator('#guide').waitFor();
  const depart = lireNiveau(niveaux[0].g);
  const solution = resoudre(depart);
  assert.match(await page.locator('#guide').innerText(), new RegExp(`étape 1 sur ${solution.length}`, 'i'));
  const autre = coupsPossibles(depart).find((c) => c.piece !== solution[0].piece);
  await glisser(page, depart, autre);
  assert.equal(await page.locator('#coups').textContent(), '0');
  let pieces = depart;
  for (const coup of solution) {
    await glisser(page, pieces, coup);
    pieces = deplacer(pieces, coup);
    await page.waitForTimeout(200);
  }
  assert.equal(await page.locator('#guide').isVisible(), false);
  await page.goto(`${url}#jeu/1`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#guide').isVisible(), false);
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Revoir un tutoriel');
  await deplier(page, 'Revoir un tutoriel');
  await page.getByRole('button', { name: 'Tournées', exact: true }).click();
  await page.locator('#guide').waitFor();
  await page.getByRole('button', { name: 'Passer le tuto' }).click();
  assert.equal(await page.locator('#guide').isVisible(), false);
  await fermer();
});

test('consigne de mode : au premier passage seulement', async () => {
  const { page, fermer } = await ouvrir('#dou/1');
  await page.getByRole('button', { name: 'Compris' }).click();
  assert.equal(await page.locator('#guide').isVisible(), false);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#guide').isVisible(), false);
  await fermer();
});

test('collection : verrouillée au départ, habillages appliqués après 10 Express : caisses et colis, puis leur thème', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#collection`);
  await page.locator('#rayons button', { hasText: 'Caisses' }).click();
  const carte = (nom) => page.getByRole('button', { name: new RegExp(`^${nom}`) });
  assert.match(await carte('Courrier').textContent(), /5 Exp/);
  const meilleurs = Object.fromEntries(niveaux.slice(0, 10).map((n, i) => [i + 1, n.m]));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m })), meilleurs);
  await page.reload();
  const onglet = (nom) => page.locator('#rayons button', { hasText: nom }).click();
  for (const [rayon, nom] of [['Caisses', 'Courrier'], ['Express', 'Enveloppe'], ['Thèmes', 'Bureau de tri']]) { await onglet(rayon); await carte(nom).click(); }
  await onglet('Caisses');
  assert.match(await carte('Conteneur').textContent(), /15 Exp/);
  assert.equal(await page.locator('html').getAttribute('data-ambiance'), 'tri');
  await page.goto(`${url}#jeu/11`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('.piece.express.colis-recommande').count(), 1);
  assert.ok(await page.locator('.piece.caisse-postal').count() > 0);
  await fermer();
});

test('hors ligne : après une première visite, le jeu s’ouvre sans réseau', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.context().setOffline(true);
  await page.reload();
  await page.locator('#jouer').click();
  await page.locator('.piece').first().waitFor();
  await fermer();
});

test('partie en cours : retrouvée après rechargement, oubliée après « Recommencer »', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  const depart = lireNiveau(niveaux[0].g);
  await glisser(page, depart, resoudre(depart)[0]);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#coups').textContent(), '1');
  await page.locator('#recommencer').click();
  await page.locator('#question-oui').click();
  await page.locator('#coups', { hasText: '0' }).waitFor(); // la réponse est traitée après la fermeture du panneau
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#coups').textContent(), '0');
  await fermer();
});

test('calendrier : seul aujourd’hui se joue, les jours passés et l’avenir sont fermés', async () => {
  const { page, fermer } = await ouvrir();
  await page.clock.setFixedTime(new Date('2026-12-27T12:00:00Z'));
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["jour"],"depuis":"2026-12-01"}'));
  await page.goto(`${url}#calendrier`);
  await page.reload();
  await page.locator('#calendrier button').first().waitFor();
  assert.equal(await page.locator('#calendrier button').count(), 31);
  assert.deepEqual(await page.locator('#calendrier button:not(:disabled)').evaluateAll((l) => l.map((b) => b.querySelector('.milieu').textContent)), ['27']);
  await page.getByRole('button', { name: /^Dimanche 27\/12/ }).click();
  await page.locator('#plateau .piece').first().waitFor();
  assert.deepEqual([await page.locator('#titre').textContent(), await page.locator('#sous-titre').innerText()], ['Colis du jour', 'Dimanche 27/12 · essai 1/4']);
  await page.getByRole('button', { name: 'Retour' }).click();
  await page.locator('#question-milieu').click();
  await page.locator('#calendrier').waitFor();
  for (const date of ['2026-12-28', '2026-12-26']) {
    await page.goto(`${url}#jour/${date}`);
    await page.locator('#jouer').waitFor(); // l’adresse d’un jour fermé ramène à l’accueil
  }
  await fermer();
});

test('statistiques : depuis l’accueil, avec les totaux', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: m } })), niveaux[0].m);
  await page.reload();
  await page.getByRole('button', { name: 'Bureau' }).click();
  await page.getByRole('button', { name: /Statistiques/ }).click();
  await page.locator('#stat-livres', { hasText: '1' }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#stat-express').textContent(), '1');
  await fermer();
});

test('colis : chaque pièce mobile porte son dessin', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('.piece > svg').count(), await page.locator('.piece').count());
  // Le colis express porte exactement le dessin de l'habillage choisi, et aucune caisse ne le porte.
  const chevrons = 'M62 15l13 13-13 13M80 15l13 13-13 13';
  assert.equal(await page.locator(`.piece.express path[d="${chevrons}"]`).count(), 2);
  assert.equal(await page.locator(`.piece:not(.express) path[d="${chevrons}"]`).count(), 0);
  await fermer();
});

test('victoire : aucune animation de camion sur le plateau', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  let pieces = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(pieces)) {
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
  }
  await page.locator('#victoire').waitFor(); // fondu après le tampon
  assert.equal(await page.locator('.livraison').count(), 0);
  await fermer();
});

test('écran de jeu : bordereau avec la case visée, et place du niveau dans sa tournée', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  const visee = page.locator('#bordereau [aria-current="true"]');
  assert.match(await visee.textContent(), /Express/);
  assert.equal(await page.locator('#sous-titre').textContent(), 'Tournée 1 · 1/20');
  await page.locator('#indice').click();
  await page.locator('#question-oui').click();
  await page.locator('.fantome').waitFor();
  assert.match(await visee.textContent(), /Standard/);
  await fermer();
});

test('écrans en bordereau : accueil, tournées et colis du jour', async () => {
  const { page, fermer } = await ouvrir();
  await page.locator('#fiche-depart .entete', { hasText: 'Bordereau n° 0001' }).waitFor({ timeout: 5000 });
  await page.goto(`${url}#tournees`);
  await page.locator('#chapitres button').nth(1).click({ timeout: 5000 });
  assert.match(await page.locator('#question[open]').innerText(), /Finis d’abord la Tournée 1/); // chapitre encore fermé
  await page.goto(`${url}#calendrier`);
  await page.locator('#seuils-jour li').first().waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#seuils-jour li').count(), 3);
  await fermer();
});

test('victoire, collection, statistiques et réglages en fiches', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  let pieces = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(pieces)) {
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
  }
  await page.locator('#victoire .accuse', { hasText: 'Colis expédié' }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#res-coups').textContent(), String(niveaux[0].m));
  for (const [hash, fiches] of [['collection', 2], ['stats', 26], ['reglages', 8]]) {
    await page.goto(`${url}#${hash}`);
    await page.locator(`#ecran-${hash} .fiche:visible`).first().waitFor({ timeout: 5000 });
    assert.equal(await page.locator(`#ecran-${hash} .fiche`).count(), fiches, hash);
  }
  await fermer();
});

test('le camion part : une série de cinq colis, temps gardé par série, partie normale intacte', async () => {
  const { page, fermer } = await ouvrir();
  await page.locator('[data-vue=defis]').click();
  await page.locator('#lignes-camion button[data-mode=tournees]').click();
  // Au premier passage le guide prend la place des séries : on le ferme d’abord.
  await page.locator('#compris-chrono').click();
  await page.locator('#series button').first().waitFor(); // l’écran se remplit après le changement d’adresse
  assert.equal(await page.locator('#series button').count(), 20);
  await page.getByRole('button', { name: /^Série 1,/ }).click();
  await page.getByRole('button', { name: 'Départ' }).click();
  // Décompte : le premier plateau est déjà là, figé, et le chrono attend que le rideau soit levé.
  await page.locator('#decompte', { hasText: '3' }).waitFor({ timeout: 5000 });
  assert.ok(await page.locator('.piece').count() > 1);
  assert.equal(await page.locator('button.piece:enabled').count(), 0);
  await page.locator('#decompte.bouge').waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#temps').textContent(), '0:00');
  await page.locator('#decompte').waitFor({ state: 'hidden', timeout: 5000 });
  assert.ok(await page.locator('button.piece:enabled').count() > 1);
  for (const [i, n] of series(niveaux)[0].entries()) {
    await page.locator(`#etapes li:nth-child(${i + 1})[aria-current]`).waitFor({ timeout: 5000 });
    assert.equal(await page.locator('#indice').isVisible(), false);
    let pieces = lireNiveau(niveaux[n - 1].g);
    await page.waitForTimeout(200);
    for (const coup of resoudre(pieces)) {
      await glisser(page, pieces, coup);
      pieces = jouer(pieces, coup);
    }
  }
  await page.locator('#victoire.posee', { hasText: 'Cinq colis à bord' }).waitFor({ timeout: 5000 });
  assert.ok(JSON.parse(await page.evaluate(() => localStorage.getItem('rush-parcels'))).series['tournees-1'] > 0);
  assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('rush-parcels'))).meilleurs, {});
  await fermer();
});

test('caisse fragile : un seul déplacement, rendu par Annuler', async () => {
  const { page, fermer } = await ouvrir();
  await page.getByRole('button', { name: /Caisse fragile/ }).click();
  await page.getByRole('button', { name: /^Niveau 1,/ }).click();
  await page.locator('.piece.unique').waitFor({ timeout: 5000 });
  const g = JSON.parse(await (await page.request.get(`${url}levels-fragiles.json`)).text())[0].g;
  let pieces = lireNiveau(g);
  const i = pieces.findIndex((p) => p.fragile);
  // La solution ne la déplace pas forcément : on avance jusqu'à ce qu'elle ait un coup libre, puis on le joue.
  const solution = resoudre(pieces);
  let k = 0;
  while (!coupsPossibles(pieces).some((c) => c.piece === i)) {
    await glisser(page, pieces, solution[k]);
    pieces = jouer(pieces, solution[k]);
    k += 1;
  }
  await glisser(page, pieces, coupsPossibles(pieces).find((c) => c.piece === i));
  await page.locator('.piece.unique.usee').waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Annuler' }).click();
  assert.equal(await page.locator('.piece.unique.usee').count(), 0);
  await fermer();
});

test('double livraison : deux quais, le premier colis part, Annuler le ramène', async () => {
  const { page, fermer } = await ouvrir();
  await page.getByRole('button', { name: /Double livraison/ }).click();
  await page.getByRole('button', { name: /^Niveau 1,/ }).click();
  await page.locator('button.express').nth(1).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#plateau .quai:visible').count(), 2);
  let pieces = lireNiveau(JSON.parse(await (await page.request.get(`${url}levels-doubles.json`)).text())[0].g);
  let annule = false;
  for (const c of resoudre(pieces)) {
    await glisser(page, pieces, c);
    const avant = pieces;
    pieces = jouer(pieces, c);
    if (!annule && pieces.some((p) => p.parti) && !pieces.every((p, i) => i > 1 || p.parti)) {
      await page.locator('button.express.sorti').waitFor({ timeout: 5000 });
      await page.getByRole('button', { name: 'Annuler' }).click();
      assert.equal(await page.locator('button.express.sorti').count(), 0);
      await page.waitForTimeout(500); // le colis revient en glissant : attendre qu'il soit en place
      await glisser(page, avant, c);
      annule = true;
    }
  }
  await page.locator('#victoire').waitFor({ timeout: 5000 });
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#plateau .quai:visible').count(), 1);
  await fermer();
});

test('accueil : icônes, aperçu du niveau aux habillages choisis', async () => {
  const { page, fermer } = await ouvrir();
  const meilleurs = Object.fromEntries(niveaux.slice(0, 90).map((n, i) => [i + 1, n.m]));
  await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs, caisse: 'bois', colis: 'avion' }));
  await page.reload();
  await page.locator('#apercu svg').first().waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#apercu > span').count(), lireNiveau(niveaux[90].g).length);
  assert.match(await page.locator('#apercu').innerHTML(), /M62 15l13 13-13 13M80 15l13 13-13 13/);
  assert.match(await page.locator('#apercu').innerHTML(), /LOT/);
  assert.equal(await page.locator('#fiche-depart .codebarres').isVisible(), true);
  assert.equal(await page.locator('#avancee i').count(), 20);
  assert.equal(await page.locator('#ecran-accueil .modes button .icone').count(), 4);
  await fermer();
});

test('quai : un volet à deux battants pris dans le mur, à la rangée du colis et dans l’écran', async () => {
  for (const [chemin, tailles] of [['#jeu/1', [[320, 568], [412, 891], [1280, 800]]], ['#dou/1', [[360, 740]]]]) {
    for (const [width, height] of tailles) {
      const { page, fermer } = await ouvrir(chemin, { viewport: { width, height } });
      const quais = page.locator('#plateau .quai:visible');
      const p = await page.locator('#plateau').evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, bord: e.clientLeft, pas: e.clientWidth / 6 }; });
      const rangees = chemin === '#jeu/1' ? [2] : [1, 4];
      assert.equal(await quais.count(), rangees.length);
      for (const [i, rangee] of rangees.entries()) {
        const q = await quais.nth(i).boundingBox();
        // Prise dans le cadre rayé, elle recouvre aussi son filet intérieur de 2 px.
        assert.ok(Math.abs(q.x + 2 - (p.x + p.width - p.bord)) < 1, `${width} : ${q.x} au lieu de ${p.x + p.width - p.bord}`);
        assert.ok(q.x + q.width <= width, `${width} : le quai sort de l’écran`);
        assert.ok(Math.abs(q.y + q.height / 2 - (p.y + p.bord + p.pas * (rangee + 0.5))) < 1);
        assert.equal(await quais.nth(i).locator('.battant').count(), 2);
      }
      await fermer();
    }
  }
});

test('écran de jeu : record, avancement de la tournée et gros boutons', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 5 } }));
  await page.goto(`${url}#jeu/1`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#score-note').innerText(), 'Ton record\u00a0: 5');
  // 48 px et non plus 72 : les gestes sont passés dans la barre du bas (demande d’Antoni, aucun défilement) ;
  // 48 reste le seuil tactile du dépôt.
  assert.ok((await page.locator('#annuler').boundingBox()).height >= 48);
  await page.goto(`${url}#dou/1`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#score-note').isVisible(), false, 'pas de record\u00a0: rien à en dire');
  await fermer();
});

test('aperçu de l’accueil : pas de quai, il mordait sur le texte', async () => {
  const { page, fermer } = await ouvrir();
  await page.locator('#apercu svg').first().waitFor();
  assert.equal(await page.locator('#apercu').evaluate((e) => getComputedStyle(e, '::after').content), 'none');
  assert.equal(await page.locator('#apercu .quai, #apercu .battant').count(), 0); // ni volet : juste le carré (demande d’Antoni)
  await fermer();
});

test('victoire : le tampon tombe, le colis géant apparaît, chaque chose dite une seule fois', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":5},"vus":["tuto"]}'));
  await page.goto(`${url}#jeu/1`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#victoire').waitFor();
  assert.equal(await page.locator('#victoire').evaluate((e) => getComputedStyle(e).animationName), 'fondu');
  assert.equal(await page.locator('#saute').textContent(), 'Express');
  await page.locator('#victoire.posee').waitFor();
  assert.match((await page.locator('#res-lignes').innerText()).replace(/\s+/g, ' '), new RegExp(`^Indice dans 4 Express Record battu : 5 → ${niveaux[0].m} Caisses « Courrier » encore 4 Express$`));
  assert.deepEqual(await page.locator('#vers-chapitre > span').allTextContents(), ['Tournée 1', '1 livré']);
  assert.equal(await page.locator('#sous-titre').isVisible(), false, 'le bouton du chapitre dit déjà la place');
  // innerText : seulement ce qui se lit à l'écran, en-tête et barre compris.
  const vu = await page.evaluate(() => ['.tete-page, header', '#victoire', '#choix-victoire'].map((q) => document.querySelector(q)?.innerText ?? '').join(' '));
  assert.doesNotMatch(vu, /minimum|N°/i);
  assert.equal(vu.match(/tournée/gi).length, 1, vu);
  assert.equal(vu.match(/\bcoups?\b/gi).length, 1, vu);
  assert.match(await page.locator('#victoire').getAttribute('aria-label'), /^Colis expédié\. .* tampon Express, minimum \d+\. Indice dans 4 Express, Record battu/);
  await page.locator('#rejouer').click();
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  assert.equal(await page.locator('#sous-titre').isVisible(), true, 'il revient avec la partie');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.locator('.saute').isVisible(), false);
  await fermer();
});

test('limite de coups : Annuler rend le coup, défaite au dernier, Recommencer repart à zéro', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  // La limite n'est écrite nulle part, ni en jeu ni à la défaite.
  assert.doesNotMatch(await page.locator('#fiche-score').innerText(), /\/\s*15/);
  let etat = lireNiveau(niveaux[0].g);
  const aller = resoudre(etat)[0];
  for (let i = 1; i <= 15; i++) {
    // Une caisse fait l'aller-retour : chaque glissement est un vrai coup.
    const coup = i % 2 ? aller : { ...aller, delta: -aller.delta };
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
    assert.equal(await page.locator('#coups').textContent(), String(i));
    if (i === 14) {
      await page.getByRole('button', { name: 'Annuler' }).click();
      assert.equal(await page.locator('#coups').textContent(), '13', 'le coup est rendu');
      await page.reload();
      await page.locator('.piece').first().waitFor();
      assert.equal(await page.locator('#coups').textContent(), '13', 'même après un rechargement');
      etat = jouer(etat, { ...coup, delta: -coup.delta });
      await glisser(page, etat, coup);
      etat = jouer(etat, coup);
      assert.equal(await page.locator('#defaite').isVisible(), false, 'pas de défaite avant le 15e');
    }
    await page.waitForTimeout(200);
  }
  await page.locator('#defaite').waitFor();
  assert.match(await page.locator('#defaite').innerText(), /non livré/i);
  assert.equal(await page.locator('#def-coups').textContent(), '15');
  assert.doesNotMatch(await page.locator('#defaite').innerText(), /\/\s*15/);
  await page.reload();
  await page.locator('#defaite').waitFor();
  await page.locator('#reprendre').click(); // « Recommencer » de la défaite, dans la barre du bas
  assert.equal(await page.locator('#coups').textContent(), '0');
  assert.equal(await page.locator('#defaite').isVisible(), false);
  await fermer();
});

test('chapitres : palettes, caisses fragiles et doubles livraisons de vingt, nommés comme leur mode', async () => {
  const { page, fermer } = await ouvrir('#palettes');
  for (const [hash, nom, court] of [['palettes', 'Palette', 'pal'], ['fragiles', 'Caisse fragile', 'fra'], ['doubles', 'Double livraison', 'dou']]) {
    await page.goto(`${url}#${hash}`);
    const titres = page.locator(`#liste-${hash} h2`);
    await titres.first().waitFor();
    assert.equal(await page.locator('#chapitres button').count(), 5);
    assert.match(await titres.first().innerText(), new RegExp(`${nom}\\s+1`, 'i'));
    await page.locator('#chapitres button').nth(1).click();
    assert.match(await page.locator(`#liste-${hash} .bande-chapitre`).innerText(), /0 \/ 20/);
    await page.goto(`${url}#${court}/1`);
    await page.locator('.piece').first().waitFor();
    assert.equal(await page.locator('#sous-titre').textContent(), `${nom} 1 · 1/20`);
  }
  await fermer();
});

test('chapitres : pas de cadre autour des cadres, comme les tournées', async () => {
  const { page, fermer } = await ouvrir('#palettes');
  for (const hash of ['palettes', 'fragiles', 'doubles']) {
    await page.goto(`${url}#${hash}`);
    await page.locator(`#liste-${hash} h2`).first().waitFor();
    assert.equal(await page.locator(`.fiche #liste-${hash}`).count(), 0, hash);
  }
  await fermer();
});

test('tutoriels des modes : guidés en entier au niveau 1, puis plus jamais, et revus depuis Réglages', async () => {
  const lots = [['pal', '../levels-palettes.json'], ['fra', '../levels-fragiles.json'], ['dou', '../levels-doubles.json']];
  const { page, fermer } = await ouvrir('', { tuto: true });
  for (const [court, fichier] of lots) {
    const lot = (await import(fichier, { with: { type: 'json' } })).default;
    await page.goto(`${url}#${court}/1`);
    await page.locator('#guide').waitFor();
    let pieces = lireNiveau(lot[0].g);
    const solution = resoudre(pieces);
    assert.match(await page.locator('#guide').innerText(), new RegExp(`étape 1 sur ${solution.length}`, 'i'), court);
    for (const coup of solution) {
      await glisser(page, pieces, coup);
      pieces = deplacer(pieces, coup);
      await page.waitForTimeout(500);
    }
    await page.locator('#victoire').waitFor();
    await page.reload();
    await page.locator('.piece').first().waitFor();
    assert.equal(await page.locator('#guide').isVisible(), false, court);
  }
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Revoir un tutoriel');
  await page.getByRole('button', { name: 'Caisse fragile', exact: true }).click();
  await page.locator('#guide', { hasText: /étape 1/i }).waitFor();
  await fermer();
});

test('consignes des défis : au premier passage seulement', async () => {
  const { page, fermer } = await ouvrir('#chrono');
  const carte = page.locator('#guide-chrono');
  await carte.getByRole('button', { name: 'Compris' }).click();
  assert.equal(await carte.isVisible(), false);
  await page.reload();
  await page.locator('#depart').waitFor();
  assert.equal(await carte.isVisible(), false);
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  await page.goto(`${url}#jour/${date}`);
  await page.locator('#guide').getByRole('button', { name: 'Compris' }).click();
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#guide').isVisible(), false);
  await fermer();
});

test('défaite : le plateau ne saute pas, le tampon frappe, puis l’écran apparaît en fondu', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  const depart = lireNiveau(niveaux[0].g);
  // Une caisse fait l'aller-retour : quatorze vrais coups, retour au départ.
  const coup = resoudre(depart)[0];
  const retour = { ...coup, delta: -coup.delta };
  for (let i = 1; i <= 14; i++) {
    if (i % 2) await glisser(page, depart, coup);
    else await glisser(page, jouer(depart, coup), retour);
    await page.waitForTimeout(200);
  }
  const avant = await page.locator('#plateau').boundingBox();
  await glisser(page, depart, coup);
  assert.deepEqual(await page.locator('#plateau').boundingBox(), avant);
  assert.equal(await page.locator('#saute').textContent(), 'Non livré');
  assert.equal(await page.locator('#defaite').isVisible(), false);
  await page.locator('#defaite').waitFor();
  assert.equal(await page.locator('#defaite').evaluate((e) => getComputedStyle(e).animationName), 'fondu');
  await fermer();
});

test('statistiques : registre avec total, prochain déblocage, tampons, modes et records', async () => {
  const { page, fermer } = await ouvrir('#stats');
  await page.locator('#stats-vides').waitFor();
  assert.match(await page.locator('#stat-prochain').textContent(), /Encore 5 Express pour les caisses.*Courrier/);
  assert.equal(await page.locator('#stat-modes > div').count(), 5);
  assert.equal(await page.locator('#stat-modes .icone').count(), 5);
  assert.equal(await page.locator('#stat-chrono').textContent(), '0 / 80');
  // Aucun tiret seul, sur aucune page, et « Livrer le niveau 1 » y mène.
  assert.doesNotMatch(await page.locator('#ecran-stats').textContent(), /[–—]/);
  assert.equal(await page.locator('#ecran-stats .scores .icone').count(), 39); // 3, 6 et 4 cases, les 8 des secondes moitiés et les 18 des pages « Jour » et « Détails » ; quatre chiffres sont passés dans les fiches de tête
  assert.equal(await page.locator('#stat-serie').textContent(), '0 j');
  await page.locator('#livrer-premier').click();
  await page.locator('#titre', { hasText: 'Niveau 1' }).waitFor();
  await fermer();
});

test('réglages : interrupteurs, tutoriels en grille, progression comptée et recherche de mise à jour', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  assert.equal(await page.locator('#ecran-reglages .fiche').count(), 8);
  assert.equal(await page.locator('#ecran-reglages .interrupteur').count(), 18);
  assert.equal(await page.locator('#ecran-reglages [data-revoir] .icone').count(), 4);
  assert.equal(await page.locator('#reg-colis').textContent(), '0 colis');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const bouton = page.getByRole('button', { name: 'Vérifier' });
  await deplier(page, 'À propos');
  await bouton.click();
  await page.locator('#maj-etat', { hasText: 'dernière version' }).waitFor();
  await page.context().setOffline(true);
  await bouton.click();
  await page.locator('#maj-etat', { hasText: 'Pas de réseau' }).waitFor();
  await fermer();
});

test('mode test : 7 touches sur la version ouvrent tout sans toucher à la progression', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  const lire = () => page.evaluate(() => localStorage.getItem('rush-parcels'));
  const sept = async () => {
    await deplier(page, 'À propos');
    for (let i = 0; i < 7; i++) await page.locator('#version').click();
    await page.waitForLoadState();
  };
  const avant = await lire();
  await deplier(page, 'À propos');
  for (let i = 0; i < 6; i++) await page.locator('#version').click();
  assert.equal(await page.locator('#bandeau-test').isVisible(), false);
  await page.waitForTimeout(1100);
  await sept();
  await page.locator('#bandeau-test').waitFor();

  await page.goto(`${url}#tournees`);
  await page.locator('#liste .niveaux button').first().waitFor();
  for (let i = 0; i < 5; i++) {
    await page.locator('#chapitres button').nth(i).click();
    assert.equal(await page.locator('#liste .niveaux button:disabled').count(), 0);
    assert.equal(await page.locator('#liste .niveaux button').count(), 20);
  }
  await page.goto(`${url}#collection`);
  await page.locator('#liste-collection button').first().waitFor();
  assert.equal(await page.locator('#liste-collection button[data-verrou]').count(), 0);
  await page.goto(`${url}#jeu/90`);
  await page.getByRole('button', { name: 'Indice, ∞ normaux, ∞ spéciaux' }).click(); // comme pour un joueur : la fiche demande lequel
  assert.equal(await carte(page, 'special').locator('small').textContent(), 'L’Express reste possible'); // stock illimité : rien à compter
  await carte(page, 'special').click();
  await page.locator('.fantome').waitFor();
  const apres = JSON.parse((await lire()) ?? '{}');
  assert.deepEqual([apres.utilises ?? 0, apres.speciales ?? {}], [0, {}]); // ni normal ni spécial débité

  await page.goto(`${url}#reglages`);
  await sept();
  assert.equal(await page.locator('#bandeau-test').isVisible(), false);
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .niveaux button').first().waitFor();
  assert.equal(await page.locator('#liste .niveaux button:not(:disabled)').count(), 1);
  assert.deepEqual(JSON.parse((await lire()) ?? '{}').meilleurs ?? {}, JSON.parse(avant ?? '{}').meilleurs ?? {});
  await fermer();
});

test('mode test : le bandeau a un bouton Quitter', async () => {
  const { page, fermer } = await ouvrir('#tournees');
  await page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
  await page.reload();
  const bouton = page.locator('#bandeau-test').getByRole('button', { name: 'Quitter' });
  assert.ok((await bouton.boundingBox()).height >= 48);
  await bouton.click();
  await Promise.all([page.waitForEvent('load'), page.locator('#question-oui').click()]);
  await page.locator('#liste .niveaux button').first().waitFor();
  assert.equal(await page.locator('#bandeau-test').isVisible(), false);
  assert.equal(await page.locator('#liste .niveaux button:not(:disabled)').count(), 1);
  await fermer();
});

test('animations : victoire en fondu sans saut du plateau', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  let pieces = lireNiveau(niveaux[0].g);
  const solution = resoudre(pieces);
  let avant;
  for (const coup of solution) {
    avant = await page.locator('#plateau').boundingBox();
    await glisser(page, pieces, coup);
    pieces = deplacer(pieces, coup);
    await page.waitForTimeout(200);
  }
  assert.deepEqual(await page.locator('#plateau').boundingBox(), avant);
  await page.locator('#victoire').waitFor();
  assert.equal(await page.locator('#victoire').evaluate((e) => getComputedStyle(e).animationName), 'fondu');
  await fermer();
});

test('animations : la caisse pulse au tutoriel et à l’indice, sauf animations réduites', async () => {
  const nom = (p, sel) => p.locator(sel).first().evaluate((e) => getComputedStyle(e).animationName);
  for (const [reducedMotion, attendu] of [['no-preference', 'pulse'], ['reduce', 'none']]) {
    const { page, fermer } = await ouvrir('#jeu/1', { tuto: true, reducedMotion });
    await page.locator('.piece.montree').waitFor();
    assert.equal(await nom(page, '.piece.montree'), attendu);
    await page.getByRole('button', { name: 'Passer le tuto' }).click();
    await page.getByRole('button', { name: /^Indice, / }).click();
    await page.locator('#question-oui').click();
    await page.locator('.fantome').waitFor();
    assert.equal(await nom(page, '.piece.indice'), attendu);
    await fermer();
  }
});

test('camion : après 3, 2, 1, les lames se rangent en 0,6 s, puis seulement les caisses se jouent et le temps part', async () => {
  const { page, fermer } = await ouvrir('#chrono');
  await page.locator('#depart').click();
  // La levée est plus courte que l'attente entre deux regards de Playwright : la page la suit à chaque image.
  const vu = await page.evaluate(() => new Promise((fin) => {
    const d = document.querySelector('#decompte'); const images = []; let debut = 0;
    const image = () => {
      if (d.classList.contains('bouge')) {
        debut ||= performance.now();
        const lames = [...d.querySelectorAll('.lame')];
        images.push({ rangees: lames.filter((l) => l.classList.contains('rangee')).length, lames: lames.length, libres: document.querySelectorAll('button.piece:enabled').length, temps: document.querySelector('#temps').textContent, fond: getComputedStyle(d).backgroundColor });
      } else if (debut) { setTimeout(() => fin({ images, duree: performance.now() - debut, cache: d.hidden, libres: document.querySelectorAll('button.piece:enabled').length, reste: d.querySelectorAll('.toile').length }), 0); return; }
      requestAnimationFrame(image);
    };
    image();
  }));
  const { images } = vu;
  assert.ok(images.length > 4 && images[0].lames > 8, JSON.stringify(vu));
  assert.ok(images.every((x, i) => x.libres === 0 && x.temps === '0:00' && x.fond === 'rgba(0, 0, 0, 0)' && (!i || x.rangees >= images[i - 1].rangees - 1)), JSON.stringify(images));
  assert.ok(images.some((x) => x.rangees > 0 && x.rangees < x.lames), 'une par une');
  assert.ok(vu.cache && vu.libres > 1 && vu.reste === 0 && vu.duree > 500 && vu.duree < 1100, `${vu.duree} ms`);
  await fermer();
});

test('tampon de fin : au milieu du plateau, sans jamais en déborder', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  let pieces = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(pieces)) {
    await glisser(page, pieces, coup);
    pieces = jouer(pieces, coup);
  }
  const boite = (s) => page.locator(s).boundingBox();
  const plateau = await boite('#plateau');
  const calque = await boite('.saute'); // mesuré pendant la chute du tampon
  assert.ok(calque.width <= plateau.width && calque.height <= plateau.height, `calque ${calque.width}×${calque.height}`);
  await page.waitForTimeout(800);
  const tampon = await boite('#saute');
  assert.ok(Math.abs(tampon.x + tampon.width / 2 - (plateau.x + plateau.width / 2)) <= 2);
  assert.ok(Math.abs(tampon.y + tampon.height / 2 - (plateau.y + plateau.height / 2)) <= 2);
  await fermer();
});

test('calendrier : le mode test ouvre les jours passés, et les mois d’avant se regardent', async () => {
  const { page, fermer } = await ouvrir();
  await page.clock.setFixedTime(new Date('2026-12-27T12:00:00Z'));
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["jour"],"depuis":"2026-11-24","jour":{"2026-11-24":99}}'));
  await page.goto(`${url}#calendrier`);
  await page.reload();
  await page.locator('#calendrier button').first().waitFor();
  const jour = (nom) => page.getByRole('button', { name: new RegExp(`^${nom}`) });
  const [avant, apres] = [page.getByRole('button', { name: 'Mois d’avant' }), page.getByRole('button', { name: 'Mois d’après' })];
  assert.equal(await page.locator('#calendrier button', { hasText: /^23/ }).getAttribute('class'), 'manque');
  assert.deepEqual([await avant.isDisabled(), await apres.isDisabled()], [false, true]);
  await avant.click();
  assert.equal(await page.locator('#mois').textContent(), 'Novembre 2026');
  assert.match(await page.locator('#primes-titre').textContent(), /novembre/);
  // On regarde, on ne rejoue pas : le jour livré et les manqués d'après se touchent, et ouvrent leur fiche, pas la partie.
  assert.deepEqual(await page.locator('#calendrier button:not(:disabled) .milieu').allTextContents(), ['24', '25', '26', '27', '28', '29', '30']);
  await page.locator('#calendrier button.manque').first().click();
  assert.match(await page.locator('#question[open]').innerText(), /25 novembre[\s\S]*minimum/);
  assert.equal(await page.evaluate(() => location.hash), '#calendrier');
  await page.getByRole('button', { name: 'Fermer' }).click();
  assert.deepEqual([await avant.isDisabled(), await apres.isDisabled()], [true, false], 'rien avant le premier colis');
  await page.locator('#calendrier button.differe').click();
  assert.match(await page.locator('#question[open]').innerText(), /24 novembre[\s\S]*tes coups/);
  assert.equal(await page.evaluate(() => location.hash), '#calendrier');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
  await page.reload();
  await page.locator('#calendrier button').first().waitFor();
  assert.equal(await page.locator('#mois').textContent(), 'Décembre 2026', 'on revient au mois en cours');
  assert.equal(await jour('Mercredi 23/12').isDisabled(), false);
  await fermer();
});

test('camion : un onglet par mode, chacun avec ses séries', async () => {
  const { page, fermer } = await ouvrir('#chrono');
  await page.locator('#compris-chrono').click();
  await page.getByRole('button', { name: 'Double', exact: true }).click();
  await page.getByRole('button', { name: /^Série 3,/ }).click();
  await page.getByRole('button', { name: 'Départ' }).click();
  // D'abord le voir : caché, le décompte l'est aussi avant que le plateau soit prêt.
  await page.locator('#decompte').waitFor({ timeout: 10000 });
  await page.locator('#decompte').waitFor({ state: 'hidden', timeout: 10000 });
  assert.equal(await page.locator('.piece.express').count(), 2);
  assert.equal(await page.locator('#sous-titre').textContent(), 'Double · série 3');
  await fermer();
});

test('accueil : compteurs, onglets, colis du jour en un toucher et prochain déblocage', async () => {
  const { page, fermer } = await ouvrir();
  const meilleurs = Object.fromEntries(niveaux.slice(0, 9).map((n, i) => [i + 1, n.m]));
  await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs, vus: ['jour'] }));
  await page.reload();
  await page.locator('#cpt-livres', { hasText: '9' }).waitFor({ state: 'attached', timeout: 5000 });
  assert.equal(await page.locator('#cpt-express').textContent(), '9');
  const visible = (s) => page.locator(s).isVisible();
  assert.deepEqual([await visible('#jouer'), await visible('#carte-jour'), await visible('#mode-chrono'), await visible('#mode-stats')], [true, true, false, false]);
  await page.locator('[data-vue=defis]').click();
  assert.deepEqual([await visible('#jouer'), await visible('#carte-jour'), await visible('#carte-mois'), await visible('#mode-chrono'), await visible('#mode-stats')], [false, false, true, true, false]);
  await page.getByRole('button', { name: 'Bureau' }).click();
  assert.deepEqual([await visible('#carte-jour'), await visible('#mode-chrono'), await visible('#mode-stats')], [false, false, true]);
  // Bureau en colis : plus de bon « encore N Express avant… », demandé par Antoni.
  assert.equal(await page.locator('#lignes-collection button').count(), 3);
  // La maison ramène à l'onglet quitté.
  await page.locator('#mode-stats').click();
  await page.locator('#retour').click();
  await page.locator('#mode-stats').waitFor();
  assert.equal(await visible('#jouer'), false);
  await page.getByRole('button', { name: 'Quai' }).click();
  await page.locator('#jouer-aujourdhui').click();
  await page.locator('#plateau .piece').first().waitFor();
  assert.match(page.url(), /#jour\/\d{4}-\d{2}-\d{2}$/);
  await fermer();
});

test('collection : essayage sur le plateau, un article verrouillé n’est pas gardé', async () => {
  const { page, fermer } = await ouvrir();
  const meilleurs = Object.fromEntries(niveaux.slice(0, 14).map((n, i) => [i + 1, n.m]));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m })), meilleurs);
  await page.reload();
  await page.goto(`${url}#collection`);
  await page.locator('#rayons button', { hasText: 'Caisses' }).click();
  await page.locator('#essai-plateau svg').first().waitFor({ timeout: 5000 });
  assert.match(await page.locator('#paliers').textContent(), /Encore 1 tampon Express.*caisses «\sConteneur\s».*colis «\sConteneur\s»/);
  assert.equal(await page.locator('#liste-collection li').count(), 8);
  const bois = page.getByRole('button', { name: /^Bois/ });
  await bois.click();
  // La couleur des planches, pas un mot : une réf peut remplacer celui d'une caisse.
  assert.match(await page.locator('#essai-plateau').innerHTML(), /#b98d55/);
  assert.match(await bois.textContent(), /Essai/);
  assert.equal(await bois.getAttribute('aria-pressed'), 'false');
  await page.locator('#rayons button', { hasText: 'Thèmes' }).click();
  await page.getByRole('button', { name: /^Port/ }).click();
  assert.equal(await page.locator('#essai').getAttribute('data-ambiance'), 'port');
  assert.equal(await page.locator('html').getAttribute('data-ambiance'), 'entrepot');
  assert.doesNotMatch(await page.evaluate(() => localStorage.getItem('rush-parcels')), /bois|port/);
  // L'essai s'oublie en quittant l'écran.
  await page.goto(`${url}#stats`);
  await page.locator('#ecran-stats .fiche:visible').first().waitFor();
  await page.goto(`${url}#collection`);
  await page.locator('#essai-plateau svg').first().waitFor();
  assert.doesNotMatch(await page.locator('#essai-plateau').innerHTML(), /#b98d55/);
  await fermer();
});

test('collection : un article verrouillé porte un cadenas et son seuil, pas un débloqué', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#collection`);
  await page.locator('#liste-collection button').first().waitFor();
  assert.equal(await page.locator('#liste-collection button[data-verrou] .cadenas svg').count(), 7);
  assert.equal(await page.locator('#liste-collection button[data-verrou] small.seuil').count(), 7);
  assert.equal(await page.locator('#liste-collection button:not([data-verrou]) .cadenas').count(), 0);
  await fermer();
});

test('collection : essayer un thème change le fond, le cadre et le motif de l’aperçu', async () => {
  const { page, fermer } = await ouvrir();
  await page.goto(`${url}#collection`);
  await page.locator('#essai-plateau svg').first().waitFor({ timeout: 5000 });
  const rendu = () => page.locator('#essai-plateau').evaluate((e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.borderTopColor, s.backgroundImage]; });
  const avant = await rendu();
  await page.locator('#rayons button', { hasText: 'Thèmes' }).click();
  await page.getByRole('button', { name: /^Port/ }).click(); // verrouillé
  const apres = await rendu();
  assert.notEqual(apres[0], avant[0]);
  assert.notEqual(apres[1], avant[1]);
  assert.match(apres[2], /repeating-linear-gradient/);
  await fermer();
});

test('accueil : l’icône à côté du titre sur deux lignes', async () => {
  const { page, fermer } = await ouvrir();
  const icone = page.locator('.marque .logo-jeu');
  await icone.waitFor({ timeout: 5000 });
  assert.equal(await icone.locator('.icone-mot').textContent(), 'RUSH');
  assert.ok((await icone.boundingBox()).width >= 80);
  const [rush, parcels] = [await page.locator('.marque em').boundingBox(), await page.locator('.marque strong').boundingBox()];
  assert.ok(parcels.y > rush.y + rush.height / 2, 'PARCELS sous RUSH');
  await fermer();
});

test('réglages : accordéon, toujours une section ouverte, le bon de réglages en arrivant', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  const ouvertes = () => page.locator('#ecran-reglages details[open] > summary b').allTextContents();
  await page.locator('#ecran-reglages summary').first().waitFor({ timeout: 5000 });
  assert.deepEqual(await ouvertes(), ['Affichage']);
  // La section ouverte ne se referme pas sous le doigt.
  await page.locator('#ecran-reglages details[open] > summary').click();
  assert.deepEqual(await ouvertes(), ['Affichage']);
  await deplier(page, 'À propos');
  assert.deepEqual(await ouvertes(), ['À propos']);
  assert.equal(await page.getByRole('button', { name: 'Sons' }).isVisible(), false);
  assert.ok((await page.locator('#ecran-reglages summary').first().boundingBox()).height >= 48);
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .niveaux button').first().waitFor();
  await page.goto(`${url}#reglages`);
  await page.locator('#ecran-reglages summary').first().waitFor();
  assert.deepEqual(await ouvertes(), ['Affichage']);
  await fermer();
});

// Dix-neuf colis de la première tournée déjà livrés : le vingtième la termine.
const presqueFinie = () => JSON.stringify({ v: 1, classement: 2, meilleurs: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, niveaux[i].m])), vus: ['tuto', 'tuto-speciaux'] });

test('fin de chapitre : le rideau tombe au passage au niveau suivant, avec le bilan, puis s’ouvre', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((s) => localStorage.setItem('rush-parcels', s), presqueFinie());
  await page.goto(`${url}#jeu/20`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 20);
  const rideau = page.locator('#rideau');
  await page.locator('#suivant').click({ timeout: 10000 });
  await rideau.waitFor({ timeout: 2000 });
  assert.match(await rideau.innerText(), /chapitre livré\s+tournée 1\s+\d+\sexpress · \d+\sstandard · \d+\sdifféré\s+\+5\s/i);
  await page.locator('#rideau', { hasText: 'Niveaux 21 à 40' }).waitFor({ timeout: 4000 });
  assert.match(await page.url(), /#jeu\/21$/);
  await rideau.waitFor({ state: 'hidden', timeout: 4000 });
  await fermer();
});

test('fin de chapitre : un toucher passe le rideau, et rejouer le niveau ne le redonne pas', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((s) => localStorage.setItem('rush-parcels', s), presqueFinie());
  await page.goto(`${url}#jeu/20`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 20);
  await page.locator('#suivant').click({ timeout: 10000 });
  await page.locator('#rideau').click({ timeout: 2000 });
  assert.equal(await page.locator('#rideau').isVisible(), false);
  await page.waitForURL(/#jeu\/21$/);
  await page.goto(`${url}#jeu/20`);
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 20);
  await page.locator('#suivant').click({ timeout: 10000 });
  await page.waitForURL(/#jeu\/21$/);
  assert.equal(await page.locator('#rideau').isVisible(), false);
  await fermer();
});

test('chapitres en pages : on arrive sur celui en cours, un bouton ou un glissement en change', async () => {
  const { page, fermer } = await ouvrir();
  const meilleurs = Object.fromEntries(Array.from({ length: 27 }, (_, i) => [i + 1, niveaux[i].m]));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), meilleurs);
  await page.goto(`${url}#tournees`);
  await page.reload();
  const fiche = page.locator('#liste .bande-chapitre');
  await fiche.waitFor({ timeout: 5000 });
  assert.match(await fiche.innerText(), /tournée\s+2\s+livrés\s+7 \/ 20/i);
  await page.locator('#chapitres button').first().click();
  assert.match(await fiche.locator('h2').innerText(), /tournée\s+1/i);
  assert.match(await page.locator('#liste .tete-liste .talon').innerText(), /parfaite/i);
  // Un glissement vers la gauche passe au chapitre suivant.
  const boite = await fiche.locator('h2').boundingBox();
  await page.mouse.move(boite.x + boite.width + 60, boite.y + 10);
  await page.mouse.down();
  await page.mouse.move(boite.x, boite.y + 10, { steps: 5 });
  await page.mouse.up();
  assert.match(await fiche.locator('h2').innerText(), /tournée\s+2/i);
  await fermer();
});

test('accueil : les trois onglets remplissent la page jusqu’à la barre du bas, sans défiler', async () => {
  for (const [width, height] of [[320, 568], [360, 740], [412, 800], [412, 891], [440, 956], [1280, 720]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.locator('#apercu svg').first().waitFor();
    const barre = await page.locator('#barre').boundingBox();
    assert.ok(Math.abs(barre.y + barre.height - height) <= 1, `barre en bas à ${width}×${height}`);
    for (const vue of ['jouer', 'defis', 'suivi']) {
      await page.locator(`[data-vue=${vue}]`).click();
      const ou = `${vue} à ${width}×${height}`;
      const bas = await page.locator(`#vue-${vue}`).evaluate((v) => Math.max(...[...v.querySelectorAll('*')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect().bottom)));
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `défile : ${ou}`);
      assert.ok(bas <= barre.y + 0.5 && barre.y - bas <= 40, `${ou} : ${barre.y - bas} px au-dessus de la barre`);
    }
    await fermer();
  }
});

test('en-tête : collection et camion ne collent pas aux boutons du haut', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["chrono"]}'));
  await page.reload();
  for (const [ecran, bloc] of [['collection', '#essai'], ['chrono', '#dossier-chrono']]) {
    await page.goto(`${url}#${ecran}`);
    await page.locator(`${bloc} > *:visible`).first().waitFor(); // le titre de la fiche est masqué sur écran court
    const roue = await page.locator('#ouvrir-reglages').boundingBox();
    const bas = roue.y + roue.height;
    const haut = (await page.locator(bloc).boundingBox()).y;
    assert.equal(Math.round(haut - bas), 8, `${ecran}\u00a0: ${haut - bas} px`); // 8 px sous le titre partout (décidé le 29/12/2026), 12 avant
  }
  await fermer();
});

test('accord : « livré » au singulier à 0 et 1, sur l’accueil et les statistiques', async () => {
  const { page, fermer } = await ouvrir();
  await page.locator('#apercu svg').first().waitFor();
  assert.match((await page.locator('.compteurs').textContent()), /0livré0/);
  await page.goto(`${url}#stats`);
  // Rien de livré : une phrase et un bouton, ni zéro ni tiret.
  await page.locator('#stats-vides').waitFor();
  assert.match(await page.locator('#ecran-stats').innerText(), /^\s*Rien à compter pour l’instant[^]*Livrer le niveau 1\s*$/);
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":2,"2":9},"vus":["tuto"]}'));
  await page.goto(`${url}#`);
  await page.reload();
  await page.locator('#cpt-livres', { hasText: '2' }).waitFor({ state: 'attached' });
  assert.match((await page.locator('.compteurs').textContent()), /2livrés/);
  await fermer();
});

test('palettes : la règle est écrite sur la liste, comme fragile et double', async () => {
  const { page, fermer } = await ouvrir('#palettes');
  await page.locator('#liste-palettes .groupe-niveaux').waitFor();
  assert.match(await page.locator('#ecran-palettes').innerText(), /Les palettes en bois ne bougent pas\s: contourne\u2011les\./);
  await fermer();
});

test('jeu : le plateau ne bouge pas selon qu’il y a un record ou non', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":4},"vus":["tuto"]}'));
  await page.goto(`${url}#jeu/1`);
  await page.reload();
  await page.locator('#score-note', { hasText: 'Ton record\u00a0: 4' }).waitFor();
  const avec = (await page.locator('#plateau').boundingBox()).y;
  await page.goto(`${url}#jeu/2`);
  await page.locator('#titre', { hasText: 'Niveau 2' }).waitFor();
  assert.equal((await page.locator('#plateau').boundingBox()).y, avec);
  await fermer();
});

test('victoire : revoir la solution, coup par coup, puis retour à l’accusé', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#revoir').click({ timeout: 10000 });
  const compte = page.locator('#relecture-compte');
  assert.equal(await compte.textContent(), '0 sur 2');
  assert.equal(await page.locator('#victoire').isVisible(), false);
  // La lecture avance seule.
  await page.locator('#relecture-compte', { hasText: '2 sur 2' }).waitFor({ timeout: 5000 });
  await page.locator('#piece-precedente').click();
  assert.equal(await compte.textContent(), '1 sur 2');
  await page.locator('#piece-suivante').click();
  assert.equal(await compte.textContent(), '2 sur 2');
  assert.equal(await page.locator('.piece.express.sorti').count(), 1);
  await page.locator('#retour').click();
  assert.equal(await page.locator('#victoire').isVisible(), true);
  assert.equal(await page.locator('#relecture').isVisible(), false);
  await page.locator('#suivant').click();
  await page.locator('#titre', { hasText: 'Niveau 2' }).waitFor();
  assert.equal(await page.locator('#relecture').isVisible(), false);
  assert.equal(await page.locator('#fiche-score').isVisible(), true);
  await fermer();
});

// Une progression avec les trois tampons dans le deuxième chapitre de Tournées.
const melange = () => Object.fromEntries(Array.from({ length: 37 }, (_, i) => [i + 1, niveaux[i].m + ({ 21: 2, 34: 30 }[i] ?? 0)]));

test('chapitres : « À améliorer » ouvre une fiche avec les mêmes cases, et une case lance le niveau', async () => {
  const { page, fermer } = await ouvrir('#tournees');
  await page.locator('#liste .groupe-niveaux').waitFor();
  assert.equal(await page.locator('.ameliorer').count(), 0);
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), melange());
  await page.reload();
  const bouton = page.locator('.ameliorer');
  await bouton.waitFor({ timeout: 5000 });
  assert.match(await bouton.innerText(), /Mode Rush\s+2 à améliorer/i);
  assert.ok((await bouton.boundingBox()).height >= 48);
  const cases = (ou) => page.locator(`${ou} button:is(.standard, .differe)`).evaluateAll((l) => l.map((b) => b.innerHTML));
  const tableau = await cases('#liste .niveaux');
  await bouton.click();
  await page.locator('#question-niveaux button').first().waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#question-niveaux button').count(), 2);
  assert.deepEqual(await cases('#question-niveaux'), tableau);
  // Un chapitre sans rien à refaire n'a pas le bouton.
  await page.locator('#question-non').click();
  await page.locator('#chapitres button').first().click();
  assert.equal(await page.locator('.ameliorer').count(), 0);
  await page.locator('#chapitres button').nth(1).click();
  await page.locator('.ameliorer').click();
  await page.locator('#question-niveaux button').first().click();
  await page.locator('#titre', { hasText: 'Niveau 22' }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#question').isVisible(), false);
  // Les questions suivantes n'en gardent pas les cases.
  assert.equal(await page.locator('#question-niveaux button:visible').count(), 0);
  await fermer();
});

test('rush d’amélioration : les colis sans Express à la suite, réessayer ou passer, puis le bilan', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  // Chapitre 1 livré : les niveaux 1, 2 et 3 sans Express.
  const meilleurs = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [i + 1, niveaux[i].m + (i < 3 ? 3 : 0)]));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), meilleurs);
  await page.goto(`${url}?neuf#tournees`);
  await page.locator('#chapitres button').first().click();
  await page.locator('.ameliorer').click();
  await page.getByRole('button', { name: 'Lancer le rush, 3 colis' }).click();
  const colis = (n) => page.locator('#sous-titre', { hasText: `Colis ${n} sur 3` }).waitFor({ timeout: 5000 });
  const boutons = () => page.locator('#choix-victoire button:visible').allTextContents();
  await colis(1);
  assert.equal((await page.locator('#titre').innerText()).trim(), 'Rush');
  assert.match(await page.locator('#bordereau').innerText(), new RegExp(`Express\\s+${niveaux[0].m} max`));
  assert.equal(await page.locator('#score-note').innerText(), `Ton record\u00a0: ${niveaux[0].m + 3}`);
  // Express : la suite.
  await resoudreNiveau(page, 1);
  await page.locator('#res-titre', { hasText: 'Express décroché' }).waitFor();
  assert.deepEqual(await boutons(), ['Rejouer', 'Colis suivant', 'Solution', 'Arrêter le rush']);
  assert.match(await page.locator('#res-lignes').innerText(), new RegExp(`Record battu\u00a0: ${niveaux[0].m + 3} → ${niveaux[0].m}`));
  await colis(1); // le rang reste sous le titre : aucun bouton ne le dit
  await page.locator('#suivant').click();
  await colis(2);
  assert.equal(await page.locator('#score-note').innerText(), `Ton record\u00a0: ${niveaux[1].m + 3}`); // comme en partie normale
  // Un aller-retour de trop : pas d'Express, mais un meilleur score gardé.
  let pieces = lireNiveau(niveaux[1].g);
  const aller = coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c)));
  await glisser(page, pieces, aller);
  pieces = jouer(pieces, aller);
  await glisser(page, pieces, { piece: aller.piece, delta: -aller.delta });
  await page.locator('#coups', { hasText: /^2$/ }).waitFor();
  await resoudreNiveau(page, 2);
  await page.locator('#res-titre', { hasText: 'Pas encore' }).waitFor();
  assert.deepEqual(await boutons(), ['Réessayer', 'Passer', 'Solution', 'Arrêter le rush']);
  assert.match(await page.locator('#res-lignes').innerText(), new RegExp(`2 coups de trop\\s+Record battu\u00a0: ${niveaux[1].m + 3} → ${niveaux[1].m + 2}`));
  await page.locator('#rejouer').click();
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  await colis(2);
  await resoudreNiveau(page, 2);
  await page.locator('#suivant', { hasText: 'Colis suivant' }).click();
  await colis(3);
  // Dernier colis sans Express : le bilan, puis un nouveau rush avec ce qui reste.
  pieces = lireNiveau(niveaux[2].g);
  const autre = coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c)));
  await glisser(page, pieces, autre);
  await glisser(page, jouer(pieces, autre), { piece: autre.piece, delta: -autre.delta });
  await page.locator('#coups', { hasText: /^2$/ }).waitFor();
  await resoudreNiveau(page, 3);
  await page.locator('#suivant', { hasText: 'Voir le bilan' }).click();
  await page.locator('#question-titre', { hasText: '2 Express gagnés' }).waitFor({ timeout: 5000 });
  assert.match(await page.locator('#question-texte').innerText(), /Tournée 1\s: 19 Express sur 20\.$/);
  assert.match(page.url(), /#tournees$/);
  await page.locator('#question-oui', { hasText: 'Refaire le rush' }).click();
  await page.locator('#sous-titre', { hasText: 'Colis 1 sur 1' }).waitFor({ timeout: 5000 });
  // Arrêter ramène au chapitre du rush.
  await page.locator('#retour').click();
  await page.locator('#question-milieu').click();
  await page.locator('#liste .bande-chapitre h2', { hasText: 'Tournée 1' }).waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#question').evaluate((q) => q.open), false);
  await fermer();
});

test('rush d’amélioration : tient à toutes les tailles, fiche pleine, plateau, accusé, échec et minimum masqué', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce' });
    const meilleurs = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [i + 1, niveaux[i].m + 3]));
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'], masquer: true })), meilleurs);
    await page.goto(`${url}?neuf#tournees`);
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('#chapitres button').first().click();
    await page.locator('.ameliorer').click();
    await page.locator('#question-niveaux button').first().waitFor();
    const ou = `${width}×${height}`;
    const f = await page.locator('#question .fiche').evaluate((e) => ({ haut: e.getBoundingClientRect().top, bas: e.getBoundingClientRect().bottom, defile: [e, e.parentElement].some((x) => x.scrollHeight > x.clientHeight + 1) }));
    const numeros = await page.locator('#question-niveaux .milieu').evaluateAll((l) => l.filter((m) => m.clientHeight < parseFloat(getComputedStyle(m).fontSize)).length);
    assert.equal(numeros, 0, `${ou} : numéros coupés`);
    assert.ok(f.haut >= 0 && f.bas <= height && !f.defile, `${ou} fiche de 20 colis : ${JSON.stringify(f)}`);
    await page.locator('#question-oui').click();
    await page.locator('#sous-titre', { hasText: 'Colis 1 sur 20' }).waitFor();
    assert.equal(await page.locator('#bordereau').innerText(), `Ton record\u00a0: ${meilleurs[1]}`, 'minimum masqué\u00a0: la course au record');
    const tient = async (quoi) => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} ${quoi} défile`);
      assert.deepEqual(await coupes(page, '.panneau:not([hidden]) .zones li > *, .panneau:not([hidden]) .note-course, .accuse .papier *, #titre'), [], `${ou} ${quoi}`);
    };
    await tient('plateau');
    await resoudreNiveau(page, 1);
    await page.locator('#choix-victoire').waitFor();
    await verifierBarre(page, '#choix-victoire button', `${ou} accusé`);
    await tient('accusé');
    await page.locator('#suivant').click();
    await page.locator('#sous-titre', { hasText: 'Colis 2 sur 20' }).waitFor();
    // Des allers-retours jusqu'à la limite : on peut réessayer ou passer.
    let pieces = lireNiveau(niveaux[1].g);
    const c = coupsPossibles(pieces).find((x) => x.piece !== 0 && !estResolu(jouer(pieces, x)));
    for (let i = 0; i < 40 && !(await page.locator('#choix-defaite').isVisible()); i++) {
      const sens = i % 2 ? { piece: c.piece, delta: -c.delta } : c;
      await glisser(page, pieces, sens);
      pieces = jouer(pieces, sens);
    }
    await verifierBarre(page, '#choix-defaite button', `${ou} échec`);
    await page.locator('#passer').click();
    await page.locator('#sous-titre', { hasText: 'Colis 3 sur 20' }).waitFor();
    await fermer();
  }
});

test('chapitres : chaque case dit son tampon et les coups en trop, jamais l’écart si le minimum est masqué', async () => {
  const { page, fermer } = await ouvrir();
  const charger = async (masquer) => {
    await page.evaluate(([m, masquer]) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'], masquer })), [melange(), masquer]);
    await page.goto(`${url}#tournees`);
    await page.reload();
    await page.locator('#liste .niveaux button').first().waitFor({ timeout: 5000 });
  };
  const lire = (n) => page.locator('#liste .niveaux button').nth(n - 21).evaluate((b) => [b.querySelector('.long').textContent, b.querySelector('.bas')?.textContent ?? '', b.getAttribute('aria-label')]);
  await charger(false);
  assert.deepEqual(await lire(21), ['Express', '', 'Niveau 21, livré, tampon Express']);
  assert.deepEqual(await lire(22), ['Standard', '+2 coups', 'Niveau 22, livré, tampon Standard, +2 coups']);
  assert.deepEqual(await lire(35), ['Différé', '+30 coups', 'Niveau 35, livré, tampon Différé, +30 coups']);
  assert.deepEqual(await lire(38), ['À livrer', '', 'Niveau 38, à livrer']);
  await charger(true);
  assert.deepEqual(await lire(22), ['Standard', `${niveaux[21].m + 2} coups`, `Niveau 22, livré, tampon Standard, ${niveaux[21].m + 2} coups`]);
  await page.locator('.ameliorer').click();
  await page.locator('#question-niveaux button').first().waitFor();
  assert.doesNotMatch(await page.locator('#question').innerText(), /\+|en trop/);
  assert.doesNotMatch(await page.locator('#ecran-tournees').innerHTML(), /\+\d/);
  await fermer();
});

test('chapitres : la même page dans les quatre modes, et « Livrer » lance le prochain niveau', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, palettes: { 1: 99 }, fragiles: { 1: 99 }, doubles: { 1: 99 }, vus: ['tuto', 'tuto-pal', 'tuto-fra', 'tuto-dou', 'pal', 'fra', 'dou'] })), melange());
  const forme = {};
  for (const ecran of ['tournees', 'palettes', 'fragiles', 'doubles']) {
    await page.goto(`${url}#${ecran}`);
    await page.reload();
    const s = page.locator(`#ecran-${ecran}`);
    await s.locator('.niveaux button').first().waitFor({ timeout: 5000 });
    forme[ecran] = await s.locator('> div').evaluate((d) => [...d.querySelectorAll('.tete-liste, .etiquette, .entete, .principal, .bande-chapitre, .ameliorer, .groupe-niveaux, .niveaux')].map((e) => e.classList[0]).join());
  }
  assert.equal(new Set(Object.values(forme)).size, 1, JSON.stringify(forme));
  assert.match(forme.doubles, /principal.*ameliorer/); // sinon quatre pages vides se ressembleraient aussi
  await page.locator('#liste-doubles .principal', { hasText: 'Livrer le 2' }).click();
  await page.waitForURL(/#dou\/2$/, { timeout: 5000 });
  await fermer();
});

test('chapitres : la fiche « À améliorer » pleine tient sans défiler, colis d’au moins 48 px', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [375, 667], [390, 844], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrir('#tournees', { viewport: { width, height } });
    const rates = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [i + 1, niveaux[i].m + 12]));
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), rates);
    await page.reload();
    await page.locator('.ameliorer').waitFor({ timeout: 5000 });
    // Police large, comme celle de la CI : ce qui tient ici tient aussi sur le téléphone.
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('#chapitres button').first().click();
    await page.locator('.ameliorer').click();
    const cases = await page.locator('#question-niveaux button').evaluateAll((l) => l.map((b) => {
      const r = b.getBoundingClientRect();
      return { l: r.width, h: r.height, coupe: [...b.querySelectorAll('.milieu b, .colis-marque, .bas')].some((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().bottom > r.bottom + 1) };
    }));
    assert.equal(cases.length, 20);
    for (const c of cases) assert.ok(c.l >= 47.5 && c.h >= 47.5 && !c.coupe, `${width}×${height} : ${JSON.stringify(c)}`);
    assert.ok(await page.locator('#question').evaluate((q) => q.scrollHeight <= q.clientHeight), `${width}×${height} : la fiche défile`);
    await fermer();
  }
});

test('tournée parfaite : la mention apparaît quand les vingt colis sont en Express', async () => {
  const { page, fermer } = await ouvrir();
  const meilleurs = Object.fromEntries(Array.from({ length: 39 }, (_, i) => [i + 1, niveaux[i].m + (i === 25 ? 1 : 0)]));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), meilleurs);
  await page.goto(`${url}#tournees`);
  await page.reload();
  const boutons = page.locator('#chapitres button');
  await boutons.first().waitFor();
  assert.equal(await page.locator('#chapitres .parfait').count(), 1);
  await boutons.first().click();
  assert.match(await page.locator('#liste .tete-liste .talon').innerText(), /parfaite/i);
  await boutons.nth(1).click();
  assert.doesNotMatch(await page.locator('#liste .tete-liste .talon').innerText(), /parfaite/i);
  await fermer();
});

test('accueil : tout tient sans défiler, du petit au grand téléphone, réglages à côté du titre', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [384, 720], [412, 780], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.locator('#apercu svg').first().waitFor();
    for (const vue of ['jouer', 'defis', 'suivi']) {
      await page.locator(`[data-vue=${vue}]`).click();
      const defile = await page.evaluate(() => document.documentElement.scrollHeight);
      assert.ok(defile <= height, `${width}×${height} ${vue} défile : ${defile}`);
    }
    await page.locator('[data-vue=jouer]').click();
    const titre = await page.locator('.marque').boundingBox();
    const roue = await page.locator('#ouvrir-reglages').boundingBox();
    assert.ok(roue.y < titre.y + titre.height && roue.y + roue.height > titre.y, `${width}×${height} : roue pas à côté du titre`);
    for (const b of await page.locator('#ecran-accueil button:visible, #ouvrir-reglages').all()) {
      const boite = await b.boundingBox();
      assert.ok(boite.height >= 48 || await b.evaluate(deborde), `${width}×${height} : cible de ${boite.height}px`);
    }
    await fermer();
  }
});

test('au hasard : à côté de « Livrer », il ouvre un niveau déjà ouvert, tous modes', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 9 }, vus: ['tuto', 'pal', 'fra', 'dou', 'tuto-pal', 'tuto-fra', 'tuto-dou'] })));
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  const bouton = page.locator('#hasard');
  const [b, livrer] = [await bouton.boundingBox(), await page.locator('#jouer').boundingBox()];
  assert.ok(b.height >= 48 && b.x >= livrer.x + livrer.width && Math.abs(b.y - livrer.y) <= 2, 'à côté de Livrer');
  // Une police plus large (autre appareil) ne doit pas le faire passer à la ligne.
  const style = await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  const [b2, l2] = [await bouton.boundingBox(), await page.locator('#jouer').boundingBox()];
  assert.ok(Math.abs(b2.y - l2.y) <= 2 && b2.x >= l2.x + l2.width, `police large : ${JSON.stringify([b2, l2])}`);
  await style.evaluate((s) => s.remove());
  // Ouverts : tournées 1 et 2, puis le premier niveau de chacun des trois autres modes.
  const permis = ['#hasard/jeu/1', '#hasard/jeu/2', '#hasard/pal/1', '#hasard/fra/1', '#hasard/dou/1'];
  const vus = new Set();
  for (let i = 0; i < 12; i++) {
    await bouton.click();
    await page.locator('#plateau .piece').first().waitFor();
    const h = await page.evaluate(() => location.hash);
    assert.ok(permis.includes(h), h);
    vus.add(h);
    await versAccueil(page);
    await bouton.waitFor({ timeout: 5000 });
  }
  assert.ok(vus.size > 1, 'toujours le même niveau');
  await fermer();
});

test('mode test : la pastille ne prend aucune hauteur et ne couvre rien', async () => {
  const croise = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    for (const ecran of ['', 'tournees', 'palettes', 'fragiles', 'doubles', 'jeu/1', 'calendrier', 'chrono', 'collection', 'stats', 'reglages']) {
      const hauteur = async (test) => {
        await page.evaluate((t) => (t ? localStorage.setItem('rush-parcels-test', '1') : localStorage.removeItem('rush-parcels-test')), test);
        await page.goto(`${url}#${ecran}`);
        await page.reload();
        await page.waitForTimeout(150);
        return page.evaluate(() => document.documentElement.scrollHeight);
      };
      let [normal, test] = [await hauteur(false), await hauteur(true)];
      // Aux réglages, le mode test ajoute un bouton voulu, « Atelier de test » : sa place est retirée, l'écran ayant le droit de défiler.
      if (ecran === 'reglages') test -= await page.locator('#ouvrir-atelier').evaluate((b) => b.offsetHeight + parseFloat(getComputedStyle(b.parentElement).rowGap || 0) + parseFloat(getComputedStyle(b).marginBottom));
      const ou = `${width} ${ecran || 'accueil'}`;
      // Jamais plus haut : le mode test peut même raccourcir un texte (collection tout ouverte).
      assert.ok(test <= normal, `${ou} : ${test} en test, ${normal} sinon`);
      // Police plus large que la mienne : d’autres appareils en ont une.
      await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
      const pastille = await page.locator('#quitter-test').boundingBox();
      assert.ok(pastille.height >= 48 && pastille.width >= 48 && pastille.x + pastille.width <= width, ou);
      // Aux réglages, la roue est absente : la pastille prend sa place, contre le bord.
      if (ecran === 'reglages') assert.ok(pastille.x + pastille.width >= width - 16, `${ou} : pastille loin du bord`);
      for (const q of ['#retour', '#maison', '#titre', '#sous-titre', '#ouvrir-reglages', '.marque span']) {
        const cible = page.locator(q);
        if (!(await cible.isVisible())) continue;
        // Le texte lui-même, pas la colonne qui le contient.
        const boite = await cible.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = e.tagName === 'BUTTON' ? e.getBoundingClientRect() : r.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
        assert.ok(!croise(pastille, boite), `${ou} : la pastille couvre ${q}`);
      }
    }
    await fermer();
  }
});

test('flèche à gauche partout sauf à l’accueil, la maison à côté quand elle mène ailleurs ; roue seule à droite', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.locator('#apercu svg').first().waitFor();
    // Accueil : onglets en bas, ni maison, ni retour.
    assert.equal(await page.locator('.barre [data-vue]:visible').count(), 3);
    for (const q of ['#retour', '#maison']) assert.equal(await page.locator(q).isVisible(), false, q);
    // Police plus large que la mienne : d’autres appareils en ont une.
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
    for (const ecran of ['tournees', 'palettes', 'fragiles', 'doubles', 'collection', 'stats', 'reglages', 'calendrier', 'chrono', 'hasard/dou/1', 'jeu/1', 'pal/1', 'fra/1', 'dou/1', `jour/${jour}`]) {
      await page.evaluate((e) => { location.hash = e; }, ecran);
      await page.locator('#retour').waitFor();
      await page.waitForTimeout(50);
      const ou = `${width} ${ecran}`;
      const retour = await page.locator('#retour').boundingBox();
      assert.ok(retour.width >= 48 && retour.height >= 48 && retour.x <= 24, `${ou} : flèche`);
      assert.equal(await page.locator('#maison').isVisible(), false, `${ou} : maison`);
      const enJeu = /^(jeu|pal|fra|dou|jour|hasard)\//.test(ecran);
      assert.equal(await page.locator('.barre').isVisible(), ecran !== 'reglages' && !(ecran === 'calendrier' && height >= 661), ou);
      assert.equal(await page.locator('.barre #retour').count(), 0, ou);
      if (ecran !== 'reglages') {
        const roue = await page.locator('#ouvrir-reglages').boundingBox();
        assert.ok(roue.x + roue.width >= width - 24 && roue.x + roue.width <= width && retour.x + retour.width <= roue.x, `${ou} : roue`);
        assert.ok(!await page.locator('.barre').isVisible() || await page.locator('.barre button:visible').count() > 0, `${ou} : barre vide`);
      }
      // La page coupe ce qui dépasse : un bouton sur le bord serait rogné sans que sa taille le dise.
      const rogne = await page.evaluate(() => { const m = document.querySelector('main').getBoundingClientRect(); return [...document.querySelectorAll('header button')].filter((b) => b.offsetWidth).filter((b) => { const r = b.getBoundingClientRect(); return r.left < m.left - 0.5 || r.right > m.right + 0.5; }).map((b) => b.id); });
      assert.deepEqual(rogne, [], `${ou} : boutons rognés`);
      // Titre et sous-titre : une ligne chacun, sans passer sous un bouton.
      const gauche = retour.x + retour.width;
      const droite = (await page.locator('#ouvrir-reglages').boundingBox()).x; // aux réglages, la roue est invisible mais garde sa place
      for (const q of ['#titre', '#sous-titre']) {
        if (!(await page.locator(q).isVisible())) continue;
        const m = await page.locator(q).evaluate((e) => { const p = document.createRange(); p.selectNodeContents(e); const b = p.getBoundingClientRect(); return { x: b.x, fin: b.right, lignes: b.height / parseFloat(getComputedStyle(e).fontSize) }; });
        assert.ok(m.fin <= droite && m.x >= gauche, `${ou} : ${q} ${JSON.stringify(m)}`);
        assert.ok(m.lignes < 2.2, `${ou} : ${q} sur plusieurs lignes`);
      }
      if (enJeu) await versAccueil(page); else await page.locator('#retour').click();
      await page.locator('#ecran-accueil').waitFor();
    }
    // Les réglages ouverts par-dessus une liste : la maison se range à côté de la flèche, sans toucher au titre.
    await page.evaluate(() => { location.hash = 'tournees'; });
    await page.locator('#ecran-tournees').waitFor();
    await page.locator('#ouvrir-reglages').click();
    await page.locator('#ecran-reglages').waitFor();
    const [f, m] = [await page.locator('#retour').boundingBox(), await page.locator('#maison').boundingBox()];
    const debut = await page.locator('#titre').evaluate((e) => { const p = document.createRange(); p.selectNodeContents(e); return p.getBoundingClientRect().x; });
    assert.ok(m.width >= 48 && m.x >= f.x + f.width && debut >= m.x + m.width, `${width} : maison à côté de la flèche`);
    await fermer();
  }
});

test('maison : après un niveau, pendant la solution et au camion', async () => {
  const { page, fermer } = await ouvrir('#hasard/jeu/1', { reducedMotion: 'reduce' });
  await page.locator('#plateau .piece').first().waitFor();
  await finirTirage(page);
  await page.locator('#revoir').click();
  // Pendant la solution, la flèche ramène à l'accusé de livraison ; d'un tirage fini, elle mène droit à l'accueil.
  await page.locator('#retour').click();
  assert.equal(await page.locator('#victoire').isVisible(), true);
  assert.equal(await page.locator('#maison').isVisible(), false);
  await page.locator('#retour').click();
  await page.locator('#hasard').waitFor();
  await page.goto(`${url}#chrono`);
  await page.locator('#compris-chrono').click();
  await page.getByRole('button', { name: /^Série 1,/ }).click();
  await page.locator('#depart').click();
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  await versAccueil(page); // en pleine série, la flèche demande d'abord
  await page.locator('#ecran-accueil').waitFor();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#ecran-accueil').isVisible(), true, 'la course est bien arrêtée');
  await fermer();
});

test('jeu : ni défilement ni plateau caché, du tutoriel à la victoire, sur toutes les tailles', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    const tient = async (ou) => {
      const m = await page.evaluate(() => {
        const r = (q) => document.querySelector(q).getBoundingClientRect();
        return { haut: document.documentElement.scrollHeight, barre: r('.barre').top, plateau: r('#plateau').bottom, plateauHaut: r('#plateau').top, entete: r('header').bottom, large: r('#plateau').width };
      });
      assert.ok(m.haut <= height, `${width}×${height} ${ou} défile : ${m.haut}`);
      assert.ok(m.plateau <= m.barre && m.plateauHaut >= m.entete, `${width}×${height} ${ou} : plateau caché ${JSON.stringify(m)}`);
      assert.ok(m.large >= 180, `${width}×${height} ${ou} : plateau de ${m.large}px`);
    };
    const dansLaBarre = async (id, hauteur = 80) => {
      // Police plus large que la mienne : d’autres appareils en ont une.
      await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
      const b = await page.locator(id).boundingBox();
      assert.ok(b.y >= height - hauteur && b.y + b.height <= height && b.height >= 48 && b.width >= 48 && b.x + b.width <= width, `${width}×${height} ${id} : ${JSON.stringify(b)}`);
      // Le texte du bouton ne déborde pas de sa case.
      assert.ok(await page.locator(id).evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${width}×${height} ${id} : texte qui déborde`);
    };
    await page.goto(`${url}#jeu/1`);
    await page.locator('.piece').first().waitFor();
    await tient('tutoriel');
    await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["tuto","pal","fra","dou","tuto-pal","tuto-fra","tuto-dou"]}'));
    for (const ecran of ['jeu/1', 'pal/1', 'fra/1', 'dou/1']) {
      await page.goto(`${url}#${ecran}`);
      await page.reload();
      await page.locator('.piece').first().waitFor();
      await tient(ecran);
    }
    await page.goto(`${url}#jeu/1`);
    await page.locator('.piece').first().waitFor();
    // Deux rangées sur un écran haut : la première est une cible et un écart plus haut.
    for (const id of ['#annuler', '#indice']) await dansLaBarre(id, 80 + 48 + 16);
    for (const id of ['#recommencer', '#sortir']) await dansLaBarre(id);
    await page.locator('#indice').click();
    await page.locator('#question-oui').click();
    await page.locator('.fantome').waitFor();
    await tient('indice');
    await page.locator('#recommencer').isEnabled();
    await resoudreNiveau(page, 1);
    await page.locator('#suivant').waitFor({ timeout: 10000 });
    await page.waitForTimeout(1600);
    for (const id of ['#vers-chapitre', '#revoir']) await dansLaBarre(id);
    // Deux rangées : la suite est au-dessus, une cible et un écart de plus.
    for (const id of ['#rejouer', '#suivant']) await dansLaBarre(id, 80 + 48 + 16);
    const fiche = await page.locator('#victoire .accuse').boundingBox();
    const barre = (await page.locator('#choix-victoire').boundingBox()).y;
    assert.ok(fiche.y >= 0 && fiche.y + fiche.height <= barre, `${width}×${height} accusé caché : ${fiche.y + fiche.height} > ${barre}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${width}×${height} victoire défile`);
    // Après un indice, pas d'Express : la solution est fermée tant que le colis n'est pas refait.
    await page.locator('#rejouer').click();
    await resoudreNiveau(page, 1);
    await page.locator('#suivant').waitFor({ timeout: 10000 });
    await page.waitForTimeout(1600);
    await page.locator('#revoir').click();
    // Deux rangées : la suite est sous les commandes, une cible et un écart de plus.
    for (const id of ['#piece-precedente', '#relecture-lecture', '#piece-suivante']) await dansLaBarre(id, 80 + 48 + 8);
    await dansLaBarre('#relecture-suite', 80 + 48 + 8);
    await tient('relecture');
    await page.goto(`${url}#collection`);
    assert.equal(await page.locator('#piece-suivante').isVisible(), false);
    await fermer();
  }
});

test('listes : un chapitre par page, les cinq chapitres en bas, sans défilement', async () => {
  // Un colis livré dans chaque chapitre suivant : les cinq sont ouverts.
  const meilleurs = Object.fromEntries([...Array.from({ length: 27 }, (_, i) => i + 1), 41, 61, 81].map((n) => [n, 30]));
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, palettes: m, fragiles: m, doubles: m, vus: ['tuto'] })), meilleurs);
    for (const [ecran, liste] of [['tournees', 'liste'], ['palettes', 'liste-palettes'], ['fragiles', 'liste-fragiles'], ['doubles', 'liste-doubles']]) {
      await page.goto(`${url}#${ecran}`);
      await page.reload();
      await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
      const boutons = page.locator('#chapitres button');
      await boutons.first().waitFor();
      assert.equal(await boutons.count(), 5);
      for (let i = 0; i < 5; i++) {
        const b = await boutons.nth(i).boundingBox();
        assert.ok(b.y >= height - 80 && b.width >= 48 && b.height >= 48 && b.x + b.width <= width, `${width}×${height} ${ecran} chapitre ${i + 1} : ${JSON.stringify(b)}`);
        await boutons.nth(i).click();
        const ou = `${width}×${height} ${ecran} page ${i + 1}`;
        const haut = await page.evaluate(() => document.documentElement.scrollHeight);
        assert.ok(haut <= height, `${ou} défile : ${haut}`);
        const tuiles = page.locator(`#${liste} .niveaux button`);
        if (await tuiles.count()) {
          assert.equal(await tuiles.count(), 20, ou);
          const [premiere, derniere] = [await tuiles.first().boundingBox(), await tuiles.last().boundingBox()];
          const barre = (await page.locator('.barre').boundingBox()).y;
          assert.ok(premiere.height >= 48 && derniere.y + derniere.height <= barre, `${ou} : tuiles ${premiere.height}, bas ${derniere.y + derniere.height} > ${barre}`);
        }
      }
    }
    // Il s’ouvre sur le chapitre en cours.
    await page.goto(`${url}#tournees`);
    await page.reload();
    assert.equal(await page.locator('#chapitres button[aria-pressed=true]').textContent(), '2');
    await page.goto(`${url}#collection`);
    assert.equal(await page.locator('#chapitres').isVisible(), false);
    await fermer();
  }
});

test('victoire sur téléphone : le colis sorti n’élargit pas la page, la barre reste à l’écran', async () => {
  // Mode téléphone : un débordement y élargit la zone affichée au lieu de créer un simple défilement.
  for (const [width, height] of [[360, 740], [412, 850]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, isMobile: true, hasTouch: true });
    await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["tuto"]}'));
    await page.goto(`${url}#jeu/1`);
    await page.reload();
    await page.locator('.piece').first().waitFor();
    let pieces = lireNiveau(niveaux[0].g);
    for (const coup of resoudre(pieces)) {
      await glisser(page, pieces, coup);
      pieces = jouer(pieces, coup);
    }
    await page.locator('#suivant').waitFor({ timeout: 10000 });
    await page.waitForTimeout(600);
    const vu = await page.evaluate(() => ({ large: innerWidth, haut: innerHeight, barre: document.querySelector('.barre').getBoundingClientRect().bottom }));
    assert.deepEqual(vu, { large: width, haut: height, barre: height }, `${width}×${height} : ${JSON.stringify(vu)}`);
    await fermer();
  }
});

test('collection : tout sur une page, les trois catégories dans la barre du bas', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrir('#collection', { viewport: { width, height } });
    // Police large : la CI n'a pas la nôtre, et c'est là que les noms débordent.
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; font-family: "DejaVu Sans" !important; }' });
    const rayons = page.locator('.barre #rayons button');
    await page.locator('#essai-plateau svg').first().waitFor({ timeout: 5000 });
    assert.equal(await rayons.count(), 3);
    for (let i = 0; i < 3; i++) {
      await rayons.nth(i).click();
      const ou = `${width}×${height} rayon ${i + 1}`;
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} défile`);
      assert.ok(await rayons.nth(i).evaluate((b) => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().width >= 48 && b.getBoundingClientRect().height >= 48), `${ou} : onglet`);
      const barre = (await page.locator('.barre').boundingBox()).y;
      const articles = page.locator('#liste-collection button');
      assert.equal(await articles.count(), 8, ou);
      for (let j = 0; j < 8; j++) {
        const [b, deborde] = [await articles.nth(j).boundingBox(), // Le texte seulement : le cadenas en coin dépasse exprès.
          await articles.nth(j).evaluate((e) => {
            const cadre = e.getBoundingClientRect();
            return [...e.querySelectorAll('b, small')].some((t) => { const r = t.getBoundingClientRect(); return r.bottom > cadre.bottom || r.right > cadre.right || r.left < cadre.left || t.scrollWidth > t.clientWidth + 1; });
          })];
        assert.ok(b.height >= 48 && b.width >= 48 && b.y + b.height <= barre && !deborde, `${ou} article ${j + 1} : ${JSON.stringify(b)} déborde=${deborde} barre=${barre}`);
      }
      assert.equal(await page.locator('#liste-collection small.seuil:visible').count(), 7, ou);
    }
    await page.goto(`${url}#tournees`);
    assert.equal(await page.locator('#rayons').isVisible(), false);
    await fermer();
  }
});

test('collection : un thème se montre comme en jeu, avec son sol et ses colis', async () => {
  const { page, fermer } = await ouvrir('#collection', { viewport: { width: 360, height: 740 } });
  await page.locator('#rayons button').nth(2).click();
  const sols = page.locator('#liste-collection .habit.ambiance');
  assert.equal(await sols.count(), 8);
  const rendus = await sols.evaluateAll((l) => l.map((e) => ({ id: e.dataset.ambiance, motif: getComputedStyle(e).backgroundImage, colis: e.querySelectorAll('svg').length })));
  for (const r of rendus) assert.equal(r.colis, 2, `${r.id} : caisse et express attendus`);
  // Tous les thèmes sauf la menuiserie ont un motif au sol, et aucun n'est le même.
  const motifs = rendus.filter((r) => r.id !== 'menuiserie').map((r) => r.motif);
  const uni = (m) => /^none(, none)*$/.test(m);
  assert.ok(uni(rendus.find((r) => r.id === 'menuiserie').motif));
  assert.ok(motifs.every((m) => !uni(m)), JSON.stringify(rendus.map((r) => [r.id, r.motif.slice(0, 20)])));
  assert.equal(new Set(motifs).size, motifs.length);
  await fermer();
});

test('statistiques : quatre onglets en bas, chacun sur une page', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":2},"vus":["tuto"]}')); // sans colis livré, trois pages sur quatre n'ont qu'une phrase
    await page.goto(`${url}?neuf#stats`);
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    const onglets = page.locator('.barre #volets button');
    await onglets.first().waitFor({ timeout: 5000 });
    assert.deepEqual(await onglets.allTextContents(), ['Résumé', 'Modes', 'Activité', 'Records', 'Jour', 'Détails']);
    for (const [i, visibles] of [[0, ['#stat-livres', '#repartition']], [1, ['#stat-modes', '#stat-defis']], [2, ['#semaine-stats', '#stat-temps']], [3, ['#stat-serie', '#stat-indices', '#stat-journee']], [4, ['#stat-primes']], [5, ['#stat-ecart', '#stat-bete']]]) {
      if (i) await onglets.nth(i).click(); // le premier est déjà ouvert
      const ou = `${width}×${height} onglet ${i + 1}`;
      for (const id of visibles) assert.ok(await page.locator(id).isVisible(), `${ou} ${id}`);
      const tient = async (moitie) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} ${moitie} défile`);
        const barre = (await page.locator('.barre').boundingBox()).y;
        const bas = await page.evaluate(() => Math.max(...[...document.querySelectorAll('#ecran-stats .fiche')].map((f) => f.getBoundingClientRect().bottom)));
        assert.ok(bas <= barre, `${ou} ${moitie} : fiche jusqu’à ${bas}, barre à ${barre}`);
      };
      // Le Dépôt 2 fermé, les fiches « par dépôt » restent cachées : elles rediraient le haut de la page.
      const [avant, ajouts] = [[3, 2, 2, 2, 3, 3][i], [1, 0, 2, 0, 1, 2][i]];
      await tient('1');
      // Trop long pour l'écran : la page se coupe en deux, et retoucher l'onglet montre l'autre moitié.
      if (await onglets.nth(i).getAttribute('data-moitie')) {
        assert.equal(await page.locator('#ecran-stats .fiche:visible').count(), avant, ou);
        assert.match(await onglets.nth(i).getAttribute('aria-label'), /, page 1 sur 2$/);
        await onglets.nth(i).click();
        assert.equal(await page.locator('#ecran-stats .fiche:visible').count(), ajouts, `${ou}, seconde moitié`);
        assert.match(await onglets.nth(i).getAttribute('aria-label'), /, page 2 sur 2$/);
        await tient('2');
      } else assert.equal(await page.locator('#ecran-stats .fiche:visible').count(), avant + ajouts, ou);
      assert.ok(await onglets.nth(i).evaluate((b) => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().height >= 48), ou);
    }
    await page.goto(`${url}#tournees`);
    assert.equal(await page.locator('#volets').isVisible(), false);
    await fermer();
  }
});

test('calendrier : tout sur une page, même un mois de six semaines avec le bandeau des primes', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    // Août 2026 commence un samedi : six rangées. Sept jours livrés, leurs surprises déjà ouvertes.
    await page.clock.setFixedTime(new Date('2026-08-08T12:00:00+02:00'));
    const jour = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`2026-08-0${n}`, 3]));
    await page.evaluate((j) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, jour: j, ouvertes: ['paire:2026-08-02', 'paire:2026-08-04', 'paire:2026-08-06', 'm7:2026-08', 'exp:2026-08-07'], vus: ['tuto', 'jour'] })), jour);
    await page.goto(`${url}#calendrier`);
    await page.reload();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    await page.locator('#calendrier button').first().waitFor({ timeout: 5000 });
    // Les quatre bons sont là partout ; sur le plus petit écran, un mois de six semaines leur prend la place des chiffres.
    assert.equal(await page.locator('#ecran-calendrier .chiffres').isVisible(), height > 600, `${width}×${height} : chiffres`);
    assert.match(await page.locator('#primes').innerText(), /encore 7[\s\S]*21 jours[\s\S]*le mois/, `${width}×${height} : primes`);
    for (const bon of await page.locator('#primes-cases button').all()) {
      const { height: haut, width: large } = await bon.boundingBox();
      assert.ok(haut >= 48 && large >= 48, `${width}×${height} : bon ${large}×${haut}`);
    }
    const ou = `${width}×${height}`;
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} défile : ${await page.evaluate(() => document.documentElement.scrollHeight)}`);
    const barre = (await page.locator('.barre').boundingBox())?.y ?? height; // sans barre : le bas de l'écran
    const dernier = await page.locator('#calendrier button').last().boundingBox();
    const primes = await page.locator('#primes').boundingBox();
    assert.ok(dernier.height >= 48 && dernier.y + dernier.height <= primes.y && primes.y + primes.height <= barre, `${ou} dernier jour : ${JSON.stringify(dernier)}, primes ${JSON.stringify(primes)}, barre ${barre}`);
    assert.ok((await page.locator('#jouer-jour:visible, #jouer-talon:visible').boundingBox()).height >= 48, ou);
    // L’explication s’ouvre au toucher, en fiche du jeu, sans défiler, et se referme.
    assert.equal(await page.locator('#question[open]').count(), 0);
    const aide = page.getByRole('button', { name: 'Comment marchent la série et les primes' });
    assert.ok((await aide.boundingBox()).width >= 48, ou);
    await aide.click();
    assert.match(await page.locator('#question-aide').innerText(), /Express.*Raté.*Manqué/s);
    assert.ok(await page.locator('#question').evaluate((d) => d.scrollHeight <= d.clientHeight + 1), `${ou} aide ouverte`);
    await page.locator('#question-oui').click();
    await fermer();
  }
});

test('camion : tout sur une page, les quatre modes dans la barre du bas', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    for (const vus of [['tuto', 'chrono'], ['tuto']]) {
      const { page, fermer } = await ouvrir('', { viewport: { width, height } });
      await page.evaluate((v) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: v })), vus);
      await page.goto(`${url}#chrono`);
      await page.reload();
      await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
      const onglets = page.locator('.barre #onglets button');
      await onglets.first().waitFor({ timeout: 5000 });
      assert.equal(await onglets.count(), 4);
      for (let i = 0; i < 4; i++) {
        await onglets.nth(i).click();
        const ou = `${width}×${height} ${vus.length === 1 ? 'avec guide ' : ''}mode ${i + 1}`;
        assert.ok(await onglets.nth(i).evaluate((b) => b.scrollWidth <= b.clientWidth && b.getBoundingClientRect().width >= 48 && b.getBoundingClientRect().height >= 48), `${ou} : onglet`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} défile : ${await page.evaluate(() => document.documentElement.scrollHeight)}`);
        const barre = (await page.locator('.barre').boundingBox()).y;
        const depart = await page.locator('#depart').boundingBox();
        assert.ok(depart.height >= 48 && depart.y + depart.height <= barre, `${ou} départ : ${JSON.stringify(depart)}, barre ${barre}`);
        const series = page.locator('#series button');
        assert.equal(await series.count(), 20);
        // Au premier passage, le guide prend la place des séries jusqu’à « Compris ».
        if (vus.length === 1) { assert.ok(await page.locator('#compris-chrono').isVisible() && await page.locator('#texte-chrono').isVisible(), `${ou}\u00a0: texte du guide`); continue; }
        const [p, d] = [await series.first().boundingBox(), await series.last().boundingBox()];
        assert.ok(p.height >= 48 && d.height >= 48 && d.y + d.height <= depart.y, `${ou} séries : ${p.height}, bas ${d.y + d.height} > ${depart.y}`);
      }
      await page.goto(`${url}#tournees`);
      assert.equal(await page.locator('#onglets').isVisible(), false);
      await fermer();
    }
  }
});

test('réglages : une ligne par section à toutes les tailles, explications comprises ; ils peuvent défiler, jamais en largeur', async () => {
  await Promise.all([[320, 568], [360, 740], [412, 800], [412, 891], [1280, 800]].map(async ([width, height]) => {
    for (const essai of [false, true]) {
      const { page, fermer } = await ouvrir('', { viewport: { width, height } });
      await page.evaluate((t) => { localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["tuto"]}'); if (t) localStorage.setItem('rush-parcels-test', '1'); }, essai);
      await page.goto(`${url}?accordeon#reglages`);
      const titres = page.locator('#ecran-reglages summary');
      await titres.first().waitFor();
      await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
      assert.equal(await titres.count(), 8);
      for (let i = 0; i < 8; i++) {
        await titres.nth(i).click();
        const ou = `${width}×${height} ${essai ? 'test ' : ''}section ${i + 1}`;
        await page.waitForFunction((n) => document.querySelectorAll('#ecran-reglages details')[n].open, i);
        // La page remonte le titre à l'événement « toggle », un temps après l'ouverture : sur la machine de la CI, la mesure partait avant.
        await page.waitForFunction(() => document.querySelector('#ecran-reglages details[open] > summary').getBoundingClientRect().top >= 0, null, { timeout: 5000 });
        const m = await page.evaluate(() => {
          const r = (e) => e.getBoundingClientRect();
          const cartes = [...document.querySelectorAll('#ecran-reglages details')].map(r);
          const ouverte = document.querySelector('#ecran-reglages details[open]');
          return {
            largeurs: new Set(cartes.map((c) => Math.round(c.width))).size, dessous: cartes.every((c, i) => !i || c.top >= cartes[i - 1].bottom),
            petits: [...ouverte.querySelectorAll('summary, button')].filter((b) => b.checkVisibility() && r(b).height < 48).map((b) => b.textContent),
            muets: [...ouverte.querySelectorAll('.ligne-reglage small')].filter((s) => s.textContent && !s.checkVisibility()).map((s) => s.textContent),
            coupe: document.documentElement.scrollWidth > innerWidth, titre: r(ouverte.querySelector('summary')).top,
          };
        });
        assert.deepEqual({ ...m, titre: m.titre >= 0 && m.titre < height - 48 }, { largeurs: 1, dessous: true, petits: [], muets: [], coupe: false, titre: true }, `${ou} : ${m.titre}`);
      }
      // Le dernier réglage se rejoint en défilant, au-dessus du bord bas.
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const bas = await page.locator('#ecran-reglages details').last().boundingBox();
      assert.ok(bas.y + bas.height <= height, `${width}×${height} : ${JSON.stringify(bas)}`);
      await fermer();
    }
  }));
});

test('paysage sur téléphone : un écran demande de redresser, jamais sur PC ni en portrait', async () => {
  for (const [width, height, tactile, attendu] of [[740, 360, true, true], [891, 412, true, true], [360, 740, true, false], [1280, 600, false, false], [1366, 450, false, false], [1280, 800, true, false]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, isMobile: tactile, hasTouch: tactile });
    const avis = page.locator('#paysage');
    const ou = `${width}×${height}${tactile ? ' tactile' : ''}`;
    assert.equal(await avis.isVisible(), attendu, ou);
    if (attendu) {
      assert.match(await avis.innerText(), /Redresse ton téléphone/);
      const b = await avis.boundingBox();
      assert.ok(b.width >= width && b.height >= height, `${ou} : ${JSON.stringify(b)}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} défile`);
      // Une fiche du jeu sur le rideau, comme la maintenance, et rien sur un chrono qui n'existe pas ici.
      assert.equal(await avis.evaluate((e) => e.classList.contains('rideau')), true, ou);
      assert.equal((await avis.locator('.fiche .entete b').textContent()).trim(), 'Écran couché', ou);
      assert.equal(await page.locator('#pause').isVisible(), false, ou);
    }
    await fermer();
  }
});

test('raccourcis de l’icône : colis du jour, continuer et au hasard mènent droit au plateau', async () => {
  const { readFileSync } = await import('node:fs');
  const raccourcis = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url))).shortcuts ?? [];
  assert.deepEqual(raccourcis.map((r) => r.name), ['Colis du jour', 'Continuer', 'Au hasard']);
  const { page, fermer } = await ouvrir();
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":2,"2":9},"vus":["tuto","jour","pal","fra","dou"]}'));
  const titres = [];
  for (const r of raccourcis) {
    await page.goto(new URL(r.url, url).href);
    await page.locator('#plateau .piece').first().waitFor({ timeout: 5000 });
    titres.push(await page.locator('#titre').textContent());
    // L'adresse est nettoyée : recharger ne relance pas un tirage.
    assert.doesNotMatch(page.url(), /aller=/);
  }
  assert.equal(titres[0], 'Colis du jour');
  assert.equal(titres[1], 'Niveau 3');
  assert.equal(titres[2], 'Au hasard');
  // Le geste retour d'Android ramène à l'accueil, pas hors du jeu.
  await page.locator('#titre').click();
  await page.goBack();
  await page.locator('#question-non').click();
  await page.locator('#hasard').waitFor({ timeout: 5000 });
  await fermer();
});

test('victoire : un bouton ouvre la page du chapitre joué, ou le calendrier', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  // Le joueur en est au chapitre 2 : c'est bien celui du niveau rejoué qui doit s'ouvrir.
  const meilleurs = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [i + 1, 99]));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto', 'jour'] })), meilleurs);
  await page.goto(`${url}?neuf#jeu/1`);
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#vers-chapitre').click();
  await page.locator('#titre', { hasText: 'Tournées' }).waitFor();
  assert.equal(await page.locator('#chapitres [aria-pressed="true"]').innerText().then((x) => x.trim()[0]), '1');
  // Une autre visite ouvre de nouveau le chapitre en cours.
  await page.locator('#retour').click();
  await page.locator('#mode-tournees').click();
  await page.waitForFunction(() => document.querySelector('#chapitres [aria-pressed="true"]')?.innerText.trim()[0] === '2');
  await fermer();
});

test('victoire : le tampon tient dans le plateau et en prend presque toute la largeur', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height }, reducedMotion: 'reduce' });
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; } .saute { display: grid !important; }' });
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 1);
    await page.locator('#choix-victoire').waitFor();
    const vu = await page.evaluate(() => {
      const e = document.querySelector('#saute'); const p = document.querySelector('#plateau').getBoundingClientRect(); const texte = e.querySelector('b') ?? e;
      return [['Express', 'express'], ['Standard', 'standard'], ['Différé', 'differe'], ['Non livré', 'non']].map(([nom, note]) => {
        e.className = e.className.replace(/\S+$/, note); if (texte !== e) texte.textContent = nom;
        const [r, b] = [e, texte].map((x) => x.getBoundingClientRect()); // le bandeau du nom dépasse du rond
        return { nom, large: Math.max(r.width, b.width) / p.width, haut: r.height / p.height };
      });
    });
    for (const m of vu) assert.ok(m.large <= 1 && m.haut <= 1 && m.large >= 0.8, `${width} ${JSON.stringify(vu)}`);
    await fermer();
  }
});

test('geste retour : de toute partie à l’accueil, par la fiche de sortie', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  const accueil = () => page.locator('#hasard').waitFor({ timeout: 5000 });
  const partie = () => page.locator('.piece').first().waitFor();
  const jouerUn = async () => {
    const pieces = lireNiveau(niveaux[0].g);
    await glisser(page, pieces, coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c))));
    await page.locator('#coups', { hasText: /^1$/ }).waitFor();
  };
  const parLaListe = async () => {
    await page.locator('#mode-tournees').click();
    await page.locator('.groupe-niveaux .niveaux button').first().click();
    await partie();
  };
  // Sans coup joué : la fiche aussi, puis l'accueil sans repasser par la liste.
  await parLaListe();
  await page.goBack();
  await page.locator('#question-non').click();
  await accueil();
  // Un coup joué : « Reprendre » garde la partie telle quelle.
  await parLaListe();
  await jouerUn();
  await page.goBack();
  await page.locator('#question-titre', { hasText: 'Quitter ce niveau' }).waitFor({ timeout: 5000 });
  await page.locator('#question-oui').click();
  assert.equal(await page.locator('#coups').textContent(), '1');
  assert.match(page.url(), /#jeu\/1$/);
  // Accepter : l'accueil, sans seconde question, et la partie s'y retrouve.
  await page.goBack();
  await page.locator('#question-non').click();
  await accueil();
  assert.equal(await page.locator('#question').evaluate((e) => e.open), false);
  await parLaListe();
  assert.equal(await page.locator('#coups').textContent(), '1');
  // Partie finie : retour direct.
  await page.locator('#annuler').click();
  await resoudreNiveau(page, 1);
  await page.locator('#choix-victoire').waitFor();
  await page.goBack();
  await accueil();
  await fermer();
});

test('geste retour d’Android : le guetteur mène à l’accueil, et la touche Échap d’un PC ne quitte rien', async () => {
  // Un téléphone émulé : Chromium y envoie Échap au guetteur, comme Android son geste.
  for (const [mobile, attendu] of [[true, true], [false, false]]) {
    const { page, fermer } = await ouvrir('#jeu/1', { isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    await page.locator('.piece').first().waitFor();
    const pieces = lireNiveau(niveaux[0].g);
    await glisser(page, pieces, coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c))));
    await page.locator('#coups', { hasText: /^1$/ }).waitFor();
    for (const fois of [1, 2]) { // le guetteur se repose après « Reprendre »
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      assert.equal(await page.locator('#question').evaluate((q) => q.open), attendu, `mobile ${mobile}, fois ${fois}`);
      if (attendu) await page.locator(fois === 1 ? '#question-oui' : '#question-non').click();
      await page.waitForTimeout(300);
    }
    if (attendu) await page.locator('#hasard').waitFor({ timeout: 5000 });
    else assert.equal(await page.locator('#coups').textContent(), '1');
    await fermer();
  }
});

test('geste retour au camion : l’avertissement dit que le temps est perdu', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  await page.locator('[data-vue="defis"]').click();
  await page.locator('#lignes-camion button[data-mode=tournees]').click();
  await page.locator('#depart').click();
  await page.locator('.piece').first().waitFor();
  await page.goBack();
  await page.locator('#question-titre', { hasText: 'Abandonner la série' }).waitFor({ timeout: 5000 });
  await page.locator('#question-oui').click(); // « Reprendre »
  await page.locator('.piece').first().waitFor();
  await page.goBack();
  await page.locator('#question-non').click(); // « Accueil »
  await page.locator('#vue-defis').waitFor({ timeout: 5000 });
  await fermer();
});

test('réglage « Confirmer Recommencer » : demande avant d’effacer la partie, se coupe', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  // Un coup quelconque, pour avoir quelque chose à perdre.
  const pieces = lireNiveau(niveaux[0].g);
  await glisser(page, pieces, resoudre(pieces)[0]);
  await page.locator('#coups', { hasText: '1' }).waitFor();
  await page.locator('#recommencer').click();
  assert.match(await page.locator('#question-titre').textContent(), /Recommencer/);
  await page.locator('#question-non').click();
  assert.equal(await page.locator('#coups').textContent(), '1', 'refusé\u00a0: la partie reste');
  await page.locator('#recommencer').click();
  await page.locator('#question-oui').click();
  await page.locator('#coups', { hasText: '0' }).waitFor();
  // Coupé dans les réglages : plus de question.
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Jeu');
  const reglage = page.getByRole('button', { name: /Confirmer « Recommencer »/ });
  assert.equal(await reglage.getAttribute('aria-pressed'), 'true');
  await reglage.click();
  assert.equal(await reglage.getAttribute('aria-pressed'), 'false');
  await page.goto(`${url}#jeu/1`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  await glisser(page, pieces, resoudre(pieces)[0]);
  await page.locator('#coups', { hasText: '1' }).waitFor();
  await page.locator('#recommencer').click();
  await page.locator('#coups', { hasText: '0' }).waitFor();
  assert.equal(await page.locator('#question').isVisible(), false);
  await fermer();
});

test('réglages : des cartes simples, et rien ne touche le trait du titre ni le bord', async () => {
  for (const [width, height] of [[320, 568], [360, 740]]) {
    const { page, fermer } = await ouvrir('#reglages', { viewport: { width, height } });
    await page.locator('#ecran-reglages summary').first().waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.08em !important; }' });
    for (const titre of ['Affichage', 'Sons et vibrations', 'Jeu', 'Confort', 'Animations', 'Revoir un tutoriel', 'Ma progression', 'À propos']) {
      await deplier(page, titre);
      const m = await page.evaluate(() => {
        const d = document.querySelector('#ecran-reglages details[open]');
        const trait = d.querySelector('summary').getBoundingClientRect().bottom;
        const controles = [...d.querySelectorAll('button')].filter((x) => x.checkVisibility()).map((x) => x.getBoundingClientRect());
        return {
          cadre: getComputedStyle(d).borderTopStyle, pied: getComputedStyle(d, '::after').content,
          haut: Math.min(...controles.map((r) => r.top)) - trait, bas: d.getBoundingClientRect().bottom - Math.max(...controles.map((r) => r.bottom)),
        };
      });
      const ou = `${titre} à ${width}×${height}`;
      assert.equal(m.cadre, 'solid', ou);
      assert.equal(m.pied, 'none', ou);
      assert.ok(m.haut >= 7 && m.bas >= 7, `${ou} : ${JSON.stringify(m)}`);
    }
    await fermer();
  }
});

test('réglages : huit menus à icône, et chaque réglage dans le sien', async () => {
  const { page, fermer } = await ouvrir('#reglages', { viewport: { width: 320, height: 568 } });
  await page.locator('#ecran-reglages summary').first().waitFor();
  await page.addStyleTag({ content: '* { letter-spacing: 0.08em !important; }' });
  const menus = ['Affichage', 'Sons et vibrations', 'Jeu', 'Confort', 'Animations', 'Revoir un tutoriel', 'Ma progression', 'À propos'];
  assert.deepEqual(await page.locator('#ecran-reglages summary b').allTextContents(), menus);
  assert.equal(await page.locator('#ecran-reglages summary .icone').count(), 8);
  const dans = { 'Affichage': ['[data-choix=systeme]'], 'Sons et vibrations': ['[data-effet=son]', '[data-effet=vibre]', '[data-valeur=fort]'], 'Jeu': ['[data-effet=confirmer]', '[data-effet=double]', '[data-effet=confirmerIndice]'], 'Animations': ['[data-valeur=lentes]', '[data-effet=rideauLancement]', '[data-effet=petites]'], 'Confort': ['[data-effet=veille]', '[data-effet=enchainer]', '[data-effet=gaucher]'] };
  for (const [i, titre] of menus.entries()) {
    const section = page.locator('#ecran-reglages details').nth(i);
    if (!(await section.evaluate((d) => d.open))) await section.locator('summary').click();
    for (const q of dans[titre] ?? []) assert.equal(await section.locator(q).isVisible(), true, `${titre}\u00a0: ${q}`);
    assert.ok((await section.locator('summary').boundingBox()).height >= 48, titre);
  }
  await fermer();
});

test('onglets : chacun a son icône au-dessus du nom, sans coupure ni défilement', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  for (const [hash, barre, n] of [['', '#onglets-accueil', 3], ['collection', '#rayons', 3], ['stats', '#volets', 6], ['chrono', '#onglets', 4]]) {
    await page.goto(`${url}#${hash}`);
    const onglets = page.locator(`${barre} button`);
    await onglets.first().waitFor({ timeout: 5000 });
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    assert.equal(await page.locator(`${barre} button > .h > .icone`).count(), n, barre);
    for (let i = 0; i < n; i++) {
      const ok = await onglets.nth(i).evaluate((b) => b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight && b.getBoundingClientRect().height >= 48);
      assert.ok(ok, `${barre} ${i} : coupé ou trop petit`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${barre} : défile`);
  }
  await fermer();
});

test('réglage « Écran toujours allumé » : verrou pendant la partie seulement, coupé d’office', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  // Faux verrou : le navigateur de test ne gère pas la veille.
  await page.addInitScript(() => {
    window.verrous = [];
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
      const s = { released: false, release: async () => { s.released = true; } };
      window.verrous.push(s);
      return s;
    } } });
  });
  await page.reload();
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.evaluate(() => window.verrous.length), 0);
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Confort');
  const reglage = page.getByRole('button', { name: /Écran toujours allumé/ });
  assert.equal(await reglage.getAttribute('aria-pressed'), 'false');
  await reglage.click();
  const actifs = () => page.evaluate(() => window.verrous.filter((v) => !v.released).length);
  assert.equal(await actifs(), 0, 'pas de verrou dans les réglages');
  await page.goto(`${url}#jeu/1`);
  await page.waitForFunction(() => window.verrous.some((v) => !v.released));
  assert.equal(await actifs(), 1);
  await page.goto(`${url}#tournees`);
  await page.waitForFunction(() => window.verrous.every((v) => v.released));
  await fermer();
});

test('réglage « Masquer le minimum » : ni le score à viser ni les seuils avant la livraison', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  await page.locator('#ecran-reglages summary').first().waitFor();
  await deplier(page, 'Jeu');
  const reglage = page.getByRole('button', { name: /Masquer le minimum/ });
  assert.equal(await reglage.getAttribute('aria-pressed'), 'false');
  await reglage.click();
  // innerText : seulement ce qui est à l'écran.
  const vu = () => page.evaluate(() => document.querySelector('main').innerText);
  const interdit = /minimum|\d+ coups\b|\d+ à \d+|\d+ max|et plus/i;
  await page.goto(`${url}#`);
  await page.locator('#apercu svg').first().waitFor();
  assert.doesNotMatch((await vu()).replace(/minimum\s+masqué/i, ''), interdit, 'accueil');
  assert.doesNotMatch(await page.locator('#jouer').getAttribute('aria-label'), /minimum/);
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  const passer = page.getByRole('button', { name: 'Passer le tuto' });
  if (await passer.isVisible()) await passer.click();
  assert.doesNotMatch(await vu(), interdit, 'jeu');
  assert.match(await vu(), /premier essai/i);
  await page.goto(`${url}#calendrier`);
  await page.locator('#jour-mystere b').waitFor({ state: 'attached' });
  assert.doesNotMatch((await vu()).replace(/minimum\s+masqué/i, ''), interdit, 'colis du jour');
  // Coupé à nouveau : le minimum revient.
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Jeu');
  await reglage.click();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  assert.match(await vu(), /express\s+2 max/i);
  await fermer();
});

test('deux touches sur le colis express : il file au quai quand le chemin est libre, sinon rien', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  const express = page.locator('.piece').first();
  await express.waitFor();
  const pieces = lireNiveau(niveaux[0].g);
  await express.dblclick();
  assert.equal(await page.locator('#coups').textContent(), '0', 'chemin bloqué\u00a0: rien');
  // Le niveau 1 se résout en dégageant puis en sortant le colis.
  const solution = resoudre(pieces);
  assert.equal(solution.at(-1).piece, 0);
  let etat = pieces;
  for (const coup of solution.slice(0, -1)) {
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
  await express.click(); // une seule touche ne fait rien
  await page.waitForTimeout(500);
  await express.click();
  assert.equal(await page.locator('#victoire').isVisible(), false);
  await page.waitForTimeout(500);
  await express.dblclick();
  await page.locator('#victoire').waitFor();
  assert.equal(await page.locator('#res-coups').textContent(), String(solution.length));
  await fermer();
});

test('tutoriels : tous disent de toucher deux fois le colis, et le tutoriel guidé l’accepte', async () => {
  const consigne = /Chemin libre\s\? Touche deux fois le colis\s: il file au quai\./;
  const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width: 320, height: 568 }, tuto: true });
  const express = page.locator('.piece').first();
  await express.waitFor();
  const pieces = lireNiveau(niveaux[0].g);
  let etat = pieces;
  for (const coup of resoudre(pieces).slice(0, -1)) {
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
  assert.match(await page.locator('#guide-texte').textContent(), consigne);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'le tutoriel fait défiler');
  await express.dblclick({ force: true }); // le colis montré pulse : Playwright ne le juge jamais « stable »
  await page.locator('#victoire').waitFor();
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  await page.goto(`${url}#jour/${aujourdhui}`);
  await page.locator('#guide-texte', { hasText: consigne }).waitFor();
  assert.match(await page.locator('#guide-texte').textContent(), /caisse/);
  await page.goto(`${url}#chrono`);
  await page.locator('#texte-chrono').waitFor();
  assert.match(await page.locator('#texte-chrono').textContent(), consigne);
  assert.match(await page.locator('#texte-chrono').textContent(), /caisse/);
  await fermer();
});

test('missions : le mois en haut, puis camion et sans faute côte à côte, sans médaille ni défilement', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [440, 956]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
    await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 9 }, jour: { '2026-12-26': 3, '2026-12-27': 99 }, vus: ['tuto', 'jour'], depuis: '2026-12-01' })));
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.04em !important; }' });
    await page.locator('[data-vue=defis]').click();
    const ou = `${width}×${height}`;
    assert.equal(await page.locator('#mode-mois .mois i:not(.vide, .hors)').count(), 31, `${ou} : tous les jours de décembre`);
    const [carte, sans] = [page.locator('#mode-chrono'), page.locator('#mode-sans')];
    for (const c of [carte, sans]) assert.equal(await c.locator('.etiquette > .icone').count(), 1);
    const [g, d] = [await carte.boundingBox(), await sans.boundingBox()];
    assert.ok(Math.abs(g.y - d.y) < 1 && Math.abs(g.height - d.height) < 1 && d.x > g.x + g.width, JSON.stringify([g, d]));
    assert.doesNotMatch(await page.locator('#vue-defis').innerText(), /médaille/i);
    const mois = await page.locator('#carte-mois').boundingBox();
    assert.ok(g.y - mois.y - mois.height >= 4, `${ou} : cartes collées`);
    assert.deepEqual(await coupes(page, '#vue-defis button, #vue-defis .corps, #vue-defis .lignes > span'), [], ou);
    assert.ok((await page.locator('#jouer-mois').boundingBox()).height >= 48, ou);
    await page.locator('#mode-mois').click();
    await page.locator('#ecran-calendrier').waitFor({ timeout: 5000 });
    await fermer();
  }
});

test('listes : la carte du chapitre s’arrête sous le dernier niveau, jamais sous la barre', async () => {
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [412, 1000]]) {
    for (const liste of ['tournees', 'palettes', 'fragiles', 'doubles']) {
      const { page, fermer } = await ouvrir(`#${liste}`, { viewport: { width, height } });
      const carte = page.locator('.groupe-niveaux:visible');
      await carte.waitFor();
      const m = await carte.evaluate((c) => ({
        bas: c.getBoundingClientRect().bottom,
        dernier: [...c.children].filter((e) => e.getClientRects().length).at(-1).getBoundingClientRect().bottom, // la légende suit les étagères
        barre: document.querySelector('.barre').getBoundingClientRect().top,
      }));
      const ou = `${liste} ${width}×${height} ${JSON.stringify(m)}`;
      assert.ok(m.bas <= m.barre, `${ou} : carte sous la barre`);
      assert.ok(m.dernier <= m.bas, `${ou} : niveaux hors de la carte`);
      assert.ok(m.bas - m.dernier <= 20, `${ou} : vide sous le dernier niveau`);
      await fermer();
    }
  }
});

test('chapitres : les noms longs ne sont ni coupés ni empilés sur petit écran, mention comprise', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  // Les vingt premiers colis de chaque mode en Express : la mention « Parfaite » s'ajoute au nom.
  await page.evaluate(async () => {
    const p = { v: 1, classement: 2, vus: ['tuto', 'tuto-pal', 'tuto-fra', 'tuto-dou', 'pal', 'fra', 'dou'] };
    for (const [champ, f] of [['meilleurs', 'levels'], ['palettes', 'levels-palettes'], ['fragiles', 'levels-fragiles'], ['doubles', 'levels-doubles']]) {
      const n = await (await fetch(`${f}.json`)).json();
      p[champ] = Object.fromEntries(n.slice(0, 20).map((x, i) => [i + 1, x.m]));
    }
    localStorage.setItem('rush-parcels', JSON.stringify(p));
  });
  await page.reload();
  await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  for (const [hash, nom, court] of [['palettes', 'Palette', 'pal'], ['fragiles', 'Caisse fragile', 'fra'], ['doubles', 'Double livraison', 'dou']]) {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.locator(`#liste-${hash} h2`).waitFor();
    await page.locator('#chapitres button').first().click();
    const titre = page.locator(`#liste-${hash} h2`);
    assert.equal(await page.locator(`#liste-${hash} .tete-liste .fini`).textContent(), 'Parfaite', hash);
    const coupe = await page.locator(`#liste-${hash} .dossier, #liste-${hash} .bande-chapitre`).evaluateAll((l) => l.flatMap((z) => [...z.querySelectorAll('h2 *, .fini, .bande-chapitre b, .bande-chapitre small')]
      .filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)));
    assert.deepEqual(coupe, [], `${nom} : nom ou mention coupés`);
    await page.evaluate((h) => { location.hash = h; }, `${court}/20`);
    await page.locator('#sous-titre', { hasText: `${nom} 1 · 20/20` }).waitFor();
    const s = await page.locator('#sous-titre').evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return { coupe: e.scrollWidth - e.clientWidth, lignes: r.getClientRects().length }; });
    assert.ok(s.coupe <= 0 && s.lignes === 1, `${nom} : sous-titre ${JSON.stringify(s)}`);
  }
  await fermer();
});

test('questions : un panneau du jeu en bas de l’écran, jamais une fenêtre du système', async () => {
  for (const [width, height] of [[320, 568], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height } });
    const systeme = [];
    page.on('dialog', (d) => { systeme.push(d.message()); return d.dismiss(); });
    await page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
    await page.reload();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    await page.locator('.piece').first().waitFor();
    const pieces = lireNiveau(niveaux[0].g);
    await glisser(page, pieces, resoudre(pieces)[0]);
    await page.locator('#coups', { hasText: '1' }).waitFor();
    const question = page.locator('#question');
    const verifier = async (titre) => {
      await question.waitFor();
      await question.evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished))); // mesurer une fois le panneau posé
      assert.equal(await page.locator('#question-titre').textContent(), titre);
      const ou = `${titre} ${width}×${height}`;
      const q = await question.boundingBox();
      assert.ok(q.y >= 0 && q.y + q.height <= height && q.y > height / 3, `${ou} : pas en bas ${JSON.stringify(q)}`);
      assert.ok(await question.evaluate((d) => d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth), `${ou} : coupé`);
      for (const id of ['#question-non', '#question-oui']) assert.ok((await page.locator(id).boundingBox()).height >= 48, `${ou} : ${id}`);
    };
    // Refuser, toucher à côté ou revenir en arrière : la partie reste.
    for (const refuser of [() => page.locator('#question-non').click(), () => page.mouse.click(width / 2, 20), () => page.keyboard.press('Escape')]) {
      await page.locator('#recommencer').click();
      await verifier('Recommencer ce colis\u00a0?');
      await refuser();
      await question.waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#coups').textContent(), '1');
    }
    await page.locator('#quitter-test').click();
    await verifier('Quitter le mode test\u00a0?');
    await page.locator('#question-non').click();
    // Changer d'écran ferme la question sans y répondre.
    await page.locator('#recommencer').click();
    await question.waitFor();
    await page.evaluate(() => { location.hash = 'reglages'; });
    await question.waitFor({ state: 'hidden' });
    await deplier(page, 'Ma progression');
    await page.locator('#effacer').click();
    await verifier('Tout effacer\u00a0?');
    await page.locator('#question-non').click();
    assert.deepEqual(systeme, []);
    await fermer();
  }
});

test('indices : un message par cas, et rien n’est dépensé si on annule', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height } });
    await page.locator('.piece').first().waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    const bouton = page.locator('#indice');
    const lire = async () => {
      await page.locator('#question').waitFor();
      assert.ok(await page.locator('#question').evaluate((d) => d.scrollHeight <= d.clientHeight && d.scrollWidth <= d.clientWidth), `${width}×${height} : coupé`);
      return `${await page.locator('#question-titre').textContent()} ${await page.locator('#question-texte').textContent()} ${await page.locator('#question-note').textContent()}`.trim();
    };
    // Premier indice : annuler ne coûte rien et garde l'Express possible.
    await bouton.click();
    assert.equal(await lire(), 'Utiliser un indice\u00a0? Pas de tampon Express pour cet essai. 3 restants');
    assert.equal(await page.locator('#question-non').textContent(), 'Annuler');
    await page.locator('#question-non').click();
    assert.equal(await bouton.getAttribute('aria-label'), 'Indice, 3 normaux');
    assert.equal(await page.locator('.fantome').count(), 0);
    assert.match(await page.locator('#bordereau [aria-current="true"]').textContent(), /Express/);
    await bouton.click();
    await page.locator('#question-oui').click();
    await page.locator('.fantome').waitFor();
    assert.equal(await bouton.getAttribute('aria-label'), 'Indice, 2 normaux');
    // Suivant : l'Express est déjà perdu.
    const pieces = lireNiveau(niveaux[0].g);
    await glisser(page, pieces, resoudre(pieces)[0]);
    await bouton.click();
    assert.equal(await lire(), 'Encore un indice\u00a0? Express déjà perdu pour cet essai. 2 restants');
    await page.locator('#question-non').click();
    // Après « Recommencer », l'indice de départ est payé, mais le revoir ferait perdre l'Express : on prévient.
    await page.locator('#recommencer').click();
    await page.locator('#question-oui').click();
    await page.locator('#coups', { hasText: '0' }).waitFor();
    await bouton.click();
    assert.equal(await lire(), 'Revoir cet indice\u00a0? Pas de tampon Express pour cet essai. Indice déjà payé. 2 restants');
    await page.locator('#question-non').click();
    // Une caisse fragile mal jouée : la fiche s'ouvre seule ; fermée d'un toucher à côté, l'indice la rouvre sans rien facturer.
    await page.goto(`${url}#fra/1`);
    await page.locator('.piece.unique').first().waitFor();
    const fragile = lireNiveau((await page.evaluate(() => fetch('levels-fragiles.json').then((r) => r.json())))[0].g);
    await glisser(page, fragile, coupsPossibles(fragile).find((c) => !resoudre(jouer(fragile, c))));
    await page.locator('#question').waitFor();
    await page.mouse.click(5, 5);
    await page.locator('#question').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#coups').textContent(), '1', 'fermer la fiche ne change rien');
    await bouton.click();
    assert.equal(await lire(), 'Colis bloqué La caisse fragile a déjà bougé, le colis ne peut plus sortir.');
    await page.locator('#question-oui').click();
    assert.equal(await bouton.getAttribute('aria-label'), 'Indice, 2 normaux');
    await fermer();
  }
});

// Fige les animations du colis et de sa porte à un instant donné, puis mesure : sans dépendre de la vitesse de la machine.
async function figerSortie(page, instant) {
  return page.evaluate((t) => {
    const colis = document.querySelector('.piece.express');
    const quai = document.querySelector('#plateau .quai');
    const anims = [...colis.getAnimations(), ...quai.getAnimations({ subtree: true })].filter((a) => !(a instanceof CSSTransition));
    for (const a of anims) { a.pause(); a.currentTime = t; }
    const [c, q, b] = [colis, quai, quai.querySelector('.battant')].map((e) => e.getBoundingClientRect());
    return { nombre: anims.length, x: c.x, opacite: Number(getComputedStyle(colis).opacity), quai: q.x, finQuai: q.right, battant: b.height, porte: q.height };
  }, instant);
}

test('sortie : la porte s’ouvre, le colis part de sa place et la traverse, puis elle se referme', async () => {
  for (const geste of ['double', 'glisse']) {
    const { page, fermer } = await ouvrir('#jeu/1');
    const express = page.locator('.piece').first();
    await express.waitFor();
    let etat = lireNiveau(niveaux[0].g);
    const solution = resoudre(etat);
    for (const coup of solution.slice(0, -1)) {
      await glisser(page, etat, coup);
      etat = jouer(etat, coup);
    }
    await page.waitForTimeout(500);
    const place = (await express.boundingBox()).x;
    if (geste === 'double') await express.dblclick();
    else await glisser(page, etat, solution.at(-1));
    await page.locator('.piece.express.sorti').waitFor();
    const depart = await figerSortie(page, 0);
    assert.ok(depart.nombre >= 3, `${geste} : colis et deux battants animés, ${depart.nombre}`);
    const pas = (await page.locator('#plateau').evaluate((e) => e.clientWidth)) / 6;
    // Double touche : il part de sa place. Glissement : de là où le doigt l'a lâché, sans refaire le trajet.
    const attendu = geste === 'double' ? place : place + solution.at(-1).delta * pas;
    assert.ok(Math.abs(depart.x - attendu) <= 2, `${geste} : part de ${depart.x} au lieu de ${attendu}`);
    const ouverte = await figerSortie(page, 160);
    assert.ok(ouverte.battant < 1, `${geste} : porte ouverte avant le départ, ${ouverte.battant}`);
    assert.equal(ouverte.opacite, 1);
    const duree = await page.locator('#ecran-jeu').evaluate((e) => parseFloat(e.style.getPropertyValue('--sortie')));
    const passe = await figerSortie(page, duree - 1);
    assert.equal(passe.opacite, 1, 'il traverse la porte sans s’effacer');
    assert.ok(passe.x >= passe.finQuai - 4, `${geste} : ${passe.x} avant la fin du quai ${passe.finQuai}`);
    const fermee = await figerSortie(page, duree + 169);
    assert.ok(fermee.battant > fermee.porte * 0.35, `${geste} : porte refermée, ${fermee.battant}`);
    // Le tampon n'arrive qu'une fois le colis sorti.
    const attente = await page.locator('.saute').evaluate((e) => parseFloat(getComputedStyle(e).animationDelay) * 1000);
    assert.ok(attente >= duree - 1, `tampon à ${attente} ms, colis sorti à ${duree} ms`);
    await fermer();
  }
});

test('sortie : animations réduites, le colis sort sans rien animer', async () => {
  const { page, fermer } = await ouvrir('#jeu/1', { reducedMotion: 'reduce' });
  let etat = lireNiveau(niveaux[0].g);
  await page.locator('.piece').first().waitFor();
  for (const coup of resoudre(etat)) {
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await page.locator('#victoire').waitFor();
  await fermer();
});

test('sortie : dans le camion, le colis est dehors avant l’arrivée du suivant', async () => {
  const { page, fermer } = await ouvrir('#chrono');
  await page.locator('#compris-chrono').click();
  await page.getByRole('button', { name: /^Série 1,/ }).click();
  await page.locator('#depart').click();
  await page.locator('#decompte', { hasText: '1' }).waitFor({ timeout: 8000 }); // caché aussi avant le départ
  await page.locator('#decompte').waitFor({ state: 'hidden', timeout: 8000 });
  await page.locator('#etapes li:first-child[aria-current]').waitFor();
  await page.waitForTimeout(200);
  let etat = lireNiveau(niveaux[series(niveaux)[0][0] - 1].g);
  for (const coup of resoudre(etat)) {
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
  const duree = await page.locator('#ecran-jeu').evaluate((e) => parseFloat(e.style.getPropertyValue('--sortie')));
  assert.ok(duree > 0 && duree <= 450, `${duree} ms, le suivant arrive à 450`);
  await fermer();
});

// Joue le niveau affiché, tiré au hasard, jusqu'à la victoire.
async function finirTirage(page) {
  const [, mode, n] = (await page.evaluate(() => location.hash)).slice(1).split('/');
  const fichier = { jeu: 'levels', pal: 'levels-palettes', fra: 'levels-fragiles', dou: 'levels-doubles' }[mode];
  let etat = lireNiveau(JSON.parse(await (await page.request.get(`${url}${fichier}.json`)).text())[n - 1].g);
  for (const coup of resoudre(etat)) {
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
  await page.locator('#suivant').waitFor();
}

test('mode au hasard : annoncé dans le titre, il enchaîne les tirages et le retour mène à l’accueil', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"vus":["tuto","pal","fra","dou","tuto-pal","tuto-fra","tuto-dou"]}'));
  await page.reload();
  await page.locator('#hasard').click();
  const livres = {};
  let avant = null;
  for (let i = 0; i < 4; i++) {
    await page.locator('#plateau .piece').first().waitFor();
    await page.waitForFunction((h) => location.hash !== h && document.querySelector('#coups').textContent === '0', avant);
    assert.equal(await page.locator('#titre').textContent(), 'Au hasard');
    assert.equal(await page.locator('#titre svg.icone').count(), 1);
    assert.match(await page.locator('#sous-titre').textContent(), /^(Tournée|Palette|Caisse fragile|Double livraison) 1 · \d+\/20$/);
    // Le sous-titre dit le rang du niveau, le bouton de fin les colis livrés du chapitre.
    const chapitre = (await page.locator('#sous-titre').textContent()).split(' · ')[0];
    (livres[chapitre] ??= new Set()).add(await page.evaluate(() => location.hash));
    await finirTirage(page);
    assert.equal(await page.locator('#titre').textContent(), 'Au hasard');
    assert.deepEqual(await page.locator('#choix-victoire button:visible').allTextContents(), ['Rejouer', 'Au hasard', 'Solution', `${chapitre}${livres[chapitre].size} ${livres[chapitre].size > 1 ? 'livrés' : 'livré'}`]);
    avant = await page.evaluate(() => location.hash);
    if (i < 3) await page.locator('#suivant').click(); // jamais le même deux fois de suite : l'adresse change toujours
  }
  // Geste retour d'Android : l'accueil d'un coup, malgré les tirages enchaînés.
  await page.goBack();
  await page.locator('#hasard').waitFor({ timeout: 5000 });
  // En pleine partie, la flèche seule ; un tirage n'a pas de liste.
  await page.locator('#hasard').click();
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.locator('#maison').isVisible(), false);
  await versAccueil(page);
  await page.locator('#hasard').waitFor({ timeout: 5000 });
  // Hors du tirage, rien ne change.
  await page.goto(`${url}#jeu/1`);
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.locator('#titre').textContent(), 'Niveau 1');
  await page.evaluate(() => { location.hash = 'hasard/jeu/1'; });
  await page.locator('#titre', { hasText: 'Au hasard' }).waitFor();
  await page.evaluate(() => { location.hash = 'jeu/1'; });
  await page.locator('#titre', { hasText: 'Niveau 1' }).waitFor();
  await finirNiveau1(page);
  assert.equal(await page.locator('#suivant').textContent(), 'Niveau suivant');
  await page.locator('#retour').click();
  await page.locator('#liste').waitFor();
  await fermer();
});

async function finirNiveau1(page) {
  let etat = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(etat)) {
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
  await page.locator('#suivant').waitFor();
}

// Texte agrandi : ce qui serait coupé, hors de l'écran ou débordant de son bouton.
const COUPES = () => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; const vus = new Set();
  while ((n = w.nextNode())) { const t = n.textContent.trim(); const e = n.parentElement; if (!t || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('svg,.lu,body:has(#ecran-accueil:not([hidden])) #titre,[hidden],#paysage,.barre + *:empty')) continue;
    const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (!b.width) continue; let k = '';
    if (b.left < -1 || b.right > innerWidth + 1) k = 'hors écran';
    for (let a = e; a && a !== document.documentElement && !k; a = a.parentElement) { const s = getComputedStyle(a); const q = a.getBoundingClientRect(); if ((s.overflowX !== 'visible' && s.overflowX !== 'auto' && s.overflowX !== 'scroll' && (b.left < q.left - 2 || b.right > q.right + 2)) || (s.overflowY !== 'visible' && !/auto|scroll/.test(s.overflowY) && (b.top < q.top - 4 || b.bottom > q.bottom + 4))) k = 'coupé par ' + (a.id || a.className); if (a.tagName === 'BUTTON' && (b.left < q.left - 1 || b.right > q.right + 1 || b.top < q.top - 4 || b.bottom > q.bottom + 4)) k = k || 'déborde du bouton'; if (s.position === 'fixed') break; }
    if (k && !vus.has(t + k)) { vus.add(t + k); out.push(`${t.slice(0, 22)} (${e.className || e.id || e.tagName}) ${k}`); } }
  if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page trop large ' + document.documentElement.scrollWidth); return out; };
// Et ce que la barre du bas, ou le bord de la fiche, cacherait une fois la page défilée jusqu'en bas.
// Une barre masquée par le CSS (colis du jour) n'a pas l'attribut « hidden » : on regarde si elle se voit.
const CACHES = () => { const q = document.querySelector('#question'); if (q.open) { const f = q.querySelector('.fiche'); f.scrollTop = 1e5; q.scrollTop = 1e5; const b = document.querySelector('#question-oui').getBoundingClientRect(); return b.bottom > innerHeight ? ['bouton de la fiche hors écran'] : []; } const s = document.querySelector('main > section:not([hidden])'); if (s.id === 'ecran-jeu') { const p = document.querySelector('#plateau').getBoundingClientRect(), b = document.querySelector('.barre').getBoundingClientRect(); return p.bottom > b.top + 1 ? ['plateau caché ' + (p.bottom - b.top)] : []; } const y = scrollY; scrollTo(0, 1e6); const b = document.querySelector('.barre'); const l = Math.max(...[...s.querySelectorAll('button,.fiche,p')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().bottom)); const h = !b.checkVisibility() ? innerHeight : b.getBoundingClientRect().top; scrollTo(0, y); return l > h + 1 ? ['bas de page caché ' + Math.round(l - h)] : []; };

for (const [nom, taille, police] of [['zoom à 200\u00a0%', { width: 206, height: 445 }, false], ['police doublée', { width: 412, height: 891 }, true]]) {
  test(`texte agrandi, ${nom} : rien de coupé ni de caché, sur chaque écran`, async () => {
    const progression = { v: 1, classement: 2, meilleurs: Object.fromEntries(niveaux.slice(0, 37).map((x, i) => [i + 1, x.m + (i % 4 === 1 ? 2 : 0)])), vus: CONSIGNES };
    const ecrans = [[''], ['', '[data-vue=defis]'], ['', '[data-vue=suivi]'], ['#tournees'], ['#tournees', '.ameliorer'], ['#jeu/8'], ['#jeu/1', 'fini'], ['#calendrier'], ['#chrono'], ['#sans'], ['#stats'], ['#collection'], ['#medailles'], ['#reglages']];
    for (let i = 0; i < ecrans.length; i += 4) {
      await Promise.all(ecrans.slice(i, i + 4).map(async ([adresse, geste]) => {
        const { page, fermer } = await ouvrir('', { viewport: taille, reducedMotion: 'reduce' });
        await page.evaluate((s) => localStorage.setItem('rush-parcels', s), JSON.stringify(progression));
        if (police) {
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Page.enable');
          await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
        }
        await page.goto(`${url}${adresse}`);
        await page.reload();
        await page.waitForFunction(() => document.querySelector('main > section:not([hidden])'));
        if (geste === 'fini') await finirNiveau1(page);
        else if (geste) await page.locator(geste).first().click();
        await page.waitForTimeout(300);
        const mal = [...await page.evaluate(COUPES), ...await page.evaluate(CACHES)];
        assert.deepEqual(mal, [], `${adresse || 'accueil'} ${geste ?? ''}`);
        await fermer();
      }));
    }
  });
}

test('texte agrandi : les fiches d’annonce à image, rien de coupé ni de caché', async () => {
  const meilleurs = Object.fromEntries(niveaux.slice(0, 37).map((x, i) => [i + 1, x.m + (i % 4 === 1 ? 2 : 0)]));
  const fiches = { thème: ['19', CONSIGNES, /Nouveau thème/i], mode: ['999', CONSIGNES.filter((c) => c !== 'ouvert-palettes'), /Palettes/i] };
  await Promise.all(Object.entries(fiches).flatMap(([nom, [annonces, vus, dit]]) => [[{ width: 206, height: 445 }, false], [{ width: 412, height: 891 }, true]].map(async ([viewport, police]) => {
    const ou = `${nom}, ${police ? 'police doublée' : 'zoom'}`;
    const { page, fermer } = await ouvrir('', { viewport, paliers: true, reducedMotion: 'reduce' });
    await page.evaluate(([s, n]) => { localStorage.setItem('rush-parcels', s); localStorage.setItem('rush-parcels-habits', n); }, [JSON.stringify({ v: 1, classement: 2, meilleurs, vus }), annonces]);
    if (police) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.enable');
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    }
    await page.reload();
    await page.locator('#question.annonce[open]').waitFor({ timeout: 6000 });
    assert.match(await page.locator('#question').innerText(), dit, ou);
    await page.waitForTimeout(200);
    assert.deepEqual([...await page.evaluate(COUPES), ...await page.evaluate(CACHES)], [], ou);
    await fermer();
  })));
});

test('lecteur d’écran : chaque écran a son nom d’onglet et prend le focus, sauf au premier affichage', async () => {
  const { page, fermer } = await ouvrir();
  const etat = () => page.evaluate(() => [document.title, document.activeElement.id, document.querySelector('#titre').checkVisibility()]);
  await page.locator('#apercu svg').first().waitFor();
  assert.deepEqual(await etat(), ['Rush Parcels', '', true]);
  assert.match(await page.locator('header').ariaSnapshot(), /heading "Rush Parcels" \[level=1\]/);
  await page.locator('#jouer').click();
  await page.locator('.piece').first().waitFor();
  assert.deepEqual(await etat(), ['Niveau 1 · Rush Parcels', 'titre', true]);
  await page.locator('#ouvrir-reglages').click();
  await page.waitForFunction(() => document.title.startsWith('Réglages'));
  assert.deepEqual(await etat(), ['Réglages · Rush Parcels', 'titre', true]);
  await page.locator('#maison').click();
  await page.waitForFunction(() => document.title === 'Rush Parcels');
  assert.equal((await etat())[1], 'titre');
  await fermer();
});

test('lecteur d’écran : la fin d’une partie prend le focus et dit le résultat en entier', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await finirNiveau1(page);
  await page.waitForFunction(() => document.activeElement.id);
  const dit = () => page.evaluate(() => [document.activeElement.id, document.activeElement.getAttribute('aria-label')]);
  const [ou, phrase] = await dit();
  assert.equal(ou, 'victoire');
  assert.match(phrase, new RegExp(`^Colis expédié\\. ${niveaux[0].m} coups?, tampon Express, minimum ${niveaux[0].m}`));
  await fermer();
});

test('textes : jamais moins de 11 px, sur chaque écran, au plus petit téléphone', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    for (const h of ['', '#tournees', '#jeu/1', '#calendrier', '#chrono', '#sans', '#stats', '#collection', '#medailles', '#reglages']) {
      await page.goto(url + h);
      await page.waitForTimeout(150);
      const petits = await page.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const l = new Set(); let n; while ((n = w.nextNode())) { const e = n.parentElement; if (n.textContent.trim() && !e.closest('svg,script,style') && e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 11) l.add(`${n.textContent.trim().slice(0, 20)} ${getComputedStyle(e).fontSize}`); } return [...l]; });
      assert.deepEqual(petits, [], `${width} ${h}`);
    }
    await fermer();
  }
});

test('mode au hasard : fin de chapitre, le rideau montre le bilan puis un autre tirage ; dernier niveau compris', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  const meilleurs = Object.fromEntries(niveaux.slice(0, 99).map((n, i) => [i + 1, n.m]));
  await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs, vus: ['tuto', 'pal', 'fra', 'dou', 'tuto-pal', 'tuto-fra', 'tuto-dou', 'tuto-speciaux', 'ouvert-depot-2'] }));
  await page.goto(`${url}#hasard/jeu/100`);
  await page.reload();
  await page.locator('#plateau .piece').first().waitFor();
  await finirTirage(page);
  await page.locator('#suivant').click();
  const rideau = page.locator('#rideau');
  await rideau.waitFor({ timeout: 2000 });
  assert.match(await rideau.innerText(), /chapitre livré\s+tournée 5/i);
  await page.locator('#rideau', { hasText: 'Un autre niveau' }).waitFor({ timeout: 4000 });
  await rideau.waitFor({ state: 'hidden', timeout: 4000 });
  assert.match(await page.evaluate(() => location.hash), /^#hasard\/(?!jeu\/100$)/);
  await fermer();
});

test('mode au hasard : le titre tient à 320 px, même avec une police large', async () => {
  const { page, fermer } = await ouvrir('#hasard/dou/1', { viewport: { width: 320, height: 568 } });
  await page.locator('#plateau .piece').first().waitFor();
  await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  const m = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const titre = document.querySelector('#titre');
    return { ligne: titre.offsetHeight / parseFloat(getComputedStyle(titre).fontSize), titre: r('#titre'), retour: r('#maison').right, roue: r('#ouvrir-reglages').left, finRoue: r('#ouvrir-reglages').right };
  });
  assert.ok(m.ligne < 1.8, `titre sur deux lignes : ${m.ligne}`);
  assert.ok(m.titre.left >= m.retour && m.titre.right <= m.roue && m.finRoue <= 320, JSON.stringify(m));
  await fermer();
});

test('ouverture d’un niveau : les caisses sont en place tout de suite, sans glisser', async () => {
  // Petit écran : la fiche du tutoriel y change la taille du plateau juste après la pose des caisses.
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 }, tuto: true });
  await page.addInitScript(() => {
    window.places = new Set();
    const noter = () => {
      const caisse = document.querySelectorAll('.piece')[1];
      if (caisse) { const r = caisse.getBoundingClientRect(); window.places.add(`${Math.round(r.x)},${Math.round(r.y)}`); }
      requestAnimationFrame(noter);
    };
    requestAnimationFrame(noter);
  });
  await page.goto(`${url}#jeu/1`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  await page.waitForTimeout(400);
  const places = await page.evaluate(() => [...window.places]);
  assert.equal(places.length, 1, `la caisse a bougé\u00a0: ${places.join(' puis ')}`);
  await fermer();
});

// Le joueur des primes : hier et aujourd'hui, un joueur qui a déjà tout vu.
async function ouvrirPrimes(donnees, options = {}, date = '2026-12-17', hash = `jour/${date}`) {
  const { page, fermer } = await ouvrir('', { viewport: { width: 412, height: 891 }, reducedMotion: 'reduce', ...options });
  await page.clock.setFixedTime(new Date(`${date}T12:00:00Z`));
  await page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: ['tuto', 'jour', 'tuto-speciaux'], depuis: '2026-12-01', ...donnees }));
  await page.goto(`${url}?primes#${hash}`);
  await page.locator(hash.startsWith('jour') ? '#plateau .piece' : '#ouvrir-reglages').first().waitFor();
  const lire = () => page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));
  const visibles = () => page.locator('#barre button:visible .n').allTextContents();
  return { page, fermer, lire, visibles };
}
const livresJusqua = (n, enTrop = 0) => Object.fromEntries(Array.from({ length: n }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`).map((d) => [d, colisDu(colisJour, d).m + enTrop]));
async function livrerJourAu(page, date, detour = 0) {
  let etat = lireNiveau(colisDu(colisJour, date).g);
  const coups = resoudre(etat);
  // Un aller-retour d'une caisse : deux coups de trop, donc pas d'Express.
  const c = coupsPossibles(etat).find((x) => !estExpress(etat[x.piece]));
  for (let i = 0; i < detour; i++) coups.unshift(c, { ...c, delta: -c.delta });
  // L’horloge est figée : sans l’avancer, deux touches de suite sur la même caisse passeraient pour un double appui.
  for (const coup of coups) {
    if (detour) await page.clock.setFixedTime(await page.evaluate(() => Date.now() + 1000));
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
  }
}
async function raterJour(page, date) {
  let etat = lireNiveau(colisDu(colisJour, date).g);
  let c = coupsPossibles(etat).find((x) => !estExpress(etat[x.piece]));
  while (!await page.locator('#choix-defaite').isVisible()) { await glisser(page, etat, c); etat = jouer(etat, c); c = { ...c, delta: -c.delta }; }
}

test('primes : le deuxième jour, « Voir ma surprise » mène au colis à ouvrir, et l’indice n’arrive qu’à l’ouverture', async () => {
  const { page, fermer, lire, visibles } = await ouvrirPrimes({ jour: livresJusqua(1) }, { viewport: { width: 320, height: 568 } }, '2026-12-02');
  await livrerJourAu(page, '2026-12-02');
  const bouton = page.getByRole('button', { name: 'Voir ma surprise' });
  await bouton.waitFor();
  assert.deepEqual(await visibles(), ['Voir ma surprise', 'Solution', 'Calendrier'], 'en Express, rien à refaire');
  assert.ok((await bouton.boundingBox()).width >= 300, 'il prend toute la largeur');
  assert.deepEqual((await lire()).ouvertes, []);
  await bouton.click();
  await page.locator('#surprise').waitFor();
  assert.match(await page.locator('#surprise').innerText(), /Tu as reçu un colis/);
  assert.deepEqual((await lire()).ouvertes, [], 'fermé, il ne donne encore rien');
  // Quitter sans l'ouvrir ne la perd pas.
  await page.keyboard.press('Escape');
  await page.evaluate(() => { location.hash = ''; });
  await page.locator('#jouer-aujourdhui', { hasText: 'Surprise' }).click();
  await page.getByRole('button', { name: 'Ouvrir le colis' }).click();
  assert.match(await page.locator('#surprise-fin').innerText(), /2 jours d’affilée\s!\s+\+1 indice/);
  assert.deepEqual((await lire()).ouvertes, ['paire:2026-12-02']);
  await page.getByRole('button', { name: /^Super/ }).click();
  assert.equal(await page.locator('#surprise').isVisible(), false);
  await page.reload();
  await page.locator('#calendrier button').first().waitFor();
  assert.equal(await page.locator('#surprise').isVisible(), false, 'une seule fois');
  assert.equal(await page.locator('#barre').isVisible(), false, 'livré en Express : plus rien à jouer');
  await fermer();
});

test('primes : sept jours, l’explication des indices spéciaux suit la première surprise qui en donne', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(7, 1), ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06'], vus: ['tuto', 'jour'] }, {}, '2026-12-07', 'calendrier');
  await page.getByRole('button', { name: 'Ouvrir le colis' }).click();
  assert.match(await page.locator('#surprise-fin').innerText(), /7 jours livrés\s!\s+\+2 indices spéciaux/);
  await page.getByRole('button', { name: /^Super/ }).click();
  await page.locator('#question[open]', { hasText: 'sans te faire perdre l’Express' }).waitFor();
  await page.getByRole('button', { name: 'Compris' }).click();
  assert.match(await page.locator('#primes').innerText(), /encore 7/);
  await fermer();
});

// Vu sur PC : le bouton centrait son contenu, les pointillés étaient courts et l’orange ne les touchait pas.
test('primes : le haut et le bas d’un bon prennent toute sa largeur, sans vide entre les deux', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), ouvertes: ['m7:2026-12'] }, {}, '2026-12-10', 'calendrier');
  const ecarts = await page.$$eval('#primes-cases button', (bons) => bons.map((b) => {
    const [t, h, d] = [b, b.querySelector('.haut'), b.querySelector('.bas')].map((e) => e.getBoundingClientRect());
    return [t.width - h.width, t.width - d.width, d.top - h.bottom].map((n) => Math.round(Math.abs(n)));
  }));
  assert.deepEqual(ecarts, Array(5).fill([0, 0, 0]));
  await fermer();
});

// « 1 indice tous les 2 jours » n’était pas compris (demande d’Antoni) : un bon de plus, en tête de la rangée. Les primes
// tiennent toujours sur une ligne (Antoni), et le calendrier ne doit pas passer dessous.
test('primes : les cinq bons sur une seule ligne à toutes les tailles, sans déborder', async () => {
  for (const [width, height] of [[320, 568], [360, 661], [412, 739], [360, 740], [412, 800], [320, 860], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: { '2027-05-20': 30 }, depuis: '2027-05-01', ouvertes: [] }, { viewport: { width, height } }, '2027-05-21', 'calendrier');
    const bons = page.locator('#primes-cases button');
    await bons.first().waitFor();
    const ou = `${width}×${height}`;
    const boites = await bons.evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { haut: Math.round(r.top), h: Math.round(r.height), l: Math.round(r.width), coupe: e.scrollWidth - e.clientWidth }; }));
    assert.equal(boites.length, 5);
    assert.ok(boites.every((b) => b.h >= 48 && b.l >= 48 && b.coupe <= 0), `${ou} ${JSON.stringify(boites)}`);
    const [paire, ...quatre] = boites;
    assert.ok(quatre.every((b) => b.haut === quatre[0].haut), ou);
    assert.equal(paire.haut, quatre[0].haut, `${ou} dans la rangée`);
    assert.match(await bons.first().innerText(), /^1[\s\S]*2 jours$/, ou);
    const debord = await page.evaluate(() => { const c = document.querySelector('#calendrier'); return Math.round(Math.max(...[...c.children].map((e) => e.getBoundingClientRect().bottom)) - c.parentElement.getBoundingClientRect().bottom); });
    assert.ok(debord <= 0, `${ou} : le calendrier dépasse de ${debord} px`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, ou);
    await bons.first().click();
    assert.match(await page.locator('#question').innerText(), /2 jours de suite|Encore 1 jour/);
    await fermer();
  }
});

test('primes : chaque bon ouvre sa fiche, mystère ou avancée', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] }, {}, '2026-12-10', 'calendrier');
  const bons = page.locator('#primes-cases button');
  const lire = async (i) => {
    await bons.nth(i).click();
    const texte = await page.locator('#question[open]').innerText();
    await page.getByRole('button', { name: 'Compris' }).click();
    await page.locator('#question[open]').waitFor({ state: 'detached' }).catch(() => {});
    return texte;
  };
  assert.match(await lire(1), /Prime des 7 jours[\s\S]*Gagnée[\s\S]*2 indices spéciaux/);
  assert.match(await lire(2), /Encore un peu de patience[\s\S]*5 colis du jour de plus/);
  assert.match(await lire(3), /découvre d’abord la prime des 14 jours/);
  assert.match(await lire(4), /découvre d’abord la prime des 14 jours/);
  assert.equal(await page.locator('#question-jauge').isVisible(), false);
  await fermer();
});

test('primes en texte agrandi : le bandeau court reste entier, la surprise se lit et ne sort pas de l’écran', async () => {
  const prog = { jour: livresJusqua(7, 0), ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06'], vus: ['tuto', 'jour', 'tuto-speciaux'] };
  const { page, fermer } = await ouvrirPrimes(prog, { viewport: { width: 206, height: 445 } }, '2026-12-07', 'calendrier');
  await page.getByRole('button', { name: 'Ouvrir le colis' }).click();
  await page.locator('#surprise-fin').waitFor();
  const fiche = await page.locator('#surprise-fin').evaluate((e) => ({ haut: e.getBoundingClientRect().top, fond: getComputedStyle(e).backgroundColor, defile: getComputedStyle(e).overflowY }));
  assert.ok(fiche.haut >= 0 && fiche.defile === 'auto', JSON.stringify(fiche));
  assert.notEqual(fiche.fond, 'rgba(0, 0, 0, 0)', 'le titre passe sur le carton : il lui faut un fond');
  await page.getByRole('button', { name: /^Super/ }).click();
  const dehors = await page.locator('#primes').evaluate((c) => [...c.querySelectorAll('*')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > c.getBoundingClientRect().right + 1).map((e) => `${e.tagName}#${e.id}`));
  assert.deepEqual(dehors, []);
  await fermer();
});

test('colis du jour : quatre essais, comptés dès le premier coup, et le dernier raté ferme le jour', async () => {
  const jour = '2026-12-17';
  const { page, fermer, lire, visibles } = await ouvrirPrimes({ tentatives: { [jour]: { n: 1 } } });
  assert.match(await page.locator('#souche').innerText().catch(() => '') + await page.locator('#essais-jour').textContent(), /Essai 2 sur 4/);
  // Entrer et sortir sans jouer ne coûte rien ; « Recommencer » prévient, même sans la confirmation des réglages.
  await page.reload();
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal((await lire()).tentatives[jour].n, 1);
  const etat = lireNiveau(colisDu(colisJour, jour).g);
  await glisser(page, etat, coupsPossibles(etat).find((x) => !estExpress(etat[x.piece])));
  assert.equal((await lire()).tentatives[jour].n, 2);
  await page.reload();
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.locator('#coups').textContent(), '1', 'l’essai en route est repris');
  assert.match(await page.locator('#essais-jour').textContent(), /Essai 2 sur 4/);
  await page.locator('#recommencer').click();
  assert.match(await page.locator('#question').innerText(), /il t’en reste 2/);
  await page.locator('#question-oui').click();
  await page.locator('#essais-jour', { hasText: 'Essai 3 sur 4' }).waitFor();
  await raterJour(page, jour);
  assert.deepEqual(await visibles(), ['Réessayer · 1 essai', 'Calendrier']);
  await page.getByRole('button', { name: /^Réessayer/ }).click();
  assert.match(await page.locator('#essais-jour').textContent(), /Essai 4 sur 4/);
  await raterJour(page, jour);
  assert.match(await page.locator('#defaite').innerText(), /Plus d’essai aujourd’hui/);
  assert.deepEqual(await visibles(), ['Solution', 'Calendrier']);
  await page.getByRole('button', { name: 'Solution, fermée' }).click();
  assert.match(await page.locator('#question-titre').textContent(), /Solution fermée/); // sans Express, le jour passé compris
  await page.locator('#question-oui').click();
  await page.goto(`${url}#calendrier`);
  await page.locator('#calendrier button[aria-current]').waitFor();
  assert.equal(await page.locator('#calendrier button[aria-current]').getAttribute('class'), 'rate');
  await page.goto(`${url}#jour/${jour}`);
  await page.waitForFunction(() => location.hash === '#calendrier');
  await fermer();
});

test('mode test : le colis du jour se rejoue sans limite, et rien ne compte', async () => {
  const jour = '2026-12-17';
  const { page, fermer, lire } = await ouvrirPrimes({ tentatives: { [jour]: { n: 4 } } }, {}, jour, 'calendrier');
  await page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
  await page.goto(`${url}?essai#jour/${jour}`);
  await page.locator('#plateau .piece').first().waitFor();
  assert.match(await page.locator('#essais-jour').textContent(), /sans limite/);
  await raterJour(page, jour);
  assert.equal((await lire()).tentatives[jour].n, 4, 'le mode test ne compte aucun essai');
  await page.getByRole('button', { name: /^Réessayer/ }).waitFor();
  await fermer();
});

test('colis du jour livré sans Express : « Rejouer » tant qu’il reste un essai, « Solution » ensuite', async () => {
  for (const [n, attendu] of [[0, ['Rejouer · 3 essais', 'Calendrier']], [3, ['Solution', 'Calendrier']]]) {
    const { page, fermer, visibles } = await ouvrirPrimes(n ? { tentatives: { '2026-12-17': { n } } } : {}, { viewport: { width: 320, height: 568 } });
    await livrerJourAu(page, '2026-12-17', 1);
    await page.locator('#choix-victoire').waitFor();
    assert.deepEqual(await visibles(), attendu);
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    for (const b of await page.locator('#choix-victoire button:visible').all()) {
      const m = await b.evaluate((e) => ({ l: e.offsetWidth, h: e.offsetHeight, coupe: e.scrollWidth - e.clientWidth }));
      assert.ok(m.l >= 48 && m.h >= 48 && m.coupe <= 0, JSON.stringify(m));
    }
    await fermer();
  }
});

test('jour raté : payer garde la série, laisser tomber la remet à zéro, fermer repose la question', async () => {
  const donnees = { jour: livresJusqua(9, 1), speciaux: 3, ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] };
  const ouvrirCalendrier = () => ouvrirPrimes(donnees, {}, '2026-12-12', 'calendrier');
  let { page, fermer, lire } = await ouvrirCalendrier();
  await page.locator('#question').waitFor();
  assert.match(await page.locator('#question').innerText(), /Sauver ta série de 9 jours\s\?\s+Tu as raté jeudi 10 et vendredi 11\. Deux indices spéciaux les rattrapent\. Sinon, la série repart à zéro et tu perds 2 jours/);
  await page.keyboard.press('Escape');
  // Rien de choisi : rien n'est écrit, la sauvegarde ne porte ni paiement ni refus.
  assert.deepEqual([(await lire()).payes ?? [], (await lire()).refus ?? ''], [[], '']);
  await page.reload();
  await page.getByRole('button', { name: 'Payer 2 indices' }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels')).payes?.length === 2);
  assert.deepEqual((await lire()).payes, ['2026-12-10', '2026-12-11']);
  assert.equal(await page.locator('#serie').textContent(), '11 j');
  assert.equal(await page.locator('#calendrier .paye').count(), 2);
  await fermer();
  ({ page, fermer, lire } = await ouvrirCalendrier());
  await page.getByRole('button', { name: 'Laisser tomber' }).click();
  // La réponse s'écrit à la fermeture de la fiche : recharger avant la perdrait.
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels')).refus);
  assert.equal(await page.locator('#serie').textContent(), '0 j');
  await page.reload();
  await page.locator('#calendrier button').first().waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#question').isVisible(), false, 'elle ne se repose pas');
  await fermer();
  // À l'accueil aussi, une fois par lancement.
  ({ page, fermer, lire } = await ouvrirPrimes(donnees, {}, '2026-12-12', ''));
  await page.getByRole('button', { name: 'Payer 2 indices' }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels')).payes?.length === 2);
  await fermer();
});

test('ouverture de la surprise coupée : bouton immobile et simple fiche, en quittant vers l’accueil aussi', async () => {
  const { page, fermer, lire } = await ouvrirPrimes({ jour: livresJusqua(1), surprise: false }, { reducedMotion: 'no-preference' }, '2026-12-02');
  await livrerJourAu(page, '2026-12-02');
  const bouton = page.getByRole('button', { name: 'Voir ma surprise' });
  await bouton.waitFor();
  assert.equal(await page.locator('#voir-surprise .sauteur').isVisible(), false);
  assert.equal(await bouton.evaluate((b) => b.getAnimations({ subtree: true }).filter((a) => a.effect.getTiming().iterations === Infinity).length), 0, 'rien ne bouge');
  await page.getByRole('button', { name: 'Accueil' }).click();
  await page.locator('#question').waitFor();
  assert.match(await page.locator('#question').innerText(), /2 jours d’affilée\s!\s+\+1 indice/);
  await page.getByRole('button', { name: /^Super/ }).click();
  assert.deepEqual((await lire()).ouvertes, ['paire:2026-12-02']);
  // Rallumée, l'ouverture animée va au bout toute seule.
  await fermer();
  const b = await ouvrirPrimes({ jour: livresJusqua(2) }, { reducedMotion: 'no-preference' }, '2026-12-02', 'calendrier');
  await b.page.clock.resume();
  await b.page.getByRole('button', { name: 'Ouvrir le colis' }).click();
  await b.page.getByRole('button', { name: /^Super/ }).click({ timeout: 8000 });
  assert.equal(await b.page.locator('#surprise').isVisible(), false);
  await b.fermer();
});

test('mois complet : la surprise d’abord, puis le cachet en travers du calendrier', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(31, 1) }, {}, '2026-12-31', 'calendrier');
  await page.locator('#surprise').waitFor();
  assert.equal(await page.locator('#cachet-mois').isHidden(), true, 'il ne se devine pas derrière');
  await page.getByRole('button', { name: 'Ouvrir le colis' }).click();
  assert.match(await page.locator('#surprise-fin').innerText(), /Mois complet\s!\s+\+4 indices spéciaux\s+mois complet\s+\+6 indices spéciaux/);
  await page.getByRole('button', { name: 'Tamponner le mois' }).click();
  await page.locator('#cachet-mois').waitFor();
  assert.equal(await page.locator('#primes-cases .gagnee').count(), 4);
  await fermer();
});

test('surprise : tout se lit, du plus petit écran au texte doublé', async () => {
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [206, 445]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(31) }, { viewport: { width, height } }, '2026-12-31', 'calendrier');
    await page.getByRole('button', { name: 'Ouvrir le colis' }).click();
    const m = await page.locator('#surprise').evaluate((d) => {
      const r = (e) => e.getBoundingClientRect();
      const [fin, ok] = [r(d.querySelector('#surprise-fin')), r(d.querySelector('#surprise-ok'))];
      return { haut: fin.top, bas: ok.bottom, ok: ok.height, large: Math.max(...[...d.querySelectorAll('#surprise-fin *')].map((e) => e.scrollWidth - e.clientWidth).filter((x) => x < 900)), deborde: fin.right > innerWidth || fin.left < 0, defile: d.scrollHeight > d.clientHeight };
    });
    const ou = `${width}×${height} ${JSON.stringify(m)}`;
    assert.ok(m.ok >= 48 && m.large <= 1 && !m.deborde, ou);
    // Avec un texte doublé, défiler reste permis ; sinon tout tient.
    assert.ok(width < 300 ? m.haut >= 0 : m.haut >= 0 && m.bas <= height, ou);
    await fermer();
  }
});

test('maintenance : le jeu est fermé, la sauvegarde intacte, et il rouvre seul avec la version suivante', async () => {
  let [version, ferme] = ['un', true];
  const site = createServer(async (req, res) => {
    const reponse = await fetch(new URL(req.url, url), { headers: { cookie: `paliers=non; maintenance=${ferme ? 'oui' : 'non'}` } });
    let corps = Buffer.from(await reponse.arrayBuffer());
    if (/^\/(sw|js\/version)\.js/.test(req.url)) corps = String(corps).replace("'locale'", `'${version}'`);
    res.writeHead(reponse.status, { 'Content-Type': reponse.headers.get('content-type') ?? 'text/plain' }).end(corps);
  });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  const sauvegarde = '{"v":1,"classement":2,"meilleurs":{"1":3},"vus":["tuto"],"theme":"sombre"}';
  try {
    for (const [width, height] of [[320, 568], [412, 891], [440, 956], [1280, 720]]) {
      const contexte = await navigateur.newContext({ viewport: { width, height }, hasTouch: true });
      const page = await contexte.newPage();
      const erreurs = [];
      page.on('pageerror', (e) => erreurs.push(e.message));
      await page.addInitScript((s) => localStorage.getItem('rush-parcels') ?? localStorage.setItem('rush-parcels', s), sauvegarde);
      [version, ferme] = ['un', true];
      // Un raccourci de l'icône ou une adresse directe ne contourne pas l'écran.
      await page.goto(`http://127.0.0.1:${site.address().port}/#jeu/1`);
      const ecran = page.locator('#maintenance');
      await ecran.waitFor({ timeout: 5000 });
      const ou = `${width}x${height}`;
      assert.match(await ecran.innerText(), /On réorganise l’entrepôt/i, ou);
      assert.match(await ecran.innerText(), /Une grande mise à jour arrive\. Le jeu sera de nouveau accessible dès qu’elle sera prête\./, ou);
      assert.equal(await page.locator('main').evaluate((m) => m.inert), true, ou);
      assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'sombre', `${ou} : le thème choisi`);
      const b = await page.locator('#maintenance-verifier').boundingBox();
      assert.ok(b.height >= 48 && b.y + b.height <= height && b.x >= 0 && b.x + b.width <= width, `${ou} : le bouton est entier`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), 0, `${ou} : sans défiler`);
      if (width === 412) {
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.locator('#maintenance-verifier').click();
        await page.locator('#maintenance-etat', { hasText: 'Pas encore' }).waitFor({ timeout: 5000 });
        await contexte.setOffline(true);
        await page.locator('#maintenance-verifier').click();
        await page.locator('#maintenance-etat', { hasText: 'réseau' }).waitFor({ timeout: 5000 });
        await contexte.setOffline(false);
        [version, ferme] = ['deux', false];
        // Revenir dans l'appli suffit : pas besoin de toucher le bouton.
        await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
        await page.locator('.piece').first().waitFor({ timeout: 10000 });
        assert.equal(await ecran.isVisible(), false);
      }
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')).meilleurs), { 1: 3 }, `${ou} : scores intacts`);
      if (width !== 412) assert.equal(await page.evaluate(() => localStorage.getItem('rush-parcels')), sauvegarde, `${ou} : rien n’est écrit`);
      assert.deepEqual(erreurs, []);
      await contexte.close();
    }
  } finally {
    site.close();
  }
});

test('nouvelle version : l’appli se recharge seule, sauf en pleine partie ou au camion', async () => {
  // Un déploiement ne change que ces deux fichiers : on les réécrit au passage.
  let version = 'un';
  const site = createServer(async (req, res) => {
    const reponse = await fetch(new URL(req.url, url), { headers: { cookie: req.headers.cookie ?? '' } }); // « paliers=non » compris
    let corps = Buffer.from(await reponse.arrayBuffer());
    if (/^\/(sw|js\/version)\.js/.test(req.url)) corps = String(corps).replace("'locale'", `'${version}'`);
    res.writeHead(reponse.status, { 'Content-Type': reponse.headers.get('content-type') ?? 'text/plain' }).end(corps);
  });
  await new Promise((ok) => site.listen(0, '127.0.0.1', ok));
  const adresse = `http://127.0.0.1:${site.address().port}/`;
  const { page, fermer } = await ouvrir();
  const affichee = () => page.evaluate(async () => (await import(new URL('js/version.js', document.baseURI).href)).COMMIT);
  const attendre = async (v) => {
    for (let i = 0; i < 100; i++) {
      if (await affichee().catch(() => '') === v) return; // la page peut se recharger pendant la question
      await page.waitForTimeout(50);
    }
    assert.fail(`toujours pas en version ${v}`);
  };
  // Revenir dans l'appli suffit à chercher la nouvelle version.
  const deployer = async (v) => { version = v; await page.evaluate(() => { window.memePage = true; document.dispatchEvent(new Event('visibilitychange')); }); };
  const installee = (v) => page.waitForFunction(async (nom) => { const c = await caches.keys(); return c.length === 1 && c[0] === nom; }, `rush-parcels-${v}`);
  const reste = async (v, ou) => {
    await installee(v);
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.memePage), true, `rechargée ${ou}`);
  };
  try {
    await page.goto(adresse);
    await page.evaluate(() => { window.memePage = true; return navigator.serviceWorker.ready; });
    await reste('un', 'à la toute première visite');

    await deployer('deux');
    await attendre('deux');

    await page.locator('#jouer').click();
    await page.locator('.piece').first().waitFor();
    const etat = lireNiveau(niveaux[0].g);
    await glisser(page, etat, coupsPossibles(etat)[0]);
    await deployer('trois');
    await reste('trois', 'en pleine partie');
    assert.equal(await page.locator('#annuler').isDisabled(), false, 'la partie continue');
    await versAccueil(page);
    await attendre('trois');
    await page.locator('#jouer').waitFor();

    await page.evaluate(() => { location.hash = 'chrono'; });
    await page.locator('#ecran-chrono button').last().click();
    await page.locator('#ecran-jeu').waitFor();
    await deployer('quatre');
    await reste('quatre', 'au camion');
    const colisSerie = series(niveaux)[0];
    for (const [i, rang] of colisSerie.entries()) {
      await page.locator(`#etapes li:nth-child(${i + 1})[aria-current]`).waitFor({ timeout: 8000 });
      await page.waitForFunction(() => document.querySelector('#decompte').hidden && document.querySelector('button.piece:enabled'));
      await page.waitForTimeout(200);
      let plateau = lireNiveau(niveaux[rang - 1].g);
      for (const coup of resoudre(plateau)) { await glisser(page, plateau, coup); plateau = jouer(plateau, coup); }
    }
    await page.locator('#victoire.posee', { hasText: 'Cinq colis à bord' }).waitFor({ timeout: 5000 });
    assert.equal(await page.evaluate(() => window.memePage), true, 'le temps de la série reste affiché');
    assert.equal(await page.locator('#ouvrir-reglages').isVisible(), true, 'la roue revient à l’arrivée');
    await page.locator('#maison').click();
    await attendre('quatre');
    await fermer();
  } finally {
    site.close();
  }
});

const LIVRES = (n) => JSON.stringify({ v: 1, classement: 2, meilleurs: Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 9])), vus: ['tuto', 'jour'] });
// Le navigateur d'essai n'invite jamais de lui-même : on joue l'invitation d'Android.
const inviter = (page) => page.evaluate(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = async () => { window.invites = (window.invites ?? 0) + 1; return { outcome: 'dismissed' }; };
  dispatchEvent(e);
  return e.defaultPrevented;
});

test('installer sur Android : proposé après 6 colis, une seconde fois 7 jours plus tard, puis dans les réglages', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  const fiche = page.locator('#question[open]');
  const arriver = async (date, n = 6) => {
    await page.clock.setFixedTime(new Date(date));
    await page.evaluate((v) => localStorage.setItem('rush-parcels', v), LIVRES(n));
    await page.goto(url);
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    assert.equal(await inviter(page), true);
    await page.waitForTimeout(150);
    return fiche.isVisible();
  };
  assert.equal(await arriver('2026-12-01T12:00:00Z', 5), false, 'cinq colis\u00a0: trop tôt');
  assert.equal(await arriver('2026-12-01T12:00:00Z'), true);
  assert.match(await fiche.textContent(), /écran d’accueil.*sans réseau, toujours à jour/s);
  assert.equal(await page.locator('#question-etapes').isVisible(), false, 'pas de consigne iPhone');
  await page.getByRole('button', { name: 'Plus tard' }).click();
  assert.equal(await arriver('2026-12-07T12:00:00Z'), false);
  assert.equal(await arriver('2026-12-08T12:00:00Z'), true);
  await page.getByRole('button', { name: 'Installer', exact: true }).click();
  await page.waitForFunction(() => window.invites === 1);
  assert.equal(await arriver('2027-03-01T12:00:00Z'), false, 'jamais une troisième fois');
  // En partie, l'invitation attend ; dans les réglages, le bouton reste.
  await page.evaluate(() => { location.hash = 'reglages'; });
  await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  await page.locator('#ecran-reglages summary', { hasText: 'À propos' }).click();
  const bouton = page.locator('#installer');
  assert.ok((await bouton.boundingBox()).height >= 48);
  await bouton.click();
  await page.waitForFunction(() => window.invites === 1);
  await bouton.waitFor({ state: 'hidden' }); // une invitation ne sert qu'une fois
  await fermer();
});

test('installer : ni en pleine partie, ni une fois le jeu installé ; une question ouverte n’est pas écrasée', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((v) => localStorage.setItem('rush-parcels', v), LIVRES(3));
  await page.goto(`${url}#jeu/4`);
  await page.reload();
  await page.locator('.piece').first().waitFor();
  await inviter(page);
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#question').isVisible(), false, 'en partie');
  await page.evaluate(() => { dispatchEvent(new Event('appinstalled')); });
  await versAccueil(page);
  await page.locator('#jouer').waitFor();
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#question').isVisible(), false, 'installé');
  await fermer();
});

test('installer sur iPhone : la fiche montre les étapes et tient à l’écran', async () => {
  const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  for (const [width, height] of [[320, 568], [393, 852]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, userAgent });
    await page.evaluate((v) => localStorage.setItem('rush-parcels', v), LIVRES(6));
    await page.reload();
    await page.locator('#question-etapes').waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    assert.match(await page.locator('#question-etapes').textContent(), /Partager.*Sur l’écran d’accueil/s);
    const m = await page.locator('#question').evaluate((d) => ({ haut: d.scrollHeight - d.clientHeight, large: d.scrollWidth - d.clientWidth, y: d.getBoundingClientRect().y }));
    assert.ok(m.haut <= 0 && m.large <= 0 && m.y >= 0, JSON.stringify(m));
    await page.getByRole('button', { name: 'Compris' }).click();
    await page.evaluate(() => { location.hash = 'reglages'; });
    await page.locator('#ecran-reglages summary', { hasText: 'À propos' }).click();
    await page.locator('#installer').click();
    await page.locator('#question-etapes').waitFor();
    await fermer();
  }
  // Ouvert depuis son icône : rien à proposer.
  const { page, fermer } = await ouvrir('', { userAgent });
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.evaluate((v) => localStorage.setItem('rush-parcels', v), LIVRES(6));
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#question').isVisible(), false);
  await fermer();
});

test('barre de notification : la couleur du fond du jeu, en direct, quel que soit le réglage du téléphone', async () => {
  const { page, fermer } = await ouvrir('', { colorScheme: 'dark' });
  // La balise que le navigateur retient : la première dont la condition est remplie.
  const lire = () => page.evaluate(() => ({
    barre: [...document.querySelectorAll('meta[name="theme-color"]')].find((m) => !m.media || matchMedia(m.media).matches).content,
    fond: getComputedStyle(document.documentElement).backgroundColor,
  }));
  const vues = new Set();
  const verifier = async (ou) => {
    const { barre, fond } = await lire();
    assert.equal(barre, fond, ou);
    vues.add(fond);
  };
  const express = Object.fromEntries(niveaux.map((n, i) => [i + 1, n.m]));
  for (const ambiance of ['entrepot', 'froid']) {
    await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs: express, vus: ['tuto', 'jour'], ambiance }));
    await page.goto(`${url}#reglages`);
    await page.reload();
    await page.locator('[data-choix="clair"]').waitFor();
    for (const choix of ['clair', 'sombre', 'systeme']) {
      await page.locator(`[data-choix="${choix}"]`).click();
      await verifier(`${ambiance}, ${choix}`);
    }
    await page.emulateMedia({ colorScheme: 'light' }); // le téléphone passe au clair pendant le jeu
    await page.waitForFunction(() => document.querySelector('meta[name="theme-color"]').content === getComputedStyle(document.documentElement).backgroundColor);
    await verifier(`${ambiance}, téléphone clair`);
    await page.emulateMedia({ colorScheme: 'dark' });
  }
  assert.equal(vues.size, 4, 'deux thèmes, clairs et sombres');
  await fermer();
});

test('compteurs : le colis du jour compte dans les livrés, à l’accueil comme dans les statistiques', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: m, 2: 99 }, jour: { '2026-12-28': 3 }, vus: ['tuto', 'jour'], depuis: '2026-12-20' })), niveaux[0].m);
  await page.reload();
  await page.locator('#cpt-livres', { hasText: '3' }).waitFor({ state: 'attached', timeout: 5000 });
  assert.equal(await page.locator('#cpt-express').textContent(), '2');
  await page.evaluate(() => { location.hash = 'stats'; });
  await page.locator('#stat-livres', { hasText: '3' }).waitFor();
  await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  assert.match(await page.locator('#ecran-stats .tete-fiche').first().innerText(), /2\s+niveaux\s+sur 400[^]*3 colis livrés/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= 568);
  await fermer();
});

test('accueil : la flèche et le geste retour ramènent à l’onglet quitté, un lancement ouvre « Quai »', async () => {
  const { page, fermer } = await ouvrir();
  const ouvert = async (vue) => { await page.locator(`#vue-${vue}`).waitFor({ timeout: 5000 }); assert.equal(await page.locator(`[data-vue="${vue}"]`).getAttribute('aria-pressed'), 'true'); };
  await page.getByRole('button', { name: 'Bureau' }).click();
  await page.getByRole('button', { name: /Statistiques/ }).click();
  await page.locator('#ecran-stats').waitFor();
  await page.locator('#retour').click();
  await ouvert('suivi');
  await page.locator('[data-vue=defis]').click();
  await page.evaluate(() => { location.hash = 'calendrier'; });
  await page.locator('#ecran-calendrier').waitFor();
  await page.goBack();
  await ouvert('defis');
  await page.reload();
  await ouvert('jouer');
  await fermer();
});

test('solution rejouée : la suite reste proposée, selon le mode, sans rien couvrir', async () => {
  const colis = (await import('../levels-jour.json', { with: { type: 'json' } })).default;
  const { colisDu } = await import('../js/jour.js');
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":9,"2":9},"vus":["tuto","jour"],"depuis":"2026-12-20"}'));
  const suite = page.locator('#relecture-suite');
  const livrer = async (hash, texte) => {
    await page.goto(`${url}#${hash}`);
    await page.reload();
    await page.locator('.piece').first().waitFor();
    let etat = lireNiveau(texte);
    for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
    await page.locator('#revoir').click();
    await page.locator('#relecture').waitFor();
  };
  await livrer('jeu/1', niveaux[0].g);
  await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  assert.equal((await suite.innerText()).trim(), 'Prochain'); // écran court : une ligne, libellé raccourci
  const [plateau, barre, b] = [await page.locator('#plateau').boundingBox(), await page.locator('#barre').boundingBox(), await suite.boundingBox()];
  assert.ok(plateau.y + plateau.height <= barre.y, 'la barre couvre le plateau');
  assert.ok(b.height >= 48 && b.y + b.height <= 568 && await page.evaluate(() => document.documentElement.scrollHeight) <= 568, 'barre hors écran');
  await suite.click();
  await page.locator('#titre', { hasText: 'Niveau 2' }).waitFor();
  assert.equal(await page.locator('#relecture').isVisible(), false);
  assert.equal(await page.locator('#actions').isVisible(), true);

  await livrer('hasard/jeu/1', niveaux[0].g);
  assert.equal(await suite.textContent(), 'Au hasard');
  await suite.click();
  await page.waitForFunction(() => location.hash.startsWith('#hasard/') && location.hash !== '#hasard/jeu/1');

  await livrer('jour/2026-12-28', colisDu(colis, '2026-12-28').g);
  assert.equal(await suite.isVisible(), false, 'le colis du jour n’a pas de suite');
  await fermer();
});

test('caisse fragile bloquée : la fiche s’ouvre dès le mauvais coup, revient avant lui ou recommence', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }]) {
    const { page, fermer } = await ouvrir('#fra/1', { viewport });
    await page.locator('.piece.unique').first().waitFor();
    let etat = lireNiveau(fragiles[0].g);
    const libre = coupsPossibles(etat).find((c) => !etat[c.piece].fragile && coupsPossibles(jouer(etat, c)).some((d) => etat[d.piece].fragile && !resoudre(jouer(jouer(etat, c), d))));
    await glisser(page, etat, libre);
    etat = jouer(etat, libre);
    await page.waitForTimeout(600);
    assert.equal(await page.locator('#question').isVisible(), false, 'rien tant que la caisse fragile n’a pas bougé');
    const mauvais = coupsPossibles(etat).find((d) => etat[d.piece].fragile && !resoudre(jouer(etat, d)));
    await glisser(page, etat, mauvais);
    await page.locator('#question').waitFor({ timeout: 5000 });
    assert.equal(await page.locator('#question-titre').textContent(), 'Colis bloqué');
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    for (const id of ['#question-oui', '#question-non']) {
      const b = await page.locator(id).boundingBox();
      assert.ok(b.height >= 48 && b.x >= 0 && b.x + b.width <= viewport.width && b.y + b.height <= viewport.height, id);
      assert.ok(await page.locator(id).evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${id} : texte coupé`);
    }
    await page.locator('#question-oui').click();
    await page.locator('#coups', { hasText: /^1$/ }).waitFor({ timeout: 5000 }); // le mauvais coup est rendu, pas les autres
    assert.equal(await page.locator('.piece.usee').count(), 0);
    await page.waitForTimeout(250);
    await glisser(page, etat, mauvais);
    await page.locator('#question').waitFor({ timeout: 5000 });
    // Rechargée, une partie bloquée le redit.
    await page.reload();
    await page.locator('#question').waitFor({ timeout: 5000 });
    await page.locator('#question-non').click();
    await page.locator('#coups', { hasText: /^0$/ }).waitFor({ timeout: 5000 });
    await fermer();
  }
});

test('caisse fragile : bien déplacée, aucune fiche', async () => {
  const { page, fermer } = await ouvrir('#fra/1');
  await page.locator('.piece.unique').first().waitFor();
  let etat = lireNiveau(fragiles[0].g);
  for (const coup of resoudre(etat)) {
    await glisser(page, etat, coup);
    const f = etat[coup.piece].fragile;
    etat = jouer(etat, coup);
    if (f) { await page.waitForTimeout(900); assert.equal(await page.locator('#question').isVisible(), false); }
  }
  await page.locator('#victoire').waitFor();
  await fermer();
});

// Livre le colis affiché de « Sans faute » : le plateau se reconnaît à son rang dans le parcours.
const parcoursDe = (lot) => series(lot).flat().map((n) => lot[n - 1]);
async function livrerRang(page, lot, rang) {
  await page.locator('#score-note', { hasText: `Colis ${rang} sur 100` }).waitFor();
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  let etat = lireNiveau(parcoursDe(lot)[rang - 1].g);
  for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
}
// Gâche le colis affiché : des allers-retours jusqu'au minimum, sans livrer.
async function rater(page, lot, rang, pendant = async () => {}) {
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  let etat = lireNiveau(parcoursDe(lot)[rang - 1].g);
  const aller = coupsPossibles(etat).find((c) => !etat[c.piece].fragile && !estResolu(jouer(etat, c)) && coupsPossibles(jouer(etat, c)).some((d) => d.piece === c.piece && d.delta === -c.delta));
  for (let i = 0; i < parcoursDe(lot)[rang - 1].m; i++) {
    const coup = i % 2 ? { ...aller, delta: -aller.delta } : aller;
    await glisser(page, etat, coup);
    etat = jouer(etat, coup);
    await page.locator('#coups', { hasText: new RegExp(`^${i + 1}$`) }).waitFor();
    if (i === 0) await pendant();
  }
  await page.locator('#defaite').waitFor();
}

test('sans faute : parcours fixe, enchaîné tout seul, trois vies, terminé si l’appli est rechargée, rien de noté par niveau', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  const sansDefiler = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= 568);
  await page.locator('[data-vue=defis]').click();
  await page.locator('#lignes-sans button[data-mode=tournees]').click();
  await page.locator('#ecran-sans').waitFor();
  assert.match(await page.locator('#ecran-sans').innerText(), /Sans Express, tu perds une vie/);
  await page.locator('#depart-sans', { hasText: 'Départ' }).click();
  await page.locator('#sous-titre', { hasText: /^Tournées$/ }).waitFor();
  assert.match(await page.locator('#score-note').innerText(), /Colis 1 sur 100/);
  assert.equal(await page.getByRole('img', { name: '3 vies sur 3' }).isVisible(), true);
  for (const id of ['#annuler', '#indice', '#recommencer']) assert.equal(await page.locator(id).isVisible(), false, id);
  assert.deepEqual(await page.locator('.barre button:visible .n').allInnerTexts(), ['Règles', 'Abandonner']);
  await sansDefiler();
  await livrerRang(page, niveaux, 1);
  await livrerRang(page, niveaux, 2);
  await page.locator('#score-note', { hasText: 'Colis 3 sur 100' }).waitFor();
  await page.getByRole('img', { name: '3 vies sur 3' }).waitFor();
  assert.equal(await page.locator('#victoire').isVisible(), false);
  const lireSauvegarde = () => page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));
  assert.deepEqual([(await lireSauvegarde()).meilleurs, (await lireSauvegarde()).sans], [{}, { tournees: 2 }]);
  // Recharger, c'est fermer l'appli : le parcours est fini, même avec ses trois vies (décidé par Antoni).
  await page.reload();
  await page.locator('#resultat-sans', { hasText: 'Parcours terminé\u00a0: 2 colis' }).waitFor();
  await page.locator('#depart-sans', { hasText: 'Départ' }).click();
  await livrerRang(page, niveaux, 1);
  await livrerRang(page, niveaux, 2);
  await page.locator('#score-note', { hasText: 'Colis 3 sur 100' }).waitFor();
  // Premier raté : il reste deux vies et le même colis. Pas de roue en plein parcours, et l'appli en arrière-plan ne rend pas les coups.
  await rater(page, niveaux, 3, async () => {
    assert.equal(await page.locator('#ouvrir-reglages').isVisible(), false, 'roue en plein parcours');
    await page.evaluate(() => {
      for (const etat of ['hidden', 'visible']) {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => etat });
        document.dispatchEvent(new Event('visibilitychange'));
      }
    });
    await page.locator('#coups', { hasText: /^1$/ }).waitFor();
  });
  assert.match(await page.locator('#def-lignes').innerText(), /Il reste 2 vies/);
  await sansDefiler();
  await page.locator('#reprendre', { hasText: 'Réessayer' }).click();
  await page.locator('#score-note', { hasText: 'Colis 3 sur 100' }).waitFor();
  await page.getByRole('img', { name: '2 vies sur 3' }).waitFor();
  await rater(page, niveaux, 3);
  assert.match(await page.locator('#def-lignes').innerText(), /Il reste 1 vie\b/);
  await page.locator('#reprendre', { hasText: 'Réessayer' }).click();
  await page.locator('#score-note', { hasText: 'Colis 3 sur 100' }).waitFor();
  await page.getByRole('img', { name: '1 vie sur 3' }).waitFor();
  await rater(page, niveaux, 3);
  assert.match(await page.locator('#defaite').innerText(), /Parcours fini[\s\S]*2\s+colis[\s\S]*Ton record\s: 2 colis/);
  await page.locator('#reprendre', { hasText: 'Recommencer' }).click();
  await page.locator('#score-note', { hasText: 'Colis 1 sur 100' }).waitFor();
  await page.getByRole('img', { name: '3 vies sur 3' }).waitFor();
  await fermer();
});

test('sans faute : un parcours par mode, le dernier colis boucle le parcours', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce', serviceWorkers: 'block' });
  await page.context().addCookies([{ name: 'parcours', value: 'garde', url }]);
  await page.evaluate(() => {
    localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{},"sans":{"palettes":99,"tournees":5},"vus":["tuto"]}');
    localStorage.setItem('rush-parcels-sans', '{"palettes":{"n":99,"vies":1}}');
  });
  await page.goto(`${url}#sans`);
  await page.reload();
  await page.locator('#sans-chiffre', { hasText: '5' }).waitFor({ timeout: 5000 }); // l'écran se remplit après le chargement des niveaux
  await page.locator('#onglets button').nth(1).click();
  // Plus de parcours en attente sur cet écran (le quitter le termine) : battre 99 demande 100 colis.
  assert.match(await page.locator('#ecran-sans').innerText(), /99\s+record[\s\S]*Pour battre ton record\s+100 colis/i);
  await page.locator('#depart-sans').click(); // le parcours posé à la main reprend à son colis
  await livrerRang(page, palettes, 100);
  await page.locator('#resultat-sans', { hasText: 'Parcours bouclé' }).waitFor();
  assert.match(await page.locator('#ecran-sans').innerText(), /100\s+record/i);
  await page.locator('#depart-sans', { hasText: 'Départ' }).waitFor();
  await fermer();
});

test('sans faute : l’écran tient sans défiler, du petit téléphone au PC', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrir('#sans', { viewport: { width, height } });
    await page.locator('#ecran-sans').waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    const ou = `${width}×${height}`;
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
    const [b, barre] = [await page.locator('#depart-sans').boundingBox(), await page.locator('#barre').boundingBox()];
    assert.ok(b.height >= 48 && b.y + b.height <= barre.y, `${ou} : départ caché`);
    await fermer();
  }
});

test('sans faute : la partie en cours ailleurs n’est pas perdue', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  const depart = lireNiveau(niveaux[0].g);
  await glisser(page, depart, resoudre(depart)[0]);
  await page.goto(`${url}#sans/tournees`);
  await livrerRang(page, niveaux, 1);
  await page.locator('#score-note', { hasText: 'Colis 2 sur 100' }).waitFor();
  await page.goto(`${url}#jeu/1`);
  await page.locator('#coups', { hasText: /^1$/ }).waitFor({ timeout: 5000 });
  await fermer();
});

test('médailles : une carte dans Suivi, quatre intercalaires, dix médailles par page sans défiler, à toutes les tailles', async () => {
  const meilleurs = Object.fromEntries(niveaux.slice(0, 20).map((n, i) => [i + 1, n.m]));
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs, vus: ['tuto'] }));
    await page.reload();
    await page.getByRole('button', { name: 'Bureau' }).click();
    assert.match(await page.locator('#mode-medailles').innerText(), /^4\s+Médailles\s+gagnées sur 136/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${width}×${height} : Suivi défile`);
    await page.locator('#lignes-medailles button').first().click();
    await page.locator('#ecran-medailles').waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    assert.equal(await page.locator('#titre').textContent(), 'Médailles');
    const cotes = page.locator('#depots-medailles button');
    assert.deepEqual(await cotes.allTextContents(), ['Dépôt 1', 'Dépôt 2', 'Missions', 'Réfs']);
    assert.equal(await page.locator('#tete-medailles').isVisible(), height > 640);
    for (const [cote, pages] of [[0, 4], [2, 3]]) for (let i = 0; i < pages; i++) {
      await cotes.nth(cote).click();
      await page.locator('#pages-medailles button').nth(i).click();
      const cases = page.locator('#liste-medailles li');
      assert.equal(await cases.count(), 10);
      const mal = await cases.locator('button, button > *').evaluateAll((l) => l.filter((c) => c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1).map((c) => c.textContent));
      assert.deepEqual(mal, [], `${width}×${height} page ${i}`);
      const [liste, barre] = [await page.locator('#liste-medailles').boundingBox(), await page.locator('#barre').boundingBox()];
      assert.ok(liste.y + liste.height <= barre.y && await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${width}×${height} page ${i} : défile`);
    }
    // Côté réf : 9, 9 et 8 médailles, la neuvième centrée et de la même taille.
    await cotes.nth(3).click();
    assert.deepEqual((await page.locator('#pages-medailles button').allInnerTexts()).map((x) => x.trim()), ['Page 1', 'Page 2', 'Page 3']);
    for (const [i, combien] of [9, 9, 8].entries()) {
      await page.locator('#pages-medailles button').nth(i).click();
      const m = await page.locator('#liste-medailles').evaluate((liste) => {
        const cases = [...liste.querySelectorAll('button')]; const r = (x) => x.getBoundingClientRect();
        const [une, derniere, cadre] = [r(cases[0]), r(cases.at(-1)), r(liste)];
        return {
          combien: cases.length, coupees: cases.filter((c) => [c, ...c.children].some((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1)).map((c) => c.textContent),
          centree: Math.abs((derniere.left + derniere.right) / 2 - (cadre.left + cadre.right) / 2) < 2, taille: Math.abs(une.width - derniere.width) < 2,
          petites: cases.filter((c) => r(c).height < 48).length, defile: document.documentElement.scrollHeight - innerHeight, dessous: cadre.bottom > r(document.querySelector('#barre')).top,
        };
      });
      assert.deepEqual(m, { combien, coupees: [], centree: combien % 2 === 1, taille: true, petites: 0, defile: 0, dessous: false }, `${width}×${height} réf page ${i}`);
    }
    await cotes.nth(0).click();
    const parfaite = page.locator('#liste-medailles li.gagnee', { hasText: 'Rue parfaite' }).first();
    assert.equal(await parfaite.locator('.ha').textContent(), 'Gagnée');
    // L'avancée remplit le milieu du bon : 20 Express sur 40.
    assert.equal(await page.locator('#liste-medailles li', { hasText: 'Bonne allure' }).evaluate((l) => l.style.getPropertyValue('--part')), '0.5');
    await fermer();
  }
});

test('médaille gagnée : une fiche après la livraison, une seule fois ; les anciennes sont acquises sans annonce', async () => {
  const { page, fermer } = await ouvrir('#jeu/2', { medailles: true });
  // Attendre la fin du démarrage : sinon la page réécrit la liste vide des annonces juste après son effacement.
  await page.locator('#apercu svg').first().waitFor();
  // Joueur d'avant les médailles : premier colis et premier Express déjà mérités.
  await page.evaluate((m) => { localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: m }, palettes: { 1: 99 }, fragiles: { 1: 99 }, series: { 'tournees-1': 9000 }, vus: ['tuto', 'pal', 'fra', 'dou', 'jour'] })); localStorage.removeItem('rush-parcels-medailles-2'); }, niveaux[0].m);
  await page.goto(url);
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#question').isVisible(), false);
  // Un colis du jour rapporte « Premier jour ».
  const { colisDu, dateParis } = await import('../js/jour.js');
  const date = dateParis(new Date());
  let etat = lireNiveau(colisDu(colisJour, date).g);
  const jouerJour = async () => {
    await page.goto(`${url}#jour/${date}`);
    await page.locator('.piece').first().waitFor();
    etat = lireNiveau(colisDu(colisJour, date).g);
    for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
    await page.locator('#victoire').waitFor();
  };
  await jouerJour();
  await page.locator('#question').waitFor({ timeout: 6000 });
  // Le tampon d'abord : quand la fiche s'ouvre, l'accusé est déjà entièrement apparu.
  assert.equal(await page.locator('#victoire').evaluate((e) => getComputedStyle(e).opacity), '1');
  assert.match(await page.locator('#question').innerText(), /Premier jour/);
  await page.locator('#question-oui').click();
  assert.equal(await page.locator('#victoire').isVisible(), true);
  await page.goto(url);
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#question').isVisible(), false, 'une seule fois');
  await fermer();
});

test('médaille manquée à la victoire : annoncée au retour à l’accueil, « Voir » ouvre les médailles', async () => {
  const { page, fermer } = await ouvrir('#jeu/1', { medailles: true });
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#victoire').waitFor();
  await page.evaluate(() => { location.hash = ''; }); // parti avant la fiche
  await page.locator('#question').waitFor({ timeout: 5000 });
  assert.match(await page.locator('#question').innerText(), /Médaille gagnée[^]*Premier arrêt/i);
  await page.locator('#question-non').click();
  await page.locator('#ecran-medailles').waitFor();
  await fermer();
});

test('médailles : toucher une médaille dit quoi faire et où on en est, sans défiler', async () => {
  const meilleurs = Object.fromEntries(niveaux.slice(0, 20).map((n, i) => [i + 1, n.m]));
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }]) {
    const { page, fermer } = await ouvrir('', { viewport });
    await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs, vus: ['tuto'] }));
    await page.goto(`${url}#medailles`);
    await page.reload();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    for (let i = 0; i < 4; i++) {
      await page.locator('#pages-medailles button').nth(i).click();
      for (const b of await page.locator('#liste-medailles button').all()) assert.ok((await b.boundingBox()).height >= 48);
      assert.equal(await page.locator('#liste-medailles button').count(), 10);
    }
    await page.locator('#pages-medailles button').first().click();
    await page.getByRole('button', { name: /^Tournées bouclées/ }).click();
    const fiche = page.locator('#question');
    await fiche.waitFor();
    assert.match(await fiche.innerText(), /20 \/ 100[^]*Tournées bouclées[^]*Livre les 100 niveaux des Tournées, au Dépôt 1/);
    assert.equal(await page.locator('#question-jauge').evaluate((j) => j.style.getPropertyValue('--part')), '0.2');
    await page.locator('#question').evaluate((q) => Promise.all(q.getAnimations().map((x) => x.finished))); // la fiche monte : mesurer à l'arrêt
    const b = await page.locator('#question .fiche').boundingBox();
    assert.ok(b.y >= 0 && b.y + b.height <= viewport.height);
    await page.locator('#question-oui', { hasText: 'Compris' }).click();
    await page.getByRole('button', { name: /^Premier arrêt/ }).click();
    assert.match(await fiche.innerText(), /Médaille gagnée/i);
    await page.mouse.click(5, 5);
    await fiche.waitFor({ state: 'hidden' });
    // La jauge ne reste pas sur les autres fiches.
    await page.goto(`${url}#reglages`);
    await deplier(page, 'Ma progression');
    await page.locator('#effacer').click();
    assert.equal(await page.locator('#question-jauge').isVisible(), false);
    await fermer();
  }
});

test('double appui sur une caisse : un seul côté libre, elle file au bout en un coup ; sinon elle est secouée', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const { page, fermer } = await ouvrir('#jeu/5', { reducedMotion });
    await page.evaluate((v) => localStorage.setItem('rush-parcels', v), JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 9, 2: 9, 3: 9, 4: 9 }, vus: ['tuto'] }));
    await page.reload();
    const caisses = page.locator('#plateau .piece');
    await caisses.first().waitFor();
    const etat = lireNiveau(niveaux[4].g);
    const deux = etat.findIndex((p, i) => i && !p.fixe && !filer(etat, i) && coupsPossibles(etat).some((c) => c.piece === i));
    const secouee = () => caisses.nth(deux).evaluate((e) => e.getAnimations().some((a) => a.animationName === 'refus'));
    await caisses.nth(deux).dblclick();
    assert.equal(await secouee(), reducedMotion === 'no-preference');
    assert.equal(await page.locator('#coups').textContent(), '0', 'deux côtés libres\u00a0: rien ne bouge');
    const un = etat.findIndex((p, i) => i && Math.abs(filer(etat, i)) >= 2);
    const place = () => caisses.nth(un).getAttribute('aria-label');
    await caisses.nth(un).click();
    await page.waitForTimeout(500);
    await caisses.nth(un).click();
    assert.equal(await page.locator('#coups').textContent(), '0', 'deux appuis éloignés ne comptent pas');
    await page.waitForTimeout(500);
    await caisses.nth(un).dblclick();
    await page.locator('#coups', { hasText: /^1$/ }).waitFor();
    const p = jouer(etat, { piece: un, delta: filer(etat, un) })[un];
    assert.ok((await place()).includes(`ligne ${p.y + 1}, colonne ${p.x + 1}`), await place());
    await page.locator('#annuler').click();
    await page.locator('#coups', { hasText: /^0$/ }).waitFor();
    await fermer();
  }
});

test('double appui : la caisse fragile ne bouge pas', async () => {
  const { page, fermer } = await ouvrir('#fra/1');
  await page.locator('.piece.unique').first().waitFor();
  await page.locator('.piece.unique').first().dblclick();
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#coups').textContent(), '0');
  await fermer();
});

test('tutoriel guidé : le double appui est expliqué et accepté quand il mène aux pointillés, dans chaque mode', async () => {
  for (const [m, lot] of [['jeu', niveaux], ['pal', palettes], ['fra', fragiles], ['dou', doubles]]) {
    const { page, fermer } = await ouvrir(`#${m}/1`, { viewport: { width: 320, height: 568 }, tuto: true });
    await page.locator('#guide-texte').waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
    let etat = lireNiveau(lot[0].g);
    let vus = 0;
    for (const [n, coup] of resoudre(etat).entries()) {
      await page.locator('#guide-titre', { hasText: `Étape ${n + 1} sur` }).waitFor();
      const texte = await page.locator('#guide-texte').textContent();
      const file = filer(etat, coup.piece) === coup.delta;
      if (etat[coup.piece].id !== 'A' && etat[coup.piece].id !== '2') {
        assert.equal(/Touche-la deux fois/.test(texte), file, `${m} étape ${n + 1} : ${texte}`);
        vus += file;
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${m} étape ${n + 1} : défile`);
      // La consigne change de hauteur à chaque étape : le geste attend que le plateau ait fini de se redimensionner.
      await page.waitForFunction(() => { const r = document.querySelector('#plateau').getBoundingClientRect(); const cle = `${r.top} ${r.width}`; const pareil = window.cadre === cle; window.cadre = cle; return pareil; }, null, { polling: 100 });
      if (file) await page.locator('#plateau .piece, #plateau .palette').nth(coup.piece).dblclick({ force: true });
      else await glisser(page, etat, coup);
      etat = jouer(etat, coup);
      if (!estResolu(etat)) await page.locator('#coups', { hasText: new RegExp(`^${n + 1}$`) }).waitFor();
    }
    assert.ok(vus > 0, `${m} : jamais expliqué`);
    await page.locator('#victoire').waitFor();
    await fermer();
  }
});

test('sans faute : les cinq derniers essais, par mode, notés à la fin du parcours, sans défiler', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce', serviceWorkers: 'block', viewport: { width: 320, height: 568 } });
  await page.context().addCookies([{ name: 'parcours', value: 'garde', url }]);
  await page.evaluate(() => {
    const t = Date.parse('2026-09-28T10:00:00Z');
    localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, sans: { palettes: 99, tournees: 88 }, essais: { palettes: [88, 99, 88, 77, 66].map((n, i) => ({ n, t: t - i * 864e5 })) }, vus: ['tuto'] }));
    localStorage.setItem('rush-parcels-sans', '{"palettes":{"n":99,"vies":1},"tournees":{"n":2,"vies":1}}');
  });
  await page.goto(`${url}#sans`);
  await page.reload();
  await page.locator('#ecran-sans').waitFor();
  assert.equal(await page.locator('#sans-essais').isVisible(), false, 'aucun essai dans ce mode\u00a0: rien à montrer');
  await page.locator('#onglets button').nth(1).click();
  const cases = page.locator('#sans-essais li');
  assert.deepEqual(await cases.locator('b').allTextContents(), ['88', '99', '88', '77', '66']);
  assert.equal(await cases.nth(0).locator('span').textContent(), '28 sept.');
  assert.deepEqual(await cases.evaluateAll((l) => l.map((e) => e.classList.contains('record'))), [false, true, false, false, false]);
  await page.addStyleTag({ content: '* { letter-spacing: 0.06em !important; }' });
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    const ou = `${width}×${height}`;
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
    const [b, barre] = [await page.locator('#depart-sans').boundingBox(), await page.locator('#barre').boundingBox()];
    assert.ok(b.y + b.height <= barre.y, `${ou} : départ caché`);
    assert.ok(await cases.evaluateAll((l) => l.every((e) => e.scrollWidth <= e.clientWidth)), `${ou} : date coupée`);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.locator('#depart-sans').click();
  await livrerRang(page, palettes, 100); // parcours bouclé : l'essai entre en tête, le plus ancien sort
  await page.locator('#resultat-sans', { hasText: 'Parcours bouclé' }).waitFor();
  assert.deepEqual(await cases.locator('b').allTextContents(), ['100', '88', '99', '88', '77']);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'défile avec le résultat');
  await page.locator('#onglets button').nth(0).click();
  await page.locator('#depart-sans').click();
  await rater(page, niveaux, 3); // dernière vie
  await page.locator('#def-titre', { hasText: 'Parcours fini' }).waitFor();
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')).essais);
  assert.deepEqual(garde.tournees.map((e) => e.n), [2]);
  assert.ok(Math.abs(garde.tournees[0].t - Date.now()) < 60000);
  await fermer();
});

// Rien de coupé : ni le texte dans sa carte, ni la carte dans l'écran.
const coupes = (page, zone) => page.locator(zone).evaluateAll((l) => l.filter((e) => e.checkVisibility() && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map((e) => `${e.id || e.className} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight} ${e.textContent.slice(0, 30)}`));

test('étiquettes de l’accueil : icône et compte des quatre modes, bandeau du jour', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 800], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
    await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: Object.fromEntries(Array.from({ length: 42 }, (_, i) => [i + 1, 99])), jour: { '2026-12-26': 9, '2026-12-27': 9 }, vus: ['tuto', 'jour'], depuis: '2026-12-01' })));
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.04em !important; }' });
    const ou = `${width}×${height}`;
    for (const [id, n] of [['tournees', '42'], ['palettes', '0'], ['fragiles', '0'], ['doubles', '0']]) {
      const b = page.locator(`#mode-${id}`);
      assert.equal(await b.locator('.etiquette > .icone').count(), 1);
      assert.equal(await b.locator('.etiquette b').textContent(), n, id);
      assert.equal(await b.locator('.avancee i').count(), 5);
    }
    assert.match(await page.locator('#mode-tournees').innerText(), /42\s+Tournées\s+\d+ Express/); // livrés sur l'étiquette, Express dessous : jamais deux fois le même chiffre
    assert.doesNotMatch(await page.locator('.modes').innerText(), /chap/);
    assert.equal(await page.locator('#mode-tournees .livre').count(), 2);
    assert.deepEqual(await coupes(page, '.modes button, .modes .texte, #carte-jour, #mode-jour, #mode-jour > span'), [], ou);
    assert.match(await page.locator('#mode-jour').innerText(), /lun\.\s+28\s+Colis du jour\s+4\scoups · série\s:\s2/i);
    assert.deepEqual(await page.locator('#mode-jour .avancee i').evaluateAll((l) => l.map((i) => i.className.split(' ')[0])), ['suivant', '', '', '', '', '', ''], 'lundi\u00a0: la semaine commence, celle d’avant ne compte plus');
    await page.locator('[data-vue=defis]').click();
    assert.deepEqual(await coupes(page, '#vue-defis button, #vue-defis span'), [], ou);
    await page.locator('[data-vue=suivi]').click();
    assert.deepEqual(await coupes(page, '#vue-suivi button, #vue-suivi .corps, #vue-suivi .lignes > span'), [], ou);
    await fermer();
  }
});

test('bandeau du jour : une fois livré, « Calendrier » remplace « Jouer »', async () => {
  const { page, fermer } = await ouvrir('');
  await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
  await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, jour: { '2026-12-28': 3 }, vus: ['tuto', 'jour'] })));
  await page.reload();
  const b = page.locator('#jouer-aujourdhui', { hasText: 'Calendrier' });
  await b.waitFor();
  assert.match(await page.locator('#mode-jour').innerText(), /livré\sExpress/);
  await b.click();
  await page.locator('#ecran-calendrier').waitFor();
  await fermer();
});

test('suivi : statistiques et semaine en haut, collection et médailles côte à côte', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  await page.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'));
  await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 99 }, vus: ['tuto'], compteurs: { jours: { '2026-12-27': 50, '2026-12-28': 2, '2026-12-30': 4 } } })));
  await page.reload();
  await page.locator('[data-vue=suivi]').click();
  assert.equal(await page.locator('#nb-semaine').textContent(), '6', 'dimanche dernier ne compte pas');
  assert.deepEqual(await page.locator('#semaine-accueil i').evaluateAll((l) => l.map((i) => i.style.getPropertyValue('--part'))), ['0.5', '0', '1', '0', '0', '0', '0']);
  const [s, c, m] = await Promise.all(['stats', 'collection', 'medailles'].map((x) => page.locator(`#mode-${x}`).boundingBox()));
  assert.ok(s.y + s.height <= c.y && c.y === m.y && m.x > c.x + c.width && c.height === m.height, JSON.stringify([s, c, m]));
  await fermer();
});

test('activité : coups, livraisons, annulations, reprises et Express d’affilée comptés et gardés', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  const depart = lireNiveau(niveaux[0].g);
  const [coup] = resoudre(depart);
  await glisser(page, depart, coup);
  await page.locator('#annuler').click();
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#rejouer').click();
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#victoire').waitFor();
  await page.goto(`${url}#stats`);
  await page.reload();
  await page.locator('#stat-livraisons', { hasText: '2' }).waitFor({ state: 'attached' });
  const lu = await page.evaluate(() => Object.fromEntries(['coups', 'annulations', 'recommencees', 'jours', 'affilee'].map((k) => [k, document.getElementById(`stat-${k}`).textContent])));
  assert.deepEqual(lu, { coups: String(1 + 2 * niveaux[0].m), annulations: '1', recommencees: '1', jours: '1', affilee: '1' }, 'refaire un Express ne gonfle pas la suite');
  const c = await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')).compteurs);
  assert.ok(c.temps > 0 && c.temps < 60000, `temps ${c.temps}`);
  await fermer();
});

const reglage = async (page, o) => {
  await page.evaluate((v) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: ['tuto', 'tuto-pal', 'tuto-fra', 'tuto-dou'], ...v })), o);
  await page.reload();
};

test('réglage « Double appui » : coupé, la caisse ne bouge plus', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  const depart = lireNiveau(niveaux[0].g);
  const i = depart.findIndex((_, k) => coupsPossibles(depart).some((c) => c.piece === k && c.delta === filer(depart, k)));
  for (const [double, attendu] of [[false, '0'], [true, '1']]) {
    await reglage(page, { double });
    await page.locator('.piece').first().waitFor();
    await page.locator('.piece').nth(i).dblclick();
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#coups').textContent(), attendu, `double ${double}`);
  }
  await fermer();
});

test('réglage « Pop-up d’indice » : coupé, l’indice se montre sans question', async () => {
  const { page, fermer } = await ouvrir('#jeu/2');
  await reglage(page, { confirmerIndice: false, meilleurs: { 1: 99 } });
  await page.locator('.piece').first().waitFor();
  await page.locator('#indice').click();
  await page.locator('.fantome').waitFor();
  assert.equal(await page.locator('#question').isVisible(), false);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')).utilises), 1);
  await fermer();
});

// --- Indice « Auto » : il montre le coup, puis le joue ---
const enAuto = async (hash, plus = {}) => {
  const ouvert = await ouvrir(hash);
  await reglage(ouvert.page, { confirmerIndice: false, coupIndice: 'auto', ...plus });
  await ouvert.page.locator('.piece').first().waitFor();
  return ouvert;
};
const coupsJoues = (page) => page.locator('#coups').textContent();

test('indice « Auto » : il montre le coup, puis le joue ; « Annuler » le reprend, l’indice reste dépensé', async () => {
  const { page, fermer } = await enAuto('#jeu/1');
  await page.locator('#indice').click();
  await page.locator('.fantome').waitFor();
  assert.equal(await coupsJoues(page), '0', 'les pointillés d’abord');
  await page.locator('#guide', { hasText: 'Joué pour toi' }).waitFor({ timeout: 4000 });
  assert.equal(await coupsJoues(page), '1');
  assert.equal(await page.locator('.fantome').count(), 0);
  assert.equal((await sauvee(page)).utilises, 1);
  await page.locator('#annuler').click();
  await page.locator('#coups', { hasText: '0' }).waitFor();
  await page.waitForTimeout(1500);
  assert.deepEqual([await coupsJoues(page), (await sauvee(page)).utilises], ['0', 1], 'rien ne se rejoue tout seul');
  await fermer();
});

test('indice « Auto » : le joueur joue avant, ou une fiche est ouverte, et rien ne part dans son dos', async () => {
  const depart = lireNiveau(niveaux[0].g);
  const autre = coupsPossibles(depart).find((c) => c.piece !== resoudre(depart)[0].piece);
  const { page, fermer } = await enAuto('#jeu/1');
  await page.locator('#indice').click();
  await page.locator('.fantome').waitFor();
  await glisser(page, depart, autre);
  await page.waitForTimeout(1500);
  assert.equal(await coupsJoues(page), '1', 'son coup seulement');
  await page.locator('#recommencer').click();
  await page.locator('#question-oui').click();
  await page.locator('#coups', { hasText: '0' }).waitFor();
  await page.locator('#indice').click(); // déjà payé, mais le revoir ferait perdre l’Express : la question ne revient pas, pop-up coupé
  await page.locator('.fantome').waitFor();
  await page.locator('#sortir').click();
  await page.locator('#question[open]').waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await coupsJoues(page), '0', 'fiche ouverte : on attend');
  await page.locator('#question-oui').click(); // « Reprendre »
  await page.locator('#coups', { hasText: '1' }).waitFor({ timeout: 4000 });
  await fermer();
});

test('indice « Auto » : au dernier coup, le colis sort et le niveau est livré', async () => {
  const depart = lireNiveau(niveaux[0].g);
  const [premier, ...suite] = resoudre(depart);
  assert.equal(suite.length, 1);
  const { page, fermer } = await enAuto('#jeu/1');
  await glisser(page, depart, premier);
  await page.locator('#indice').click();
  await page.locator('#victoire').waitFor({ timeout: 8000 });
  await fermer();
});

test('réglage « Indice » : « Manuel » au départ, il ne joue rien ; « Auto » se choisit et se garde', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  await page.locator('#indice').click();
  await page.locator('#question-oui').click();
  await page.locator('.fantome').waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await coupsJoues(page), '0');
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Jeu');
  const groupe = page.getByRole('group', { name: 'L’indice' });
  assert.deepEqual(await groupe.getByRole('button').allTextContents(), ['Manuel', 'Auto']);
  assert.equal(await groupe.getByRole('button', { name: 'Manuel' }).getAttribute('aria-pressed'), 'true');
  await groupe.getByRole('button', { name: 'Auto' }).click();
  assert.equal(await groupe.getByRole('button', { name: 'Auto' }).getAttribute('aria-pressed'), 'true');
  assert.equal((await sauvee(page)).coupIndice, 'auto');
  await fermer();
});

test('atelier de test : « Indice auto » le montre puis le joue', async () => {
  const { page, fermer } = await enModeTest();
  await auAtelier(page, 'Anim.');
  await choisir(page, 'Indice auto');
  await page.locator('#guide', { hasText: 'Joué pour toi' }).waitFor({ timeout: 8000 });
  await fermer();
});

test('réglage « Animations » : petites coupées, rien ne bouge ; rapide, deux fois plus vite ; lente, une fois et demie plus long', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  await deplier(page, 'Animations');
  assert.deepEqual(await page.locator('[data-liste=animations]').allTextContents(), ['Lente', 'Normale', 'Rapide']);
  await page.locator('[data-effet=petites]').click();
  assert.equal(await page.locator('[data-effet=petites]').getAttribute('aria-pressed'), 'false');
  const depart = lireNiveau(niveaux[0].g);
  const [coup] = resoudre(depart);
  const rythmes = async () => {
    await page.goto(`${url}#jeu/1`);
    await page.reload();
    await page.locator('.piece').first().waitFor();
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.vus = []; const f = () => { for (const a of document.getAnimations()) window.vus.push(a.playbackRate); requestAnimationFrame(f); }; f(); });
    await glisser(page, depart, coup);
    await page.waitForTimeout(300);
    return page.evaluate(() => window.vus);
  };
  assert.deepEqual(await rythmes(), []);
  for (const [valeur, rythme] of [['rapides', 2], ['lentes', 2 / 3]]) {
    await page.goto(`${url}#reglages`);
    await deplier(page, 'Animations');
    if (valeur === 'rapides') await page.locator('[data-effet=petites]').click();
    await page.locator(`[data-valeur=${valeur}]`).click();
    assert.ok((await rythmes()).some((x) => Math.abs(x - rythme) < 0.001), valeur);
  }
  await fermer();
});

test('réglage « Volume » : la force du son suit le choix', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  await page.evaluate(() => { window.forces = []; const f = AudioParam.prototype.setValueAtTime; AudioParam.prototype.setValueAtTime = function (v, t) { window.forces.push(v); return f.call(this, v, t); }; });
  await deplier(page, 'Sons et vibrations');
  for (const v of ['bas', 'moyen', 'fort']) await page.locator(`[data-valeur=${v}]`).click();
  const [bas, moyen, fort] = await page.evaluate(() => window.forces);
  assert.ok(bas < moyen && moyen < fort, JSON.stringify([bas, moyen, fort]));
  await fermer();
});

test('réglage « Mode gaucher » : les gestes dans l’ordre inverse', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  // Chaque rangée est en miroir : les deux sont lues.
  const ordre = async () => { await page.locator('.piece').first().waitFor(); const x = async (q) => (await page.locator(q).boundingBox()).x; return [await x('#annuler') < await x('#indice'), await x('#recommencer') < await x('#sortir')]; };
  assert.deepEqual(await ordre(), [true, true]);
  await reglage(page, { gaucher: true });
  assert.deepEqual(await ordre(), [false, false]);
  await fermer();
});

test('réglage « Mode gaucher » : les boutons du haut changent de côté, à l’accueil aussi', async () => {
  const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width: 320, height: 568 } });
  await reglage(page, { gaucher: true });
  await page.locator('.piece').first().waitFor();
  const x = async (s) => { const b = await page.locator(s).boundingBox(); return { g: b.x, d: b.x + b.width }; };
  const [roue, titre, retour] = [await x('#ouvrir-reglages'), await x('#titre'), await x('#retour')];
  assert.ok(roue.d <= titre.g && titre.d <= retour.g, JSON.stringify({ roue, titre, retour }));
  // La maison, quand elle est là, reste entre le titre et la flèche.
  await page.locator('#ouvrir-reglages').click();
  await page.locator('#ecran-reglages').waitFor();
  const [t2, maison, r2] = [await x('#titre'), await x('#maison'), await x('#retour')];
  assert.ok(t2.d <= maison.g && maison.d <= r2.g, JSON.stringify({ t2, maison, r2 }));
  await page.locator('#retour').click();
  await page.locator('.piece').first().waitFor();
  await page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
  await page.goto(`${url}?essai`);
  await page.locator('#ecran-accueil .marque em').waitFor();
  const [r, m, pastille] = [await x('#ouvrir-reglages'), await x('#ecran-accueil .marque em'), await x('#quitter-test')];
  assert.ok(r.d <= m.g, `la roue à gauche du titre : ${JSON.stringify({ r, m })}`);
  assert.ok(pastille.g >= r.d && pastille.g >= m.d, `la pastille à droite, sans rien couvrir : ${JSON.stringify({ r, m, pastille })}`);
  await fermer();
});

// Le signe de tous les « scale » de l’élément à la racine : -1, il est vu dans un miroir.
const sensVu = (page, q) => page.locator(q).first().evaluate((depart) => {
  let s = 1;
  for (let e = depart; e; e = e.parentElement) s *= Math.sign(parseFloat(getComputedStyle(e).scale) || 1);
  return s;
});
const milieu = async (page, q) => { const b = await page.locator(q).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
async function ouvrirGaucher(hash = '', livres = 27, options = {}, enTrop = {}) {
  const o = await ouvrir('', { reducedMotion: 'reduce', ...options });
  await o.page.locator('#apercu svg').first().waitFor();
  await o.page.evaluate((s) => localStorage.setItem('rush-parcels', s), JSON.stringify({ v: 1, classement: 2, gaucher: true, meilleurs: { ...scoresDe(niveaux, livres), ...enTrop }, vus: CONSIGNES }));
  await o.page.goto(`${url}?gaucher${hash}`);
  return o;
}

test('gaucher : le plateau est en miroir, le quai à gauche, les mots restent à l’endroit et le colis sort à gauche', async () => {
  const { page, fermer } = await ouvrirGaucher('#jeu/28');
  await page.locator('#plateau .piece').first().waitFor();
  let etat = lireNiveau(niveaux[27].g);
  const [cadre, colis, quai] = [await milieu(page, '#plateau'), await milieu(page, '#plateau .piece.express'), await milieu(page, '#plateau .quai')];
  const pas = (await page.locator('#plateau').evaluate((e) => e.clientWidth)) / 6;
  assert.ok(Math.abs((colis.x - cadre.x) / pas - (2 - etat[0].x)) < 0.1, `colis en miroir : ${(colis.x - cadre.x) / pas} pour la colonne ${etat[0].x}`);
  assert.ok(quai.x < cadre.x - 2.5 * pas, `quai à gauche : ${quai.x} / ${cadre.x}`);
  assert.equal(await sensVu(page, '#plateau .piece.express svg'), -1, 'les chevrons pointent vers le quai');
  assert.equal(await sensVu(page, '#plateau svg text'), 1, 'les mots des caisses se lisent');
  for (const coup of resoudre(etat)) { await glisser(page, etat, coup, true); etat = jouer(etat, coup); }
  await page.locator('#victoire').waitFor({ timeout: 6000 });
  await fermer();
});

test('gaucher : les flèches du clavier, la colonne lue et le sens de l’indice suivent le miroir', async () => {
  const depart = lireNiveau(niveaux[0].g);
  const c = coupsPossibles(depart).find((x) => !depart[x.piece].vertical && Math.abs(x.delta) === 1);
  const o = await ouvrirGaucher('#jeu/1');
  const caisse = o.page.locator('#plateau .piece').nth(c.piece);
  const p = depart[c.piece];
  const colonne = (x) => new RegExp(`colonne ${6 - x - p.long + 1},`);
  await caisse.waitFor();
  assert.match(await caisse.getAttribute('aria-label'), colonne(p.x));
  await caisse.press(c.delta > 0 ? 'ArrowLeft' : 'ArrowRight');
  assert.match(await caisse.getAttribute('aria-label'), colonne(p.x + c.delta));
  await o.fermer();

  const n = niveaux.findIndex((x, i) => i >= 2 && !lireNiveau(x.g)[resoudre(lireNiveau(x.g))[0].piece].vertical) + 1;
  const [coup] = resoudre(lireNiveau(niveaux[n - 1].g));
  const { page, fermer } = await ouvrirGaucher(`#jeu/${n}`, n - 1);
  await page.locator('#plateau .piece').first().waitFor();
  await page.locator('#indice').click();
  await page.locator('#question-oui').click();
  await page.locator('.fantome').waitFor({ timeout: 5000 });
  assert.match(await page.locator('#guide').innerText(), coup.delta > 0 ? /vers la gauche/ : /vers la droite/);
  await fermer();
});

test('gaucher : la piste du colis va de droite à gauche, les seuils restent lisibles', async () => {
  const { page, fermer } = await ouvrirGaucher('#jeu/28');
  await page.locator('#bordereau li').first().waitFor();
  const [express, differe, curseur, rail] = [await milieu(page, '#bordereau li.express'), await milieu(page, '#bordereau li.differe'), await milieu(page, '#fiche-score .curseur'), await milieu(page, '#fiche-score .rail')];
  assert.ok(express.x > differe.x, `Express à droite : ${express.x} / ${differe.x}`);
  assert.ok(curseur.x > rail.x, `départ à droite : ${curseur.x} / ${rail.x}`);
  assert.equal(await sensVu(page, '#fiche-score .curseur svg'), -1);
  const li = page.locator('#bordereau li.express');
  assert.match(await li.innerText(), /^Express\s+\d+ max$/);
  assert.equal(await sensVu(page, '#bordereau li.express'), 1);
  assert.deepEqual(await li.evaluate((e) => [getComputedStyle(e).direction, getComputedStyle(e, '::before').borderTopRightRadius]), ['ltr', '8px']);
  await fermer();
});

test('gaucher : les barres d’onglets sont en ordre inverse, et le glissement avec elles', async () => {
  const { page, fermer } = await ouvrirGaucher('', 25);
  const lancer = (q, de, a) => page.evaluate(([s, x, y]) => {
    const e = document.querySelector(s);
    for (const [type, cx] of [['pointerdown', x], ['pointerup', y]]) e.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: 400 }));
  }, [q, de, a]);
  const xs = async (q) => page.locator(q).evaluateAll((l) => l.map((b) => b.getBoundingClientRect().x));
  const decroit = (l) => l.length > 1 && l.every((x, i) => i === 0 || x < l[i - 1]);
  await page.locator('#onglets-accueil button').first().waitFor();
  assert.ok(decroit(await xs('#onglets-accueil button')), 'accueil');
  await lancer('#ecran-accueil', 60, 300);
  await page.locator('[data-vue="defis"][aria-pressed="true"]').waitFor({ timeout: 3000 });
  await page.goto(`${url}?gaucher#tournees`);
  await page.locator('#chapitres button').first().waitFor();
  assert.ok(decroit(await xs('#chapitres button')), 'chapitres');
  const ouvert = async () => (await page.locator('#chapitres [aria-pressed="true"]').innerText()).trim();
  assert.equal(await ouvert(), '2');
  await lancer('.groupe-niveaux', 300, 60);
  assert.equal(await ouvert(), '1');
  for (const [hash, barre] of [['stats', '#volets'], ['medailles', '#pages-medailles'], ['chrono', '#onglets'], ['collection', '#rayons']]) {
    await page.goto(`${url}?gaucher#${hash}`);
    await page.locator(`${barre} button`).first().waitFor();
    assert.ok(decroit(await xs(`${barre} button`)), hash);
  }
  await fermer();
});

test('gaucher : le bouton principal des cartes et des fiches passe à gauche, sauf empilés en grand texte', async () => {
  // Un colis du chapitre en cours sans Express : « À améliorer » existe.
  const { page, fermer } = await ouvrirGaucher('', 27, {}, { 22: niveaux[21].m + 9 });
  const x = async (q) => (await milieu(page, q)).x;
  await page.locator('#apercu svg').first().waitFor();
  assert.equal(await sensVu(page, '#apercu svg'), -1, 'l’aperçu du niveau est en miroir');
  assert.ok(await x('#jouer') > await x('#hasard'), 'Livrer à droite, « Au hasard » à gauche : en miroir');
  assert.ok(await x('#jouer-aujourdhui') < await x('#mode-jour'), 'Jouer le colis du jour');
  await page.goto(`${url}?gaucher#tournees`);
  await page.locator('.bande-chapitre .ameliorer').first().waitFor();
  // « Livrer » est au talon du ticket, à gauche pour tout le monde, comme au colis du jour.
  assert.ok(await x('.tete-liste .principal') < await x('.bande-chapitre .ameliorer'), 'page de chapitre');
  await page.goto(`${url}?gaucher#jeu/28`);
  await page.locator('#plateau .piece').first().waitFor();
  await page.locator('#indice').click();
  await page.locator('#question[open]').waitFor();
  assert.ok(await x('#question-cartes [value="special"]') < await x('#question-cartes [value="normal"]'), 'cartes');
  await fermer();

  const grand = await ouvrirGaucher('', 27, { viewport: { width: 280, height: 700 } });
  await grand.page.locator('#apercu svg').first().waitFor();
  assert.ok((await milieu(grand.page, '#jouer')).y < (await milieu(grand.page, '#hasard')).y, '« Livrer » reste au-dessus');
  await grand.fermer();
});

test('indices : la jauge après un Express, puis « +1 indice » au cinquième du chapitre', async () => {
  for (const [avant, attendu] of [[1, /Prochain indice\s+encore 3 Express/], [4, /\+1 indice\s+5 Express dans ce chapitre/]]) {
    const meilleurs = Object.fromEntries(niveaux.slice(0, avant).map((x, i) => [i + 1, x.m]));
    const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
    await reglage(page, { meilleurs });
    await page.goto(`${url}#jeu/${avant + 1}`);
    await page.locator('.piece').first().waitFor();
    let etat = lireNiveau(niveaux[avant].g);
    for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
    await page.locator('#res-lignes li').first().waitFor();
    assert.match(await page.locator('#res-lignes').innerText(), attendu);
    assert.equal(await page.locator('#res-lignes .jauge').count() > 0, true);
    await fermer();
  }
});

test('chapitres fermés : cadenas, la fiche dit quoi finir et combien, et le glissement s’arrête au dernier ouvert', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  const meilleurs = Object.fromEntries(niveaux.slice(0, 16).map((x, i) => [i + 1, x.m]));
  await reglage(page, { meilleurs });
  await page.goto(`${url}#tournees`);
  const deux = page.locator('#chapitres button').nth(1);
  await deux.waitFor();
  assert.equal(await deux.getAttribute('aria-label'), 'Tournée 2, fermée');
  assert.equal(await deux.locator('.icone').count(), 1, 'un cadenas sur le bouton');
  assert.ok((await deux.boundingBox()).height >= 48);
  await page.locator('#chapitres button').nth(2).click();
  const fiche = page.locator('#question[open]');
  await fiche.waitFor();
  assert.match(await fiche.innerText(), /Tournée 3\s+fermée[\s\S]*Finis d’abord les Tournées 1 et 2[\s\S]*Encore 24 colis, avec n’importe quel tampon\./i);
  await page.locator('#question-non').click();
  await deux.click();
  assert.match(await fiche.innerText(), /Finis d’abord la Tournée 1\s+Encore 4 colis/);
  await page.locator('#question-oui', { hasText: 'Livrer le 17' }).click();
  await page.waitForURL(/#jeu\/17$/);
  await page.goto(`${url}#tournees`);
  const grille = await page.locator('.groupe-niveaux').boundingBox();
  await page.mouse.move(grille.x + grille.width - 20, grille.y + 40);
  await page.mouse.down();
  await page.mouse.move(grille.x + 20, grille.y + 40, { steps: 5 });
  await page.mouse.up();
  assert.equal(await page.locator('#chapitres button[aria-pressed="true"]').getAttribute('aria-label'), 'Tournée 1, 16 sur 20');
  // Un niveau livré reste ouvert : son chapitre aussi, même après un trou.
  await reglage(page, { meilleurs: { ...meilleurs, 41: niveaux[40].m } });
  await page.locator('#chapitres button').nth(2).click();
  assert.equal(await page.locator('#question').isVisible(), false);
  assert.match(await page.locator('.bande-chapitre h2').textContent(), /Tournée 3/);
  for (const [adresse, nom] of [['palettes', 'Palette'], ['fragiles', 'Caisse fragile'], ['doubles', 'Double livraison']]) {
    await page.goto(`${url}#${adresse}`);
    await page.locator('#chapitres button[aria-label="' + nom + ' 2, fermée"]').click();
    assert.match(await fiche.innerText(), new RegExp(`Finis d’abord la ${nom} 1`));
    await page.locator('#question-non').click();
  }
  await fermer();
});

test('fiches : bandeau à la couleur du thème ; une erreur en rouge, triangle et contour de chantier', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  const lire = () => page.locator('#question[open]').evaluate((d) => {
    const temoin = document.createElement('i'); d.append(temoin);
    const couleur = (v) => { temoin.style.color = v; return getComputedStyle(temoin).color; };
    const [accent, danger] = [couleur('var(--accent)'), couleur('var(--danger)')]; temoin.remove();
    const e = d.querySelector('.entete'); const f = getComputedStyle(d.querySelector('.fiche')); const s = getComputedStyle(e);
    return { fond: s.backgroundColor === accent ? 'accent' : s.backgroundColor === danger ? 'danger' : s.backgroundColor, casse: s.textTransform,
      rond: getComputedStyle(e.querySelector('.icone')).borderRadius, raye: f.backgroundImage.includes('repeating-linear-gradient'), bord: f.borderTopWidth, erreur: d.classList.contains('erreur') };
  });
  await reglage(page, { meilleurs: {} });
  await page.goto(`${url}#tournees`);
  await page.locator('#chapitres button').nth(1).click();
  const normale = await lire();
  assert.deepEqual([normale.fond, normale.casse, normale.rond, normale.raye, normale.erreur], ['accent', 'none', '50%', false, false]);
  await page.locator('#question-non').click();
  await page.evaluate(() => localStorage.setItem('rush-parcels', 'pas du JSON'));
  await page.goto(`${url}?abimee`);
  await page.locator('#question[open]', { hasText: 'Progression illisible' }).waitFor();
  const erreur = await lire();
  assert.deepEqual([erreur.fond, erreur.raye, erreur.bord, erreur.erreur], ['danger', true, '8px', true]);
  const dessin = await page.locator('#question .entete .icone path').getAttribute('d');
  assert.ok(dessin.startsWith('M92-120'), 'le triangle d’alerte');
  assert.ok(await page.locator('#question[open]').evaluate((d) => d.scrollHeight <= d.clientHeight + 1 && d.getBoundingClientRect().top >= 0), 'la fiche tient');
  await fermer();
});

test('médaille : rosette, jauge vers la suivante, bandeau « désactivable » la première fois seulement, qui mène à l’interrupteur', async () => {
  const { page, fermer } = await ouvrir('', { medailles: true, viewport: { width: 320, height: 568 } });
  let livraisons = 0; // une annonce par livraison : chaque fois, une de plus
  // Liste d'annonces vidée avant le rechargement : la fiche s'ouvre dès celui-ci, une seule fois.
  const gagner = async (plus = {}) => {
    await page.evaluate((v) => { localStorage.setItem('rush-parcels-medailles-2', '[]'); localStorage.removeItem('rush-parcels-annonce'); localStorage.setItem('rush-parcels', v); },
      JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 99 }, vus: ['tuto'], compteurs: { livraisons: ++livraisons }, ...plus }));
    await page.goto(`${url}?fois${livraisons}`); // l'accueil : les fiches ne s'ouvrent pas sur les réglages
    await page.locator('#question.medaille[open]').waitFor({ timeout: 8000 });
  };
  await gagner();
  const fiche = page.locator('#question');
  assert.match(await fiche.innerText(), /Médaille gagnée\s+1 \/ 136[\s\S]*Premier arrêt[\s\S]*Ensuite\s: Quartier livré, 1 \/ 20/i);
  assert.equal(await page.locator('#question-medaille .med').count(), 1);
  assert.equal(await page.locator('#question-medaille .eclats i').count(), 14);
  const info = page.locator('#question-info');
  assert.ok(Math.round((await info.boundingBox()).height) >= 48); // l'arrondi du navigateur rend 47,999
  assert.equal(await info.evaluate((b) => getComputedStyle(b).animationName), 'pouls');
  await page.waitForTimeout(1600);
  assert.ok(await fiche.evaluate((d) => d.scrollHeight <= d.clientHeight + 1 && d.getBoundingClientRect().top >= 0), 'la fiche tient');
  await info.click({ force: true }); // il bat sans arrêt : jamais « immobile » pour le pilote
  await page.waitForURL(/#reglages$/);
  const interrupteur = page.locator('[data-effet="medailles"]');
  await interrupteur.waitFor();
  assert.equal(await interrupteur.getAttribute('aria-pressed'), 'true');
  // Les fois suivantes, plus de bandeau.
  await gagner({ vus: ['tuto', 'anim-medailles'] });
  assert.equal(await page.locator('#question-info').isVisible(), false);
  await page.locator('#question-oui').click();
  // Coupée : la même fiche, sans mouvement ni bandeau.
  await gagner({ medailles: false });
  assert.deepEqual([await page.locator('#question.anime').count(), await page.locator('#question-medaille .eclats').count(), await page.locator('#question-info').isVisible()], [0, 0, false]);
  await fermer();
});

test('médailles : plusieurs d’un coup, trois côte à côte et « Belle série ! », sans jauge', async () => {
  const { page, fermer } = await ouvrir('', { medailles: true, viewport: { width: 412, height: 891 }, reducedMotion: 'reduce' });
  await page.evaluate(() => { localStorage.setItem('rush-parcels-medailles-2', '[]'); localStorage.removeItem('rush-parcels-annonce'); });
  await reglage(page, { meilleurs: Object.fromEntries(niveaux.slice(0, 20).map((x, i) => [i + 1, x.m])), compteurs: { livraisons: 20 } });
  await page.locator('#question.medaille[open]').waitFor({ timeout: 8000 });
  assert.match(await page.locator('#question').innerText(), /médailles gagnées[\s\S]*Belle série\s!/i);
  assert.equal(await page.locator('#question-medaille .med').count(), 3);
  assert.deepEqual([await page.locator('#question-vers').isVisible(), await page.locator('#question-jauge').isVisible(), await page.locator('#question-info').isVisible()], [false, false, false]);
  await fermer();
});

test('statistiques « Jour » et « Détails » : primes, bête noire à rejouer, camion et rush, sans défiler', async () => {
  const meilleurs = { 1: niveaux[0].m, 2: niveaux[1].m + 3, 3: niveaux[2].m };
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await reglage(page, { meilleurs, jour: { '2026-12-01': 3 }, tentatives: { '2026-12-01': { n: 1, r: 1 } }, ouvertes: ['paire:2026-12-02'],
      compteurs: { cases: 9, glisses: 5, rushs: 2, rushExpress: 3, camionRates: 4, essais: { 'jeu/2': 7 } } });
    await page.goto(`${url}#stats`);
    await page.locator('#volets button').first().waitFor();
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    assert.equal(await page.locator('#volets button').count(), 6);
    const vu = async () => (await page.locator('#ecran-stats').innerText()).replace(/\u00a0/g, ' ');
    const tient = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} défile`);
    await page.getByRole('button', { name: 'Jour', exact: true }).click();
    let texte = await vu();
    await tient();
    const jour = page.locator('#volets button').nth(4);
    if (await jour.getAttribute('data-moitie')) { await jour.click(); texte += await vu(); await tient(); }
    assert.match(texte, /1\s+prime[\s\S]*Depuis le 1\/12[\s\S]*Indices reçus\s+1[\s\S]*Réussis au 1er\s+100 %/i, ou);
    const details = page.locator('#volets button').nth(5);
    await details.click();
    texte = await vu();
    await tient();
    if (await details.getAttribute('data-moitie')) { await details.click(); texte += await vu(); await tient(); }
    for (const mot of [/Ta bête noire\s+7 essais/i, /Tournée 1, niveau 2 : toujours sans Express/i, /Distance des caisses\s+9 m/i, /Cases par coup\s+1,8/i, /Colis ratés\s+4[\s\S]*Temps de pénalité\s+2:00/i, /Rushs finis\s+2[\s\S]*Express récupérés\s+3[\s\S]*En attente\s+1/i]) assert.match(texte, mot, ou);
    if (await details.getAttribute('data-moitie') === '2/2') await details.click();
    await page.getByRole('button', { name: 'Rejouer le niveau 2' }).click();
    await page.waitForURL(/#jeu\/2$/);
    // Un coup joué se compte : une case, un début de niveau.
    await page.locator('.piece').first().waitFor();
    const pieces = lireNiveau(niveaux[1].g);
    await glisser(page, pieces, resoudre(pieces)[0]);
    const c = (await sauvee(page)).compteurs;
    assert.deepEqual([c.glisses, c.essais['jeu/2']], [6, 8], ou);
    await fermer();
  }
});

test('réglages d’origine : les réglages reviennent au départ, l’habillage seulement sur demande, les scores restent', async () => {
  const { page, fermer } = await ouvrir('#reglages', { viewport: { width: 412, height: 891 } });
  for (const [bouton, ambiance] of [['Réglages', 'menuiserie'], ['Et l’habillage', 'entrepot']]) {
    // Cent Express : sans eux, l'habillage serait rendu au départ dès le lancement.
    await reglage(page, { meilleurs: Object.fromEntries(niveaux.slice(0, 100).map((x, i) => [i + 1, x.m])), gaucher: true, volume: 'fort', theme: 'sombre', appui: 'long', ambiance: 'menuiserie', rappel: false });
    await deplier(page, 'Ma progression');
    await page.locator('#origine').click();
    await page.locator('#question[open] button:visible', { hasText: bouton }).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels')).gaucher === false, null, { timeout: 5000 });
    const p = await sauvee(page);
    assert.deepEqual([p.gaucher, p.volume, p.theme, p.appui, p.meilleurs['1']], [false, 'moyen', 'systeme', 'normal', niveaux[0].m], bouton);
    assert.equal(p.ambiance === 'menuiserie', ambiance === 'menuiserie', bouton);
  }
  await fermer();
});

test('rappel de sauvegarde : après un mois, à l’accueil, « Plus tard » le repousse, coupé il se tait', async () => {
  const { page, fermer } = await ouvrir('', { rappel: true, viewport: { width: 360, height: 740 } });
  const fiche = page.locator('#question[open]');
  const vieux = { meilleurs: { 1: niveaux[0].m }, depuis: '2020-01-01' };
  await reglage(page, { ...vieux, rappel: false });
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(400);
  assert.equal(await fiche.count(), 0, 'coupé');
  await reglage(page, vieux);
  await fiche.waitFor({ timeout: 5000 });
  assert.match(await fiche.innerText(), /Mets ta progression à l’abri[\s\S]*aucune sauvegarde/);
  await page.getByRole('button', { name: 'Plus tard' }).click();
  // La réponse est notée à la fermeture de la fiche, un temps après le toucher : recharger tout de suite la devançait.
  await page.waitForFunction(() => localStorage.getItem('rush-parcels-export'), null, { timeout: 5000 });
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(400);
  assert.equal(await fiche.count(), 0, 'repoussé');
  await fermer();
});

test('annonces discrètes : un bandeau au lieu de la fiche d’un nouveau mode, et le toucher y mène', async () => {
  const { page, fermer } = await ouvrirPaliers(10, { viewport: { width: 320, height: 568 } }, { discretes: true, rappel: false, vus: ['tuto', 'jour', 'tuto-refs', 'tuto-speciaux', 'ouvert-jour'] });
  const bandeau = page.locator('#discret');
  await bandeau.waitFor({ timeout: 5000 });
  assert.equal(await page.locator('#question[open]').count(), 0);
  assert.match(await bandeau.innerText(), /Nouveau mode/);
  const r = await bandeau.boundingBox();
  assert.ok(r.height >= 48 && r.x >= 0 && r.x + r.width <= 320, JSON.stringify(r));
  await bandeau.click();
  await page.waitForURL(/#pal\/1$/);
  assert.equal(await bandeau.isVisible(), false);
  await fermer();
});

test('réglage « Ouvrir le jeu sur » : le colis du jour s’ouvre au lancement, le retour mène à l’accueil', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 412, height: 891 } });
  await reglage(page, { ouvrir: 'jour', meilleurs: { 1: niveaux[0].m }, rappel: false });
  await page.waitForURL(/#jour\/\d{4}-\d{2}-\d{2}$/);
  await page.goBack();
  await page.locator('#question-non').click();
  await page.locator('#ecran-accueil:not([hidden])').waitFor();
  await fermer();
});

// La barre d'avancée court sur les pointillés du bon (demande d'Antoni), pas à son pied.
const barre = (boite) => boite.evaluate((e) => {
  const s = getComputedStyle(e, '::before');
  return { haut: parseFloat(s.top), part: parseFloat(s.width) / e.getBoundingClientRect().width, anime: s.animationName, fond: s.backgroundColor, dessous: getComputedStyle(e).backgroundImage };
});

test('barre sur les pointillés : les bons des primes, pleine s’il est gagné, en cours sinon', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] }, {}, '2026-12-10', 'calendrier');
  const bas = page.locator('#primes-cases .bas');
  const [gagne, prochain] = [await barre(bas.nth(1)), await barre(bas.nth(2))]; // le premier est le bon des 2 jours
  assert.ok(gagne.haut < 0 && gagne.part > 0.98, JSON.stringify(gagne));
  assert.ok(prochain.haut < 0 && Math.abs(prochain.part - 2 / 7) < 0.02 && prochain.dessous === 'none', JSON.stringify(prochain));
  await fermer();
});

test('barre sur les pointillés : le compte à rebours d’« Enchaîner seul »', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await reglage(page, { enchainer: true });
  await page.locator('.piece').first().waitFor();
  let etat = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
  await page.locator('#suivant.attend').waitFor();
  const n = await barre(page.locator('#suivant .n'));
  assert.ok(n.haut < 0 && n.anime === 'attend' && n.dessous === 'none', JSON.stringify(n));
  await fermer();
});

test('réglage « Enchaîner seul » : le niveau suivant part après trois secondes, un toucher l’arrête', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await reglage(page, { enchainer: true });
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#suivant.attend').waitFor();
  await page.waitForTimeout(2000);
  assert.match(page.url(), /#jeu\/1$/, 'pas trop tôt');
  await page.waitForURL(/#jeu\/2$/, { timeout: 5000 });
  await page.goto(`${url}#jeu/1`);
  await page.locator('#coups', { hasText: /^0$/ }).waitFor();
  await page.waitForTimeout(100);
  await resoudreNiveau(page, 1);
  await page.locator('#suivant.attend').waitFor();
  await page.touchscreen.tap(180, 60);
  assert.equal(await page.locator('#suivant.attend').count(), 0);
  await page.waitForTimeout(5200);
  assert.match(page.url(), /#jeu\/1$/, 'arrêté par le toucher');
  await fermer();
});

test('réglage « Rideau de fin de chapitre » : coupé, le bilan se pose sur l’écran passé en noir et blanc, un toucher le passe', async () => {
  for (const passe of [false, true]) {
    const { page, fermer } = await ouvrir('#jeu/20');
    await reglage(page, { rideau: false, vus: ['tuto', 'tuto-speciaux'], meilleurs: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, 99])) });
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 20);
    await page.locator('#suivant').click();
    await page.waitForURL(/#jeu\/21$/, { timeout: 1500 }); // le niveau change derrière le voile
    const rideau = page.locator('#rideau');
    assert.match(await rideau.innerText(), /chapitre livré\s+tournée 1/i);
    const etat = await rideau.evaluate((e) => ({ flou: getComputedStyle(e).backdropFilter, voile: getComputedStyle(e).backgroundColor, decor: getComputedStyle(e, '::before').display, plaque: getComputedStyle(e.querySelector(':scope > .plaque')).display, lames: e.querySelectorAll('.lame').length }));
    assert.deepEqual([etat.flou, etat.decor, etat.plaque, etat.lames], ['grayscale(1)', 'none', 'none', 0]);
    assert.doesNotMatch(etat.voile, /^rgb\(/, 'on devine le jeu derrière');
    if (passe) { await rideau.click(); assert.equal(await rideau.isVisible(), false); }
    else { await page.locator('#rideau', { hasText: 'Niveaux 21 à 40' }).waitFor({ timeout: 5000 }); await rideau.waitFor({ state: 'hidden', timeout: 4000 }); }
    await fermer();
  }
});

test('animations des réglages : trois vitesses et leurs interrupteurs, chacun gardé à part', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 360, height: 740 }, { width: 412, height: 800 }, { width: 412, height: 891 }]) {
    const ou = `${viewport.width}×${viewport.height}`;
    const { page, fermer } = await ouvrir('#reglages', { viewport });
    await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", sans-serif !important; }' });
    await deplier(page, 'Animations');
    const section = page.locator('#ecran-reglages details[open]');
    const boutons = section.locator('.ligne-reglage');
    assert.deepEqual((await boutons.locator('b').allTextContents()).map((x) => x.replace('\u00a0', ' ')), ['Rideau au lancement', 'Rideau de fin de chapitre', 'Rideau du Dépôt 2', 'Ouverture de la surprise', 'Médailles', 'Petites animations'], ou);
    const m = await section.locator('button').evaluateAll((l) => l.map((b) => ({ h: b.getBoundingClientRect().height, coupe: [b, ...b.querySelectorAll('b, small')].some((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline') })));
    assert.ok(m.every((x) => x.h >= 48 && !x.coupe), `${ou} ${JSON.stringify(m)}`);
    await boutons.nth(1).click();
    assert.deepEqual(await boutons.evaluateAll((l) => l.map((b) => b.getAttribute('aria-pressed'))), ['true', 'false', 'true', 'true', 'true', 'true'], ou);
    const p = await sauvee(page);
    assert.deepEqual([p.rideauLancement, p.rideau, p.rideauDepot, p.surprise, p.petites], [true, false, true, true, true], ou);
    await fermer();
  }
});

test('lancement : à chaque démarrage, le rideau se lève sur le jeu ; un toucher le passe, les fiches attendent derrière', async () => {
  const { page, fermer } = await ouvrir('', { lancement: true, viewport: { width: 412, height: 891 } });
  const rideau = page.locator('#rideau');
  await rideau.waitFor({ timeout: 2000 });
  const debut = Date.now();
  const logo = await rideau.locator(':scope > .plaque > span').boundingBox();
  assert.ok(Math.abs(logo.x + logo.width / 2 - 206) < 2 && logo.x >= 9 && logo.width > 250, JSON.stringify(logo));
  assert.equal(await rideau.locator('.fiche').isVisible(), false);
  await page.locator('#rideau.bouge').waitFor({ timeout: 3000 });
  assert.ok(await rideau.locator('.lame .plaque').count() >= 3, 'le logo part avec les lames');
  await rideau.waitFor({ state: 'hidden', timeout: 6000 });
  const duree = Date.now() - debut;
  assert.ok(duree > 1500 && duree < 3600, `${duree} ms`);
  assert.equal(await page.locator('.toile').count(), 0);
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  assert.equal(await rideau.isVisible(), false, 'page rechargée : ce n’est pas un démarrage');
  // L'appli fermée puis rouverte, le même jour : une page neuve garde la progression, pas la session.
  const neuve = await page.context().newPage();
  await neuve.goto(page.url());
  await neuve.locator('#rideau').waitFor({ timeout: 2000 });
  await neuve.close();
  // Coupé dans les réglages, un démarrage ne le montre pas.
  const redemarrer = () => page.evaluate(() => sessionStorage.clear());
  for (const [cle, valeur] of [['rideauLancement', false]]) {
    await redemarrer();
    await page.evaluate(([c, v]) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: ['tuto'], [c]: v })), [cle, valeur]);
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    assert.equal(await rideau.isVisible(), false, cle);
  }
  // Une annonce à faire : elle attend que le rideau soit passé, puis vient.
  await redemarrer();
  await page.evaluate(() => { localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: ['tuto'] })); localStorage.setItem('rush-parcels-depart', '1'); });
  await page.reload();
  await page.locator('#rideau.bouge').waitFor({ timeout: 3000 });
  assert.equal(await page.locator('#question[open]').count(), 0);
  await rideau.click();
  assert.equal(await rideau.isVisible(), false);
  await page.locator('#question[open]').waitFor({ timeout: 2000 });
  await fermer();
});

test('rideau de chapitre : les vingt colis avec leur tampon, le logo sur les lames, rien ne se touche', async () => {
  for (const [viewport, colorScheme] of [[{ width: 320, height: 568 }, 'light'], [{ width: 360, height: 640 }, 'dark'], [{ width: 412, height: 891 }, 'light']]) {
    const ou = `${viewport.width}×${viewport.height}`;
    const { page, fermer } = await ouvrir('', { viewport, colorScheme });
    const meilleurs = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, niveaux[i].m + [0, 1, 60][i % 3]]));
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto', 'tuto-speciaux'] })), meilleurs);
    await page.goto(`${url}#jeu/20`); await page.reload();
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 20);
    await page.locator('#suivant').click({ timeout: 10000 });
    await page.locator('#rideau.bouge').waitFor({ timeout: 1000 });
    await page.locator('#rideau:not(.vide, .bouge)').waitFor({ timeout: 3000 });
    const cases = await page.locator('#rideau-cases i').evaluateAll((l) => l.map((i) => i.className));
    assert.deepEqual(cases, [...Array.from({ length: 19 }, (_, i) => ['express', 'standard', 'differe'][i % 3]), 'express'], ou);
    const m = await page.evaluate(() => {
      const b = (q) => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); return r.height ? { x: r.left, y: r.top, d: r.right, b: r.bottom } : null; };
      return { fiche: b('#rideau .fiche'), logo: b('#rideau > .plaque > span'), h: innerHeight, l: innerWidth };
    });
    assert.ok(m.fiche.y >= 26 && m.fiche.b <= m.h - 65 && m.fiche.x >= 9 && m.fiche.d <= m.l - 9, `${ou} ${JSON.stringify(m)}`);
    if (m.logo) assert.ok(m.logo.y >= m.fiche.b && m.logo.b <= m.h - 58 && m.logo.x >= 8 && m.logo.d <= m.l - 8, `${ou} ${JSON.stringify(m)}`);
    if (viewport.height > 600) assert.ok(m.logo, `${ou} : le logo se voit`);
    await fermer();
  }
});

test('en-tête : l’icône et les étiquettes suivent les couleurs du thème, le colis reste en carton', async () => {
  const { page, fermer } = await ouvrir('');
  await page.locator('#apercu svg').first().waitFor();
  const vus = [];
  for (const ambiance of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) {
    vus.push(await page.evaluate((a) => {
      document.documentElement.dataset.ambiance = a;
      const c = (q, p) => getComputedStyle(document.querySelector(q))[p];
      return [c('.marque .icone-fond', 'fill'), c('.marque .icone-mot', 'fill'), c('#mode-jour .etiquette', 'backgroundColor'), c('.marque .icone-colis', 'fill')];
    }, ambiance));
  }
  for (const i of [0, 1]) assert.equal(new Set(vus.map((v) => v[i])).size, 8, `${i}\u00a0: ${vus.map((v) => v[i])}`);
  assert.deepEqual([...new Set(vus.map((v) => v[2]))], ['rgb(255, 255, 255)'], 'le même blanc dans tous les thèmes'); // choix d'Antoni, 29/12/2026
  assert.equal(new Set(vus.map((v) => v[3])).size, 1, 'le colis ne change pas');
  await fermer();
});

test('statistiques : Express, Standard et Différé se distinguent dans tous les thèmes', async () => {
  const { ratio } = await import('../tools/contraste.mjs');
  const hexa = (c) => { const n = c.match(/[\d.]+/g).slice(0, 3).map(Number); return '#' + n.map((x) => Math.round(c.startsWith('color') ? x * 255 : x).toString(16).padStart(2, '0')).join(''); };
  for (const colorScheme of ['light', 'dark']) {
    const { page, fermer } = await ouvrir('', { colorScheme });
    await page.evaluate(() => localStorage.setItem('rush-parcels', '{"v":1,"classement":2,"meilleurs":{"1":2},"vus":["tuto"]}')); // sans colis livré, la page n'a pas de barre
    await page.goto(`${url}?neuf#stats`);
    await page.locator('#repartition').waitFor();
    for (const ambiance of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) {
      const c = await page.evaluate((a) => {
        document.documentElement.dataset.ambiance = a;
        const style = (q, pseudo) => { const s = getComputedStyle(document.querySelector(q), pseudo); return [s.backgroundColor, s.backgroundImage, s.boxShadow]; };
        const sonde = document.body.appendChild(document.createElement('i')); sonde.style.color = 'var(--accent-trait)'; const trait = getComputedStyle(sonde).color; sonde.remove();
        return { ...Object.fromEntries(['express', 'standard', 'differe'].flatMap((n) => [[n, style(`.repartition .${n}`)], [`${n}Legende`, style(`.legende .${n}`, '::before')]])), carte: style('#ecran-stats .fiche'), trait };
      }, ambiance);
      const ou = `${ambiance} ${colorScheme}`;
      // Le motif distingue Standard sans dépendre de la couleur ; ses rayures doivent se voir sur la carte.
      for (const l of ['', 'Legende']) {
        assert.deepEqual(['express', 'standard', 'differe'].map((n) => c[n + l][1].includes('repeating-linear-gradient')), [false, true, false], ou);
        // Chaque aplat porte un filet qui tranche avec lui : l'orange et le brun ne dépendent plus du caramel du thème.
        assert.ok(c[`standard${l}`][2].includes(c.trait) && c[`standard${l}`][2].includes('inset'), `${ou} : standard sans contour`);
        for (const n of ['express', 'differe']) {
          const [fond, , ombre] = c[n + l], filet = ombre.match(/(rgba?|color)\([^)]*\)/)?.[0];
          assert.ok(filet && ombre.includes('inset'), `${ou} : ${n} sans contour`);
          assert.ok(ratio(hexa(filet), hexa(fond)) >= 3, `${ou} : contour de ${n} peu visible`);
          assert.ok(Math.max(ratio(hexa(filet), hexa(c.carte[0])), ratio(hexa(fond), hexa(c.carte[0]))) >= 3, `${ou} : ${n} se perd sur la carte`);
        }
        assert.ok(c[`standard${l}`][1].includes(c.trait), `${ou} : rayures sans filet`);
      }
      assert.ok(ratio(hexa(c.trait), hexa(c.carte[0])) >= 3, `${ou} : rayures peu visibles`);
    }
    await fermer();
  }
});

test('collection : seuls les Express comptent, un article gardé de l’ancien ordre se referme et rend celui de départ', async () => {
  const { page, fermer } = await ouvrir('', { habits: true });
  // 25 Express : quatre caisses et colis, trois thèmes. L'ancienne liste en gardait d'autres.
  const meilleurs = Object.fromEntries(niveaux.slice(0, 25).map((n, i) => [i + 1, n.m]));
  const ancienne = JSON.stringify({ v: 1, classement: 2, meilleurs, ambiance: 'froid', caisse: 'fragile', colis: 'avion', ordre: 2, gardes: ['ambiance:froid', 'caisse:fragile', 'colis:confidentiel'], vus: CONSIGNES });
  const verifier = async (tenue) => {
    await page.goto(`${url}#collection`);
    for (const [nom, compte] of [['Express', '4/8'], ['Caisses', '4/8'], ['Thèmes', '3/8']]) {
      await page.locator('#rayons button', { hasText: nom }).click();
      assert.ok((await page.locator('#rayons button', { hasText: nom }).textContent()).includes(compte), nom);
    }
    assert.deepEqual(await page.locator('#essai dd').allTextContents(), tenue);
  };
  // Le téléphone a déjà noté 25 Express annoncés, à la version d'avant.
  await page.evaluate((v) => { localStorage.setItem('rush-parcels', v); localStorage.setItem('rush-parcels-habits', '25'); }, ancienne);
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#question').isVisible(), false, 'rien n’est annoncé');
  await verifier(['Entrepôt', 'Carton', 'Valise']);
  // Les scores ne bougent pas, et l'article refermé ne revient pas tout seul quand son palier est atteint.
  await page.goto(url);
  await page.locator('#hasard').waitFor();
  await page.goto(`${url}#jeu/26`);
  await resoudreNiveau(page, 26);
  await page.waitForFunction((m) => JSON.parse(localStorage.getItem('rush-parcels')).meilleurs[26] === m, niveaux[25].m);
  const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));
  assert.deepEqual([garde.caisse, garde.ambiance, garde.colis, 'gardes' in garde, 'ordre' in garde], ['carton', 'entrepot', 'avion', false, false]);
  assert.deepEqual(garde.meilleurs, { ...meilleurs, 26: niveaux[25].m });
  // Un import n'ouvre rien de plus.
  await page.goto(url);
  await page.locator('#fichier').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(ancienne) });
  await page.waitForTimeout(300);
  await verifier(['Entrepôt', 'Carton', 'Valise']);
  await fermer();
});

test('barres d’avancée : Express, Standard et Différé se distinguent à l’accueil, en partie, sur l’accusé et au colis du jour', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 412, height: 860 } });
  // Un samedi : la semaine va du lundi au dimanche, le dimanche reste vide à droite.
  await page.clock.setFixedTime(new Date('2026-12-26T12:00:00Z'));
  // Niveau 1 Express, 2 Standard, 3 Différé ; de même pour les trois derniers jours.
  const meilleurs = { 1: niveaux[0].m, 2: niveaux[1].m + 1, 3: niveaux[2].m + 40 };
  await page.evaluate(async (m) => {
    const { dateParis, voisin, colisDu } = await import('./js/jour.js');
    const colis = await (await fetch('levels-jour.json')).json();
    const jours = [dateParis(new Date())];
    while (jours.length < 3) jours.push(voisin(jours.at(-1), -1));
    const jour = Object.fromEntries(jours.map((d, i) => [d, colisDu(colis, d).m + [0, 1, 40][i]]));
    localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, jour, vus: ['tuto'] }));
  }, meilleurs);
  await page.reload();
  const notes = (sel) => page.locator(sel).evaluateAll((l) => l.map((i) => ['express', 'standard', 'differe'].find((c) => i.classList.contains(c)) ?? ''));
  const fonds = (sel, combien) => page.locator(sel).evaluateAll((l, n) => new Set(l.slice(...n).map((i) => { const c = getComputedStyle(i); return c.backgroundImage + c.backgroundColor; })).size, combien);
  await page.locator('#avancee i').first().waitFor();
  assert.deepEqual((await notes('#avancee i')).slice(0, 4), ['express', 'standard', 'differe', '']);
  assert.equal(await fonds('#avancee i', [0, 4]), 4);
  assert.deepEqual(await notes('#mode-jour .avancee i'), ['', '', '', 'differe', 'standard', 'express', '']);
  assert.equal(await fonds('#mode-jour .avancee i', [2, 6]), 4);
  // Même dessin partout : forme, contour et cases vides de la barre du haut, à l'accueil entier.
  const forme = (sel) => page.locator(sel).evaluate((i) => { const c = getComputedStyle(i); return [c.borderRadius, c.borderStyle, c.borderColor, c.borderWidth].join(' '); });
  for (const [haut, bas] of [['#avancee i.suivant', '#mode-tournees i.suivant'], ['#avancee i:last-child', '#mode-tournees i:last-child'], ['#avancee i.express', '#mode-jour i.express'], ['#avancee i:last-child', '#mode-jour i:first-child']]) {
    assert.equal(await forme(bas), await forme(haut), bas);
  }
  assert.equal(await page.locator('#mode-tournees i.suivant').evaluate((i) => i.style.getPropertyValue('--part')), '0.15');
  // L'accusé de livraison, après une vraie partie.
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  await finirNiveau1(page);
  assert.equal(await page.locator('#tampon.express').count(), 1);
  await fermer();
});

test('collection : « Assortir » met les caisses et le colis du thème, garde le reste et dit ce qui manque', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    const meilleurs = Object.fromEntries(niveaux.slice(0, 62).map((n, i) => [i + 1, n.m]));
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, ambiance: 'froid', caisse: 'bagage', vus: ['tuto'] })), meilleurs);
    await page.reload();
    await page.goto(`${url}#collection`);
    const bouton = page.locator('#assortir');
    const ou = `${width}×${height}`;
    // Il assortit au thème : il n’a de sens que dans l’onglet Thèmes (demande d’Antoni).
    await page.locator('#liste-collection button').first().waitFor({ timeout: 5000 });
    for (const [nom, visible] of [['Express', false], ['Caisses', false], ['Thèmes', true]]) {
      await page.locator('#rayons button', { hasText: nom }).click();
      assert.deepEqual([await bouton.isVisible(), await page.locator('#manque-famille').isVisible() && !visible], [visible, false], `${ou} : ${nom}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} ${nom} : défile`);
    }
    const tenue = () => page.locator('#essai dd').allTextContents();
    const sauve = () => page.evaluate(() => { const { caisse, colis, ambiance } = JSON.parse(localStorage.getItem('rush-parcels')); return [ambiance, caisse, colis]; });
    const tient = async () => {
      assert.ok((await bouton.boundingBox()).height >= 48, ou);
      assert.deepEqual(await coupes(page, '#essai, #essai dd, #assortir, #manque-famille, #liste-collection button > b, #liste-collection button > small'), [], ou);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
    };
    assert.deepEqual(await tenue(), ['Chambre froide', 'Bagages', 'Carton']);
    await tient();
    await bouton.click();
    assert.deepEqual(await tenue(), ['Chambre froide', 'Frigo', 'Glacière']);
    assert.deepEqual(await sauve(), ['froid', 'frigo', 'medical']);
    assert.equal(await bouton.isDisabled(), true);
    assert.equal(await bouton.textContent(), 'Assorti');
    // Un thème encore fermé, à l'essai : le palier de son assortiment s'affiche, et rien ne se porte.
    await page.getByRole('button', { name: /^Verrerie/ }).click();
    assert.equal(await page.locator('#manque-famille').textContent(), 'Caisses et colis à 70 Express');
    assert.equal(await bouton.isDisabled(), true);
    assert.deepEqual(await sauve(), ['froid', 'frigo', 'medical']);
    await tient();
    // Un article verrouillé à l'essai ne passe jamais pour porté.
    await page.locator('#rayons button', { hasText: 'Caisses' }).click();
    await page.getByRole('button', { name: /^Bois/ }).click();
    await page.locator('#rayons button', { hasText: 'Thèmes' }).click();
    assert.notEqual(await bouton.textContent(), 'Assorti');
    await fermer();
  }
});

test('colis du jour, camion et sans faute : étiquette, chiffres du mode, rien de coupé ni caché', async () => {
  const essais = [12, 23, 7].map((n, i) => ({ n, t: Date.parse('2026-12-27T10:00:00Z') - i * 864e5 }));
  // 22 : Standard, 23 : raté, 24 et 26 : Différé, 25 et 27 : Express.
  const m = (d) => colisDuJour(d).m;
  const jour = { '2026-12-22': m('2026-12-22') + 1, '2026-12-24': 99, '2026-12-25': m('2026-12-25'), '2026-12-26': 99, '2026-12-27': m('2026-12-27') };
  const p = { v: 1, classement: 2, meilleurs: {}, jour, depuis: '2026-12-08', series: { 'tournees-1': 48000, 'tournees-2': 70000, 'tournees-3': 92000, 'palettes-1': 9000 }, sans: { tournees: 23, palettes: 8 }, essais: { tournees: essais }, vus: ['tuto', 'jour', 'chrono'] };
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, serviceWorkers: 'block' });
    const ou = `${width}×${height}`;
    await page.clock.setFixedTime(new Date('2026-12-28T12:00:00Z'));
    await page.context().addCookies([{ name: 'parcours', value: 'garde', url }]);
    await page.evaluate((q) => { localStorage.setItem('rush-parcels', q); localStorage.setItem('rush-parcels-sans', '{"tournees":{"n":8,"vies":2}}'); }, JSON.stringify(p));
    const tient = async (ecran, dernier) => {
      assert.deepEqual(await coupes(page, `#ecran-${ecran} .fiche, #ecran-${ecran} .etiquette, #ecran-${ecran} dd, #ecran-${ecran} dt, #ecran-${ecran} .corps`), [], `${ou} ${ecran}`);
      const [bas, barre] = [await page.locator(dernier).last().boundingBox(), await page.locator('#barre').boundingBox()];
      const plancher = barre?.y ?? height; // le colis du jour n'a plus de barre sur un écran haut
      assert.ok(bas.y + bas.height <= plancher, `${ou} ${ecran} : sous la barre, ${bas.y + bas.height} > ${plancher}`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} ${ecran} : défile`);
      const [fiche, roue] = [await page.locator(`#ecran-${ecran} .fiche:visible`).first().boundingBox(), await page.locator('#ouvrir-reglages').boundingBox()];
      assert.ok(fiche.y >= roue.y + roue.height + 4, `${ou} ${ecran} : collé à l'en-tête`);
    };
    const texte = async (q) => (await page.locator(q).textContent()).replace(/\s+/g, ' ').trim();

    await page.goto(`${url}#calendrier`);
    await page.reload();
    await page.addStyleTag({ content: '* { letter-spacing: 0.03em !important; }' });
    await page.locator('#calendrier button').first().waitFor({ timeout: 5000 });
    assert.match(await texte('#etiquette-jour'), /lun\.\s?28$/); // le mois cède sa place à « Jouer »
    assert.equal(await texte('#serie'), '4 j');
    assert.equal(await texte('#serie-record'), '4 j');
    assert.equal(await texte('#jours-mois'), '5/31 j');
    assert.deepEqual(await page.locator('#legende-mois li b').allTextContents(), ['2', '1', '2', '0', '0', '1']);
    assert.deepEqual(await page.locator('#calendrier button').evaluateAll((l) => l.slice(21, 28).map((b) => b.className)), ['standard', 'manque', 'differe', 'express', 'differe', 'express', 'a-livrer']);
    await tient('calendrier', '#calendrier button');

    await page.goto(`${url}#chrono`);
    await page.locator('#series button').first().waitFor();
    assert.match(await texte('#etiquette-chrono'), /3\s?sur 20/);
    assert.equal(await page.locator('#avancee-chrono i.livre').count(), 3);
    assert.equal(await texte('#chrono-meilleur'), '0:48 · série 1');
    assert.equal(await texte('#chrono-cumul'), '3:30');
    assert.equal(await page.locator('#series .fait').count(), 3);
    const serie4 = series(niveaux)[3].map((n) => niveaux[n - 1].m).join(' · ');
    assert.equal(await texte('#chrono-minimums'), `${serie4} coups`);
    await tient('chrono', '#depart');

    await page.goto(`${url}#sans`);
    await page.locator('#sans-series li').first().waitFor();
    assert.match(await texte('#etiquette-sans'), /23\s?record/);
    assert.equal(await texte('#sans-reste'), '24 colis');
    assert.deepEqual([await page.locator('#sans-series .express').count(), await page.locator('#sans-series .differe').count()], [4, 1]);
    await tient('sans', '#depart-sans');
    await fermer();
  }
});

test('grande carte de l’accueil : étiquette, prochain colis, tampons de la tournée, du petit téléphone au PC', async () => {
  // Tournée 2 : 12 Express, 3 Standard, 1 Différé ; prochain colis, le 37.
  const note = (i) => (i < 32 ? niveaux[i].m : i < 35 ? niveaux[i].m + 1 : 99);
  const p = { v: 1, classement: 2, meilleurs: Object.fromEntries(Array.from({ length: 36 }, (_, i) => [i + 1, note(i)])), vus: ['tuto', 'jour'] };
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 860], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify(p));
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.03em !important; }' });
    const ou = `${width}×${height}`;
    const texte = async (q) => (await page.locator(q).textContent()).replace(/\s+/g, ' ').trim();
    assert.match(await texte('#fiche-depart .etiquette'), /^36 ?livrés ?sur 100$/, `${ou} : le même compte que la tuile Tournées`);
    assert.equal(await texte('#mode-tournees .etiquette b'), '36');
    assert.deepEqual([await texte('#reprise'), await texte('#minimum-reprise'), await texte('#chapitre-reprise')], ['37', `${niveaux[36].m} coups au minimum`, 'Tournée 2'], ou);
    assert.match(await texte('#fiche-depart .entete'), /^Bordereau n° 0037/i);
    assert.equal(await page.locator('.reserve').count(), 2);
    assert.equal(await texte('#bilan-tournee'), '12 Express 3 Standard 1 Différé 4 à livrer');
    assert.equal(await page.locator('#bilan-tournee').isVisible(), height > 660, `${ou} : bilan de la tournée`);
    if (height > 660) {
      // Le compte colle à la barre et sa case a le même dessin que celles de la barre.
      const [barre, compte] = await Promise.all(['#avancee', '#bilan-tournee'].map((q) => page.locator(q).boundingBox()));
      assert.ok(compte.y - barre.y - barre.height <= 8, `${ou} : compte à ${compte.y - barre.y - barre.height} px de la barre`);
      const fonds = (q) => page.locator(q).evaluateAll((l) => l.map((i) => { const c = getComputedStyle(i); return c.backgroundImage + c.backgroundColor; }));
      const cases = await fonds('#avancee i');
      assert.deepEqual(await fonds('#bilan-tournee i'), [cases[0], cases[12], cases[15], cases[19]], ou);
      assert.equal(await page.locator('#bilan-tournee i').first().isVisible(), width > 380, `${ou} : cases de la légende`);
    }
    assert.doesNotMatch(await page.locator('#fiche-depart').innerText(), /18 à|23 \+/, 'pas de seuils (demande d’Antoni)');
    assert.deepEqual(await coupes(page, '#jouer, #hasard, #fiche-depart .corps, #fiche-depart .etiquette, #fiche-depart .prochain > div, #fiche-depart .visee, .reserve, #bilan-tournee, #bilan-tournee > span'), [], ou);
    const [a, b, carte, jour] = await Promise.all(['#jouer', '#hasard', '#fiche-depart', '#carte-jour'].map((q) => page.locator(q).boundingBox()));
    assert.ok(Math.abs(a.y - b.y) < 1 && Math.abs(a.height - b.height) < 1 && b.x >= a.x + a.width && a.height >= 48, `${ou} : boutons ${JSON.stringify([a, b])}`);
    assert.ok(jour.y - carte.y - carte.height >= 4, `${ou} : colis du jour collé à la fiche, ${jour.y - carte.y - carte.height} px`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
    if (width === 412) assert.ok((await page.locator('#apercu').boundingBox()).width >= 155, `${ou} : plateau trop petit`);
    await fermer();
  }
});

test('collection : Express, Caisses, Thèmes, dans la barre comme dans Suivi, ouverte sur le premier', async () => {
  const { page, fermer } = await ouvrir('#collection');
  const rayons = page.locator('#rayons button');
  await rayons.first().waitFor();
  assert.deepEqual((await rayons.allTextContents()).map((t) => t.trim().split(' ')[0]), ['Express', 'Caisses', 'Thèmes']);
  assert.deepEqual(await rayons.evaluateAll((l) => l.map((b) => b.getAttribute('aria-pressed'))), ['true', 'false', 'false']);
  await page.goto(url);
  await page.getByRole('button', { name: 'Bureau' }).click();
  assert.match((await page.locator('#lignes-collection').textContent()).replace(/\s+/g, ' '), /Colis.*Caisses.*Thèmes/);
  await fermer();
});

const livraisons = (n, plus = {}) => JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 2, 2: 2 }, compteurs: { livraisons: n }, vus: ['tuto', 'jour', 'tuto-pal', 'pal'], depuis: '2026-12-01', ...plus });
async function ouvrirPaliers(n, options = {}, plus = {}, chemin = '') {
  const o = await ouvrir('', { paliers: true, ...options });
  await o.page.evaluate((p) => localStorage.setItem('rush-parcels', p), livraisons(n, plus));
  await o.page.goto(`${url}?neuf${chemin}`); // adresse différente : la page se recharge au lieu de changer seulement de « # »
  return o;
}
const annonces = (...ids) => ({ vus: ['tuto', 'jour', 'tuto-pal', 'pal', 'tuto-refs', ...ids.map((i) => `ouvert-${i}`)] });

test('paliers : modes fermés avec leur avancée, sans défiler, et fiche qui dit combien il manque', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrirPaliers(1, { viewport: { width, height } }, { meilleurs: { 1: 2 } });
    const ou = `${width}×${height}`;
    await page.locator('#apercu svg').first().waitFor();
    await page.addStyleTag({ content: '* { letter-spacing: 0.03em !important; }' });
    for (const [id, seuil] of [['palettes', 4], ['fragiles', 8], ['doubles', 12]]) {
      assert.match((await page.locator(`#mode-${id}`).innerText()).replace(/\s+/g, ' '), new RegExp(`^${seuil} .*encore ${seuil - 1} colis`), `${ou} ${id}`);
    }
    assert.match(await page.locator('#mode-jour').innerText(), /encore 1 colis/);
    assert.equal(await page.locator('#jouer-aujourdhui').isVisible(), false);
    const tient = async (ecran) => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} ${ecran} : défile`);
      assert.deepEqual(await coupes(page, '.modes .texte, .modes .etiquette, .carte .corps, .carte .etiquette, #mode-jour, #question, #question .fiche'), [], `${ou} ${ecran}`);
    };
    await tient('jouer');
    await page.locator('#mode-fragiles').click();
    const fiche = page.locator('#question[open]');
    await fiche.waitFor({ timeout: 5000 });
    assert.match(await fiche.innerText(), /1 \/ 8[\s\S]*Caisse fragile[\s\S]*Livre des colis pour le débloquer/i);
    await tient('fiche');
    await page.locator('#question-non').click();
    assert.equal(await page.locator('#ecran-accueil').isVisible(), true, 'le mode reste fermé');
    await page.locator('[data-vue=defis]').click();
    assert.match(await page.locator('#mode-chrono').innerText(), /encore 15 colis/);
    assert.match(await page.locator('#mode-sans').innerText(), /encore 18 colis/);
    await tient('défis');
    await page.locator('#mode-chrono').click();
    await page.locator('#question-oui').click(); // « Livrer le niveau 2 »
    await page.waitForURL(/#jeu\/2$/, { timeout: 5000 });
    await page.locator('#plateau .piece').first().waitFor();
    await fermer();
  }
});

test('paliers : une adresse directe ou un raccourci n’ouvre pas un mode fermé', async () => {
  for (const hash of ['pal/1', 'palettes', 'fra/1', 'doubles', 'chrono', 'sans', 'sans/tournees', 'calendrier', 'jour/2026-12-28']) {
    const { page, fermer } = await ouvrirPaliers(0, {}, { meilleurs: {} }, `#${hash}`);
    await page.locator('#question[open]').waitFor({ timeout: 5000 });
    assert.equal(await page.locator('#question-sujet').textContent(), /^(pal|fra|dou)/.test(hash) ? 'Mode fermé' : 'Mission fermée', hash);
    assert.equal(await page.locator('#ecran-accueil').isVisible(), true, hash);
    await fermer();
  }
  // Le camion (16) ouvre après tous les modes (seuils du 31/12/2026) : ses quatre onglets sont forcément ouverts.
  const camion = await ouvrirPaliers(16, {}, annonces('jour', 'palettes', 'fragiles', 'doubles', 'chrono'), '#chrono');
  await camion.page.locator('#onglets button').first().waitFor({ timeout: 5000 });
  assert.deepEqual(await camion.page.locator('#onglets button').evaluateAll((l) => l.map((b) => b.disabled)), [false, false, false, false]);
  await camion.fermer();
  // Au septième colis, « Au hasard » ne tire que dans les modes ouverts.
  const { page, fermer } = await ouvrirPaliers(7, {}, annonces('jour', 'palettes'));
  await page.locator('#apercu svg').first().waitFor();
  for (let i = 0; i < 12; i++) {
    await page.locator('#hasard').click();
    await page.locator('#plateau .piece').first().waitFor();
    assert.doesNotMatch(page.url(), /fra|dou/);
    await page.goto(`${url}`);
    await page.locator('#hasard').waitFor();
  }
  await fermer();
});

test('paliers : au quatrième colis, l’annonce montre le mode, « Essayer » le lance, 2 indices au premier colis, une seule fois', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrirPaliers(3, { viewport: { width, height }, reducedMotion: 'reduce' }, annonces('jour'), '#jeu/1');
    const ou = `${width}×${height}`;
    await page.locator('#plateau .piece').first().waitFor();
    await resoudreNiveau(page, 1);
    const fiche = page.locator('#question.annonce[open]');
    await fiche.waitFor({ timeout: 6000 });
    assert.match(await fiche.innerText(), /Nouveau mode\s+4 colis[\s\S]*Palettes[\s\S]*2 indices offerts/i);
    assert.equal(await page.locator('#question-apercu > span').count(), lireNiveau(palettes[0].g).length, 'le premier plateau du mode');
    const larges = await fiche.evaluate((d) => [d.querySelector('.fiche').clientWidth, d.querySelector('.entete').offsetWidth, d.querySelector('#question-cadeau .icone')?.getBoundingClientRect().width ?? 0]);
    assert.ok(Math.abs(larges[0] - larges[1]) <= 1 && larges[2] >= 16, `${ou} : étiquette et ampoule ${larges}`);
    assert.ok(await fiche.evaluate((d) => d.scrollHeight <= d.clientHeight + 1 && d.getBoundingClientRect().top >= 0), `${ou} : la fiche tient`);
    for (const b of await page.locator('#question .reponses button:visible').all()) assert.ok((await b.boundingBox()).height >= 48, ou);
    await page.locator('#question-oui').click();
    await page.waitForURL(/#pal\/1$/, { timeout: 5000 });
    await page.locator('#plateau .piece').first().waitFor();
    let pieces = lireNiveau(palettes[0].g);
    for (const coup of resoudre(pieces)) { await glisser(page, pieces, coup); pieces = jouer(pieces, coup); }
    await page.locator('#res-lignes', { hasText: '+2 indices' }).waitFor({ timeout: 6000 }); // les 2 offerts au premier colis du mode
    const p = await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));
    assert.deepEqual([p.cadeaux, p.vus.includes('ouvert-palettes')], [['palettes'], true]);
    await page.goto(url);
    await page.locator('#jouer').waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#question.annonce[open]').count(), 0, 'annoncé une seule fois');
    await fermer();
  }
});

test('paliers : les colis d’avant comptent et n’annoncent que les modes jamais joués ; seul le mode test ouvre tout, et le quitter referme', async () => {
  const vieux = { v: 1, classement: 2, meilleurs: { 1: 2 }, palettes: { 1: 3, 2: 3 }, series: { 'tournees-1': 48000 }, compteurs: { livraisons: 0 }, vus: ['tuto', 'ouvert-jour'], depuis: '2026-12-01' };
  const { page, fermer } = await ouvrir('', { paliers: true, viewport: { width: 320, height: 568 } });
  await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify(vieux));
  const fermes = async (nombre) => {
    await page.goto(url);
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    assert.equal(await page.locator('#ecran-accueil .ferme').count(), nombre);
    assert.equal(await page.locator('#question[open]').count(), 0, 'aucune annonce');
  };
  await fermes(6); // trois modes, deux défis et la collection : à trois colis, celui du jour est ouvert
  assert.match(await page.locator('#mode-palettes').innerText(), /encore 1 colis/, 'le compte de l’accueil fait foi');
  assert.equal(await page.locator('#cpt-livres').textContent(), '3', 'les colis livrés restent');
  assert.equal(await page.getByText('Ouvrir tous les modes').count(), 0, 'pas de réglage en double du mode test');
  await page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
  await fermes(0);
  for (const hash of ['palettes', 'fragiles', 'doubles', 'chrono', 'sans', 'calendrier']) {
    await page.goto(`${url}#${hash}`);
    await page.locator(`#ecran-${hash}`).waitFor({ timeout: 5000 });
    assert.equal(await page.locator('#onglets button:disabled').count(), 0, hash);
  }
  await page.evaluate(() => localStorage.removeItem('rush-parcels-test'));
  await fermes(6);
  // La sauvegarde d’Antoni : 87 colis, refermée par la version d’avant. Tout se rouvre, une fiche par mode jamais joué.
  await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ ...vieux, vus: ['tuto'], depart: 87, compteurs: { livraisons: 87 } }));
  for (const nom of ['Colis du jour', 'Caisse fragile', 'Double livraison', 'Sans faute']) {
    await page.reload();
    if (nom !== 'Colis du jour') {
      // Une seule annonce par livraison : la suivante attend un colis de plus.
      await page.locator('#apercu svg').first().waitFor();
      await page.waitForTimeout(300);
      assert.equal(await page.locator('#question[open]').count(), 0, nom);
      await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('rush-parcels')); p.compteurs.livraisons += 1; localStorage.setItem('rush-parcels', JSON.stringify(p)); });
      await page.reload();
    }
    await page.locator('#question.annonce[open]').waitFor({ timeout: 6000 });
    assert.equal(await page.locator('#question-titre').textContent(), nom);
    assert.deepEqual(await page.locator('#ecran-accueil .ferme').evaluateAll((l) => l.map((b) => b.id)), ['mode-collection'], 'tout est rouvert, sauf la collection qui compte les Express');
    await page.locator('#question-non').click();
    // Les indices offerts avec le colis du jour s'expliquent aussitôt.
    if (nom === 'Colis du jour') { await page.locator('#question', { hasText: 'Un coup de pouce' }).waitFor(); await page.getByRole('button', { name: 'Compris' }).click(); }
    await page.waitForFunction(() => !document.getElementById('question').open);
  }
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#question.annonce[open]').count(), 0);
  await fermer();
});

// Un seul bandeau pour toutes les fenêtres : couleur du thème (rouge pour une erreur), sans pointillés, icône ; rien de coupé, boutons assez grands.
async function verifierEtiquette(page, fiche, ou) {
  // La fiche glisse à l'ouverture : mesurée en route, elle paraîtrait hors de l'écran et plus petite.
  await page.waitForFunction(() => document.getAnimations().every((x) => x.playState !== 'running' || x.effect.getComputedTiming().iterations === Infinity));
  const vu = await page.locator(fiche).evaluate((f) => {
    const e = f.querySelector('.entete'); const s = getComputedStyle(e);
    const bande = document.createElement('i'); bande.style.color = f.closest('.erreur') ? 'var(--danger)' : 'var(--accent)'; f.append(bande);
    const attendu = getComputedStyle(bande).color; bande.remove();
    const cadre = f.getBoundingClientRect();
    return {
      bandeau: s.backgroundColor === attendu, pointilles: s.borderBottomStyle, icone: !!e.querySelector('.icone')?.getBoundingClientRect().width,
      // « .lu » : texte réservé au lecteur d'écran, réduit à 1 px exprès.
      coupe: [f, e, ...f.querySelectorAll('h2, p, strong, b, i, button')].filter((x) => !x.classList.contains('lu')).filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline').map((x) => x.id || x.className || x.tagName),
      dehors: cadre.left < 0 || cadre.right > innerWidth + 1 || cadre.top < 0 || cadre.bottom > innerHeight + 1,
      petits: [...f.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 48).map((b) => b.id),
    };
  });
  assert.deepEqual(vu, { bandeau: true, pointilles: 'none', icone: true, coupe: [], dehors: false, petits: [] }, ou);
}

test('fiches : le même bandeau de couleur partout, rien de coupé, du petit au grand téléphone', async () => {
  for (const [width, height, colorScheme] of [[320, 568, 'dark'], [360, 640, 'light'], [412, 891, 'dark']]) {
    const { page, fermer } = await ouvrirPaliers(3, { viewport: { width, height }, colorScheme }, { meilleurs: { 1: 2, 2: 9 }, ...annonces('jour', 'rush') });
    // La police de la CI est plus large que celle du téléphone : ce qui tient ici tient partout.
    const police = () => page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    const ou = `${width}×${height}`;
    const voir = async (nom, note) => {
      await page.locator('#question[open]').waitFor({ timeout: 5000 });
      await verifierEtiquette(page, '#question .fiche', `${ou} ${nom}`);
      assert.match(await page.locator('#question-note').textContent(), note, `${ou} ${nom}`);
      await page.keyboard.press('Escape');
      await page.locator('#question').waitFor({ state: 'hidden' });
    };
    await page.locator('#apercu svg').first().waitFor();
    await police();
    await page.locator('#mode-doubles').click();
    await voir('mode fermé', /^3 \/ 12$/);
    await page.goto(`${url}?neuf#medailles`);
    await page.locator('#liste-medailles button').nth(1).click();
    await voir('médaille', /^(\d+ \/ \d+)?$/);
    await page.goto(`${url}?neuf#reglages`);
    await deplier(page, 'Ma progression');
    await page.getByRole('button', { name: 'Tout effacer' }).click();
    await voir('tout effacer', /^2 colis$/); // deux colis distincts : le troisième est un colis refait
    await page.goto(`${url}?neuf#tournees`);
    await page.locator('.ameliorer').click();
    await voir('à améliorer', /^1 colis$/);
    await page.goto(`${url}?neuf#jeu/3`);
    await page.locator('.piece').first().waitFor();
    await page.locator('#indice').click();
    await voir('indice', /^\d+ restants?$/);
    await fermer();
  }
});

test('étiquette : tutoriel et rideau ont celle des fiches, le colis géant les siennes', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height }, tuto: true, reducedMotion: 'reduce' });
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('#guide').waitFor();
    await verifierEtiquette(page, '#guide', `${ou} tutoriel`);
    await page.getByRole('button', { name: 'Passer le tuto' }).click();
    await resoudreNiveau(page, 1);
    await page.locator('#victoire').waitFor();
    await verifierAccuse(page, '#victoire .accuse', `${ou} accusé`);
    await fermer();
  }
});

test('erreur : une fiche dit quoi faire, propose d’importer, et ne revient pas à chaque écran', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  await page.evaluate(() => localStorage.setItem('rush-parcels', '{oups'));
  await page.reload();
  const fiche = page.locator('#question[open]', { hasText: 'Progression illisible' });
  await fiche.waitFor({ timeout: 5000 });
  await verifierEtiquette(page, '#question .fiche', 'erreur');
  const [choix] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.getByRole('button', { name: 'Importer' }).click()]);
  assert.ok(choix, 'le bouton ouvre le choix du fichier');
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .etiquette').waitFor();
  assert.equal(await page.locator('#question[open]').count(), 0);
  // Stockage plein : l'erreur se voit, mais une seule fois, pas à chaque coup joué.
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('plein'); }; });
  const pieces = lireNiveau(niveaux[0].g);
  const [coup] = resoudre(pieces);
  await glisser(page, pieces, coup);
  await page.locator('#question[open]', { hasText: 'non enregistrée' }).waitFor({ timeout: 5000 });
  await page.locator('#question-oui').click();
  await glisser(page, jouer(pieces, coup), { piece: coup.piece, delta: -coup.delta });
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#question[open]').count(), 0, 'pas une fiche par coup');
  await fermer();
});

// Écart entre les marges gauche et droite de chaque ligne de cases : 0 quand elle est centrée.
const lignesDe = (page, liste) => page.locator(liste).evaluate((u) => {
  const c = u.getBoundingClientRect();
  const rangs = Map.groupBy([...u.children].map((x) => x.getBoundingClientRect()), (r) => Math.round(r.top));
  return { largeur: Math.round(u.children[0].getBoundingClientRect().width), lignes: [...rangs.values()].map((l) => [l.length, Math.abs(l[0].left - c.left - (c.right - l.at(-1).right)) < 1.5]) };
});

test('cases centrées : « À améliorer » de une à huit cases, même taille, et « +1 coup » au singulier', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }]) {
    const { page, fermer } = await ouvrir('', { viewport });
    const largeurs = new Set();
    // Fiche en petits colis (02/01/2027) : cinq par ligne sous 360 px, six au-delà.
    const parLigne = viewport.width < 360 ? 5 : 6;
    for (const combien of [1, 2, 3, 4, 5, 7, 8]) {
      const attendu = combien <= parLigne ? [combien] : [parLigne, combien - parLigne];
      const meilleurs = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, niveaux[i].m + (i < combien ? 1 : 0)]));
      await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), meilleurs);
      await page.goto(`${url}?n=${combien}#tournees`);
      await page.locator('#chapitres button').first().click();
      await page.locator('#liste .ameliorer').click();
      await page.locator('#question-niveaux li').first().waitFor();
      const { largeur, lignes } = await lignesDe(page, '#question-niveaux');
      assert.deepEqual(lignes, attendu.map((n) => [n, true]), `${combien} à ${viewport.width}`);
      largeurs.add(largeur);
      assert.match(await page.locator('#question-niveaux .bas').first().textContent(), /^\+1 coup$/);
      assert.match(await page.locator('#question-niveaux button').first().getAttribute('aria-label'), /, \+1 coup$/);
      assert.equal(await page.locator('#question').evaluate((q) => q.scrollHeight > q.clientHeight + 1), false);
    }
    assert.equal(largeurs.size, 1, `tailles\u00a0: ${[...largeurs]}`);
    await fermer();
  }
});

test('cases centrées : les derniers essais du Sans faute', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 412, height: 891 } });
  for (const combien of [1, 2, 5]) {
    await page.evaluate((k) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, 99])), sans: { tournees: 9 }, essais: { tournees: Array.from({ length: k }, (_, i) => ({ n: 9 - i, t: Date.now() - i * 864e5 })) }, vus: ['tuto'] })), combien);
    await page.goto(`${url}?n=${combien}#sans`);
    await page.locator('#sans-essais li').first().waitFor();
    assert.deepEqual((await lignesDe(page, '#sans-essais ol')).lignes, [[combien, true]]);
  }
  await fermer();
});

// Bandeau du plateau : même dessin et même hauteur partout, rien de coupé même avec une police large, et l'écran ne défile pas.
async function verifierBandeau(page, id, ou) {
  const vu = await page.locator(id).evaluate((f) => {
    const t = f.querySelector('.talon'); const temoin = document.createElement('i'); temoin.style.color = 'var(--bande)'; f.append(temoin);
    const attendu = getComputedStyle(temoin).color; temoin.remove();
    const [cadre, rail] = [f, f.querySelector('.rail')].map((x) => x.getBoundingClientRect());
    const colis = f.querySelector('.curseur'); const c = colis.getBoundingClientRect();
    return {
      auBord: t.getBoundingClientRect().left - cadre.left <= 2.5,
      etiquette: getComputedStyle(t).backgroundColor === attendu, pointilles: getComputedStyle(t).borderRightStyle,
      hauteur: Math.round(cadre.height), dedans: rail.top >= cadre.top && rail.bottom <= cadre.bottom,
      colis: Boolean(colis.querySelector('svg')) && c.left >= rail.left - 0.5 && c.right <= rail.right + 0.5,
      coupe: [f, ...f.querySelectorAll('p, strong, b, li, li span')].filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent),
      petits: [...f.querySelectorAll('b, span')].filter((x) => x.textContent.trim() && parseFloat(getComputedStyle(x).fontSize) < 11).map((x) => x.textContent),
      defile: document.documentElement.scrollHeight > innerHeight,
    };
  });
  const { height } = page.viewportSize();
  const hauteur = height <= 640 ? 104 : height <= 760 ? 132 : 148;
  assert.deepEqual(vu, { auBord: true, etiquette: true, pointilles: 'dashed', hauteur, dedans: true, colis: true, coupe: [], petits: [], defile: false }, ou);
}
const placeColis = (page, liste) => page.locator(liste).evaluate((l) => parseFloat(l.parentElement.style.getPropertyValue('--x')));

test('bandeau : le colis avance d’un coup à l’autre, un tampon perdu est barré, à toutes les tailles', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height } });
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('.piece').first().waitFor();
    await verifierBandeau(page, '#fiche-score', `${width}×${height}`);
    assert.deepEqual(await page.locator('#bordereau li').allTextContents(), ['Express 2 max', 'Standard 4 max', 'Différé 5 et plus']);
    assert.equal(await page.locator('#bordereau .perdu').count(), 0);
    assert.equal(await placeColis(page, '#bordereau'), 0);
    // Des allers-retours : le colis avance à chaque coup, et passe dans la zone suivante au premier de trop.
    let pieces = lireNiveau(niveaux[0].g);
    const aller = coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c)));
    let avant = 0;
    for (let i = 0; i < 3; i++) {
      const c = i % 2 ? { ...aller, delta: -aller.delta } : aller;
      await glisser(page, pieces, c);
      pieces = jouer(pieces, c);
      await page.locator('#coups', { hasText: new RegExp(`^${i + 1}$`) }).waitFor({ timeout: 5000 });
      const x = await placeColis(page, '#bordereau');
      assert.ok(x > avant, `coup ${i + 1} : ${x} après ${avant}`);
      avant = x;
    }
    assert.ok(avant > 100 / 3 && avant < 200 / 3, `troisième coup dans la zone Standard : ${avant}`);
    await page.locator('#bordereau .perdu', { hasText: 'Express' }).waitFor({ timeout: 5000 });
    await verifierBandeau(page, '#fiche-score', `${width}×${height} perdu`);
    await fermer();
  }
});

test('bandeau, minimum masqué : la course au record ne trahit pas le minimum', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 } });
  await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 9 }, masquer: true, vus: ['tuto'] })));
  await page.goto(`${url}?neuf#jeu/1`);
  await page.locator('.piece').first().waitFor();
  await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
  await verifierBandeau(page, '#fiche-score', 'masqué');
  const corps = () => page.locator('#fiche-score .rail').innerText();
  assert.equal((await corps()).trim(), 'Ton record\u00a0: 9');
  // Bien au-delà du minimum : ni texte ni zone barrée ne dit que l'Express est perdu.
  let pieces = lireNiveau(niveaux[0].g);
  const coup = coupsPossibles(pieces).find((c) => !estResolu(jouer(pieces, c)));
  for (let i = 0; i < 5; i++) {
    const c = { piece: coup.piece, delta: i % 2 ? -coup.delta : coup.delta };
    await glisser(page, pieces, c);
    pieces = jouer(pieces, c);
    await page.locator('#coups', { hasText: new RegExp(`^${i + 1}$`) }).waitFor({ timeout: 5000 });
  }
  assert.equal((await corps()).trim(), 'Ton record\u00a0: 9');
  assert.equal(await page.locator('#bordereau .perdu').count(), 0);
  assert.equal(await placeColis(page, '#bordereau'), 40, 'cinq coups sur neuf\u00a0: la moitié du chemin vers le record');
  // Sans record, il n'y a rien à viser : la piste reste vide.
  await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: 9 }, masquer: true, vus: ['tuto'] })));
  await page.goto(`${url}?neuf2#jeu/2`);
  await page.locator('.piece').first().waitFor();
  assert.equal((await corps()).trim(), 'Premier essai');
  await verifierBandeau(page, '#fiche-score', 'masqué, premier essai');
  await fermer();
});

test('bandeau : camion, « Sans faute » et solution ont le même', async () => {
  const { page, fermer } = await ouvrir('#chrono', { viewport: { width: 320, height: 568 } });
  await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
  await page.locator('#depart').click();
  await page.locator('#etapes li').first().waitFor();
  await verifierBandeau(page, '#fiche-course', 'camion');
  assert.deepEqual(await page.locator('#etapes li').allTextContents(), ['ici', '2', '3', '4', '5']);
  assert.equal(await page.locator('#record-course').isVisible(), false, 'série jamais courue');
  // Un chronomètre dessiné, sans le mot ; il reste dit au lecteur d'écran (demande d'Antoni).
  assert.equal(await page.locator('#fiche-course .talon .icone').isVisible(), true);
  assert.equal((await page.locator('#fiche-course .talon .lu').textContent()), 'temps');
  const [dessin, chiffres, etiquette] = await Promise.all(['.icone', 'strong', ''].map((q) => page.locator(`#fiche-course .talon ${q}`).boundingBox()));
  assert.ok(dessin.height >= 36, `chronomètre bien visible : ${dessin.height}`);
  assert.ok(dessin.y + dessin.height <= chiffres.y, 'le chronomètre au-dessus, le temps en dessous');
  assert.ok(etiquette.width >= 84, `étiquette élargie pour le camion : ${etiquette.width}`);
  // Le temps grossit d'un chiffre à dix minutes, puis à cent : jamais collé au bord de l'étiquette (remarque d'Antoni).
  // La vraie montre du jeu, avancée : c'est elle qui choisit la taille des chiffres.
  await page.locator('#decompte').waitFor({ state: 'hidden', timeout: 8000 });
  await page.evaluate(() => { const vraie = performance.now.bind(performance); window.avance = 0; performance.now = () => vraie() + window.avance; });
  for (const [secondes, format] of [[62, /^1:\d\d$/], [612, /^10:\d\d$/], [6012, /^100:\d\d$/]]) {
    await page.evaluate((s) => { window.avance = s * 1000; }, secondes);
    await page.locator('#temps', { hasText: format }).waitFor();
    for (const [width, height] of [[320, 568], [360, 740], [412, 891]]) {
      await page.setViewportSize({ width, height });
      const marge = await page.locator('#temps').evaluate((e) => {
        const texte = document.createRange(); texte.selectNodeContents(e);
        const [a, b] = [texte.getBoundingClientRect(), e.closest('.talon').getBoundingClientRect()];
        return Math.min(a.left - b.left, b.right - a.right);
      });
      assert.ok(marge >= 8, `${width}×${height}, ${secondes} s : ${marge.toFixed(1)} px de marge`);
      await verifierBandeau(page, '#fiche-course', `camion, ${width}×${height}, ${secondes} s`);
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`${url}#sans/tournees`);
  await page.locator('#bordereau li').first().waitFor();
  await verifierBandeau(page, '#fiche-score', 'sans faute');
  assert.match(await page.locator('#fiche-score .rail').innerText(), /express\s+2 max\s+raté\s+une vie\s+colis 1 sur 100/i);
  // Le sol descend jusqu'à la barre « Règles | Abandonner ».
  const [sol, barre] = [await page.locator('#entrepot').boundingBox(), await page.locator('#barre').boundingBox()];
  assert.ok(sol.y + sol.height <= barre.y + 0.5 && sol.y + sol.height >= barre.y - 10, `${sol.y + sol.height} / ${barre.y}`);
  await page.goto(`${url}#jeu/1`);
  await page.locator('#fiche-score').waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#revoir').click();
  await page.locator('#fiche-relecture').waitFor();
  await verifierBandeau(page, '#fiche-relecture', 'solution');
  assert.equal((await page.locator('#fiche-relecture .rail').innerText()).trim(), 'Ton record\u00a0: 2');
  await page.locator('#piece-suivante').click();
  assert.equal(await page.locator('#guide-titre').textContent(), 'Solution');
  assert.match(await page.locator('#guide-texte').textContent(), /^\d cases? vers l[ea] \w+\.$/);
  await fermer();
});

test('talon : les encoches coupent le cadre, l’arrondi reste ouvert sur l’extérieur', async () => {
  for (const [colorScheme, width, height] of [['light', 412, 891], ['dark', 360, 740]]) {
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height }, colorScheme, reducedMotion: 'reduce' });
    await page.locator('.piece').first().waitFor();
    const image = (await page.screenshot()).toString('base64');
    // Lu sur l'image : une règle de style ne dirait pas qu'un trait repasse par-dessus.
    const vu = await page.evaluate(async (b64) => {
      const im = new Image(); im.src = `data:image/png;base64,${b64}`; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0);
      const point = (a, b) => [...x.getImageData(Math.round(a), Math.round(b), 1, 1).data].slice(0, 3).join();
      const e = document.querySelector('#entrepot').getBoundingClientRect(); const y = document.querySelector('#souche').getBoundingClientRect().top;
      const dehors = point(e.left - 3, y);
      return { gauche: [0, 1, 2, 4].map((d) => point(e.left + d, y) === dehors), droite: [1, 2, 3, 5].map((d) => point(e.right - d, y) === dehors), cadre: point(e.left + 1, y + 30) !== dehors };
    }, image);
    assert.deepEqual(vu, { gauche: [true, true, true, true], droite: [true, true, true, true], cadre: true }, `${width}×${height} ${colorScheme}`);
    await fermer();
  }
});

test('entrepôt : talon, cadre rayé et camion ; la fiche prend sa place au talon, jamais au plateau', async () => {
  const mesurer = (page) => page.evaluate(() => {
    const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { haut: b.top, bas: b.bottom, large: b.width, long: b.height }; };
    const vu = (q) => document.querySelector(q).checkVisibility({ checkVisibilityCSS: true });
    return { plateau: r('#plateau'), talon: r('#souche'), sol: r('.sol'), entrepot: r('#entrepot'), camion: vu('.decor svg'), rayures: getComputedStyle(document.querySelector('#plateau')).borderImageSource.startsWith('repeating-linear-gradient'), bords: ['Top', 'Right', 'Bottom', 'Left'].map((c) => parseFloat(getComputedStyle(document.querySelector('#plateau'))[`border${c}Width`])), dedans: document.querySelector('.sol').scrollHeight <= document.querySelector('.sol').clientHeight + 1 };
  });
  for (const [width, height, avecTalon] of [[320, 568, false], [360, 640, false], [360, 740, false], [412, 891, true], [440, 956, true]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, tuto: true, reducedMotion: 'reduce' });
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.evaluate(() => { location.hash = 'jeu/1'; });
    await page.locator('#guide').waitFor();
    const tuto = await mesurer(page);
    await page.getByRole('button', { name: 'Passer le tuto' }).click();
    await page.locator('#guide').waitFor({ state: 'hidden' });
    const jeu = await mesurer(page);
    for (const [quoi, m] of [['tutoriel', tuto], ['partie', jeu]]) {
      assert.ok(m.rayures && m.bords.every((b) => b >= 12), `${ou} ${quoi} : cadre ${m.bords}`);
      assert.ok(m.dedans && m.sol.bas <= m.entrepot.bas && m.plateau.bas <= m.sol.haut + 1, `${ou} ${quoi} : ${JSON.stringify(m)}`);
    }
    assert.equal(jeu.talon.long > 0, avecTalon, `${ou} : talon ${jeu.talon.long}`);
    assert.equal(tuto.camion, false, `${ou} : la fiche remplace le camion`);
    if (height > 640) {
      assert.equal(jeu.camion, true, `${ou} : camion`);
      const traits = await page.locator('.zone-plateau').evaluate((e) => { const s = getComputedStyle(e); return [`${s.borderTopWidth} ${s.borderTopStyle} ${s.borderTopColor}`, `${s.borderBottomWidth} ${s.borderBottomStyle} ${s.borderBottomColor}`]; });
      assert.ok(traits[0].startsWith('3px solid') && traits[1] === traits[0], `${ou} : le même trait ferme le plateau en haut et en bas, ${traits}`);
      if (avecTalon) {
        const fente = jeu.plateau.haut - jeu.talon.bas;
        assert.ok(fente >= 6 && fente <= 14, `${ou} : un filet de sol entre le talon et le plateau, ${fente.toFixed(1)} px`);
        assert.match(await page.locator('#souche').innerText(), /rush parcels/i, `${ou} : le nom du jeu sur le talon`);
      }
      assert.ok(Math.abs(jeu.plateau.large - tuto.plateau.large) < 1, `${ou} : plateau ${tuto.plateau.large} au lieu de ${jeu.plateau.large}`);
      // Sur un très grand écran, le sol suffit à la fiche.
      assert.ok(!avecTalon || tuto.talon.long < jeu.talon.long || (height > 900 && tuto.talon.long === jeu.talon.long), `${ou} : le talon n’a pas cédé`);
    }
    if (height > 800) {
      const milieu = (jeu.plateau.haut + jeu.plateau.bas) / 2;
      const zone = (jeu.entrepot.haut + jeu.entrepot.bas) / 2;
      assert.ok(milieu >= zone, `${ou} : plateau trop haut, ${milieu} pour ${zone}`);
    }
    await fermer();
  }
});

// Accusé de livraison ou de défaite : étiquette à gauche, rien de coupé, en entier au-dessus de la barre, sans défiler.
async function verifierAccuse(page, fiche, ou) {
  await page.waitForFunction(() => document.getAnimations().every((x) => x.playState !== 'running' || x.effect.getComputedTiming().iterations === Infinity));
  const vu = await page.locator(fiche).evaluate((f) => {
    const couleur = (nom) => { const x = document.createElement('i'); x.style.color = `var(${nom})`; f.append(x); const c = getComputedStyle(x).color; x.remove(); return c; };
    const cadre = f.getBoundingClientRect(); const pose = f.querySelector('.pose').getBoundingClientRect();
    const perdu = Boolean(f.closest('.defaite')); const papiers = [...f.querySelectorAll('.papier')].filter((p) => !p.hidden);
    const haut = document.querySelector('#choix-victoire:not([hidden]), #choix-defaite:not([hidden])').getBoundingClientRect().top;
    const dedans = [...f.querySelectorAll('.cachet b, .cachet .rond')].map((x) => x.getBoundingClientRect());
    return {
      colis: getComputedStyle(f).backgroundColor === couleur('--colis'), contour: getComputedStyle(f).borderTopStyle === (perdu ? 'dashed' : 'solid'),
      papier: papiers.every((p) => getComputedStyle(p).backgroundColor === couleur('--bande')),
      coupe: [...f.querySelectorAll('.papier, .papier *')].filter((x) => x.clientWidth && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent),
      petits: [...f.querySelectorAll('.papier :is(strong, b, span)')].filter((x) => x.textContent && parseFloat(getComputedStyle(x).fontSize) < 11).map((x) => x.textContent),
      cachetDehors: dedans.some((r) => r.left < cadre.left || r.right > cadre.right || r.top < pose.top - 2 || r.bottom > pose.bottom + 2),
      cachee: cadre.top < 0 || cadre.bottom > haut + 1, vide: haut - cadre.bottom > 20,
      defile: document.documentElement.scrollHeight > innerHeight,
    };
  });
  assert.deepEqual(vu, { colis: true, contour: true, papier: true, coupe: [], petits: [], cachetDehors: false, cachee: false, vide: false, defile: false }, ou);
}

test('colis géant : la couleur du colis express porté, dans les huit familles, et les lignes tiennent en fin de chapitre', async () => {
  for (const [i, { id }] of CATEGORIES.find((c) => c.cle === 'colis').choix.entries()) {
    const [width, height] = i % 2 ? [320, 568] : [412, 891];
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce', colorScheme: i % 4 < 2 ? 'light' : 'dark' });
    // 99 niveaux au minimum : tous les colis sont ouverts, et le niveau 20 rejoué finit son chapitre.
    const meilleurs = Object.fromEntries(niveaux.map((n, k) => [k + 1, n.m]).filter(([k]) => k !== 1));
    await page.evaluate(([m, colis]) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, colis, rideau: false, vus: ['tuto'] })), [meilleurs, id]);
    await page.goto(`${url}?neuf#jeu/1`);
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 1);
    await page.locator('#victoire.posee').waitFor();
    const [fond] = teintesExpress(id);
    assert.equal(await page.locator('#victoire').evaluate((e) => getComputedStyle(e).getPropertyValue('--colis').trim()), fond, id);
    assert.match(await page.locator('#res-lignes').innerText(), /\+1 indice[\s\S]*indices spéciaux\s+Chapitre terminé/, id);
    assert.equal(await page.locator('#res-lignes li').count(), 2, id);
    await verifierAccuse(page, '#victoire .accuse', `${width}×${height} ${id}`);
    await fermer();
  }
});

test('accusé : les quatre cachets, tous différents, le même sur le plateau, sans rien couper', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891]]) {
    const formes = new Set();
    // Le niveau 1 se livre en deux coups : des allers-retours avant la fin donnent chaque tampon.
    for (const [nom, avance] of [['Express', 0], ['Standard', 2], ['Différé', 4]]) {
      const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height }, reducedMotion: 'reduce' });
      await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
      await page.locator('.piece').first().waitFor();
      let pieces = lireNiveau(niveaux[0].g);
      const coup = coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c)));
      for (let i = 0; i < avance; i++) {
        const c = { piece: coup.piece, delta: i % 2 ? -coup.delta : coup.delta };
        await glisser(page, pieces, c);
        pieces = jouer(pieces, c);
      }
      for (const c of resoudre(pieces)) { await glisser(page, pieces, c); pieces = jouer(pieces, c); }
      await page.locator('#victoire').waitFor({ timeout: 5000 });
      const ou = `${width}×${height} ${nom}`;
      assert.equal(await page.locator('#tampon').textContent(), nom, ou);
      assert.equal(await page.locator('#saute').innerHTML(), await page.locator('#tampon').innerHTML(), ou);
      await verifierAccuse(page, '#victoire .accuse', ou);
      formes.add(await page.locator('#tampon svg').first().innerHTML());
      await fermer();
    }
    assert.equal(formes.size, 3);
  }
});

test('accusé de défaite : carton barré, et le minimum seulement s’il n’est pas masqué', async () => {
  for (const masquer of [false, true]) {
    const { page, fermer } = await ouvrir('', { viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, masquer: m, vus: ['tuto'] })), masquer);
    await page.goto(`${url}?neuf#jeu/1`);
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('.piece').first().waitFor();
    let pieces = lireNiveau(niveaux[0].g);
    const coup = coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c)));
    for (let i = 0; i < 15; i++) {
      const c = { piece: coup.piece, delta: i % 2 ? -coup.delta : coup.delta };
      await glisser(page, pieces, c);
      pieces = jouer(pieces, c);
    }
    await page.locator('#defaite').waitFor({ timeout: 5000 });
    assert.equal(await page.locator('#def-tampon svg.colis-barre').count(), 1);
    assert.deepEqual(await page.locator('#def-lignes li').allInnerTexts(), masquer ? [] : [`Faisable en ${niveaux[0].m} coups`]);
    assert.equal(await page.locator('#def-lignes').isVisible(), !masquer);
    await verifierAccuse(page, '#defaite .accuse', `défaite, masqué ${masquer}`);
    await fermer();
  }
});

test('calendrier : les colis du mois et le bandeau des niveaux, sans trahir le minimum masqué', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891]]) {
    for (const masquer of [false, true]) {
      const { page, fermer } = await ouvrir('', { viewport: { width, height } });
      await page.clock.setFixedTime(new Date('2026-12-29T12:00:00Z'));
      const m = (d) => colisDu(colisJour, `2026-12-${d}`).m;
      const jour = { '2026-12-22': m(22), '2026-12-23': m(23) + 1, '2026-12-24': m(24) + 30, '2026-12-25': m(25) + 2, '2026-12-27': m(27) };
      await page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify({ v: 1, classement: 2, meilleurs: {}, jour, masquer, vus: ['tuto', 'jour'], depuis: '2026-12-22' }));
      await page.goto(`${url}?neuf#calendrier`);
      await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
      await page.locator('#calendrier button').first().waitFor({ timeout: 5000 });
      const ou = `${width}×${height}, masqué ${masquer}`;
      const lire = (n) => page.locator('#calendrier button').nth(n - 1).evaluate((b) => [b.className, b.querySelector('.milieu').textContent, Boolean(b.querySelector('.colis-marque svg')), b.querySelector('.bas')?.textContent ?? '']);
      // Les coups en trop ne se disent plus ici ; minimum masqué, la case porte le score.
      const score = (n) => (masquer ? `${n} c` : '');
      assert.deepEqual(await lire(22), ['express', '22', true, score(m(22))], ou);
      assert.deepEqual(await lire(23), ['standard', '23', true, score(m(23) + 1)], ou);
      assert.deepEqual(await lire(24), ['differe', '24', true, score(m(24) + 30)], ou);
      assert.deepEqual(await lire(26), ['manque', '26', true, ''], ou);
      assert.deepEqual(await lire(29), ['a-livrer', '29', false, ''], ou);
      assert.deepEqual(await lire(30), ['verrou', '30', false, ''], ou);
      assert.match(await page.locator('#calendrier button').nth(22).getAttribute('aria-label'), masquer ? /tampon Standard, \d+ coups$/ : /tampon Standard$/);
      if (masquer) assert.doesNotMatch(await page.locator('#ecran-calendrier').innerHTML(), /\+\d|Minimum \d|\d+ à \d+|et plus/, ou);
      if (height > 660) {
        const fiche = await page.locator('#fiche-jour').innerText();
        assert.match(fiche, masquer ? /29\s+jouer[\s\S]*minimum\s+masqué/i : /minimum \d+\s+express\s+\d+ coups\s+standard/i, ou);
      }
      const defauts = await page.evaluate(() => ({
        coupe: [...document.querySelectorAll('#calendrier button span, #calendrier button, #fiche-jour .corps, #fiche-jour li, #fiche-jour li *')].filter((x) => x.clientWidth && (x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 2)).map((x) => x.textContent),
        petits: [...document.querySelectorAll('#calendrier button')].filter((b) => b.getBoundingClientRect().height < 48).length,
        defile: document.documentElement.scrollHeight > innerHeight,
        dessous: document.querySelector('#calendrier button:last-child').getBoundingClientRect().bottom > (document.querySelector('#barre').getBoundingClientRect().top || innerHeight),
      }));
      assert.deepEqual(defauts, { coupe: [], petits: 0, defile: false, dessous: false }, ou);
      await fermer();
    }
  }
});

// Une barre : chaque bouton coupé en deux, rien de coupé, 48 px au moins, au-dessus du bas de l'écran.
async function verifierBarre(page, liste, ou) {
  const vu = await page.locator(`${liste}:visible`).evaluateAll((l) => {
    const temoin = document.createElement('i'); document.body.append(temoin);
    const couleur = (v) => { temoin.style.color = v; return getComputedStyle(temoin).color; };
    const [bande, accent] = [couleur('var(--bande)'), couleur('var(--accent)')]; temoin.remove();
    return l.map((b) => {
      const [h, n] = [b.querySelector('.h'), b.querySelector('.n')]; const r = b.getBoundingClientRect();
      return {
        nom: `${h.innerText}${n.innerText}`.trim(), pleine: getComputedStyle(n).backgroundColor === bande, haut: getComputedStyle(h).backgroundColor === accent,
        pointilles: getComputedStyle(n).borderTopStyle, opacite: getComputedStyle(b).opacity,
        defaut: r.width < 48 || r.height < 48 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || [b, h, n].some((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1),
      };
    });
  });
  assert.ok(vu.length > 0, `${ou} : barre vide`);
  for (const b of vu) assert.deepEqual([b.pointilles, b.defaut], ['dashed', false], `${ou} ${b.nom}`);
  return vu;
}

test('barres d’onglets : un bon coupé partout, seul l’onglet ouvert est plein', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await reglage(page, { meilleurs: { 81: niveaux[80].m } }); // le cinquième chapitre ouvert, comme le premier
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    for (const [hash, liste, combien] of [['', '#onglets-accueil button', 3], ['tournees', '#chapitres button', 5], ['collection', '#rayons button', 3], ['stats', '#volets button', 6], ['chrono', '#onglets button', 4], ['medailles', '#pages-medailles button', 4]]) {
      await page.evaluate((h) => { location.hash = h; }, hash);
      await page.locator(liste).first().waitFor();
      for (const i of [0, combien - 1]) {
        await page.locator(liste).nth(i).click();
        const vu = await verifierBarre(page, liste, `${width}×${height} ${hash}`);
        assert.deepEqual(vu.map((b) => b.pleine && b.haut), Array.from({ length: combien }, (_, j) => j === i), `${width} ${hash} ${i}`);
        assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${width}×${height} ${hash} défile`);
      }
    }
    await fermer();
  }
});

test('boutons de la partie : habillage complet, jamais grisés, haut pâle quand il n’y a rien à faire', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce' });
    await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, utilises: 3, vus: ['tuto'] })));
    await page.goto(`${url}?neuf#jeu/1`);
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('.piece').first().waitFor();
    const hauts = async (liste, ou) => {
      const vu = await verifierBarre(page, liste, `${width}×${height} ${ou}`);
      for (const b of vu) assert.deepEqual([b.pleine, b.opacite], [true, '1'], `${ou} ${b.nom}`);
      return vu.map((b) => [b.nom, b.haut]);
    };
    const refaire = height < 640 ? 'Refaire' : 'Recommencer';
    assert.deepEqual(await hauts('#actions button', 'début'), [['Annuler', false], ['Indice0', false], [refaire, false], ['Quitter', true]]);
    const pieces = lireNiveau(niveaux[0].g);
    await glisser(page, pieces, coupsPossibles(pieces).find((c) => c.piece !== 0 && !estResolu(jouer(pieces, c))));
    await page.locator('#annuler:enabled').waitFor();
    assert.deepEqual(await hauts('#actions button', 'en cours'), [['Annuler', true], ['Indice0', false], [refaire, true], ['Quitter', true]]);
    await page.locator('#annuler').click();
    await resoudreNiveau(page, 1);
    await page.locator('#suivant').waitFor();
    assert.deepEqual(await hauts('#choix-victoire button', 'livré'), [['Rejouer', true], ['Niveau suivant', true], ['Solution', true], ['Tournée 11 livré', true]]);
    await page.locator('#revoir').click();
    await page.locator('#relecture-suite').waitFor();
    const relecture = await hauts('#relecture button', 'solution');
    assert.deepEqual(relecture.map(([nom]) => nom), ['Précédent', 'Lecture', 'Suivant', height < 640 ? 'Prochain' : 'Niveau suivant']); // animations réduites : la lecture attend un toucher
    await fermer();
  }
});

// Le premier niveau des Tournées qui montre une réf avec l'habillage de départ, et la place de cette caisse et d'une ordinaire.
const { variantes, refDe } = await import('../js/dessins.js');
const chercherRef = () => {
  for (const [n, { g }] of niveaux.entries()) {
    const pieces = lireNiveau(g); const choix = variantes(pieces, g, vide().caisse);
    const trouvees = pieces.map((p, i) => (i && refDe(vide().caisse, p.long, choix[i])) || null);
    const i = trouvees.findIndex(Boolean);
    const ordinaire = trouvees.findIndex((x, k) => k > 0 && !x);
    if (i > 0 && ordinaire > 0) return { n: n + 1, i, ordinaire, ref: trouvees[i] };
  }
  throw new Error('aucune réf');
};
const appuyer = async (page, i, duree = 700, ecart = 0) => {
  const b = await page.locator('#plateau .piece').nth(i).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  if (ecart) await page.mouse.move(b.x + b.width / 2 + ecart, b.y + b.height / 2 + ecart);
  await page.waitForTimeout(duree);
  await page.mouse.up();
};
const enregistre = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));

test('réf : un appui long ouvre sa fiche sans coûter de coup ; une caisse ordinaire, un appui court ou un glissement, rien', async () => {
  const { n, i, ordinaire, ref } = chercherRef();
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }]) {
    const { page, fermer } = await ouvrir('', { viewport });
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), Object.fromEntries(Array.from({ length: n - 1 }, (_, k) => [k + 1, 99])));
    await page.goto(`${url}?neuf#jeu/${n}`);
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    await page.locator('.piece').first().waitFor();
    const fiche = page.locator('#question');
    for (const [k, duree, ecart] of [[ordinaire, 700, 0], [i, 150, 0], [i, 700, 14]]) {
      await appuyer(page, k, duree, ecart);
      assert.equal(await fiche.isVisible(), false, `${k} ${duree} ${ecart}`);
      await page.waitForTimeout(450); // sinon deux touches rapprochées feraient filer la caisse
    }
    assert.equal(await page.locator('#coups').textContent(), '0');
    await appuyer(page, i);
    await fiche.waitFor();
    await fiche.evaluate((q) => Promise.all(q.getAnimations().map((x) => x.finished)));
    assert.match(await fiche.innerText(), /Réf trouvée\s*1 \/ 52[^]*Encore 1 réf dans cet univers/i);
    assert.equal(await page.locator('#question-apercu svg').count(), 1);
    const m = await page.locator('#question .fiche').evaluate((f) => { const b = f.getBoundingClientRect(); return { haut: b.top >= 0, bas: b.bottom <= innerHeight, large: f.scrollWidth <= f.clientWidth + 1, svg: f.querySelector('svg').getBoundingClientRect().width > 0 }; });
    assert.deepEqual(m, { haut: true, bas: true, large: true, svg: true });
    await page.locator('#question-oui').click();
    assert.equal(await page.locator('#coups').textContent(), '0', 'aucun coup');
    assert.deepEqual((await enregistre(page)).refs, [ref.id]);
    // Au clavier, Entrée fait la même chose ; la réf n'est comptée qu'une fois.
    await page.locator('#plateau .piece').nth(i).focus();
    await page.keyboard.press('Enter');
    await fiche.waitFor();
    assert.match(await fiche.innerText(), /Réf déjà trouvée\s*1 \/ 52/i);
    await page.locator('#question-non').click(); // « Mes réfs » : la page de son univers, dévoilé
    await page.locator('#ecran-medailles').waitFor();
    assert.equal(await page.locator('#tete-medailles h2').textContent(), 'Réfs');
    assert.equal(await page.locator('#liste-medailles li:not(.cachee)').count(), 1);
    await fermer();
  }
});

test('fiches qui se suivent : la fermeture de la première ne répond pas à la seconde', async () => {
  const { n, i } = chercherRef();
  const { page, fermer } = await ouvrir('');
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), Object.fromEntries(Array.from({ length: n - 1 }, (_, k) => [k + 1, 99])));
  await page.goto(`${url}?neuf#jeu/${n}`);
  await page.locator('.piece').first().waitFor();
  await appuyer(page, i);
  await page.locator('#question', { hasText: 'Réf trouvée' }).waitFor();
  // Le navigateur n'annonce la fermeture qu'à l'image suivante : la seconde fiche s'ouvre avant.
  await page.evaluate((k) => {
    document.querySelector('#question-oui').click();
    document.querySelectorAll('#plateau .piece')[k].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  }, i);
  await page.locator('#question', { hasText: 'Réf déjà trouvée' }).waitFor();
  await page.waitForTimeout(200);
  await page.locator('#question-non').click();
  await page.locator('#ecran-medailles').waitFor({ timeout: 5000 });
  await fermer();
});

test('réf trouvée au camion ou en Sans faute : la fiche attend la fin', async () => {
  const { page, fermer } = await ouvrir('', { medailles: true, viewport: { width: 412, height: 891 } });
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto', 'pal', 'fra', 'dou', 'jour', 'chrono'] })), Object.fromEntries(Array.from({ length: 40 }, (_, k) => [k + 1, 99])));
  await page.goto(`${url}?neuf#sans`);
  await page.locator('#question', { hasText: 'médailles' }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await page.locator('#question').waitFor({ state: 'hidden' });
  await page.locator('#depart-sans', { hasText: 'Départ' }).click();
  await page.locator('#plateau .piece').first().waitFor();
  // Le plateau affiché dépend du parcours : essayer chaque caisse jusqu'à en trouver une.
  const caisses = await page.locator('#plateau .piece').count();
  for (let k = 1; k < caisses; k++) await appuyer(page, k, 650);
  assert.equal(await page.locator('#question').isVisible(), false, 'le parcours ne s’arrête pas');
  assert.equal(await page.locator('#coups').textContent(), '0');
  const { refs } = await enregistre(page);
  assert.ok(refs.length > 0, 'ce plateau porte au moins une réf');
  await page.evaluate(() => { location.hash = ''; });
  for (const _ of refs) {
    await page.locator('#question', { hasText: 'Réf trouvée' }).waitFor({ timeout: 5000 });
    await page.locator('#question-oui').click();
  }
  await fermer();
});

test('médailles cachées : trois appuis, une question, puis dévoilée sans être gagnée ; toutes visibles en mode test', async () => {
  const { page, fermer } = await ouvrir('#medailles');
  const refs = async () => { await page.locator('#liste-medailles li').first().waitFor(); await page.locator('#depots-medailles button').nth(3).click(); };
  await refs();
  const cachees = page.locator('#liste-medailles li.cachee');
  assert.equal(await cachees.count(), 9);
  const premiere = Object.values(UNIVERS)[0][1];
  assert.ok(!(await page.locator('#liste-medailles').innerText()).includes(premiere));
  const trois = async () => { for (let k = 0; k < 3; k++) { assert.equal(await page.locator('#question').isVisible(), false); await cachees.first().locator('button').click(); } await page.locator('#question', { hasText: 'Révéler cette médaille' }).waitFor(); };
  await trois();
  await page.locator('#question-non').click();
  assert.equal(await cachees.count(), 9, 'surprise gardée');
  await trois();
  await page.locator('#question-oui').click();
  await page.locator('#liste-medailles li', { hasText: premiere }).waitFor();
  assert.equal(await page.locator('#liste-medailles li.gagnee').count(), 0);
  assert.equal(await cachees.count(), 8);
  await page.reload();
  await refs();
  await page.locator('#liste-medailles li', { hasText: premiere }).waitFor();
  await page.goto(`${url}?neuf#reglages`);
  await deplier(page, 'À propos');
  for (let k = 0; k < 7; k++) await page.locator('#version').click();
  await page.evaluate(() => { location.hash = 'medailles'; });
  await refs();
  assert.equal(await cachees.count(), 0);
  await fermer();
});

// Cartes de premier niveau d'un écran : ce qui a un cadre et n'est pas déjà dans une carte.
const ecartsDe = (page) => page.evaluate(() => {
  const vue = (e) => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 12; };
  const trait = (c) => parseFloat(c.borderTopWidth) > 0 && parseFloat(c.borderLeftWidth) > 0;
  // Le cadre de l'entrepôt est posé par-dessus (les encoches le coupent) : il compte comme une bordure s'il fait tout le tour.
  const pose = (c) => c.content !== 'none' && c.position === 'absolute' && [c.top, c.right, c.bottom, c.left].every((v) => v === '0px') && trait(c);
  const cadre = (e) => trait(getComputedStyle(e)) || pose(getComputedStyle(e, '::after'));
  const cartes = [];
  (function marcher(n) { for (const e of n.children) if (vue(e)) (cadre(e) ? cartes.push(e) : marcher(e)); })([...document.querySelectorAll('main > section')].find((s) => !s.hidden));
  const r = cartes.map((e) => ({ nom: e.id || String(e.className), carte: e.matches('.fiche, .modes button, #liste-medailles, .coupon, .billet, .chiffres:not(.billet) div, .bande-chapitre, .bande-jour'), ...e.getBoundingClientRect().toJSON() }));
  const dixieme = (v) => Math.round(v * 10) / 10;
  const barre = document.querySelector('#barre');
  const sansBarre = !barre.getClientRects().length; // cachée par l'attribut ou par la feuille de style
  const dessous = r.filter((a) => a.carte).flatMap((a) => {
    const b = r.filter((o) => o !== a && o.carte && o.top >= a.bottom - 1 && o.left < a.right - 2 && a.left < o.right - 2).sort((x, y) => x.top - y.top)[0];
    return b ? [[`${a.nom} > ${b.nom}`, dixieme(b.top - a.bottom)]] : [];
  });
  return {
    ecran: innerHeight, dessous, titre: dixieme(Math.min(...[...document.querySelectorAll('main > section:not([hidden]) > *')].filter(vue).map((x) => x.getBoundingClientRect().top)) - document.querySelector('header').getBoundingClientRect().bottom),
    barre: sansBarre ? null : dixieme(barre.getBoundingClientRect().top - Math.max(...r.map((x) => x.bottom))),
    cote: dixieme(Math.min(...r.map((x) => x.left))), boutons: sansBarre ? null : dixieme(Math.min(...[...barre.querySelectorAll('button')].filter(vue).map((b) => b.getBoundingClientRect().left))),
  };
});

test('espacements : le même écart entre les cartes, sous le titre et au-dessus de la barre, sur tous les écrans', async () => {
  const passe = { v: 1, classement: 2, meilleurs: Object.fromEntries(Array.from({ length: 37 }, (_, i) => [i + 1, niveaux[i].m])), vus: CONSIGNES };
  const clic = (s, n = 0) => (page) => page.locator(s).nth(n).click();
  const ecrans = [['', clic('[data-vue="defis"]')], ['', clic('[data-vue="suivi"]')], ['tournees'], ['palettes'], ['chrono'], ['sans'], ['calendrier'], ['collection'],
    ...[0, 1, 2, 3, 4, 5].map((n) => ['stats', clic('#volets button', n)]), ['medailles'], ['reglages'], ['jeu/2']];
  const faux = [];
  await Promise.all([[320, 568], [360, 740], [412, 891], [1280, 800]].map(async ([width, height]) => {
    const attendu = height <= 640 ? 4 : 8;
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce' });
    // L'invitation à installer s'ouvrirait sur l'accueil et le couvrirait.
    await page.evaluate((p) => { localStorage.setItem('rush-parcels', JSON.stringify(p)); localStorage.setItem('rush-parcels-installer', '9|9999999999999'); }, passe);
    for (const [i, [hash, faire]] of ecrans.entries()) {
      await page.goto(`${url}?${i}#${hash}`); // une vraie ouverture à chaque fois, pas un simple changement d'écran
      await page.locator('main > section:not([hidden])').waitFor();
      if (faire) await faire(page);
      const e = await ecartsDe(page);
      const ou = `${hash || 'accueil'} à ${width}×${height}`;
      for (const [entre, ecart] of e.dessous) if (hash !== 'jeu/2' && Math.abs(ecart - attendu) > 0.2) faux.push(`${ou}\u00a0: ${entre} ${ecart}`);
      if (hash && e.titre !== attendu) faux.push(`${ou}\u00a0: sous le titre ${e.titre}`);
      if (e.barre !== null && e.barre < attendu - 0.2) faux.push(`${ou}\u00a0: au-dessus de la barre ${e.barre}`);
      if (e.boutons !== null && e.boutons !== e.cote) faux.push(`${ou}\u00a0: barre à ${e.boutons} px, cartes à ${e.cote}`);
    }
    await fermer();
  }));
  assert.deepEqual(faux, []);
});

test('collection : le cadenas et le seuil tiennent en entier dans la page', async () => {
  for (const width of [320, 360, 412]) {
    const { page, fermer } = await ouvrir('#collection', { viewport: { width, height: 740 } });
    const cadenas = await page.locator('.cadenas').evaluateAll((l) => { const bord = document.querySelector('main').getBoundingClientRect().right; return l.filter((c) => c.getBoundingClientRect().right > bord + 0.5).length; });
    assert.equal(cadenas, 0, `${width} px : cadenas coupés`);
    const lignes = await page.locator('.seuil').evaluateAll((l) => l.map((s) => { const texte = document.createRange(); texte.selectNodeContents(s.lastChild); return texte.getClientRects().length; })); // le bandeau a une hauteur fixe : on compte les lignes du texte
    assert.ok(lignes.every((n) => n === 1), `${width} px : ${lignes}`);
    await fermer();
  }
});

// Réglages, Statistiques et Collection portent le même habillage que l'accueil et les chapitres (demande d'Antoni).
test('habillage : étiquettes claires, bons coupés et cases des chapitres dans les trois écrans', async () => {
  await Promise.all([[320, 568], [360, 740], [412, 891], [1280, 800]].map(async ([width, height]) => {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    const ou = `${width}×${height}`;
    const meilleurs = Object.fromEntries(niveaux.slice(0, 40).map((n, i) => [i + 1, n.m]));
    await page.evaluate((d) => localStorage.setItem('rush-parcels', JSON.stringify(d)), { v: 1, classement: 2, meilleurs, vus: CONSIGNES });
    // Une police plus large que celle d'ici, comme sur la CI : les textes doivent encore tenir.
    const ouvrirEcran = async (i, hash) => { await page.goto(`${url}?${i}#${hash}`); await page.addStyleTag({ content: '* { font-family: "DejaVu Sans", sans-serif !important; }' }); };
    const claire = (sel) => page.locator(sel).evaluateAll((l) => {
      const ref = document.createElement('i'); ref.style.background = 'var(--bande)'; document.body.append(ref);
      const bande = getComputedStyle(ref).backgroundColor; ref.remove();
      return l.filter((e) => e.checkVisibility()).map((e) => getComputedStyle(e).backgroundColor === bande);
    });
    // Les réglages sont le seul écran qui a le droit de défiler.
    const tient = async (nom, defile = false) => assert.ok(await page.evaluate((d) => (d || document.documentElement.scrollHeight <= innerHeight) && document.documentElement.scrollWidth <= innerWidth, defile), `${ou} ${nom} : déborde`);

    await ouvrirEcran(1, 'reglages');
    await page.locator('#ecran-reglages summary').first().waitFor();
    assert.deepEqual(await claire('#ecran-reglages summary > .icone'), Array(8).fill(true), `${ou} : icône de section`);
    for (const titre of ['Affichage', 'Jeu', 'Confort', 'Animations', 'Ma progression', 'À propos']) {
      await deplier(page, titre);
      assert.deepEqual(await claire('#ecran-reglages details[open] > summary'), [true], `${ou} : ${titre}`);
      await tient(titre, true);
    }

    await ouvrirEcran(2, 'stats');
    for (const [i, nom, cases] of [[0, 'Résumé', 6], [1, 'Par mode', 0], [2, 'Activité', 9], [3, 'Records', 4]]) {
      const onglet = page.locator('#volets button').nth(i);
      await page.locator('#volets button').nth((i + 1) % 4).click(); // toucher l'onglet déjà ouvert montrerait sa seconde moitié
      const claires = [];
      // Une page trop longue se coupe en deux : les deux moitiés sont contrôlées, et ensemble elles ne perdent aucune case.
      do {
        await onglet.click();
        const vue = `${ou} ${nom} ${await onglet.getAttribute('data-moitie') ?? ''}`;
        if (!(await onglet.getAttribute('data-moitie'))?.startsWith('2')) assert.deepEqual(await claire('#ecran-stats .tete-fiche > .etiquette'), [true], vue);
        claires.push(...await claire('#ecran-stats .scores dd'));
        assert.deepEqual(await coupes(page, '#ecran-stats .fiche, #ecran-stats .etiquette, #ecran-stats .scores div, #ecran-stats .scores dt, #ecran-stats .mode-stat span'), [], vue);
        await tient(vue);
      } while ((await onglet.getAttribute('data-moitie'))?.startsWith('1'));
      assert.deepEqual(claires, Array(cases).fill(true), `${ou} : cases de ${nom}`);
    }

    await ouvrirEcran(3, 'collection');
    await page.locator('#liste-collection button').first().waitFor();
    assert.deepEqual(await claire('#essai > .etiquette'), [true], ou);
    for (const i of [0, 1, 2]) {
      await page.locator('#rayons button').nth(i).click();
      // L'état en haut, l'image, puis le nom : l'ordre d'une case de chapitre.
      const ordre = await page.locator('#liste-collection button').evaluateAll((l) => l.every((b) => { const [e, h, n] = ['small', '.habit', 'b'].map((s) => b.querySelector(s).getBoundingClientRect()); return e.bottom <= h.top + 0.5 && h.bottom <= n.top + 0.5; }));
      assert.ok(ordre, `${ou} rayon ${i}`);
      assert.deepEqual(await coupes(page, '#essai .etiquette, #assortir, #liste-collection small, #liste-collection button > b'), [], `${ou} rayon ${i}`);
      await tient(`rayon ${i}`);
    }
    await fermer();
  }));
});

// Un joueur à « n » Express, dont les articles sont annoncés jusqu'à « dits » (null : jamais, il vient d'avant les fiches).
async function ouvrirHabits(n, dits, options = {}, chemin = '') {
  const o = await ouvrir('', { habits: true, ...options });
  // Démarrage fini : sinon le jeu note « 0 Express annoncé » juste après notre effacement.
  await o.page.locator('#apercu svg').first().waitFor();
  const meilleurs = Object.fromEntries(niveaux.slice(0, n).map((x, i) => [i + 1, x.m]));
  await o.page.evaluate(([m, d, vus]) => {
    localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus }));
    if (d === null) localStorage.removeItem('rush-parcels-habits'); else localStorage.setItem('rush-parcels-habits', d);
  }, [meilleurs, dits === null ? null : String(dits), CONSIGNES]);
  await o.page.goto(`${url}?habits${chemin}`);
  return o;
}
const tenueGardee = (page) => page.evaluate(() => { const { caisse, colis, ambiance } = JSON.parse(localStorage.getItem('rush-parcels')); return [caisse, colis, ambiance]; });

test('déblocage : la fiche sort après la livraison, « Équiper » porte caisses et colis, une seule fois', async () => {
  const { page, fermer } = await ouvrirHabits(4, 4, {}, '#jeu/5');
  await page.locator('.piece').first().waitFor();
  let etat = lireNiveau(niveaux[4].g);
  for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
  await page.locator('#question').waitFor({ timeout: 6000 });
  assert.equal(await page.locator('#victoire').isVisible(), true);
  assert.match(await page.locator('#question').innerText(), /Collection ouverte[\s\S]*5 Express[\s\S]*Courrier et Enveloppe/i);
  assert.ok(await page.locator('#question-apercu svg').count() > 3, 'l’aperçu montre un plateau');
  assert.deepEqual(await page.locator('#question .reponses button:visible').allTextContents(), ['Collection', 'Équiper', 'Continuer']);
  for (const b of await page.locator('#question .reponses button:visible').all()) assert.ok((await b.boundingBox()).height >= 48);
  await page.locator('#question-milieu').click();
  // La réponse n'arrive qu'à la fermeture de la fiche, à l'image suivante.
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels')).caisse === 'postal');
  assert.deepEqual(await tenueGardee(page), ['postal', 'recommande', 'entrepot']);
  await page.goto(url);
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#question').isVisible(), false, 'une seule fois');
  await fermer();
});

test('déblocage : « Continuer » ferme la fiche sans rien porter', async () => {
  const { page, fermer } = await ouvrirHabits(10, 4);
  await page.locator('#question').waitFor();
  const avant = await tenueGardee(page);
  await page.getByRole('button', { name: 'Continuer', exact: true }).click();
  await page.locator('#question').waitFor({ state: 'hidden' });
  await page.waitForTimeout(200);
  assert.deepEqual(await tenueGardee(page), avant);
  await fermer();
});

// « Enchaîner seul » : la fiche de victoire suspend la suite, sa fermeture la reprend.
test('enchaîner seul : après une fiche de victoire, « Continuer » passe tout de suite, à côté relance les trois secondes', async () => {
  for (const geste of ['continuer', 'à côté']) {
    const { page, fermer } = await ouvrir('#jeu/1', { medailles: true });
    await reglage(page, { enchainer: true });
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 1);
    await page.locator('#question[open]').waitFor({ timeout: 6000 });
    const depuis = Date.now();
    if (geste === 'continuer') {
      await page.locator('#question-oui', { hasText: 'Continuer' }).click();
      await page.waitForFunction(() => location.hash === '#jeu/2', null, { timeout: 1500 });
    } else {
      await page.mouse.click(5, 5);
      await page.locator('#suivant.attend').waitFor({ timeout: 1000 });
      await page.waitForFunction(() => location.hash === '#jeu/2', null, { timeout: 5000 });
      assert.ok(Date.now() - depuis >= 2500, 'trois secondes pour revoir le résultat');
    }
    await fermer();
  }
});

test('enchaîner seul : « Équiper » relance aussi les trois secondes', async () => {
  const { page, fermer } = await ouvrirHabits(4, 4, {}, '#jeu/5');
  await page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ ...JSON.parse(localStorage.getItem('rush-parcels')), enchainer: true })));
  await page.reload();
  await page.locator('.piece').first().waitFor();
  let etat = lireNiveau(niveaux[4].g);
  for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
  await page.locator('#question[open]').waitFor({ timeout: 6000 });
  await page.locator('#question .reponses button', { hasText: 'Équiper' }).click();
  await page.waitForFunction(() => location.hash.endsWith('jeu/6'), null, { timeout: 5000 });
  await fermer();
});

// Une seule annonce par livraison : la suivante n'arrive qu'avec un colis de plus.
async function livraisonDePlus(page) {
  await page.waitForFunction(() => !document.querySelector('#question').open);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#question[open]').count(), 0, 'deux annonces pour une livraison');
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('rush-parcels')); p.compteurs = { ...p.compteurs, livraisons: (p.compteurs?.livraisons ?? 0) + 1 }; localStorage.setItem('rush-parcels', JSON.stringify(p)); });
  await page.reload();
}

test('déblocage : « Voir la collection » ouvre le bon rayon sans rien porter, à côté ferme, deux paliers font deux fiches', async () => {
  const { page, fermer } = await ouvrirHabits(10, 0);
  await page.locator('#question').waitFor();
  assert.match(await page.locator('#question-titre').textContent(), /Courrier et Enveloppe/);
  await page.mouse.click(180, 5); // à côté : rien ne change, le palier suivant attend la livraison suivante
  await livraisonDePlus(page);
  await page.waitForFunction(() => document.querySelector('#question-titre').textContent === 'Bureau de tri');
  assert.equal(await page.locator('#question-apercu').getAttribute('data-ambiance'), 'tri');
  assert.match(await page.locator('#question').innerText(), /nouveau thème[\s\S]*10 Express/i);
  // L'aperçu porte les couleurs du nouveau thème, pas celles du thème porté derrière.
  const teinte = (sel) => page.locator(sel).evaluate((e) => { const c = getComputedStyle(e); return c.backgroundColor + c.borderColor; });
  assert.notEqual(await teinte('#question-apercu'), await teinte('#apercu'));
  await page.locator('#question-non').click();
  await page.locator('#liste-collection button').first().waitFor();
  assert.match(page.url(), /#collection$/);
  assert.match(await page.locator('#rayons [aria-selected=true], #rayons [aria-pressed=true], #rayons [aria-current]').first().textContent(), /Thèmes/);
  assert.deepEqual(await tenueGardee(page), ['carton', 'orange', 'entrepot']);
  await fermer();
});

test('déblocage : rien n’est annoncé pour ce qui était ouvert avant la mise à jour, ni après un import', async () => {
  const { page, fermer } = await ouvrirHabits(60, null);
  await page.locator('#apercu svg').first().waitFor();
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#question').isVisible(), false, await page.locator('#question-titre').textContent());
  assert.equal(await page.evaluate(() => localStorage.getItem('rush-parcels-habits')), '60');
  const sauvegarde = JSON.stringify({ v: 1, classement: 2, meilleurs: Object.fromEntries(niveaux.slice(0, 80).map((x, i) => [i + 1, x.m])), vus: CONSIGNES });
  await page.locator('#fichier').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(sauvegarde) });
  await page.waitForFunction(() => localStorage.getItem('rush-parcels-habits') === '80');
  await page.goto(`${url}#stats`);
  await page.goto(url);
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#question').isVisible(), false, await page.locator('#question-titre').textContent());
  await fermer();
});

test('déblocage : la fiche tient à toutes les tailles, avec une police large', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrirHabits(10, 0, { viewport: { width, height } });
    await page.locator('#question').waitFor();
    await page.addStyleTag({ content: '* { font-family: "DejaVu Sans" !important; }' });
    for (const titre of ['Courrier et Enveloppe', 'Bureau de tri']) {
      await page.waitForFunction((x) => document.querySelector('#question-titre').textContent === x, titre);
      const r = await page.evaluate(async () => { await Promise.all(document.querySelector('#question').getAnimations({ subtree: true }).map((a) => a.finished)); const d = document.querySelector('#question .fiche'); const b = d.getBoundingClientRect(); return { haut: b.top, bas: b.bottom, defile: d.scrollHeight - d.clientHeight, boutons: [...d.querySelectorAll('.reponses button')].map((x) => [x.offsetHeight, x.scrollWidth - x.clientWidth]) }; });
      const ou = `${width}×${height} ${titre} ${JSON.stringify(r)}`;
      assert.ok(r.haut >= 0 && r.bas <= height + 1 && r.defile <= 1, ou);
      for (const [h, trop] of r.boutons) assert.ok(h >= 48 && trop <= 0, ou);
      // Les caisses restent dans l'aperçu, à leur place, sans se recouvrir.
      const mal = await page.locator('#question-apercu').evaluate((e) => { const c = e.getBoundingClientRect(); const l = [...e.querySelectorAll('span')].map((s) => s.getBoundingClientRect()); return l.filter((r, i) => r.left < c.left || r.right > c.right || r.top < c.top || r.bottom > c.bottom || l.some((q, j) => j > i && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1)).length; });
      assert.equal(mal, 0, `${ou} : caisses hors de l’aperçu ou superposées`);
      await page.locator('#question-oui').click();
      if (titre === 'Courrier et Enveloppe') { // le palier suivant attend la livraison suivante
        await page.locator('#question').waitFor({ state: 'hidden' });
        await livraisonDePlus(page);
        await page.addStyleTag({ content: '* { font-family: "DejaVu Sans" !important; }' });
      }
    }
    await fermer();
  }
});

// Un joueur d'avant le reclassement, qui ouvre la nouvelle version.
// Une sauvegarde d'avant la grande mise à jour, telle que la version en ligne l'écrivait.
const DAVANT = () => ({ v: 1, classement: 1, meilleurs: scoresDe(niveaux, 45), palettes: { 1: 9 }, jour: { '2026-12-27': 5 }, series: { 'tournees-1': 9000 }, utilises: 4, theme: 'sombre', son: false, vus: ['tuto', 'jour', 'pal'], depuis: '2026-12-20' });
async function ouvrirAvant(p = DAVANT(), options = {}) {
  const o = await ouvrir('', { medailles: true, habits: true, paliers: true, tuto: true, ...options });
  await o.page.locator('#apercu svg').first().waitFor();
  await o.page.evaluate((s) => { localStorage.clear(); if (s) localStorage.setItem('rush-parcels', s); }, p && JSON.stringify(p));
  await o.page.goto(url); await o.page.reload();
  await o.page.locator('#apercu svg').first().waitFor();
  return o;
}

test('grande mise à jour : tout repart de zéro sauf les réglages, puis « Quoi de neuf », la médaille et les indices, une seule fois', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }, { width: 440, height: 956 }]) {
    const { page, fermer } = await ouvrirAvant(DAVANT(), { viewport });
    const ou = `${viewport.width}×${viewport.height}`;
    const fiche = page.locator('#question[open]');
    const titre = (x) => page.waitForFunction((v) => document.querySelector('#question').open && document.querySelector('#question-titre').textContent === v, x, { timeout: 5000 });
    const entiere = async () => assert.ok(await fiche.locator('.fiche').evaluate((f) => f.scrollHeight <= f.clientHeight && f.getBoundingClientRect().top >= 0), `${ou} : fiche coupée`);
    // Ce qui arrive, ce qui disparaît, ce qui est offert.
    await titre('Quoi de neuf');
    // Feuilletée : chaque page tient en entier, « Retour » revient, et tout y est.
    let vu = '';
    for (let n = 1; n <= 3; n++) {
      await page.waitForFunction((x) => document.querySelector('#question').open && document.querySelector('#question-note').textContent === x, `${n} / 3`);
      await entiere();
      vu += await fiche.innerText();
      if (n === 2) {
        await page.locator('#question-non').click();
        await page.waitForFunction(() => document.querySelector('#question-note').textContent === '1 / 3');
        await page.locator('#question-oui').click();
        await page.waitForFunction(() => document.querySelector('#question-note').textContent === '2 / 3');
      }
      await page.locator('#question-oui').click();
    }
    for (const mot of [/Dépôt 2/, /reclassés/, /paliers/, /Chapitres/, /Primes/, /136 médailles/, /Indices spéciaux/, /Statistiques/, /Mode gaucher/, /Quitter et Pause/, /Annonces discrètes/]) assert.match(vu, mot, ou);
    await titre('Tout le monde repart de zéro');
    await entiere();
    assert.equal(await page.locator('#question-non').isVisible(), false, 'un seul bouton');
    // Fermer l'appli sans répondre : elle revient, les scores non.
    await page.reload();
    await titre('Quoi de neuf');
    for (let n = 1; n <= 3; n++) {
      await page.waitForFunction((x) => document.querySelector('#question').open && document.querySelector('#question-note').textContent === x, `${n} / 3`);
      await page.locator('#question-oui').click();
    }
    await titre('Tout le monde repart de zéro');
    const p = await sauvee(page);
    assert.deepEqual([p.classement, p.meilleurs, p.palettes, p.jour, p.series, p.utilises, p.theme, p.son, p.speciaux, p.acquises], [2, {}, {}, {}, {}, 0, 'sombre', false, 20, ['nouveau-depart']]);
    await page.locator('#question-oui').click();
    await titre('Nouveau départ');
    await entiere();
    assert.match(await fiche.innerText(), /20/);
    await page.locator('#question-oui').click();
    await page.waitForFunction(() => location.hash === '#jeu/1');
    await page.locator('#guide-bouton, .guide').first().waitFor({ state: 'attached' });
    await page.goto(url); await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    await page.waitForTimeout(400);
    assert.equal(await fiche.count(), 0, `${ou} : une seule fois`);
    assert.deepEqual([await page.locator('#speciaux-reprise').textContent(), await page.locator('#indices-reprise').textContent()], ['20', 'fermés']);
    await fermer();
  }
});

test('grande mise à jour : rien pour un nouveau joueur ; « Quoi de neuf » se rouvre dans À propos', async () => {
  for (const p of [null, { v: 1, classement: 1, meilleurs: {}, vus: [], theme: 'clair' }]) {
    const { page, fermer } = await ouvrirAvant(p);
    await page.waitForTimeout(400);
    assert.equal(await page.locator('#question[open]').count(), 0);
    const s = await sauvee(page);
    assert.deepEqual([s?.speciaux ?? 0, s?.acquises ?? []], [0, []]);
    await page.goto(`${url}#reglages`);
    await deplier(page, 'À propos');
    await page.locator('#voir-neuf').click();
    assert.match(await page.locator('#question[open]').innerText(), /Quoi de neuf/i);
    await fermer();
  }
});

test('import : une sauvegarde d’avant la grande mise à jour est refusée, la progression ne bouge pas', async () => {
  const { page, fermer } = await ouvrir('');
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: m }, vus: ['tuto'] })), niveaux[0].m);
  await page.goto(`${url}#reglages`); await page.reload();
  await deplier(page, 'Ma progression');
  for (const p of [DAVANT(), { v: 1, meilleurs: { 1: 2, 2: 3 } }]) {
    await page.locator('#fichier').setInputFiles({ name: 'avant.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(p)) });
    await page.locator('#question[open]', { hasText: 'Sauvegarde trop ancienne' }).waitFor({ timeout: 5000 });
    assert.deepEqual(Object.keys((await sauvee(page)).meilleurs), ['1']);
    await page.locator('#question-oui').click();
    await page.locator('#question[open]').waitFor({ state: 'detached', timeout: 5000 });
  }
  await fermer();
});

test('« Tout effacer » : indices spéciaux partis, réglages et médaille « Nouveau départ » gardés', async () => {
  const { page, fermer } = await ouvrir('');
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: m }, vus: ['tuto'], speciaux: 20, acquises: ['nouveau-depart'], theme: 'sombre' })), niveaux[0].m);
  await page.goto(`${url}#reglages`); await page.reload();
  await deplier(page, 'Ma progression');
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await page.locator('#question-oui').click();
  await page.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem('rush-parcels')).meilleurs).length);
  const p = await sauvee(page);
  assert.deepEqual([p.speciaux, p.acquises, p.theme], [0, ['nouveau-depart'], 'sombre']);
  await fermer();
});

test('premier rideau : il explique les indices spéciaux et attend « Compris », les suivants non', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }]) {
    const { page, fermer } = await ouvrir('', { viewport });
    // Même coupé dans les réglages, celui-là se montre : sinon personne n'apprend à quoi ils servent.
    await page.evaluate((s) => localStorage.setItem('rush-parcels', JSON.stringify({ ...JSON.parse(s), vus: ['tuto'], rideau: false })), presqueFinie());
    await page.goto(`${url}#jeu/20`); await page.reload();
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 20);
    await page.locator('#suivant').click({ timeout: 10000 });
    const rideau = page.locator('#rideau');
    await rideau.waitFor({ timeout: 3000 });
    await page.waitForTimeout(4600);
    assert.match(await rideau.innerText(), /5 indices spéciaux[\s\S]*Express[\s\S]*Compris/i);
    assert.deepEqual(await coupes(page, '#rideau .fiche, #rideau-explication, #rideau-compris'), []);
    await rideau.click();
    await rideau.waitFor({ state: 'hidden', timeout: 3000 });
    await page.waitForURL(/#jeu\/21$/);
    assert.ok((await sauvee(page)).vus.includes('tuto-speciaux'));
    await fermer();
  }
});

test('indices spéciaux fermés : cadenas, « Tu verras plus tard », et rien en partie ; ouverts, la case lance le niveau', async () => {
  const { page, fermer } = await ouvrir('');
  await page.locator('#reserve-speciaux').click();
  assert.match(await page.locator('#question[open]').innerText(), /Tu verras plus tard/i);
  await page.locator('#question-oui').click();
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  await page.locator('#indice').click();
  assert.doesNotMatch(await page.locator('#question[open]').innerText(), /spécia/i);
  await page.locator('#question-non').click();
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto', 'tuto-speciaux'] })), scoresDe(niveaux, 20));
  await page.goto(url); await page.reload();
  await page.locator('#speciaux-reprise', { hasText: '5' }).waitFor();
  // La case n'est plus un bouton : comme le reste de la fiche, elle est couverte par « Livrer ».
  const c = await page.locator('#reserve-speciaux').boundingBox();
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
  await page.waitForURL(/#jeu\/21$/);
  await fermer();
});

test('« Nouveau » : cadenas ouvert jusqu’à la première visite, partout, puis l’affichage normal', async () => {
  const { page, fermer } = await ouvrir('', { paliers: true });
  await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, meilleurs: scoresDe(niveaux, 60), vus: CONSIGNES.filter((c) => !c.startsWith('visite-')) }));
  await page.reload();
  await page.locator('#apercu svg').first().waitFor();
  assert.equal(await page.locator('#mode-tournees .nouveau').count(), 0);
  for (const [vue, bouton, hash] of [['jouer', 'mode-palettes', 'palettes'], ['jouer', 'mode-fragiles', 'fragiles'], ['jouer', 'mode-doubles', 'doubles'], ['defis', 'mode-chrono', 'chrono'], ['defis', 'mode-sans', 'sans'], ['suivi', 'mode-collection', 'collection']]) {
    await page.locator(`[data-vue=${vue}]`).click();
    await page.locator(`#${bouton} .nouveau`).waitFor({ timeout: 5000 });
    assert.match(await page.locator(`#${bouton}`).evaluate((b) => b.getAttribute('aria-label') ?? b.textContent), /nouveau/i, bouton);
    // Missions et Bureau s'ouvrent par un colis : leur carte n'est plus un bouton.
    await page.locator(vue === 'jouer' ? `#${bouton}` : `#${bouton} .lignes button`).first().click();
    await page.waitForFunction((h) => location.hash === `#${h}`, hash);
    await page.locator('#retour').click();
    await page.locator(`[data-vue=${vue}]`).click();
    assert.equal(await page.locator(`#${bouton} .nouveau:visible`).count(), 0, bouton);
  }
  await fermer();
});

test('accueil : un glissement change d’onglet, le geste retour d’Android ramène d’abord au premier', async () => {
  const { page, fermer } = await ouvrir('');
  const glisse = (de, a) => page.evaluate(([x, y]) => {
    const e = document.querySelector('#ecran-accueil');
    const lancer = (type, cx) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 5, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: 400 }));
    lancer('pointerdown', x); lancer('pointermove', (x + y) / 2); lancer('pointermove', y); lancer('pointerup', y);
  }, [de, a]);
  const ouvert = (v) => page.locator(`[data-vue="${v}"][aria-pressed="true"]`).waitFor({ timeout: 3000 });
  await ouvert('jouer');
  await glisse(300, 60); await ouvert('defis');
  await glisse(300, 60); await ouvert('suivi');
  await glisse(300, 60); await ouvert('suivi');
  await glisse(60, 300); await ouvert('defis');
  await fermer();
});
const sauvee = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));

test('médaille « Nouveau départ » : la page Tournées à onze médailles tient sans défiler, à toutes les tailles', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.locator('#apercu svg').first().waitFor();
    await page.evaluate((vus) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus, acquises: ['nouveau-depart'] })), CONSIGNES);
    await page.goto(`${url}#medailles`); await page.reload();
    assert.equal(await page.locator('#liste-medailles li').count(), 11);
    assert.match(await page.locator('#liste-medailles li').last().innerText(), /Gagnée[\s\S]*Nouveau départ/i);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${width}×${height} : défile`);
    assert.deepEqual(await coupes(page, '#liste-medailles li button, #liste-medailles .mi, #liste-medailles .ba'), [], `${width}×${height}`);
    for (const h of await page.locator('#liste-medailles button').evaluateAll((l) => l.map((b) => b.getBoundingClientRect().height))) assert.ok(h >= 48, `${width}×${height} : ${h}`);
    await fermer();
  }
});

const scoresDe = (lot, n, debut = 1) => Object.fromEntries(lot.slice(0, n).map((x, i) => [debut + i, x.m]));
async function ouvrirDepots(plus, options = {}, chemin = '') {
  const o = await ouvrir('', options);
  await o.page.locator('#apercu svg').first().waitFor();
  await o.page.evaluate((p) => {
    localStorage.setItem('rush-parcels', p);
    localStorage.setItem('rush-parcels-habits', '999');
    localStorage.removeItem('rush-parcels-medailles-2');
  }, JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: CONSIGNES, ...plus }));
  await o.page.goto(`${url}${chemin}`); await o.page.reload();
  return o;
}

test('dépôts : le Dépôt 2 fermé porte un cadenas, sa fiche dit combien il manque ; ouvert, il commande bordereau et modes', async () => {
  const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 37) });
  const onglets = page.locator('#depots-accueil button');
  assert.deepEqual(await onglets.evaluateAll((l) => l.map((b) => b.innerText.trim())), ['Dépôt 1', 'Dépôt 2']);
  assert.equal(await onglets.nth(1).getAttribute('aria-label'), 'Dépôt 2, fermé');
  await onglets.nth(1).click();
  assert.match(await page.locator('#question').innerText(), /37 \/ 60[\s\S]*Livre des niveaux des Tournées/i);
  await page.locator('#question-non').click();
  await fermer();

  const o = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 63), palettes: scoresDe(palettes, 12) });
  const p = o.page;
  assert.equal(await p.locator('#numero-reprise').textContent(), '63');
  await p.locator('#depots-accueil button').nth(1).click();
  assert.equal(await p.locator('#reprise').textContent(), '1');
  assert.equal(await p.locator('#numero-reprise').textContent(), '0');
  assert.match(await p.locator('#mode-tournees').innerText(), /0[\s\S]*Tournées[\s\S]*0 Express/);
  // Tout le dépôt s'ouvre d'un coup : les trois autres modes aussi, sans rien y avoir livré.
  assert.equal(await p.locator('#vue-jouer .ferme').count(), 0);
  assert.match(await p.locator('#mode-palettes').innerText(), /0[\s\S]*Palettes[\s\S]*0 Express/);
  // Le choix est gardé d'une fois sur l'autre.
  await p.reload();
  await p.locator('#apercu svg').first().waitFor();
  assert.equal(await p.locator('#depots-accueil button').nth(1).getAttribute('aria-pressed'), 'true');
  await p.locator('#jouer').click();
  await p.locator('#plateau .piece').first().waitFor();
  assert.equal(new URL(p.url()).hash, '#jeu/101');
  assert.equal(await p.locator('#titre').textContent(), 'Niveau 1');
  assert.match(await p.locator('#sous-titre').textContent(), /^Dépôt 2 · Tournée 1 · 1\/20$/);
  assert.equal(await p.locator('#guide-bouton').isVisible(), false, 'le tutoriel n’est qu’au tout premier niveau');
  await o.fermer();
});

test('dépôts : un colis livré au Dépôt 2 se note à part, et le niveau 100 mène au premier du dépôt ouvert', async () => {
  const deux = (await import('../levels-2.json', { with: { type: 'json' } })).default;
  const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 60), depot: 2 }, {}, '#jeu/101');
  await page.locator('#plateau .piece').first().waitFor();
  const livrer = async (g) => { let etat = lireNiveau(g); for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); } await page.locator('#victoire').waitFor(); };
  await livrer(deux[0].g);
  const p = await sauvee(page);
  assert.equal(p.meilleurs[101], deux[0].m);
  assert.equal(p.meilleurs[1], niveaux[0].m);
  assert.equal(await page.locator('#titre').textContent(), 'Niveau 1');
  assert.equal(await page.locator('#vers-chapitre .n').textContent(), 'Dépôt 2 · 1 livré');
  assert.equal(await page.locator('#vers-chapitre .h').textContent(), 'Tournée 1');
  await page.locator('#suivant').click();
  await page.waitForFunction(() => location.hash === '#jeu/102');
  await fermer();

  const o = await ouvrirDepots({ meilleurs: { ...scoresDe(niveaux, 99) }, rideau: false }, {}, '#jeu/100');
  await o.page.locator('#plateau .piece').first().waitFor();
  assert.equal(await o.page.locator('#titre').textContent(), 'Niveau 100');
  let etat = lireNiveau(niveaux[99].g);
  for (const coup of resoudre(etat)) { await glisser(o.page, etat, coup); etat = jouer(etat, coup); }
  await o.page.locator('#victoire').waitFor();
  // Le dépôt suivant est ouvert : la suite y mène, et l'accueil y passe aussi.
  await o.page.locator('#suivant', { hasText: 'Niveau suivant' }).click();
  await o.page.waitForFunction(() => location.hash === '#jeu/101');
  assert.equal((await sauvee(o.page)).depot, 2);
  await o.fermer();
});

test('dépôts : en intercalaires sur la fiche du chapitre, sans défiler, à toutes les tailles', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 680], [360, 700], [390, 780], [390, 844], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrirDepots({ meilleurs: { ...scoresDe(niveaux, 63), 101: 99 } }, { viewport: { width, height } });
    const ou = `${width}×${height}`;
    await page.locator('#apercu svg').first().waitFor();
    const tient = async (quoi) => assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} ${quoi} : défile`);
    await tient('accueil');
    await page.goto(`${url}#tournees`);
    await page.locator('.niveaux button').first().waitFor();
    await tient('chapitres');
    // Demande d'Antoni : les dépôts en haut, comme au camion ; la barre du bas ne garde que les chapitres.
    const visibles = page.locator('#depots-jeu button');
    assert.deepEqual(await visibles.allTextContents(), ['Dépôt 1', 'Dépôt 2'], ou);
    assert.equal(await page.locator('#barre button:visible').count(), 5, ou);
    for (const b of [...await page.locator('#barre button:visible').all(), ...await visibles.all()]) { const r = await b.boundingBox(); assert.ok(r.width >= 47.9 && r.height >= 47.9, `${ou} : ${r.width}×${r.height}`); }
    const [onglet, tete] = [await visibles.first().boundingBox(), await page.locator('#liste .tete-liste').boundingBox()];
    assert.ok(onglet.y < tete.y && onglet.y + onglet.height <= tete.y + 4, `${ou} : les onglets sont sur la fiche`);
    await visibles.last().click();
    assert.match(await page.locator('#liste .bande-chapitre').count() ? await page.locator('#liste .bande-chapitre').innerText() : '', /Tournée\s+1/i, ou);
    assert.equal(await page.locator('#chapitres button').count(), 5);
    assert.equal(await page.locator('.niveaux button').first().getAttribute('aria-label').then((x) => x.startsWith('Niveau 1,')), true);
    await tient('chapitres du Dépôt 2');
    await fermer();
  }
});

test('dépôts : le camion et les médailles du Dépôt 1 gardent les cent premiers niveaux', async () => {
  const { page, fermer } = await ouvrirDepots({ meilleurs: { ...scoresDe(niveaux, 60), ...scoresDe(niveaux, 40, 101) } }, {}, '#chrono');
  await page.locator('#series button').first().waitFor();
  assert.equal(await page.locator('#series button').count(), 20);
  await page.goto(`${url}#medailles`);
  await page.locator('#liste-medailles li').first().waitFor();
  assert.match(await page.locator('#liste-medailles li', { hasText: 'Tournées bouclées' }).innerText(), /60 \/ 100/);
  await page.locator('#depots-medailles button').nth(1).click();
  assert.match(await page.locator('#liste-medailles li', { hasText: 'Second tour' }).innerText(), /40 \/ 100/);
  await fermer();
});

// Un joueur qui a reçu ses indices spéciaux, sur un niveau au choix.
async function ouvrirSpecial(hash, plus = {}, options = {}) {
  const ouvert = await ouvrir('', options);
  await ouvert.page.evaluate((p) => localStorage.setItem('rush-parcels', JSON.stringify(p)), { v: 1, classement: 2, meilleurs: {}, vus: ['tuto'], speciaux: 20, ...plus });
  await ouvert.page.goto(`${url}${hash}`); await ouvert.page.reload();
  await ouvert.page.locator('.piece').first().waitFor();
  return ouvert;
}
const carte = (page, id) => page.locator(`#question-cartes button[value="${id}"]`);
const stocks = (page) => page.locator('#indice .n span').allTextContents();
// « choix » : la carte à toucher ; sans lui, la fiche simple (spéciaux inconnus ou pop-up coupé).
const demanderIndice = async (page, choix = '') => {
  await page.locator('#indice').click();
  await page.locator('#question[open]').waitFor({ timeout: 5000 });
  const texte = await page.locator('#question .fiche').innerText();
  await (choix ? carte(page, choix) : page.locator('#question-oui')).click();
  // La réponse n'est lue qu'à l'image qui suit la fermeture : l'indice affiché prouve qu'elle l'a été.
  await page.locator('.fantome').waitFor({ timeout: 5000 });
  return texte;
};

test('indice spécial : l’Express reste possible, sans indice gagné ; refait seul, il compte pour le chapitre', async () => {
  // Quatre Express seuls déjà dans la tournée : celui-ci serait le cinquième.
  const { page, fermer } = await ouvrirSpecial('#jeu/1', { meilleurs: Object.fromEntries([2, 3, 4, 5].map((n) => [n, niveaux[n - 1].m])) });
  assert.deepEqual(await stocks(page), ['3', '20']);
  assert.match(await demanderIndice(page, 'special'), /Quel indice\s\?[\s\S]*Normal\s+3 restants\s+Pas de tampon Express[\s\S]*Spécial\s+20 restants\s+L’Express reste possible \(5 pour ce niveau\)/i);
  await page.locator('.fantome').waitFor();
  assert.deepEqual(await stocks(page), ['3', '19']);
  await page.reload(); // la partie reprise se souvient de l'aide
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 1);
  await page.locator('#res-lignes', { hasText: /Express gardé\s*Mais pas d’indice gagné/ }).waitFor({ timeout: 6000 });
  assert.equal(await page.locator('#tampon').textContent(), 'Express');
  let p = await sauvee(page);
  assert.deepEqual([p.utilises, p.speciales, p.aidees], [0, { 'jeu/1': 1 }, ['jeu/1']]);
  await page.locator('#rejouer').click();
  await page.locator('#accuse, .piece').first().waitFor();
  await page.waitForTimeout(400);
  await resoudreNiveau(page, 1);
  await page.locator('#res-lignes', { hasText: '+1 indice' }).waitFor({ timeout: 6000 });
  p = await sauvee(page);
  assert.deepEqual(p.aidees, []);
  await fermer();
});

test('indice spécial : cinq par niveau, même en recommençant, puis un normal, toujours après une question', async () => {
  const { page, fermer } = await ouvrirSpecial('#jeu/2', { meilleurs: { 1: 99 }, speciales: { 'jeu/2': 4 }, confirmerIndice: false, confirmer: false });
  await page.locator('#indice').click(); // question coupée dans les réglages : le cinquième se montre seul
  await page.locator('.fantome').waitFor();
  assert.equal(await page.locator('#question').isVisible(), false);
  const position = lireNiveau(niveaux[1].g);
  await glisser(page, position, resoudre(position)[0]);
  assert.deepEqual(await stocks(page), ['3', '15']);
  // Un normal ferait perdre l'Express que le spécial laissait : la question revient, même coupée.
  assert.match(await demanderIndice(page), /indice normal[\s\S]*Tes 5 spéciaux de ce niveau sont utilisés\. Pas de tampon Express/i);
  await page.locator('.fantome').waitFor();
  assert.deepEqual([(await sauvee(page)).utilises, (await sauvee(page)).speciales], [1, { 'jeu/2': 5 }]);
  await page.locator('#recommencer').click();
  assert.deepEqual(await stocks(page), ['2', '15'], 'recommencer ne rend pas les spéciaux');
  await page.goto(`${url}#jeu/1`);
  await page.getByRole('button', { name: 'Indice, 2 normaux, 15 spéciaux' }).waitFor({ timeout: 5000 });
  await fermer();
});

test('indice spécial : Express hors de portée, sa carte se grise ; sans normal, il sert quand même', async () => {
  const depart = lireNiveau(niveaux[0].g);
  const inutile = coupsPossibles(depart).find((c) => resoudre(jouer(depart, c)).length >= niveaux[0].m);
  for (const [utilises, choix, grisee, raison] of [[0, 'normal', 'special', 'Express déjà perdu\u00a0: il ne servirait à rien'], [3, 'special', 'normal', '5 Express dans un même chapitre en donnent un']]) {
    const { page, fermer } = await ouvrirSpecial('#jeu/1', { utilises });
    await glisser(page, depart, inutile);
    await page.locator('#coups', { hasText: '1' }).waitFor();
    await page.locator('#indice').click();
    assert.equal(await carte(page, grisee).isDisabled(), true, grisee);
    assert.equal(await carte(page, grisee).locator('small').textContent(), raison);
    assert.equal(await carte(page, choix).isDisabled(), false, choix);
    assert.equal(await carte(page, choix).locator('small').textContent(), 'Express déjà perdu pour cet essai');
    await carte(page, choix).click();
    await page.locator('.fantome').waitFor({ timeout: 5000 });
    const p = await sauvee(page);
    assert.deepEqual([p.utilises, p.speciales], utilises ? [3, { 'jeu/1': 1 }] : [1, {}]);
    await fermer();
  }
  // Minimum atteint sans sortir le colis : la carte du spécial le sait avant tout calcul.
  const { page, fermer } = await ouvrirSpecial('#jeu/1');
  let pieces = depart;
  for (let k = 0; k < niveaux[0].m; k++) {
    const c = k % 2 ? { piece: inutile.piece, delta: -inutile.delta } : inutile;
    await glisser(page, pieces, c);
    pieces = jouer(pieces, c);
  }
  await page.locator('#coups', { hasText: String(niveaux[0].m) }).waitFor({ timeout: 5000 });
  await page.locator('#indice').click();
  assert.equal(await carte(page, 'special').isDisabled(), true);
  await fermer();
});

test('indice : deux cartes, le joueur choisit ; annuler ne coûte rien', async () => {
  const { page, fermer } = await ouvrirSpecial('#jeu/1');
  assert.equal(await page.locator('#indice .h').textContent(), 'Indice');
  assert.deepEqual(await stocks(page), ['3', '20']);
  assert.equal(await page.locator('#indice .n .icone').count(), 2);
  await page.locator('#indice').click();
  assert.deepEqual([await carte(page, 'normal').isDisabled(), await carte(page, 'special').isDisabled()], [false, false]);
  assert.equal(await carte(page, 'special').getAttribute('class'), 'conseille');
  assert.equal(await page.locator('#question-oui').isVisible(), false);
  await page.locator('#question-non').click();
  await page.locator('#indice').click();
  await page.mouse.click(5, 5); // toucher à côté : pareil
  await page.locator('#question').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.fantome').count(), 0);
  assert.deepEqual(await stocks(page), ['3', '20']);
  // Un normal alors qu'il reste des spéciaux : impossible avant, c'est la demande.
  await demanderIndice(page, 'normal');
  const p = await sauvee(page);
  assert.deepEqual([p.utilises, p.speciales ?? {}], [1, {}]);
  assert.deepEqual(await stocks(page), ['2', '20']);
  await fermer();
});

test('indice : la carte impossible dit pourquoi, au colis du jour et après cinq spéciaux', async () => {
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  for (const [hash, plus, raison] of [
    [`#jour/${aujourdhui}`, { jour: {}, compteurs: { livraisons: 5 }, vus: ['tuto', 'jour', 'tuto-indices', 'tuto-speciaux'] }, 'Jamais au colis du jour'],
    ['#jeu/2', { meilleurs: { 1: 99 }, speciales: { 'jeu/2': 5 } }, 'Tes 5 de ce niveau sont utilisés'],
  ]) {
    const { page, fermer } = await ouvrirSpecial(hash, plus);
    await page.locator('#indice').click();
    assert.equal(await carte(page, 'special').isDisabled(), true, raison);
    assert.equal(await carte(page, 'special').locator('small').textContent(), raison);
    assert.equal(await carte(page, 'normal').isDisabled(), false, raison);
    await fermer();
  }
});

test('indice : des spéciaux avant le colis du jour, la carte « Normal » dit quand ils arrivent', async () => {
  // Le « Nouveau départ » donne des spéciaux à qui n'a encore rien livré : les normaux sont fermés.
  const { page, fermer } = await ouvrirPaliers(0, {}, { speciaux: 20, meilleurs: {}, vus: ['tuto', 'tuto-speciaux'] }, '#jeu/1');
  await page.locator('.piece').first().waitFor();
  await page.locator('#indice').click();
  assert.equal(await carte(page, 'normal').isDisabled(), true);
  assert.equal(await carte(page, 'normal').locator('small').textContent(), 'Ils arrivent avec le colis du jour');
  await fermer();
});

test('indice : spéciaux inconnus, l’ampoule seule et la fiche simple', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#indice .n .icone').count(), 1);
  assert.equal(await page.locator('#indice').getAttribute('aria-label'), 'Indice, 3 normaux');
  await page.locator('#indice').click();
  assert.equal(await page.locator('#question-titre').textContent(), 'Utiliser un indice\u00a0?');
  assert.equal(await page.locator('#question-cartes').isVisible(), false);
  await fermer();
});

test('réglage « Pop-up d’indice » : le couper prévient, et « Garder le pop-up » le garde', async () => {
  for (const [plus, dit] of [[{ speciaux: 20 }, /un spécial d’abord/], [{ speciaux: 0 }, /dès que tu touches le bouton\./]]) {
    const { page, fermer } = await ouvrirSpecial('#jeu/1', plus);
    await page.locator('#ouvrir-reglages').click();
    await deplier(page, 'Jeu');
    const reglage = page.locator('[data-effet="confirmerIndice"]');
    assert.match(await reglage.innerText(), /Pop-up d’indice\s+Demande quel indice utiliser/);
    await reglage.click();
    assert.match(await page.locator('#question[open]').innerText(), /Plus de pop-up d’indice\s\?/);
    assert.match(await page.locator('#question-texte').textContent(), dit);
    if (!plus.speciaux) assert.doesNotMatch(await page.locator('#question[open]').innerText(), /spécia/i);
    assert.equal(await page.locator('#question-non').textContent(), 'Garder le pop-up');
    await page.locator('#question-non').click();
    assert.equal(await reglage.getAttribute('aria-pressed'), 'true');
    await reglage.click();
    await page.mouse.click(5, 5); // toucher à côté le garde aussi
    await page.locator('#question').waitFor({ state: 'hidden' });
    assert.equal(await reglage.getAttribute('aria-pressed'), 'true');
    await reglage.click();
    await page.locator('#question-oui').click();
    await page.locator('[data-effet="confirmerIndice"][aria-pressed="false"]').waitFor({ timeout: 5000 });
    assert.equal((await sauvee(page)).confirmerIndice, false);
    await reglage.click(); // le rallumer ne demande rien
    assert.equal(await page.locator('#question[open]').count(), 0);
    assert.equal(await reglage.getAttribute('aria-pressed'), 'true');
    await fermer();
  }
});

test('indice spécial : boutons et fiches tiennent, du petit téléphone au PC', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [412, 891], [1280, 800]]) {
    const { page, fermer } = await ouvrirSpecial('#jeu/1', {}, { viewport: { width, height } });
    const ou = `${width}×${height}`;
    await page.addStyleTag({ content: '* { letter-spacing: 0.03em !important; }' });
    assert.ok(await page.locator('#indice').evaluate((b) => [b, ...b.querySelectorAll('*')].every((e) => e.scrollWidth <= e.clientWidth || getComputedStyle(e).display === 'inline')), `${ou} : bouton`);
    await page.locator('#indice').click();
    // Mesurée une fois en place : elle monte du bas de l'écran.
    await page.waitForTimeout(500);
    assert.ok(await page.locator('#question').evaluate((d) => [d, ...d.querySelectorAll('#question-cartes, #question-cartes button, #question-cartes small')].every((e) => e.scrollWidth <= e.clientWidth || getComputedStyle(e).display === 'inline')), `${ou} : cartes coupées`);
    const cadre = await page.locator('#question[open]').boundingBox();
    assert.ok(cadre.x >= 0 && cadre.y >= 0 && cadre.x + cadre.width <= width && cadre.y + cadre.height <= height, `${ou} : fiche ${JSON.stringify(cadre)}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} : défile`);
    await fermer();
  }
});

test('« Tout effacer » : le tutoriel d’un niveau 1 déjà livré ne revient pas', async () => {
  const { page, fermer } = await ouvrir();
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: m }, vus: [] })), niveaux[0].m);
  await page.goto(`${url}#reglages`); await page.reload();
  await deplier(page, 'Ma progression');
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await page.locator('#question-oui').click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels')).meilleurs[1] === undefined);
  await page.goto(`${url}#jeu/1`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await page.locator('#guide-bouton').isVisible(), false);
  await fermer();
});

test('dépôts : fermé, son bouton est grisé et en pointillés, à l’accueil comme aux chapitres, lisible dans les seize habillages', async () => {
  const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 37) });
  for (const [hash, sel] of [['', '#depots-accueil button'], ['#tournees', '#depots-jeu button']]) {
    await page.goto(`${url}${hash}`);
    await page.locator(sel).nth(1).waitFor();
    const mesures = await page.locator(sel).nth(1).evaluate((b) => {
      const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const lum = (couleur) => { c.clearRect(0, 0, 1, 1); c.fillStyle = couleur; c.fillRect(0, 0, 1, 1); const [r, g, v] = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((x) => { const y = x / 255; return y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * v; };
      const fond = (e) => { for (let x = e; x; x = x.parentElement) { const f = getComputedStyle(x).backgroundColor; if (!/, 0\)$|transparent/.test(f)) return f; } return getComputedStyle(document.body).backgroundColor; };
      b.style.transition = 'none';
      return ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero'].flatMap((ambiance) => ['clair', 'sombre'].map((theme) => {
        Object.assign(document.documentElement.dataset, { ambiance, theme });
        const [a, d] = [lum(getComputedStyle(b).color), lum(fond(b))].sort((x, y) => y - x);
        return [`${ambiance} ${theme}`, (a + 0.05) / (d + 0.05)];
      }));
    });
    assert.equal(mesures.length, 16);
    for (const [ou, r] of mesures) assert.ok(r >= 4.5, `${hash} ${ou} : ${r.toFixed(2)}`);
    const b = page.locator(sel).nth(1);
    assert.equal(await b.evaluate((e) => getComputedStyle(e).borderTopStyle), 'dashed');
    assert.equal(await b.locator('.icone').isVisible(), true);
    await b.click();
    assert.match(await page.locator('#question').innerText(), /Dépôt 2 fermé[\s\S]*37 \/ 60/i);
    await page.locator('#question-non').click();
    await page.waitForFunction(() => !document.querySelector('#question').open);
  }
  await fermer();
});

test('dépôts : à la soixantième Tournée, le rideau annonce le Dépôt 2 et attend un toucher, une seule fois', async () => {
  for (const [rideauDepot, reducedMotion] of [[true, 'no-preference'], [true, 'reduce'], [false, 'no-preference']]) {
    const ou = `${rideauDepot} ${reducedMotion}`;
    const { page, fermer } = await ouvrir('', { paliers: true, reducedMotion });
    await page.locator('#apercu svg').first().waitFor();
    await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, meilleurs: scoresDe(niveaux, 60), rideauDepot, vus: CONSIGNES.filter((c) => c !== 'ouvert-depot-2') }));
    await page.reload();
    const rideau = page.locator('#rideau');
    await page.locator('#rideau.attend:not(.vide)').waitFor({ timeout: 6000 });
    assert.equal(await rideau.evaluate((e) => e.classList.contains('flou')), !rideauDepot, ou);
    assert.match(await rideau.innerText(), /Entrepôt agrandi\s+Dépôt 2 ouvert\s+400 niveaux de plus\s+Compris/i, ou);
    assert.equal(await page.locator('#rideau-cases, #rideau-don, #rideau-explication').evaluateAll((l) => l.some((e) => e.offsetHeight)), false, ou);
    await page.waitForTimeout(700);
    assert.equal(await rideau.isVisible(), true, `${ou} : il attend`);
    await rideau.click();
    if (rideauDepot && reducedMotion !== 'reduce') await page.locator('#rideau.bouge').waitFor({ timeout: 1000 });
    await rideau.waitFor({ state: 'hidden', timeout: 3000 });
    assert.equal(await page.locator('#question[open]').count(), 0, ou);
    await page.locator('#depots-accueil button').nth(1).click();
    assert.equal(await page.locator('#depots-accueil button').nth(1).getAttribute('aria-pressed'), 'true', ou);
    await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    await page.waitForTimeout(300);
    assert.equal(await rideau.isVisible(), false, `${ou} : une seule fois`);
    await fermer();
  }
});

test('soixantième Tournée : un seul rideau, le bilan du chapitre puis le Dépôt 2, qui attend un toucher', async () => {
  await Promise.all(['seul', 'touché', 'accueil', 'coupé'].map(async (cas) => {
    const { page, fermer } = await ouvrir('', { paliers: true });
    const meilleurs = Object.fromEntries(Array.from({ length: 59 }, (_, i) => [i + 1, 99])); // aucun Express : pas d'article de la Collection à annoncer en plus
    await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, meilleurs, rideau: cas !== 'coupé', vus: CONSIGNES.filter((c) => c !== 'ouvert-depot-2') }));
    await page.goto(`${url}#jeu/60`); await page.reload();
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 60);
    const rideau = page.locator('#rideau');
    await page.waitForTimeout(3200); // l'annonce seule tombait deux secondes après la livraison
    assert.equal(await rideau.isVisible(), false, `${cas} : rien avant « Niveau suivant »`);
    const depot = page.locator('#rideau.attend', { hasText: 'Dépôt 2 ouvert' });
    if (cas === 'accueil') { // pas de chapitre suivant demandé : le Dépôt 2 s'annonce à l'accueil
      await page.locator('#maison').click();
      await depot.waitFor({ timeout: 4000 });
      await fermer();
      return;
    }
    await page.locator('#suivant').click();
    await page.locator('#rideau:not(.vide)', { hasText: 'Chapitre livré' }).waitFor({ timeout: 3000 });
    assert.match(await rideau.innerText(), /Tournée 3/i, cas);
    if (cas === 'touché') { await rideau.click(); await depot.waitFor({ timeout: 300 }); } else await depot.waitFor({ timeout: 4000 });
    // La troisième Tournée finie agrandit aussi les missions : une ligne de plus sur la même fiche, sauf à l’accueil.
    assert.match(await rideau.innerText(), cas === 'accueil' ? /Entrepôt agrandi\s+Dépôt 2 ouvert\s+400 niveaux de plus\s+Compris/i : /Entrepôt agrandi\s+Dépôt 2 ouvert\s+400 niveaux de plus\s+Et quatre séries de plus aux missions\s+Compris/i, cas);
    assert.equal(await page.locator('#rideau-cases').isVisible(), false, cas);
    assert.equal(await rideau.evaluate((e) => e.classList.contains('flou')), cas === 'coupé');
    if (cas === 'seul') await page.waitForTimeout(3000); // plus long que ce qui restait des six secondes
    assert.equal(await rideau.isVisible(), true, `${cas} : il attend`);
    await rideau.click();
    await rideau.waitFor({ state: 'hidden', timeout: 3000 });
    await page.waitForURL(/#jeu\/61$/);
    await page.goto(url); await page.reload();
    await page.locator('#apercu svg').first().waitFor();
    await page.waitForTimeout(400);
    assert.equal(await rideau.isVisible(), false, `${cas} : une seule fois`);
    await fermer();
  }));
});

test('rush : fermé, sa fiche dit à quoi il sert ; il s’ouvre à quatre colis sans Express ou au premier chapitre fini', async () => {
  const ouvrirA = async (n, rates) => {
    const o = await ouvrir('', { paliers: true, viewport: { width: 412, height: 891 } });
    await o.page.locator('#apercu svg').first().waitFor();
    await o.page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, meilleurs: { ...scoresDe(niveaux, n), ...Object.fromEntries(rates.map((x) => [x, 99])) }, vus: CONSIGNES.filter((c) => c !== 'ouvert-rush') }));
    await o.page.reload();
    return o;
  };
  const avant = await ouvrirA(10, [3, 4, 6]);
  await avant.page.goto(`${url}#tournees`);
  const bouton = avant.page.locator('.ameliorer');
  assert.match(await bouton.innerText(), /Mode Rush\s+s’ouvre à 4/i);
  await bouton.click();
  assert.match(await avant.page.locator('#question[open]').innerText(), /3 \/ 4[\s\S]*tous les colis sans Express[\s\S]*premier chapitre fini/);
  await avant.fermer();
  for (const [n, rates, compte] of [[10, [3, 4, 6, 7], 4], [20, [3], 1]]) {
    const { page, fermer } = await ouvrirA(n, rates);
    await page.locator('#question[open]').waitFor({ timeout: 6000 });
    assert.match(await page.locator('#question').innerText(), /Rush d’amélioration/i);
    assert.deepEqual(await page.locator('.reponses button:visible').allTextContents(), ['Plus tard', 'Lancer le rush']);
    await page.locator('#question-non').click();
    await page.locator('#question[open]').waitFor({ state: 'detached' });
    await page.goto(`${url}#tournees`);
    await page.locator('#chapitres button').first().click();
    assert.match(await page.locator('.ameliorer').innerText(), new RegExp(`Mode Rush\\s+${compte} à améliorer`, 'i'));
    await fermer();
  }
});

test('défis : trois dépôts en onglets, chacun son choix et ses records, à part de l’accueil', async () => {
  const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 60), series: { 'tournees-1': 48000, 'tournees@2-1': 41000 }, sans: { tournees: 32, 'tournees@1+2': 14 } }, {}, '#chrono');
  const onglets = (quel) => page.locator(`#depots-${quel} button`);
  await onglets('chrono').first().waitFor();
  assert.deepEqual(await onglets('chrono').allTextContents(), ['Dépôt 1', 'Dépôt 2', 'Dépôt 1 + 2']);
  assert.match(await page.locator('#series button').first().innerText(), /0:48/);
  await onglets('chrono').nth(1).click();
  assert.match(await page.locator('#series button').first().innerText(), /0:41/);
  assert.equal(await page.locator('#series .fait').count(), 1);
  await onglets('chrono').nth(2).click();
  assert.equal(await page.locator('#series .fait').count(), 0);
  // La course se joue sur le lot choisi : son premier plateau est celui de la série mêlée.
  const deux = (await import('../levels-2.json', { with: { type: 'json' } })).default;
  const { defi } = await import('../js/defis.js');
  const mele = defi([...niveaux, ...deux], 3);
  await page.locator('#depart').click();
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.locator('#plateau .piece').count(), lireNiveau(mele.niveaux[mele.series[0][0] - 1].g).length);
  assert.match(await page.locator('#sous-titre').textContent(), /^Dépôts 1 \+ 2 · Tournées · série 1$/);
  // Le Sans faute et l'accueil n'ont pas bougé.
  await page.goto(`${url}#sans`);
  await onglets('sans').first().waitFor();
  assert.equal(await onglets('sans').first().getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#sans-chiffre').textContent(), '32');
  await onglets('sans').nth(2).click();
  assert.equal(await page.locator('#sans-chiffre').textContent(), '14');
  await page.reload();
  await onglets('sans').first().waitFor();
  assert.equal(await onglets('sans').nth(2).getAttribute('aria-pressed'), 'true', 'gardé');
  const p = await sauvee(page);
  assert.deepEqual([p.lotChrono, p.lotSans, p.depot], [3, 3, 1]);
  await fermer();
});

test('défis : un parcours « Dépôt 1 + 2 » avance et se garde sans toucher à celui du Dépôt 1', async () => {
  const deux = (await import('../levels-2.json', { with: { type: 'json' } })).default;
  const { defi } = await import('../js/defis.js');
  const mele = defi([...niveaux, ...deux], 3);
  const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 60), sans: { tournees: 32 }, lotSans: 3 }, { reducedMotion: 'reduce' }, '#sans');
  await page.locator('#depart-sans').click();
  await page.locator('#plateau .piece').first().waitFor();
  let etat = lireNiveau(mele.niveaux[mele.ordre[0] - 1].g);
  for (const coup of resoudre(etat)) { await glisser(page, etat, coup); etat = jouer(etat, coup); }
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('rush-parcels-sans') ?? '{}')['tournees@1+2']?.n === 1);
  assert.deepEqual((await sauvee(page)).sans, { tournees: 32, 'tournees@1+2': 1 });
  await fermer();
});

test('défis : Dépôt 2 fermé, ses deux onglets sont grisés et disent combien il manque ; tout tient à toutes les tailles', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891], [1280, 800]]) for (const ouvert of [false, true]) {
    const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, ouvert ? 60 : 37), lotChrono: 3, lotSans: 3, essais: { 'tournees@1+2': [{ n: 14, t: 1767000000000 }], tournees: [{ n: 14, t: 1767000000000 }] } }, { viewport: { width, height } }, '#chrono');
    for (const [quel, dernier] of [['chrono', '#depart'], ['sans', '#depart-sans']]) {
      const ou = `${quel} ${width}×${height} ${ouvert}`;
      await page.goto(`${url}#${quel}`);
      const onglets = page.locator(`#depots-${quel} button`);
      await onglets.first().waitFor();
      assert.equal(await page.locator(`#depots-${quel} .clos`).count(), ouvert ? 0 : 2, ou);
      assert.equal(await onglets.nth(ouvert ? 2 : 0).getAttribute('aria-pressed'), 'true', ou);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
      const [bas, barre] = [await page.locator(dernier).boundingBox(), await page.locator('#barre').boundingBox()];
      assert.ok(bas.y + bas.height <= barre.y, `${ou} : « Départ » sous la barre`);
      assert.deepEqual(await coupes(page, `#depots-${quel} button`), [], ou);
      for (const b of await onglets.all()) { const c = await b.boundingBox(); assert.ok(c.width >= 47.9 && c.height >= 47.9, `${ou} : ${c.width}×${c.height}`); }
      if (!ouvert) {
        await onglets.nth(2).click();
        assert.match(await page.locator('#question').innerText(), /Dépôt 2 fermé[\s\S]*37 \/ 60/i, ou);
        await page.locator('#question-non').click();
        await page.waitForFunction(() => !document.querySelector('#question').open);
      }
    }
    await fermer();
  }
});

test('médailles : ce qui n’est pas ouvert est grisé avec un cadenas, et le toucher dit combien il manque', async () => {
  const { page, fermer } = await ouvrir('', { paliers: true });
  await page.locator('#apercu svg').first().waitFor();
  const aller = async (n) => {
    await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, meilleurs: scoresDe(niveaux, n), vus: CONSIGNES }));
    await page.goto(`${url}?n=${n}#medailles`); await page.reload();
    await page.locator('#liste-medailles li').first().waitFor();
  };
  const [cotes, pages] = [page.locator('#depots-medailles button'), page.locator('#pages-medailles button')];
  const clos = (l) => l.evaluateAll((x) => x.map((b) => b.classList.contains('clos')));
  const dit = async (texte) => { assert.match(await page.locator('#question').innerText(), texte); await page.locator('#question-non').click(); await page.waitForFunction(() => !document.querySelector('#question').open); };
  await aller(7);
  assert.deepEqual([await clos(cotes), await clos(pages)], [[false, true, false, false], [false, false, true, true]]);
  await pages.nth(2).click();
  await dit(/7 \/ 8[^]*Caisse fragile/i);
  await cotes.nth(1).click();
  await dit(/Dépôt 2 fermé[^]*7 \/ 60/i);
  assert.equal(await cotes.nth(0).getAttribute('aria-pressed'), 'true');
  await cotes.nth(2).click();
  assert.deepEqual(await clos(pages), [false, true, true]); // à 7 : colis du jour ouvert, camion et Sans faute fermés
  // Le Dépôt 2 ouvert, aucune de ses pages n'est fermée : il s'ouvre d'un coup.
  await aller(60);
  assert.deepEqual(await clos(cotes), [false, false, false, false]);
  await cotes.nth(1).click();
  assert.deepEqual(await clos(pages), [false, false, false, false]);
  assert.match(await page.locator('#liste-medailles').innerText(), /Nouvelle route/);
  await fermer();
});

test('statistiques : chaque dépôt a ses chiffres, et rien n’est dit deux fois tant que le second est fermé', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 412, height: 891 } });
  const poser = (o) => page.evaluate((x) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, vus: ['tuto'], ...x })), o);
  const texte = async (id) => (await page.locator(id).innerText()).replace(/\s+/g, ' ').trim();
  const premiers = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, niveaux[i].m]));
  await poser({ meilleurs: premiers(12) });
  await page.goto(`${url}?ferme#stats`);
  await page.locator('#repartition').waitFor();
  assert.equal(await texte('#stat-total'), '400');
  for (const i of [0, 1, 2, 3]) {
    await page.locator('.barre #volets button').nth(i).click();
    assert.equal(await page.locator('#ecran-stats [data-deux]:visible').count(), 0, `page ${i + 1}`);
  }
  const deux = await page.evaluate(async () => (await fetch('levels-2.json')).json());
  await poser({ meilleurs: { ...premiers(60), 101: deux[0].m, 102: deux[1].m + 9 }, utilises: 4, speciales: { 'jeu/3': 2 }, sans: { tournees: 7, 'tournees@2': 9, 'palettes@1+2': 5 } });
  await page.goto(`${url}?ouvert#stats`);
  await page.locator('#stat-depots .mode-stat').first().waitFor();
  assert.equal(await texte('#stat-total'), '800');
  assert.match(await texte('#stat-depots'), /^Dépôt 1 60\/400 · 60 Express Dépôt 2 2\/400 · 1 Express$/);
  const onglets = page.locator('.barre #volets button');
  await onglets.nth(1).click();
  assert.match(await texte('#stat-livres-depots'), /^Tournées 60 \/ 100 2 \/ 100 Palettes 0 \/ 100 0 \/ 100/);
  await onglets.nth(3).click();
  assert.match(await texte('#stat-sans-depots'), /^Tournées 7 9 0 Palettes 0 0 5 Fragile 0 0 0/);
  assert.deepEqual([await texte('#stat-indices')], ['4 normaux 2 spéciaux']);
  await fermer();
});

test('statistiques : au doigt, on passe d’une moitié à l’autre puis à l’onglet suivant', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 360, height: 640 }, hasTouch: true });
  await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, meilleurs: scoresDe(niveaux, 60), vus: CONSIGNES })); // Dépôt 2 ouvert : toutes les fiches
  await page.goto(`${url}?neuf#stats`);
  await page.locator('.barre #volets button').first().waitFor();
  const glisser = (sens) => page.evaluate((s) => {
    const e = document.querySelector('#ecran-stats');
    for (const [type, x] of [['pointerdown', 180], ['pointerup', 180 - s * 120]]) e.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: x, clientY: 300, bubbles: true }));
  }, sens);
  const ou = () => page.evaluate(() => { const b = document.querySelector('#volets [aria-pressed=true]'); return `${b.textContent} ${b.dataset.moitie}`; });
  const vus = [await ou()];
  for (const s of [1, 1, -1, -1, -1]) { await glisser(s); vus.push(await ou()); }
  assert.deepEqual(vus, ['Résumé 1/2', 'Résumé 2/2', 'Modes 1/2', 'Résumé 2/2', 'Résumé 1/2', 'Résumé 1/2']);
  await fermer();
});

test('cartes fermées : modes scellés ou règle en images, la jauge au pied, rien de vide ni de coupé', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [412, 891], [440, 956]]) {
    const { page, fermer } = await ouvrir('', { paliers: true, viewport: { width, height } });
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, vus: ['tuto'], meilleurs: { 1: m } })), niveaux[0].m);
    await page.reload();
    const ou = `${width}×${height}`;
    const entier = (id) => page.locator(`#${id} .corps`).evaluate((c) => {
      const bas = c.getBoundingClientRect().bottom + 1;
      const barres = [...c.querySelectorAll('.prevu i')].map((e) => e.getBoundingClientRect().height);
      const minimums = [...c.querySelectorAll('.prevu b')].map((e) => Number(e.textContent));
      return c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth + 1
        && [...c.querySelectorAll('.scelle, .but, .prevu')].every((e) => e.getBoundingClientRect().bottom <= bas)
        && barres.every((h, i) => !i || Math.sign(h - barres[i - 1]) === Math.sign(minimums[i] - minimums[i - 1])); // une barre écrasée ne montrerait plus rien
    });
    await page.locator('#onglets-accueil [data-vue=defis]').click();
    await page.locator('#mode-sans .scelle').first().waitFor({ timeout: 5000 });
    for (const [id, seuil] of [['mode-chrono', 16], ['mode-sans', 19]]) {
      assert.equal(await page.locator(`#${id} .scelle:visible`).count(), 4, `${ou} ${id}`);
      assert.match((await page.locator(`#${id} .but`).innerText()).replace(/\s+/g, ' '), new RegExp(`^encore ${seuil - 1} colis$`));
      assert.ok(await entier(id), `${ou} ${id} coupé`);
    }
    // De plus en plus dur du lundi au samedi, dimanche plus calme : les vrais minimums, à la place d'un mois vide.
    assert.deepEqual(await page.locator('#mode-mois .prevu b').allTextContents(), ['4', '6', '8', '10', '12', '14', '9'], ou);
    assert.equal(await page.locator('#mode-mois .mois').isVisible(), false);
    assert.ok(await entier('mode-mois'), `${ou} mois coupé`);
    await page.locator('#onglets-accueil [data-vue=suivi]').click();
    assert.equal(await page.locator('#mode-collection .scelle:visible').count(), 3, ou);
    assert.ok(await entier('mode-collection'), `${ou} collection coupée`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight) <= height, `${ou} défile`);
    // Ouvert : tout redevient normal.
    await page.evaluate((m) => { const p = JSON.parse(localStorage.getItem('rush-parcels')); p.meilleurs = Object.fromEntries(m.map((x, i) => [i + 1, x])); localStorage.setItem('rush-parcels', JSON.stringify(p)); }, niveaux.slice(0, 30).map((x) => x.m));
    await page.reload();
    await page.locator('#cpt-livres', { hasText: '30' }).waitFor({ state: 'attached', timeout: 5000 });
    assert.equal(await page.locator('#ecran-accueil :is(.regles, .but, .prevu)').count(), 0, ou);
    await fermer();
  }
});

// Cent fois le niveau 1, en deux coups : la vingtième série se court aussi vite que la première.
async function ouvrirCamion(sauve = {}, options = {}) {
  const o = await ouvrir('', { reducedMotion: 'reduce', viewport: { width: 412, height: 891 }, serviceWorkers: 'block', ...options });
  await o.page.route('**/levels.json', (route) => route.fulfill({ json: niveaux.map((_, i) => ({ ...niveaux[0], a: i + 1 })) }));
  await o.page.evaluate((s) => localStorage.setItem('rush-parcels', s), JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: CONSIGNES, ...sauve }));
  o.page.setDefaultTimeout(9000);
  await o.page.goto(`${url}?camion#chrono`);
  await o.page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
  await o.page.locator('#series button').first().waitFor();
  return o;
}
async function courir(page) {
  for (let i = 1; i <= 5; i++) {
    await page.locator(`#etapes li:nth-child(${i})[aria-current]`).waitFor({ timeout: 8000 });
    await page.waitForFunction(() => document.querySelector('#decompte').hidden && document.querySelector('button.piece:enabled'));
    await page.waitForTimeout(150);
    let plateau = lireNiveau(niveaux[0].g);
    for (const coup of resoudre(plateau)) { await glisser(page, plateau, coup); plateau = jouer(plateau, coup); }
  }
  await page.locator('#victoire.posee').waitFor({ timeout: 5000 });
}
const mots = async (page, q) => (await page.locator(q).innerText()).replace(/\s+/g, ' ').trim();
const enSecondes = (d) => d.split(':').reduce((n, x) => n * 60 + Number(x), 0);

// Seuls l'iPhone et l'onglet passent par là : l'appli installée sur Android reste en portrait.
const DEBOUT = { width: 412, height: 891 };
const COUCHE = { width: 891, height: 412 };
const AU_DOIGT = { isMobile: true, hasTouch: true };
const secondes = async (page, id) => { const [m, s] = (await page.locator(id).textContent()).split(':').map(Number); return m * 60 + s; };
const attendreGo = (page) => page.waitForFunction(() => document.querySelector('#decompte').hidden && document.querySelector('button.piece:enabled'));

test('camion : le plateau est caché pendant le décompte, Annuler et Recommencer sans effet', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const { page, fermer } = await ouvrirCamion({}, { colorScheme });
    await page.locator('#depart').click();
    await page.locator('#decompte', { hasText: '3' }).waitFor();
    const vu = await page.evaluate(() => {
      const d = document.querySelector('#decompte'); const p = document.querySelector('#plateau').getBoundingClientRect(); const r = d.getBoundingClientRect();
      const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(d).backgroundColor; c.fillRect(0, 0, 1, 1);
      return { opaque: c.getImageData(0, 0, 1, 1).data[3], couvre: r.width >= document.querySelector('#plateau').clientWidth && r.height >= document.querySelector('#plateau').clientHeight, dedans: r.left >= p.left - 1 };
    });
    assert.deepEqual(vu, { opaque: 255, couvre: true, dedans: true }, colorScheme);
    await attendreGo(page);
    await fermer();
  }
});

test('camion, téléphone couché : le chrono s’arrête, puis un décompte le relance où il en était', async () => {
  const { page, fermer } = await ouvrirCamion({}, { ...AU_DOIGT, viewport: DEBOUT });
  await page.locator('#depart').click();
  await attendreGo(page);
  const pieces = lireNiveau(niveaux[0].g);
  const solution = resoudre(pieces);
  if (solution.length > 1) await glisser(page, pieces, solution[0]);
  const places = () => page.locator('button.piece').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')));
  const avant = await places();
  await page.waitForFunction(() => document.querySelector('#temps').textContent >= '0:02');
  await page.setViewportSize(COUCHE);
  await page.locator('#pause').waitFor(); // pas le rideau : la feuille de style l'affiche un instant avant que le jeu n'écrive le temps
  assert.match(await page.locator('#pause').innerText(), /En pause/);
  assert.match(await page.locator('#pause svg path').getAttribute('d'), SIGNE_PAUSE);
  const fige = await secondes(page, '#pause-temps');
  assert.ok(fige >= 2 && fige <= 4, `${fige} s`);
  await page.waitForTimeout(2200); // plus long que la marge : un chrono qui tourne encore se verrait
  assert.equal(await secondes(page, '#pause-temps'), fige);
  await page.setViewportSize(DEBOUT);
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  assert.equal(await page.locator('#paysage').isVisible(), false);
  assert.equal(await secondes(page, '#temps'), fige);
  assert.equal(await page.locator('button.piece:enabled').count(), 0);
  assert.ok(await page.locator('#annuler').isDisabled() && await page.locator('#recommencer').isDisabled());
  assert.deepEqual(await places(), avant);
  await attendreGo(page);
  assert.ok(await secondes(page, '#temps') - fige <= 1);
  await page.waitForTimeout(1300);
  assert.ok(await secondes(page, '#temps') > fige, 'le chrono repart');
  if (solution.length > 1) assert.ok(await page.locator('#annuler').isEnabled());
  await fermer();
});

test('camion, téléphone couché pendant le décompte ou entre deux colis : rien n’est perdu ni compté', async () => {
  const { page, fermer } = await ouvrirCamion({}, { ...AU_DOIGT, viewport: DEBOUT });
  await page.locator('#depart').click();
  await page.locator('#decompte', { hasText: '2' }).waitFor();
  await page.setViewportSize(COUCHE);
  await page.locator('#pause').waitFor();
  assert.equal(await page.locator('#pause-temps').textContent(), '0:00');
  await page.waitForTimeout(2600); // un décompte oublié serait déjà fini
  await page.setViewportSize(DEBOUT);
  await page.locator('#decompte', { hasText: '3' }).waitFor({ timeout: 700 });
  assert.equal(await page.locator('#temps').textContent(), '0:00');
  await attendreGo(page);
  let pieces = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(pieces)) { await glisser(page, pieces, coup); pieces = jouer(pieces, coup); }
  await page.setViewportSize(COUCHE); // avant l'arrivée du deuxième colis
  await page.locator('#pause').waitFor();
  await page.waitForTimeout(700);
  await page.setViewportSize(DEBOUT);
  await page.locator('#etapes li:nth-child(2)[aria-current]').waitFor();
  await page.locator('#decompte', { hasText: '3' }).waitFor({ timeout: 700 });
  await attendreGo(page);
  pieces = lireNiveau(niveaux[0].g);
  for (const coup of resoudre(pieces)) { await glisser(page, pieces, coup); pieces = jouer(pieces, coup); }
  await page.locator('#etapes li:nth-child(3)[aria-current]').waitFor();
  await fermer();
});

test('camion, téléphone couché pendant un glissement : la caisse reste jouable ensuite', async () => {
  const { page, fermer } = await ouvrirCamion({}, { ...AU_DOIGT, viewport: DEBOUT });
  await page.locator('#depart').click();
  await attendreGo(page);
  const pieces = lireNiveau(niveaux[0].g);
  const coup = resoudre(pieces)[0];
  const b = await page.locator('button.piece').nth(coup.piece).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 8, b.y + b.height / 2 + 8, { steps: 3 });
  await page.setViewportSize(COUCHE);
  await page.locator('#pause').waitFor();
  await page.mouse.up();
  await page.setViewportSize(DEBOUT);
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  await attendreGo(page);
  await glisser(page, pieces, coup);
  await page.waitForFunction(() => !document.querySelector('#annuler').disabled || document.querySelector('#etapes li:nth-child(2)[aria-current]'), null, { timeout: 3000 });
  await fermer();
});

test('écran couché : le geste retour ne fait rien, puis remarche une fois le téléphone redressé', async () => {
  // iPhone et bouton du navigateur : un pas en arrière dans l'historique. Même deux d'affilée ne quittent pas l'écran.
  const { page, fermer } = await ouvrirCamion({}, { ...AU_DOIGT, viewport: DEBOUT });
  // Par l'accueil, comme un joueur : arrivé droit sur une adresse, le jeu ne retient pas le recul.
  await page.evaluate(() => { location.hash = ''; });
  await page.locator('#ecran-accueil').waitFor();
  await page.evaluate(() => { location.hash = 'chrono'; });
  await page.locator('#depart').click();
  await attendreGo(page);
  await page.setViewportSize(COUCHE);
  await page.locator('#pause').waitFor();
  const temps = await page.locator('#pause-temps').textContent();
  for (let i = 0; i < 4; i++) { await page.goBack(); await page.waitForTimeout(120); }
  await page.evaluate(() => history.go(-2));
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#question').evaluate((d) => d.open), false);
  assert.match(page.url(), /#course$/);
  assert.equal(await page.locator('#pause-temps').textContent(), temps);
  // Android : le geste arrive au guetteur, ici par Échap.
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(60); }
  assert.equal(await page.locator('#question').evaluate((d) => d.open), false);
  await page.setViewportSize(DEBOUT);
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  await attendreGo(page);
  assert.match(page.url(), /#course$/);
  await page.goBack();
  await page.locator('#question-titre', { hasText: 'Abandonner la série' }).waitFor();
  await page.locator('#question-non').click();
  await page.locator('#ecran-accueil').waitFor();
  assert.equal(await page.evaluate(() => location.hash), '');
  await fermer();
});

test('écran couché : à l’accueil et dans une liste, le geste retour ne quitte ni le jeu ni l’écran', async () => {
  for (const chemin of ['', '#tournees']) {
    const { page, fermer } = await ouvrir('', { ...AU_DOIGT, viewport: DEBOUT });
    if (chemin) { await page.evaluate((c) => { location.hash = c; }, chemin); await page.locator('#ecran-tournees').waitFor(); }
    const [adresse, vu] = [page.url(), () => page.evaluate(() => document.querySelector('main > section:not([hidden])').id)];
    const ecran = await vu();
    await page.setViewportSize(COUCHE);
    await page.locator('#paysage').waitFor();
    await page.waitForFunction(() => history.state?.garde);
    for (let i = 0; i < 3; i++) { await page.goBack(); await page.waitForTimeout(120); await page.keyboard.press('Escape'); }
    assert.equal(page.url(), adresse);
    await page.setViewportSize(DEBOUT);
    await page.waitForFunction(() => !history.state?.garde);
    assert.deepEqual([page.url(), await vu()], [adresse, ecran]);
    if (chemin) { await page.goBack(); await page.locator('#ecran-accueil').waitFor(); }
    await fermer();
  }
});

test('écran couché : tout se lit, même en texte agrandi et avec un long temps', async () => {
  for (const [viewport, taille] of [[COUCHE, 100], [{ width: 568, height: 320 }, 100], [{ width: 568, height: 320 }, 200], [COUCHE, 200]]) {
    for (const colorScheme of ['light', 'dark']) {
      const { page, fermer } = await ouvrirCamion({}, { ...AU_DOIGT, viewport: DEBOUT, colorScheme });
      await page.locator('#depart').click();
      await page.evaluate((t) => { document.documentElement.style.fontSize = `${t}%`; }, taille);
      await page.setViewportSize(viewport);
      await page.locator('#pause').waitFor();
      const ou = `${viewport.width}×${viewport.height}, ${taille} %, ${colorScheme}`;
      const mesure = await page.evaluate(() => {
        document.querySelector('#pause-temps').textContent = '12:34';
        const r = document.querySelector('#paysage'); r.scrollTop = 0;
        const f = r.querySelector('.fiche').getBoundingClientRect();
        const coupes = [...r.querySelectorAll('h1, p, b, span:not(.lu)')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent);
        const pause = document.querySelector('#pause').getBoundingClientRect();
        return { haut: f.top >= 0, cotes: f.left >= 0 && f.right <= innerWidth, basAtteint: f.bottom <= r.clientHeight || r.scrollHeight >= f.bottom, coupes, ligne: pause.top >= document.querySelector('#paysage-texte').getBoundingClientRect().bottom, defile: r.scrollHeight > r.clientHeight };
      });
      assert.deepEqual(mesure, { haut: true, cotes: true, basAtteint: true, coupes: [], ligne: true, defile: taille > 100 ? mesure.defile : false }, ou);
      await fermer();
    }
  }
});

test('camion, arrivée : colis géant, temps par colis, premier temps puis record battu ou non, à toutes les tailles', async () => {
  const cas = [
    [{ width: 320, height: 568 }, { compteurs: { livraisons: 23 } }, 'Expédié', /Premier temps à battre la prochaine fois \+2 indices offerts pour ta première série$/],
    [{ width: 412, height: 891 }, { series: { 'tournees-1': 3600000 }, cadeaux: ['chrono'] }, 'Record', /59 min \d\d s de mieux ancien temps\s: 60:00$/],
    [{ width: 360, height: 640 }, { series: { 'tournees-1': 1 }, cadeaux: ['chrono'] }, 'Expédié', /\d+ s de trop ton record\s: 0:00$/],
  ];
  await Promise.all(cas.map(async ([viewport, sauve, cachet, lignes]) => {
    const { page, erreurs, fermer } = await ouvrirCamion(sauve, { viewport, paliers: !sauve.series }); // les cadeaux sont coupés hors des essais des paliers
    const ou = `${viewport.width}×${viewport.height}`;
    await page.getByRole('button', { name: /^Série 1,/ }).click();
    await page.locator('#depart').click();
    await courir(page);
    assert.equal(await page.locator('#res-titre').textContent(), 'Cinq colis à bord\u00a0!', ou);
    assert.equal(await page.locator('#tampon b').textContent(), cachet, ou);
    assert.match(await mots(page, '#res-lignes'), lignes, ou);
    const total = await page.locator('#res-coups').textContent();
    const colis = await page.locator('.par-colis li b').allTextContents();
    assert.equal(colis.length, 5, ou);
    assert.equal(colis.reduce((n, d) => n + enSecondes(d), 0), enSecondes(total), `${ou} : ${colis} font ${total}`);
    const garde = await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')).series['tournees-1']);
    if (cachet === 'Record' || !sauve.series) assert.equal(Math.floor(garde / 1000), enSecondes(total), ou); else assert.equal(garde, 1, `${ou} : le record reste`);
    assert.deepEqual(await page.locator('.barre button:visible .n').allTextContents(), ['Série précédente', 'Série suivante', 'Recommencer', 'Les séries'], ou);
    assert.match(await page.locator('#victoire').getAttribute('aria-label'), new RegExp(`^Cinq colis à bord\\. Temps ${total}, tampon ${cachet}\\. Par colis\u00a0: `), ou);
    await verifierAccuse(page, '#victoire .accuse', ou);
    assert.deepEqual(erreurs, [], ou);
    await fermer();
  }));
});

test('camion, arrivée : repartir, série suivante, puis la liste, sans perdre la série choisie', async () => {
  const { page, fermer } = await ouvrirCamion();
  await page.locator('#depart').click();
  await courir(page);
  await page.locator('#rejouer').click();
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  assert.equal(await page.locator('#sous-titre').textContent(), 'Tournées · série 1');
  assert.equal(await page.locator('#victoire').isVisible(), false);
  assert.equal(await page.locator('#temps').textContent(), '0:00');
  await courir(page);
  await page.locator('#suivant').click();
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  assert.equal(await page.locator('#sous-titre').textContent(), 'Tournées · série 2');
  await courir(page);
  await page.locator('#vers-chapitre').click();
  await page.locator('#series button').first().waitFor();
  assert.equal(await page.locator('#series [aria-pressed=true] b').textContent(), '2');
  assert.equal(await page.locator('#depart').textContent(), 'Départ');
  // La victoire d'un niveau retrouve ses boutons après une arrivée.
  await page.evaluate(() => { location.hash = 'jeu/1'; });
  await page.locator('.piece').first().waitFor();
  await page.waitForTimeout(150);
  await resoudreNiveau(page, 1);
  await page.locator('#victoire.posee').waitFor();
  assert.deepEqual(await page.locator('.barre button:visible .n').allTextContents(), ['Rejouer', 'Niveau suivant', 'Solution', '1 livré']);
  assert.equal(await page.locator('.par-colis').count(), 0);
  await fermer();
});

test('camion, arrivée : à la vingtième série, « Série suivante » pâle et aucun vide sous le colis', async () => {
  await Promise.all([[320, 568], [412, 891]].map(async ([width, height]) => {
    const { page, fermer } = await ouvrirCamion({}, { viewport: { width, height } });
    await page.getByRole('button', { name: /^Série 20,/ }).click();
    await page.locator('#depart').click();
    await courir(page);
    assert.deepEqual(await page.locator('.barre button:visible .n').allTextContents(), ['Série précédente', 'Série suivante', 'Recommencer', 'Les séries']);
    assert.equal(await page.locator('#suivant').isDisabled(), true, 'rien après la vingtième');
    const [a, b, c, d] = await page.locator('.barre button:visible').evaluateAll((l) => l.map((x) => x.getBoundingClientRect().top));
    assert.ok(a === b && c === d && c > a, 'deux rangées de deux');
    // Un temps de plus d'une heure : le plus long que l'étiquette ait à porter.
    await page.evaluate(() => { const c = document.querySelector('#res-coups'); c.textContent = '112:34'; c.style.setProperty('--signes', 6); });
    await verifierAccuse(page, '#victoire .accuse', `${width}×${height}`);
    await fermer();
  }));
});

test('bout du dépôt : l’accueil et la fin de partie proposent toujours une suite', async () => {
  // Cent niveaux livrés, un seul sans Express, le Dépôt 2 encore vu comme fermé n'existe plus à ce stade : c'est le mode Palettes, au bout de ses cent, qui le montre.
  const pleins = (l, sauf) => ({ ...scoresDe(l, 100), ...(sauf ? { [sauf]: l[sauf - 1].m + 1 } : {}) });
  const o = await ouvrirDepots({ meilleurs: pleins(niveaux, 37), palettes: pleins(palettes), rideau: false });
  assert.equal(await o.page.locator('#jouer').textContent(), 'Améliorer');
  assert.equal(await o.page.locator('#reprise').textContent(), '37');
  assert.doesNotMatch(await o.page.locator('#bilan-tournee').textContent(), /à livrer/, 'pas de « 0 à livrer »');
  await o.page.locator('#jouer').click();
  await o.page.waitForFunction(() => location.hash === '#jeu/37');
  await o.fermer();

  // Tout en Express : il ne reste qu'à tirer au hasard, et le second bouton du même nom disparaît.
  const h = await ouvrirDepots({ meilleurs: pleins(niveaux), rideau: false });
  assert.equal(await h.page.locator('#jouer').textContent(), 'Au hasard');
  assert.equal(await h.page.locator('#hasard').isVisible(), false);
  await h.page.locator('#jouer').click();
  await h.page.locator('#titre', { hasText: 'Au hasard' }).waitFor();
  await h.fermer();

  // Palettes, dernier du Dépôt 2 : rien après, un colis à améliorer.
  const deux = (await import('../levels-palettes-2.json', { with: { type: 'json' } })).default;
  const fin = { ...scoresDe(palettes, 100), ...Object.fromEntries(deux.map((n, i) => [101 + i, n.m])) };
  const p = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 60), palettes: { ...fin, 150: deux[49].m + 1 }, depot: 2, rideau: false }, {}, '#pal/200');
  await p.page.locator('#plateau .piece').first().waitFor();
  let etat = lireNiveau(deux[99].g);
  for (const coup of resoudre(etat)) { await glisser(p.page, etat, coup); etat = jouer(etat, coup); }
  await p.page.locator('#suivant', { hasText: 'Améliorer' }).click({ timeout: 10000 });
  await p.page.waitForFunction(() => location.hash === '#pal/150');
  await p.fermer();
});

test('niveaux non chargés : une fiche, puis un seul bouton au centre pour réessayer', async () => {
  const contexte = await navigateur.newContext({ viewport: { width: 320, height: 568 }, serviceWorkers: 'block' });
  const page = await contexte.newPage();
  let coupee = true;
  await page.route('**/levels.json', (r) => (coupee ? r.abort() : r.continue()));
  await page.goto(url);
  await page.locator('#question', { hasText: 'Niveaux non chargés' }).waitFor();
  await page.keyboard.press('Escape'); // toucher à côté ou revenir en arrière ferme la fiche
  assert.deepEqual(await page.locator('button:visible').evaluateAll((l) => l.map((b) => b.textContent.trim())), ['Réessayer']);
  coupee = false;
  await page.locator('#reessayer').click();
  await page.locator('#apercu svg').first().waitFor();
  await contexte.close();
});

test('petites cartes : une jauge pleine n’a pas de trait au bout, les colonnes étroites ne se chevauchent pas', async () => {
  const { page, fermer } = await ouvrirDepots({ meilleurs: scoresDe(niveaux, 100), palettes: scoresDe(palettes, 40) }, { viewport: { width: 320, height: 568 } }, '#stats');
  await page.locator('#volets button').nth(1).click();
  const chocs = await page.locator('.mode-stat:visible').evaluateAll((l) => l.filter((e) => { const [b, s] = [...e.querySelectorAll('b, span')].map((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); }); return b.right > s.left && s.right > b.left && b.bottom > s.top + 1 && s.bottom > b.top + 1; }).map((e) => e.textContent));
  assert.deepEqual(chocs, []);
  const pleine = (part) => page.locator('.mode-stat .jauge').first().evaluate((e, p) => { e.style.setProperty('--part', p); return getComputedStyle(e).backgroundImage; }, part);
  assert.match(await pleine(0.5), /- 2px/);
  assert.doesNotMatch(await pleine(1), /- 2px/);
  await fermer();
});

test('tutoriel : « Passer » reste lisible en clair comme en sombre', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const { page, fermer } = await ouvrir('#jeu/1', { tuto: true, viewport: { width: 412, height: 891 }, colorScheme });
    const passer = page.locator('#ecran-jeu .guide button:visible').first();
    await passer.waitFor();
    // Le fond est dessiné par ::before : c'est lui, et non le bouton transparent, qui doit trancher avec le texte.
    const rapport = await passer.evaluate((b) => {
      const clarte = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((n) => n / 255).map((n) => (n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const [a, z] = [clarte(getComputedStyle(b).color), clarte(getComputedStyle(b, '::before').backgroundColor)].sort((x, y) => y - x);
      return (a + 0.05) / (z + 0.05);
    });
    assert.ok(rapport >= 4.5, `${colorScheme} : ${rapport.toFixed(2)}`);
    await fermer();
  }
});

// Vingt séries du même plateau fragile : un seul coup de la caisse rouge suffit à le bloquer.
const FRAGILE = fragiles[0];
const BLOQUANT = coupsPossibles(lireNiveau(FRAGILE.g)).find((c) => lireNiveau(FRAGILE.g)[c.piece].fragile && !resoudre(jouer(lireNiveau(FRAGILE.g), c)));
async function ouvrirFragile(sauve = {}, options = {}) {
  const o = await ouvrirCamion({ fragiles: { 1: FRAGILE.m }, ...sauve }, options);
  await o.page.route('**/levels-fragiles.json', (route) => route.fulfill({ json: fragiles.map((_, i) => ({ ...FRAGILE, a: i + 1 })) }));
  await o.page.reload();
  await o.page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
  await o.page.locator('#onglets button', { hasText: 'Fragile' }).click();
  return o;
}
async function livrerFragile(page, rang) {
  await page.locator(`#etapes li:nth-child(${rang})[aria-current]`).waitFor();
  await attendreGo(page);
  let plateau = lireNiveau(FRAGILE.g);
  for (const coup of resoudre(plateau)) { await glisser(page, plateau, coup); plateau = jouer(plateau, coup); }
}
async function bloquerFragile(page, rang) {
  await page.locator(`#etapes li:nth-child(${rang})[aria-current]`).waitFor();
  await attendreGo(page);
  await glisser(page, lireNiveau(FRAGILE.g), BLOQUANT);
}
const boutonsBarre = (page) => page.locator('.barre button:visible .n').allInnerTexts();

test('camion, colis raté : croix, pénalité, chrono arrêté, « Continuer », puis l’arrivée incomplète et la liste', async () => {
  const cas = [[{ width: 320, height: 568 }, 'light', {}], [{ width: 360, height: 640 }, 'dark', { series: { 'fragiles-1': 71000 } }], [{ width: 412, height: 891 }, 'dark', {}]];
  await Promise.all(cas.map(async ([viewport, colorScheme, sauve]) => {
    const { page, fermer } = await ouvrirFragile(sauve, { viewport, colorScheme });
    const ou = `${viewport.width}×${viewport.height}`;
    await page.getByRole('button', { name: /^Série 1,/ }).click();
    await page.locator('#depart').click();
    await livrerFragile(page, 1);
    await bloquerFragile(page, 2);
    await page.locator('#continuer').waitFor();
    const fige = await page.locator('#temps').textContent();
    assert.ok(enSecondes(fige) >= 30 && enSecondes(fige) < 45, `${ou} : ${fige}`);
    assert.deepEqual(await page.locator('#etapes li b').allTextContents().then((l) => l.slice(1)), ['raté', '3', '4', '5'], ou);
    assert.match(await mots(page, '#guide'), /^Colis raté · \+30 s La caisse fragile ne bouge qu’une fois\. Ainsi placée, elle bloque le colis\.$/i, ou);
    assert.deepEqual(await boutonsBarre(page), ['Continuer', 'Abandonner'], ou);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'continuer', ou);
    assert.equal(await page.locator('button.piece:enabled').count(), 0, ou);
    // Une croix sur la case, une sur le colis : chacune couvre ce qu'elle barre.
    const croix = await page.evaluate(() => ['#etapes li:nth-child(2)', 'button.piece.express'].map((q) => {
      const [c, b] = [document.querySelector(`${q} .croix`).getBoundingClientRect(), document.querySelector(q).getBoundingClientRect()];
      const haut = parseFloat(getComputedStyle(document.querySelector(q), '::before').height) || b.height; // la case de la piste, sans son texte
      return Math.abs(c.width - b.width) <= 2 && Math.abs(c.height - haut) <= 2 && Math.abs(c.top - b.top) <= 2;
    }));
    assert.deepEqual(croix, [true, true], ou);
    const tient = await page.evaluate(() => {
      const [g, b, p] = ['#guide', '.barre', '#plateau'].map((q) => document.querySelector(q).getBoundingClientRect());
      return { defile: document.documentElement.scrollHeight > innerHeight, dessous: g.top >= p.bottom - 1, dessus: g.bottom <= b.top + 1, coupe: [...document.querySelectorAll('#guide p, #guide b, #guide span')].filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 1).length, bouton: document.querySelector('#continuer').getBoundingClientRect().height >= 48 };
    });
    assert.deepEqual(tient, { defile: false, dessous: true, dessus: true, coupe: 0, bouton: true }, ou);
    await page.waitForTimeout(1300);
    assert.equal(await page.locator('#temps').textContent(), fige, `${ou} : chrono arrêté`);
    await page.locator('#continuer').click();
    await page.locator('#decompte', { hasText: '3' }).waitFor();
    assert.equal(await page.locator('#temps').textContent(), fige, ou);
    assert.deepEqual(await page.locator('#etapes li b').allTextContents().then((l) => l.slice(1)), ['raté', 'ici', '4', '5'], ou);
    assert.deepEqual(await boutonsBarre(page), ['Annuler', viewport.height < 640 ? 'Refaire' : 'Recommencer', 'Pause', 'Abandonner'], ou);
    assert.equal(await page.locator('button.piece .croix').count(), 0, ou);
    // La pastille « 1× » dépasse de sa caisse : elle trahirait sa place par-dessus le cache.
    const pastille = () => page.locator('button.piece.unique').evaluate((b) => getComputedStyle(b, '::after').display);
    assert.equal(await pastille(), 'none', ou);
    await attendreGo(page);
    assert.notEqual(await pastille(), 'none', ou);
    await livrerFragile(page, 3);
    await livrerFragile(page, 4);
    // Le cinquième raté : « Continuer » mène droit à l'arrivée, sans décompte.
    await bloquerFragile(page, 5);
    await page.locator('#continuer').click();
    await page.locator('#victoire.posee').waitFor();
    assert.equal(await page.locator('#decompte').isVisible(), false, ou);
    assert.equal(await page.locator('#res-titre').textContent(), '3 colis à bord sur 5', ou);
    assert.equal(await page.locator('#tampon b').textContent(), 'Incomplet', ou);
    assert.deepEqual(await page.locator('.par-colis li b').allTextContents().then((l) => l.map((x) => x === 'raté')), [false, true, false, false, true], ou);
    assert.equal(await page.locator('.par-colis .croix').count(), 2, ou);
    assert.match(await mots(page, '#res-lignes'), sauve.series ? /\+1:00 de pénalité Colis 2 et 5 bloqués par la caisse fragile Temps non retenu ton record reste 1:11$/ : /\+1:00 de pénalité Colis 2 et 5 bloqués par la caisse fragile Temps non retenu Refais la série sans raté$/, ou);
    assert.match(await page.locator('#victoire').getAttribute('aria-label'), /^3 colis à bord sur 5\. Temps 1:\d\d, tampon Incomplet\. /, ou);
    assert.ok(await page.locator('#victoire').evaluate((v) => v.classList.contains('defaite')), ou);
    await verifierAccuse(page, '#victoire .accuse', ou);
    const garde = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('rush-parcels')); return { series: p.series, r: p.ratees['fragiles-1']?.r }; });
    assert.deepEqual(garde, sauve.series ? { series: sauve.series, r: undefined } : { series: {}, r: [2, 5] }, ou);
    await page.locator('#vers-chapitre').click();
    await page.locator('#series button').first().waitFor();
    assert.equal(await page.locator('#bilan-series').textContent(), sauve.series ? '1' : '0', ou);
    if (!sauve.series) assert.match(await page.locator('#series button').first().getAttribute('aria-label'), /^Série 1, 2 colis ratés, temps 1:\d\d non retenu$/, ou);
    await fermer();
  }));
});

test('camion, colis raté : une série propre après une ratée retrouve le colis porté et le cachet', async () => {
  const { page, fermer } = await ouvrirFragile({ ratees: { 'fragiles-1': { t: 98000, r: [2] } } });
  await page.getByRole('button', { name: /^Série 1,/ }).click();
  await page.locator('#depart').click();
  for (let k = 1; k <= 4; k++) await livrerFragile(page, k);
  await bloquerFragile(page, 5);
  await page.locator('#continuer').click();
  await page.locator('#victoire.defaite.posee').waitFor();
  await page.locator('#rejouer').click();
  for (let k = 1; k <= 5; k++) await livrerFragile(page, k);
  await page.locator('#victoire.posee').waitFor();
  assert.equal(await page.locator('#tampon b').textContent(), 'Expédié');
  assert.ok(await page.locator('#victoire').evaluate((v) => !v.classList.contains('defaite') && v.style.getPropertyValue('--colis') !== ''));
  await verifierAccuse(page, '#victoire .accuse', 'série propre');
  const p = await page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));
  assert.deepEqual([Object.keys(p.series), p.ratees], [['fragiles-1'], {}]);
  await fermer();
});

test('camion, colis raté : ni Annuler ni Recommencer ne le rattrapent, et la fiche d’abandon non plus', async () => {
  for (const geste of ['#annuler', '#recommencer']) {
    const { page, fermer } = await ouvrirFragile({ confirmer: false });
    await page.locator('#depart').click();
    await livrerFragile(page, 1); // au premier colis, « Recommencer » relance toute la série : il n'y a rien à rattraper
    await bloquerFragile(page, 2);
    await page.locator(geste).click({ timeout: 250 }); // avant la réponse du solveur
    await page.locator('#continuer').waitFor();
    assert.ok(await page.locator('button.piece.unique.usee').count() === 1, `${geste} : la caisse est restée où on l’a mise`);
    assert.equal(await page.locator('#etapes li').nth(1).locator('b').textContent(), 'raté', geste);
    // Partir est encore un abandon : la fiche le dit, et « Reprendre » dedans laisse le colis raté tel quel.
    await page.locator('#retour').click();
    await page.locator('#question-titre', { hasText: 'Abandonner la série' }).waitFor();
    await page.locator('#question-oui').click();
    await page.waitForTimeout(900);
    assert.deepEqual([await page.locator('#continuer').isVisible(), await page.locator('#decompte').isVisible()], [true, false], geste);
    await page.locator('#continuer').click();
    await page.locator('#decompte', { hasText: '3' }).waitFor();
    assert.deepEqual((await page.locator('#etapes li b').allTextContents()).slice(1), ['raté', 'ici', '4', '5'], geste);
    await fermer();
  }
});

test('camion, premier colis bloqué puis « Recommencer » avant la croix : la série repart de zéro, sans raté', async () => {
  const { page, fermer } = await ouvrirFragile({ confirmer: false });
  await page.locator('#depart').click();
  await bloquerFragile(page, 1);
  await page.locator('#recommencer').click({ timeout: 250 }); // avant la réponse du solveur, qui ne doit pas tomber sur la série neuve
  await page.locator('#decompte', { hasText: '3' }).waitFor();
  assert.equal(await page.locator('#temps').textContent(), '0:00');
  await attendreGo(page);
  assert.deepEqual(await page.locator('#etapes li b').allTextContents(), ['ici', '2', '3', '4', '5']);
  assert.equal(await page.locator('#continuer').isVisible(), false);
  assert.equal(await page.locator('button.piece.unique.usee').count(), 0);
  await fermer();
});

test('camion, colis raté puis téléphone couché : pas de décompte derrière le rideau, « Continuer » attend', async () => {
  for (const attendre of [true, false]) { // couché après l'arrêt, ou juste après le coup, avant la réponse du solveur
    const { page, fermer } = await ouvrirFragile({}, { ...AU_DOIGT, viewport: DEBOUT });
    await page.locator('#depart').click();
    await bloquerFragile(page, 1);
    if (attendre) await page.locator('#continuer').waitFor();
    await page.setViewportSize(COUCHE);
    await page.locator('#pause').waitFor();
    await page.waitForFunction(() => document.querySelector('#pause-temps').textContent >= '0:30');
    await page.waitForTimeout(900);
    await page.setViewportSize(DEBOUT);
    await page.locator('#continuer').waitFor();
    await page.waitForTimeout(900);
    assert.equal(await page.locator('#decompte').isVisible(), false);
    assert.ok(enSecondes(await page.locator('#temps').textContent()) < 40);
    await page.locator('#continuer').click();
    await page.locator('#etapes li:nth-child(2)[aria-current]').waitFor();
    await attendreGo(page);
    await fermer();
  }
});

test('liste du camion : une série avec un raté se voit sans compter, et tout tient à chaque taille', async () => {
  const series = { 'fragiles-1': 71000, 'fragiles-3': 124000, 'fragiles-5': 171000 };
  const ratees = { 'fragiles-2': { t: 38000, r: [2] }, 'fragiles-4': { t: 743000, r: [1, 2, 3, 4, 5] } };
  await Promise.all([[320, 568], [360, 640], [360, 740], [412, 891], [1280, 800]].map(async ([width, height]) => {
    const { page, fermer } = await ouvrirFragile({ series, ratees }, { viewport: { width, height } });
    const ou = `${width}×${height}`;
    assert.equal(await page.locator('#bilan-series').textContent(), '3', ou);
    assert.equal(await page.locator('#chrono-meilleur').textContent(), '1:11 · série 1', ou);
    assert.equal(await page.locator('#chrono-cumul').textContent(), '6:06', ou);
    assert.deepEqual(await page.locator('#avancee-chrono i').evaluateAll((l) => l.slice(0, 6).map((i) => i.className)), ['livre', 'manque', 'livre', 'manque', 'livre', 'suivant'], ou);
    const [deux, quatre] = [page.locator('#series button').nth(1), page.locator('#series button').nth(3)];
    assert.equal(await deux.getAttribute('aria-label'), 'Série 2, 1 colis raté, temps 0:38 non retenu', ou);
    assert.equal(await quatre.getAttribute('aria-label'), 'Série 4, 5 colis ratés, temps 12:23 non retenu', ou);
    assert.deepEqual([await deux.locator('.cinq i').count(), await deux.locator('.cinq .manque').count(), await quatre.locator('.cinq .manque').count()], [5, 1, 5], ou);
    const deborde = await page.locator('#series button').evaluateAll((l) => l.filter((b) => { const r = b.getBoundingClientRect(); return r.height < 48 || [...b.children].some((e) => { const x = e.getBoundingClientRect(); return x.top < r.top + 1 || x.bottom > r.bottom - 1 || x.left < r.left + 1 || x.right > r.right - 1; }); }).map((b) => b.textContent));
    assert.deepEqual(deborde, [], ou);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} défile`);
    await deux.click();
    assert.equal(await page.locator('#ligne-temps').isVisible(), false, ou);
    // Choisie, la case prend un cadre épais de 5 px : les cinq petits colis restent dedans.
    const dedans = await deux.evaluate((b) => { const [r, c] = [b, b.querySelector('.cinq')].map((e) => e.getBoundingClientRect()); return Math.min(c.left - r.left, r.right - c.right, r.bottom - c.bottom); });
    assert.ok(dedans >= 5, `${ou} : ${dedans} px du bord`);
    await fermer();
  }));
});

test('camion, colis raté en texte agrandi : le plateau et la croix restent grands, rien n’est coupé, « raté » d’un seul tenant', async () => {
  await Promise.all([[{ width: 206, height: 445 }, false], [DEBOUT, true]].map(async ([viewport, police]) => {
    const { page, fermer } = await ouvrirFragile({}, { viewport });
    if (police) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Page.enable');
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    }
    const ou = police ? 'police doublée' : 'zoom à 200 %';
    await page.locator('#depart').click();
    for (let k = 1; k <= 5; k++) {
      await bloquerFragile(page, k);
      await page.locator('#continuer').waitFor();
      if (k === 1) {
        assert.ok(await page.locator('#plateau').evaluate((p) => p.getBoundingClientRect().width > innerWidth * 0.75), ou);
        assert.deepEqual(await page.evaluate(COUPES), [], ou);
        const reste = await page.evaluate(() => { scrollTo(0, 1e6); return document.querySelector('.barre').getBoundingClientRect().top - document.querySelector('#guide').getBoundingClientRect().bottom; });
        assert.ok(reste >= 0, `${ou} : la barre cache ${-reste} px de la fiche`);
      }
      await page.locator('#continuer').click();
    }
    await page.locator('#victoire.posee').waitFor();
    const lignes = await page.locator('.par-colis b').evaluateAll((l) => l.map((b) => { const r = document.createRange(); r.selectNodeContents(b); return [r.getClientRects().length, b.scrollWidth <= b.clientWidth + 1]; }));
    assert.deepEqual(lignes, Array(5).fill([1, true]), ou);
    assert.deepEqual(await page.evaluate(COUPES), [], ou);
    await fermer();
  }));
});

const placesCaisses = (page) => page.locator('button.piece').evaluateAll((l) => l.map((b) => ['--x', '--y'].map((v) => b.style.getPropertyValue(v)).join(',')).join(' '));
// En pause : le cache dit « En pause », rien ne se joue, le temps ne bouge plus.
// Les deux traits disent la pause ; le chronomètre, lui, ne sert qu'à montrer un temps (décidé par Antoni).
const SIGNE_PAUSE = /^M560-200v-560/;
async function verifierPause(page, ou) {
  await page.locator('#decompte', { hasText: 'En pause' }).waitFor({ timeout: 3000 });
  const fige = await page.locator('#temps').textContent();
  const vu = await page.evaluate(() => {
    const [d, p] = ['#decompte', '#plateau'].map((q) => document.querySelector(q)); const t = document.createRange(); t.selectNodeContents(d);
    const [c, q, r] = [d.getBoundingClientRect(), p.getBoundingClientRect(), t.getBoundingClientRect()];
    return { couvre: c.width >= p.clientWidth && c.height >= p.clientHeight, dedans: r.left >= q.left && r.right <= q.right, icone: d.querySelectorAll('svg').length, jouables: document.querySelectorAll('button.piece:enabled').length };
  });
  assert.deepEqual(vu, { couvre: true, dedans: true, icone: 1, jouables: 0 }, ou);
  assert.match(await page.locator('#decompte svg path').getAttribute('d'), SIGNE_PAUSE, `${ou} : les deux traits`);
  // Bon coupé : tout tient dans l'étiquette, et l'étiquette dans le plateau.
  const bon = await page.evaluate(() => {
    const [b, p, ...l] = ['#decompte > span', '#plateau', '#decompte svg', '#decompte b'].map((q) => document.querySelector(q)?.getBoundingClientRect());
    const dans = (x, y) => x && y && x.left >= y.left - 1 && x.right <= y.right + 1 && x.top >= y.top - 1 && x.bottom <= y.bottom + 1;
    return dans(b, p) && l.every((x) => dans(x, b));
  });
  assert.equal(bon, true, `${ou} : le bon coupé tient dans le plateau`);
  await page.waitForTimeout(2300);
  assert.equal(await page.locator('#temps').textContent(), fige, `${ou} : chrono arrêté`);
  assert.equal(await page.locator('#decompte').textContent().then((x) => x.trim()), 'En pause', ou);
  return fige;
}
async function verifierReprise(page, fige, ou) {
  await page.locator('#decompte', { hasText: '3' }).waitFor({ timeout: 3000 });
  assert.equal(await page.locator('#temps').textContent(), fige, `${ou} : le décompte n’est pas compté`);
  await attendreGo(page);
  await page.waitForTimeout(1300);
  const ecart = enSecondes(await page.locator('#temps').textContent()) - enSecondes(fige);
  assert.ok(ecart >= 1 && ecart <= 3, `${ou} : reparti de ${fige}, ${ecart} s plus tard`);
}
async function partirEtJouer(options) {
  const o = await ouvrirCamion({}, options);
  // Depuis l'accueil, comme un joueur : entré par l'adresse, le geste retour n'aurait nulle part où revenir.
  await o.page.goto(url);
  await o.page.locator('[data-vue="defis"]').click();
  await o.page.locator('#lignes-camion button[data-mode=tournees]').click();
  await o.page.locator('#depart').click();
  await attendreGo(o.page);
  const plateau = lireNiveau(niveaux[0].g);
  o.depart = await placesCaisses(o.page);
  await glisser(o.page, plateau, coupsPossibles(plateau).find((c) => !estResolu(jouer(plateau, c))));
  await o.page.waitForFunction((d) => [...document.querySelectorAll('button.piece')].map((b) => ['--x', '--y'].map((v) => b.style.getPropertyValue(v)).join(',')).join(' ') !== d, o.depart);
  return o;
}
const QUITTER = { bouton: (p) => p.locator('.actions:visible .sortir').click(), flèche: (p) => p.locator('#retour').click(), 'geste retour': (p) => p.evaluate(() => history.back()) };

test('camion, fiche ouverte : chrono en pause, plateau caché, puis un décompte ; les coups joués restent', async () => {
  const tailles = [{ width: 320, height: 568 }, { width: 1280, height: 800 }, { width: 412, height: 891 }];
  await Promise.all(Object.entries(QUITTER).map(async ([nom, quitter], i) => {
    const { page, fermer } = await partirEtJouer({ viewport: tailles[i], colorScheme: i % 2 ? 'dark' : 'light' });
    const places = await placesCaisses(page);
    await quitter(page);
    await page.waitForFunction(() => document.querySelector('#question').open, null, { timeout: 3000 }).catch(() => assert.fail(`${nom} : pas de fiche`));
    assert.match(await page.locator('#question-titre').textContent(), /^Abandonner la série/, nom);
    const fige = await verifierPause(page, nom);
    // La fiche monte du bas : sur un petit écran, elle couvrait la moitié du mot.
    const libre = await page.evaluate(() => document.querySelector('#question').getBoundingClientRect().top - document.querySelector('#decompte > span').getBoundingClientRect().bottom);
    assert.ok(libre >= 0, `${nom} : « En pause » dépasse sous la fiche de ${-libre} px`);
    await page.locator('#question-oui').click();
    await verifierReprise(page, fige, nom);
    assert.equal(await placesCaisses(page), places, `${nom} : les coups joués restent`);
    await fermer();
  }));
});

test('camion, « Recommencer » : au premier colis la série repart de zéro, aux suivants le temps est gardé', async () => {
  await Promise.all([1, 2].flatMap((colis) => ['#question-oui', '#question-non'].map(async (reponse) => {
    const ou = `colis ${colis}, ${reponse}`;
    const { page, fermer, depart } = await partirEtJouer();
    if (colis === 2) {
      await page.locator('#annuler').click();
      let plateau = lireNiveau(niveaux[0].g);
      await page.waitForFunction((d) => [...document.querySelectorAll('button.piece')].map((b) => ['--x', '--y'].map((v) => b.style.getPropertyValue(v)).join(',')).join(' ') === d, depart);
      for (const coup of resoudre(plateau)) { await glisser(page, plateau, coup); plateau = jouer(plateau, coup); }
      await page.locator('#etapes li:nth-child(2)[aria-current]').waitFor();
      await attendreGo(page);
      plateau = lireNiveau(niveaux[0].g);
      await glisser(page, plateau, coupsPossibles(plateau).find((c) => !estResolu(jouer(plateau, c))));
      await page.waitForFunction((d) => [...document.querySelectorAll('button.piece')].map((b) => ['--x', '--y'].map((v) => b.style.getPropertyValue(v)).join(',')).join(' ') !== d, depart);
    }
    await page.waitForFunction(() => document.querySelector('#temps').textContent >= '0:02'); // un chrono gardé doit se distinguer d'un chrono remis à zéro
    const places = await placesCaisses(page);
    await page.locator('#recommencer').click();
    assert.match(await page.locator('#question-titre').textContent(), colis === 1 ? /^Recommencer la série/ : /^Recommencer ce colis/, ou);
    assert.equal(/repart de zéro/.test(await page.locator('#question-texte').textContent()), colis === 1, ou);
    const fige = await verifierPause(page, ou);
    await page.locator(reponse).click();
    await verifierReprise(page, colis === 1 && reponse === '#question-oui' ? '0:00' : fige, ou);
    assert.equal(await placesCaisses(page), reponse === '#question-oui' ? depart : places, ou);
    assert.equal(await page.locator('#etapes li[aria-current]').evaluate((l) => [...l.parentElement.children].indexOf(l)), colis - 1, ou);
    await fermer();
  })));
});

test('camion, « Recommencer » sans question : au premier colis, la série repart aussi de zéro', async () => {
  const { page, fermer } = await ouvrirCamion({ confirmer: false });
  await page.locator('#depart').click();
  await attendreGo(page);
  const plateau = lireNiveau(niveaux[0].g);
  await glisser(page, plateau, coupsPossibles(plateau).find((c) => !estResolu(jouer(plateau, c))));
  await page.waitForFunction(() => document.querySelector('#temps').textContent >= '0:02');
  await page.locator('#recommencer').click();
  await verifierReprise(page, '0:00', 'sans question');
  await fermer();
});

test('camion, plateau quitté : la série est annulée, y revenir mène à la liste, rien n’est noté', async () => {
  const la = { bouton: 'accueil', flèche: 'chrono', 'geste retour': 'accueil' };
  const choix = { bouton: '#question-non', flèche: '#question-milieu', 'geste retour': '#question-non' };
  await Promise.all(Object.entries(QUITTER).map(async ([nom, quitter]) => {
    const { page, fermer } = await partirEtJouer();
    await quitter(page);
    await page.locator(choix[nom]).click();
    await page.locator(`#ecran-${la[nom]}`).waitFor();
    const pas = await page.evaluate(() => history.length);
    await page.evaluate(() => { location.hash = 'course'; });
    await page.locator('#ecran-chrono').waitFor();
    assert.equal(await page.locator('#question').evaluate((q) => q.open), false, nom);
    assert.deepEqual(await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('rush-parcels')); return [p.series ?? {}, p.ratees ?? {}]; }), [{}, {}], nom);
    // Remplacée, pas ajoutée : sinon le geste retour tournerait en rond entre la liste et la série annulée.
    assert.ok(await page.evaluate(() => history.length) <= pas + 1, nom);
    await fermer();
  }));
});

test('camion, appli en arrière-plan : en pause, puis un décompte au retour, fiche ouverte comprise', async () => {
  const montrer = (page, etat) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, etat);
  await Promise.all([false, true].map(async (fiche) => {
    const { page, fermer } = await partirEtJouer();
    if (fiche) await page.locator('#retour').click();
    await montrer(page, 'hidden');
    const fige = await verifierPause(page, `fiche ${fiche}`);
    await montrer(page, 'visible');
    if (fiche) { await verifierPause(page, 'revenu, fiche encore ouverte'); await page.locator('#question-oui').click(); }
    await verifierReprise(page, fige, `fiche ${fiche}`);
    await fermer();
  }));
});

// ---------- Atelier de test ----------
const ATELIER = { medailles: true, habits: true, paliers: true, rappel: true };
async function enModeTest(options = {}) {
  const o = await ouvrir('', { ...ATELIER, ...options });
  await o.page.evaluate(() => localStorage.setItem('rush-parcels-test', '1'));
  await o.page.reload();
  return o;
}
const sauvegarde = (page) => page.evaluate(() => localStorage.getItem('rush-parcels'));
async function auAtelier(page, onglet) {
  await page.evaluate(() => { location.hash = 'reglages'; });
  await page.locator('#ouvrir-atelier').click();
  await page.locator('#ecran-atelier').waitFor();
  await page.locator('#onglets-atelier button', { hasText: onglet }).click();
}
const choisir = (page, nom) => page.locator('#atelier-boutons').getByRole('button', { name: nom, exact: true }).click();

test('atelier de test : introuvable hors mode test', async () => {
  const { page, fermer } = await ouvrir('#reglages');
  assert.equal(await page.locator('#ouvrir-atelier').isVisible(), false);
  await page.evaluate(() => { location.hash = 'atelier'; });
  await page.locator('#ecran-accueil').waitFor();
  assert.equal(await page.locator('#ecran-atelier').isVisible(), false);
  await fermer();
});

test('atelier de test : « Fin de chapitre » se joue en un colis, puis la partie revient telle quelle', async () => {
  const { page, fermer } = await enModeTest();
  const avant = await sauvegarde(page);
  await auAtelier(page, 'Jeu');
  await choisir(page, 'Fin de chapitre');
  await page.locator('#bandeau-atelier').waitFor();
  // La pastille paraît avant le chargement des niveaux : attendre le titre, pas seulement elle.
  await page.locator('#titre', { hasText: 'Niveau 20' }).waitFor();
  assert.equal(await page.locator('#titre').textContent(), 'Niveau 20');
  assert.notEqual(await sauvegarde(page), avant);
  await resoudreNiveau(page, 20);
  await page.locator('#suivant').click();
  await page.locator('#rideau:not([hidden])').waitFor();
  await page.locator('#rideau').click();
  // Camion et Sans faute sont ouverts avant le 20e colis : finir le chapitre les agrandit, et le second rideau le dit.
  await page.locator('#rideau.attend', { hasText: 'séries' }).click();
  await page.locator('#rideau').waitFor({ state: 'hidden' });
  await page.locator('#retour-atelier').click();
  await page.locator('#ecran-accueil, #ecran-jeu').first().waitFor({ state: 'attached' });
  await page.waitForFunction(() => localStorage.getItem('rush-parcels-atelier') === null);
  assert.equal(await sauvegarde(page), avant);
  assert.equal(await page.locator('#bandeau-atelier').isVisible(), false);
  await fermer();
});

test('atelier de test : un bouton qui joue ne laisse aucune trace, et l’onglet reste ouvert', async () => {
  const { page, fermer } = await enModeTest();
  const avant = await sauvegarde(page);
  await auAtelier(page, 'Écrans');
  await choisir(page, 'Victoire Express');
  await page.locator('#choix-victoire:not([hidden])').waitFor({ timeout: 15000 });
  assert.notEqual(await sauvegarde(page), avant);
  await page.evaluate(() => { location.hash = 'atelier'; });
  await page.waitForFunction(() => localStorage.getItem('rush-parcels-atelier') === null);
  await page.locator('#ecran-atelier').waitFor();
  assert.equal(await sauvegarde(page), avant);
  assert.equal(await page.locator('#onglets-atelier button[aria-pressed="true"]').textContent(), 'Écrans');
  await fermer();
});

test('atelier de test : « Série de 2 jours », le colis du jour livré ouvre la prime', async () => {
  const { page, fermer } = await enModeTest();
  await auAtelier(page, 'Jour');
  await choisir(page, 'Série de 2 jours');
  await page.locator('#bandeau-atelier').waitFor();
  const date = await page.evaluate(() => location.hash.split('/')[1]);
  let pieces = lireNiveau(colisDuJour(date).g);
  for (const coup of resoudre(pieces)) { await glisser(page, pieces, coup); pieces = jouer(pieces, coup); }
  await page.locator('#voir-surprise:not([hidden]), #surprise[open]').first().waitFor({ timeout: 8000 });
  await fermer();
});

test('atelier de test : « Tout effacer » montre la fiche sans rien effacer', async () => {
  const { page, fermer } = await enModeTest();
  await auAtelier(page, 'Fiches');
  const avant = await sauvegarde(page);
  await choisir(page, 'Tout effacer');
  await page.locator('#question[open]').waitFor();
  await page.locator('#question-oui').click();
  assert.equal(await sauvegarde(page), avant);
  await fermer();
});

test('atelier de test : chaque onglet tient sans défiler, boutons d’au moins 48 px', async () => {
  for (const [width, height] of [[206, 445], [320, 568], [360, 640], [384, 824], [440, 956], [1280, 720]]) {
    const { page, fermer } = await enModeTest({ viewport: { width, height } });
    await auAtelier(page, 'Anim.');
    for (let i = 0; i < 6; i++) {
      await page.locator('#onglets-atelier button').nth(i).click();
      const m = await page.evaluate(() => {
        const bas = document.querySelector('.barre').getBoundingClientRect().top;
        const boutons = [...document.querySelectorAll('#ecran-atelier button, #onglets-atelier button')].filter((b) => b.offsetParent);
        const carte = document.querySelector('#ecran-atelier .fiche').getBoundingClientRect();
        return {
          defile: document.documentElement.scrollHeight > innerHeight || document.documentElement.scrollWidth > innerWidth,
          sousLaBarre: carte.bottom > bas + 1,
          petits: boutons.filter((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height) < 47.5).map((b) => b.textContent),
          coupes: boutons.filter((b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map((b) => b.textContent),
        };
      });
      // Au zoom 200 %, l'écran a le droit de défiler : rien ne doit seulement sortir par le côté ni être coupé.
      const attendu = { defile: false, sousLaBarre: false, petits: [], coupes: [] };
      if (width < 300) {
        attendu.defile = m.defile = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        attendu.sousLaBarre = m.sousLaBarre = false;
        attendu.defile = false;
      }
      assert.deepEqual(m, attendu, `onglet ${i} à ${width}×${height}`);
    }
    await fermer();
  }
});

test('atelier de test : les fiches d’indice sont celles d’un joueur, malgré le mode test', async () => {
  const { page, fermer } = await enModeTest();
  for (const [bouton, sujet, titre] of [['Indice', 'Indice', 'Utiliser un indice\u00a0?'], ['Choix d’indice', 'Indice', 'Quel indice\u00a0?'], ['Choix, 5 utilisés', 'Indice', 'Quel indice\u00a0?'], ['Choix sans normal', 'Indice', 'Quel indice\u00a0?'], ['Plus d’indice', 'Indice', 'Plus d’indice']]) {
    await auAtelier(page, 'Fiches');
    await choisir(page, bouton);
    await page.locator('#question[open]').waitFor({ timeout: 8000 });
    assert.equal(await page.locator('#question-titre').textContent(), titre, bouton);
    assert.match(await page.locator('#question').innerText(), new RegExp(sujet, 'i'), bouton);
    await page.keyboard.press('Escape');
  }
  await auAtelier(page, 'Écrans'); // « Fiches » est plein en 320×568
  await choisir(page, 'Sans pop-up d’indice');
  await page.locator('#question[open]', { hasText: 'Plus de pop-up d’indice' }).waitFor({ timeout: 8000 });
  await page.keyboard.press('Escape');
  await auAtelier(page, 'Écrans');
  await choisir(page, 'Choix, colis du jour');
  await page.locator('#question[open]', { hasText: 'Jamais au colis du jour' }).waitFor({ timeout: 8000 });
  await fermer();
});

// --- Sortir d'une partie et barres en partie (demandes d'Antoni du 31/12) ---
const boutonsDeBarre = (page) => page.locator('#actions button:visible').evaluateAll((liste) => liste.map((b) => {
  const r = b.getBoundingClientRect();
  return { id: b.id, nom: b.innerText.trim(), y: Math.round(r.y), w: r.width, h: r.height, coupe: [...b.children].some((e) => e.scrollWidth > e.clientWidth + 1) };
}));

test('barres en partie : deux rangées de deux sur un écran haut, une ligne de quatre sur un écran court, cases d’au moins 48 px', async () => {
  for (const [width, height, rangees] of [[412, 891, 2], [360, 780, 2], [360, 640, 2], [320, 568, 1], [1280, 800, 2]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height } });
    await page.locator('.piece').first().waitFor();
    const boutons = await boutonsDeBarre(page);
    assert.deepEqual(boutons.map((b) => b.id), ['annuler', 'indice', 'recommencer', 'sortir'], ou);
    assert.equal(new Set(boutons.map((b) => b.y)).size, rangees, `${ou} : rangées`);
    for (const b of boutons) assert.ok(b.w >= 48 && b.h >= 48 && !b.coupe, `${ou} : ${b.id} ${b.w}×${b.h}${b.coupe ? ' coupé' : ''}`);
    assert.equal(boutons[2].nom, height < 640 ? 'Refaire' : 'Recommencer', ou);
    const [plateau, barre] = [await page.locator('#plateau').boundingBox(), await page.locator('#barre').boundingBox()];
    assert.ok(plateau.width / 6 >= 48, `${ou} : cases de ${plateau.width / 6}`);
    assert.ok(plateau.y + plateau.height <= barre.y + 0.5, `${ou} : plateau sous la barre`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
    await fermer();
  }
});

test('sous la consigne du tutoriel : une seule ligne de boutons, les cases ne rétrécissent pas', async () => {
  const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width: 360, height: 780 }, tuto: true });
  await page.locator('#guide').waitFor();
  assert.equal(new Set((await boutonsDeBarre(page)).map((b) => b.y)).size, 1);
  assert.ok((await page.locator('#plateau').boundingBox()).width / 6 >= 48);
  await fermer();
});

test('« Quitter » : la fiche à chaque appui, même sans coup joué', async () => {
  const { page, fermer } = await ouvrir('#jeu/1');
  await page.locator('.piece').first().waitFor();
  const quitter = page.getByRole('button', { name: 'Quitter' });
  await quitter.click();
  await page.locator('#question-titre', { hasText: 'Quitter ce niveau' }).waitFor({ timeout: 5000 });
  await page.locator('#question-oui').click();
  assert.ok(await page.locator('#ecran-jeu').isVisible());
  await quitter.click();
  await page.locator('#question-non').click();
  await page.locator('#ecran-accueil').waitFor({ timeout: 5000 });
  await fermer();
});

test('camion : « Pause » arrête le chrono et cache le plateau, seul « Reprendre » relance, « Abandonner » quitte', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  await page.locator('[data-vue="defis"]').click();
  await page.locator('#lignes-camion button[data-mode=tournees]').click();
  await page.locator('#depart').click();
  await page.locator('button.piece:enabled').first().waitFor({ timeout: 8000 });
  assert.deepEqual((await boutonsDeBarre(page)).map((b) => b.id), ['annuler', 'recommencer', 'mettre-pause', 'sortir']);
  await page.getByRole('button', { name: 'Pause' }).click();
  const enPause = page.locator('#decompte', { hasText: 'En pause' });
  await enPause.waitFor({ timeout: 5000 });
  const temps = await page.locator('#temps').textContent();
  await page.waitForTimeout(1300);
  assert.equal(await page.locator('#temps').textContent(), temps, 'le chrono est arrêté');
  assert.equal(await page.locator('button.piece:enabled').count(), 0);
  // Ni le retour de l'appli au premier plan, ni une fiche refermée ne relancent à la place du joueur.
  await page.evaluate(() => {
    for (const etat of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => etat });
      document.dispatchEvent(new Event('visibilitychange'));
    }
  });
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await page.locator('#question-titre', { hasText: 'Abandonner la série' }).waitFor({ timeout: 5000 });
  await page.keyboard.press('Escape'); // comme toucher à côté : la pause reste
  await page.waitForTimeout(3500);
  assert.ok(await enPause.isVisible(), 'toujours en pause');
  await page.locator('#actions').getByRole('button', { name: 'Reprendre' }).click();
  await page.locator('button.piece:enabled').first().waitFor({ timeout: 8000 });
  // « Reprendre » dans la fiche lève aussi la pause (demande d’Antoni).
  await page.getByRole('button', { name: 'Pause' }).click();
  await enPause.waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await page.locator('#question-oui').click();
  await page.locator('button.piece:enabled').first().waitFor({ timeout: 8000 });
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await page.locator('#question-non').click();
  await page.locator('#ecran-accueil').waitFor({ timeout: 5000 });
  await fermer();
});

const sauvegardeLue = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')));
async function partirSansFaute() {
  const essai = await ouvrir('#sans', { reducedMotion: 'reduce' });
  await essai.page.locator('#depart-sans', { hasText: 'Départ' }).click();
  await livrerRang(essai.page, niveaux, 1);
  await essai.page.locator('#score-note', { hasText: 'Colis 2 sur 100' }).waitFor();
  return essai;
}

test('sans faute : « Abandonner » termine le parcours, vies restantes comprises, et « Règles » le dit', async () => {
  const { page, fermer } = await partirSansFaute();
  assert.deepEqual((await boutonsDeBarre(page)).map((b) => b.nom), ['Règles', 'Abandonner']);
  await page.getByRole('button', { name: 'Règles' }).click();
  await page.locator('#question-neuf', { hasText: 'fermer l’appli termine le parcours' }).waitFor({ timeout: 5000 });
  await page.locator('#question-oui').click();
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await page.locator('#question-titre', { hasText: 'Abandonner le parcours' }).waitFor({ timeout: 5000 });
  assert.match(await page.locator('#question-texte').textContent(), /à 1 colis\. Les vies restantes sont perdues/);
  await page.locator('#question-oui').click();
  await page.locator('#score-note', { hasText: 'Colis 2 sur 100' }).waitFor();
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await page.locator('#question-non').click();
  await page.locator('#ecran-accueil').waitFor({ timeout: 5000 });
  assert.deepEqual((await sauvegardeLue(page)).essais.tournees.map((e) => e.n), [1]);
  await page.goto(`${url}#sans`);
  await page.locator('#depart-sans', { hasText: 'Départ' }).waitFor();
  await fermer();
});

test('sans faute : la flèche demande, pas de roue en plein parcours ; rouvrir l’appli termine le parcours', async () => {
  const { page, fermer } = await partirSansFaute();
  assert.equal(await page.locator('#ouvrir-reglages').isVisible(), false);
  await page.locator('#retour').click();
  await page.locator('#question-titre', { hasText: 'Abandonner le parcours' }).waitFor({ timeout: 5000 });
  await page.locator('#question-oui').click();
  await page.locator('#score-note', { hasText: 'Colis 2 sur 100' }).waitFor();
  await page.reload();
  await page.locator('#resultat-sans', { hasText: 'Parcours terminé' }).waitFor({ timeout: 5000 });
  await page.locator('#depart-sans', { hasText: 'Départ' }).waitFor();
  await page.reload();
  await page.locator('#depart-sans', { hasText: 'Départ' }).waitFor();
  assert.deepEqual((await sauvegardeLue(page)).essais.tournees.map((e) => e.n), [1], 'noté une seule fois');
  await fermer();
});

// Les rangées de boutons telles qu'on les voit, de haut en bas puis de gauche à droite.
const rangeesDe = (page, racine) => page.locator(`${racine} button:visible`).evaluateAll((liste) => {
  const rangs = new Map();
  for (const b of liste) {
    const r = b.getBoundingClientRect(); const y = Math.round(r.top);
    rangs.set(y, [...(rangs.get(y) ?? []), { id: b.id, x: r.left, petit: r.width < 48 || r.height < 48, coupe: [...b.querySelectorAll('.h, .n')].some((e) => e.scrollWidth > e.clientWidth + 1), dehors: r.bottom > innerHeight || r.right > innerWidth + 0.5 }]);
  }
  return [...rangs].sort((a, b) => a[0] - b[0]).map(([, l]) => l.sort((a, b) => a.x - b.x));
});
async function verifierRangees(page, racine, attendu, ou) {
  await page.waitForTimeout(1600); // le tampon et la sortie du colis
  if (process.env.VUES) await page.screenshot({ path: `${process.env.VUES}/${ou.replace(/[^a-z0-9]+/gi, '-')}.png` });
  const vu = await rangeesDe(page, racine);
  assert.deepEqual(vu.map((l) => l.map((b) => b.id)), attendu, ou);
  for (const b of vu.flat()) assert.deepEqual([b.petit, b.coupe, b.dehors], [false, false, false], `${ou} : ${b.id}`);
  // Une rangée de plus ne recouvre ni l'accusé ni la consigne de la solution.
  const dessous = await page.evaluate((q) => {
    const haut = Math.min(...[...document.querySelectorAll(`${q} button`)].filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect().top));
    // Sous un accusé, le plateau ne se voit plus : c'est lui qui doit rester entier.
    const accuses = [...document.querySelectorAll('#victoire .accuse, #defaite .accuse')].filter((e) => e.checkVisibility());
    return (accuses.length ? accuses : [...document.querySelectorAll('#guide, #plateau')].filter((e) => e.checkVisibility())).map((e) => [e.id || e.className, Math.round(e.getBoundingClientRect().bottom - haut)]).filter(([, depasse]) => depasse > 0);
  }, racine);
  assert.deepEqual(dessous, [], `${ou} : sous les boutons`);
}
// Des allers-retours d'une caisse jusqu'à la limite de coups : la défaite.
async function perdre(page, n) {
  let pieces = lireNiveau(niveaux[n - 1].g);
  const c = coupsPossibles(pieces).find((x) => x.piece !== 0 && !estResolu(jouer(pieces, x)));
  for (let i = 0; i < 60 && !(await page.locator('#choix-defaite').isVisible()); i++) {
    const sens = i % 2 ? { piece: c.piece, delta: -c.delta } : c;
    await glisser(page, pieces, sens);
    pieces = jouer(pieces, sens);
  }
  await page.locator('#choix-defaite').waitFor();
}

test('barres de fin d’un niveau : deux rangées de deux, la solution comprise', async () => {
  for (const [width, height] of [[412, 891], [320, 568]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrir('#jeu/1', { viewport: { width, height }, reducedMotion: 'reduce' });
    await page.locator('.piece').first().waitFor();
    await resoudreNiveau(page, 1);
    await page.locator('#suivant').waitFor();
    await verifierRangees(page, '#choix-victoire', [['rejouer', 'suivant'], ['revoir', 'vers-chapitre']], `${ou} livré`);
    await page.locator('#revoir').click();
    await page.locator('#relecture-suite').waitFor();
    const solution = height < 640
      ? [['piece-precedente', 'relecture-lecture', 'piece-suivante', 'relecture-suite']]
      : [['piece-precedente', 'piece-suivante'], ['relecture-lecture', 'relecture-suite']];
    await verifierRangees(page, '#relecture', solution, `${ou} solution`);
    await page.goto(`${url}?perdu#jeu/2`);
    await page.locator('.piece').first().waitFor();
    await perdre(page, 2);
    await verifierRangees(page, '#choix-defaite', [['reprendre', 'passer']], `${ou} perdu`);
    await page.locator('#passer').click();
    await page.locator('#ecran-jeu').waitFor({ state: 'hidden' });
    await fermer();
  }
});

test('barres de fin du camion : série précédente et suivante en haut, recommencer et la liste en bas', async () => {
  for (const [width, height] of [[412, 891], [320, 568]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrirCamion({}, { viewport: { width, height } });
    await page.locator('#depart').click();
    await courir(page);
    await verifierRangees(page, '#choix-victoire', [['serie-avant', 'suivant'], ['rejouer', 'vers-chapitre']], `${ou} arrivée`);
    assert.equal(await page.locator('#serie-avant').isDisabled(), true, 'rien avant la première');
    assert.equal(await page.locator('#rejouer .n').textContent(), 'Recommencer');
    await page.locator('#suivant').click();
    await courir(page);
    assert.equal(await page.locator('#serie-avant').isDisabled(), false);
    await page.locator('#serie-avant').click();
    await page.locator('#sous-titre', { hasText: /série 1\b/i }).waitFor();
    await fermer();
  }
});

test('barres de fin du Sans faute : réessayer ou recommencer, et la liste ; le parcours fini compte les colis', async () => {
  const { page, fermer } = await partirSansFaute();
  await perdre(page, 2);
  await verifierRangees(page, '#choix-defaite', [['reprendre', 'passer']], 'sans raté');
  assert.equal(await page.locator('#reprendre .n').textContent(), 'Réessayer');
  assert.equal(await page.locator('#passer .n').textContent(), 'Les séries');
  for (let vie = 2; vie > 0; vie--) {
    await page.locator('#reprendre').click();
    await page.locator('#choix-defaite').waitFor({ state: 'hidden' });
    await page.waitForTimeout(300);
    await perdre(page, 2);
  }
  assert.equal(await page.locator('#reprendre .n').textContent(), 'Recommencer');
  assert.equal(`${await page.locator('#def-coups').textContent()} ${await page.locator('#def-mot').textContent()}`, '1 colis');
  await page.locator('#passer').click();
  await page.waitForFunction(() => location.hash === '#sans');
  await fermer();
});

test('barres de fin du colis du jour : une rangée, « Surprise » seule au-dessus', async () => {
  for (const [width, height] of [[412, 891], [320, 568]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(1) }, { viewport: { width, height } }, '2026-12-02');
    await livrerJourAu(page, '2026-12-02');
    await page.locator('#voir-surprise').waitFor();
    await verifierRangees(page, '#choix-victoire', [['voir-surprise'], ['revoir', 'vers-chapitre']], `${ou} surprise`);
    // Plus haut que les autres, pour que le colis qui saute reste dedans.
    const [bouton, voisin] = [await page.locator('#voir-surprise').boundingBox(), await page.locator('#revoir').boundingBox()];
    assert.ok(bouton.height >= voisin.height + 16, `${ou} : ${bouton.height} contre ${voisin.height}`);
    await fermer();
    const essai = await ouvrirPrimes({}, { viewport: { width, height } });
    await livrerJourAu(essai.page, '2026-12-17', 1);
    await essai.page.locator('#choix-victoire').waitFor();
    await verifierRangees(essai.page, '#choix-victoire', [['rejouer', 'vers-chapitre']], `${ou} jour sans Express`);
    await essai.fermer();
  }
});

// Demande d'Antoni : partout, les onglets partent un peu après le trait pointillé de la souche et s'arrêtent un peu avant le bord droit.
test('intercalaires : un petit écart après le pointillé et avant le bord droit, sur les cinq écrans', async () => {
  for (const [width, height] of [[412, 891], [412, 680], [360, 740], [320, 700]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce' });
    await page.evaluate((c) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: c })), CONSIGNES);
    for (const ecran of ['accueil', 'jeu', 'chrono', 'sans', 'medailles']) {
      await page.goto(`${url}?ecart#${ecran === 'accueil' ? '' : ecran === 'jeu' ? 'tournees' : ecran}`);
      await page.locator(`#depots-${ecran} button`).first().waitFor();
      await page.waitForTimeout(200);
      const m = await page.evaluate((e) => {
        const onglets = document.querySelectorAll(`#depots-${e} button`);
        const fiche = document.querySelector(e === 'accueil' ? '#fiche-depart' : `#dossier-${e} .fiche`);
        const [r, s, a, z] = [fiche, fiche.querySelector('.etiquette'), onglets[0], onglets[onglets.length - 1]].map((x) => x.getBoundingClientRect());
        const style = getComputedStyle(fiche);
        return { gauche: a.left - s.right, droite: r.right - parseFloat(style.borderRightWidth) - z.right, coins: [parseFloat(style.borderTopLeftRadius) > 0, parseFloat(style.borderTopRightRadius) > 0], coupes: [...onglets].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent) };
      }, ecran);
      assert.deepEqual([m.gauche >= 3 && m.gauche <= 6, m.droite >= 3 && m.droite <= 6, m.coins, m.coupes], [true, true, [true, true], []], `${width}×${height} ${ecran} : ${JSON.stringify(m)}`);
    }
    await fermer();
  }
});

// Demande d'Antoni (versions C et F) : les onglets fermés sortent de derrière la fiche, sans trait ni ombre ; l'onglet ouvert se soude à son cadre.
test('intercalaires : les onglets fermés passent derrière la fiche, l’ouvert se soude à son cadre', async () => {
  for (const [width, height] of [[412, 891], [360, 740], [320, 700], [412, 600]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce' });
    await page.evaluate((c) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: c })), CONSIGNES);
    for (const ecran of ['accueil', 'jeu', 'chrono', 'sans', 'medailles']) {
      await page.goto(`${url}?derriere#${ecran === 'accueil' ? '' : ecran === 'jeu' ? 'tournees' : ecran}`);
      await page.locator(`#depots-${ecran} button`).first().waitFor();
      await page.waitForTimeout(200);
      const m = await page.evaluate((e) => {
        const fiche = document.querySelector(e === 'accueil' ? '#fiche-depart' : `#dossier-${e} .fiche`);
        const r = fiche.getBoundingClientRect();
        return { cachee: !r.height, onglets: [...document.querySelectorAll(`#depots-${e} button`)].map((b) => {
          const o = b.getBoundingClientRect(); const s = getComputedStyle(b); const x = o.left + o.width / 2;
          // Sans fiche (écran court, médailles), l'onglet se ferme lui-même par le bas.
          if (!r.height) return [parseFloat(s.borderBottomWidth) > 0, o.height >= 48, true];
          const f = getComputedStyle(fiche);
          const plat = s.boxShadow === 'none' && s.borderBottomWidth === '0px' && f.boxShadow === 'none';
          const sur = (y) => document.elementFromPoint(x, y);
          if (b.getAttribute('aria-pressed') !== 'true') return [plat, r.top - o.top >= 47.5, o.bottom > r.top + 8 && fiche.contains(sur(r.top + 4))];
          // Ouvert : il couvre le bord haut de la fiche, sans descendre plus bas, et le trait garde sa couleur.
          return [plat && f.borderTopColor === s.borderLeftColor && f.borderTopWidth === s.borderLeftWidth, r.top - o.top >= 47.5,
            Math.abs(o.bottom - r.top - parseFloat(f.borderTopWidth)) < 0.75 && b.contains(sur(r.top + 1)) && fiche.contains(sur(r.top + 4))];
        }) };
      }, ecran);
      assert.deepEqual(m.onglets.filter((o) => o.includes(false)), [], `${width}×${height} ${ecran} : ${JSON.stringify(m)}`);
    }
    await fermer();
  }
});

test('intercalaires : à 200 %, l’étiquette de la fiche redevient une bande sur toute la largeur', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 206, height: 445 }, reducedMotion: 'reduce' });
  await page.evaluate((c) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: c })), CONSIGNES);
  for (const ecran of ['accueil', 'jeu', 'chrono', 'sans', 'medailles']) {
    await page.goto(`${url}?bande#${ecran === 'accueil' ? '' : ecran === 'jeu' ? 'tournees' : ecran}`);
    await page.locator(`#depots-${ecran} button`).first().waitFor();
    await page.waitForTimeout(200);
    const manque = await page.evaluate((e) => {
      const fiche = document.querySelector(e === 'accueil' ? '#fiche-depart' : `#dossier-${e} .fiche`);
      return Math.round(fiche.clientWidth - fiche.querySelector('.etiquette').getBoundingClientRect().width);
    }, ecran);
    assert.ok(manque <= 1, `${ecran} : il manque ${manque} px`);
  }
  await fermer();
});

// Demande d'Antoni : à 200 %, des noms courts côte à côte, plutôt que des onglets empilés qui ne touchaient plus la fiche.
test('intercalaires : à 200 %, D1, D2 et D1 + D2 côte à côte, l’ouvert soudé à la fiche, le nom entier pour le lecteur d’écran', async () => {
  const { page, fermer } = await ouvrir('', { viewport: { width: 206, height: 445 }, reducedMotion: 'reduce' });
  await page.evaluate((c) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: c })), CONSIGNES);
  const attendus = { accueil: ['D1', 'D2'], jeu: ['D1', 'D2'], chrono: ['D1', 'D2', 'D1 + D2'], sans: ['D1', 'D2', 'D1 + D2'], medailles: ['D1', 'D2', 'Missions', 'Réfs'] };
  for (const [ecran, noms] of Object.entries(attendus)) {
    await page.goto(`${url}?courts#${ecran === 'accueil' ? '' : ecran === 'jeu' ? 'tournees' : ecran}`);
    await page.locator(`#depots-${ecran} button`).first().waitFor();
    await page.waitForTimeout(200);
    const m = await page.evaluate((e) => {
      const fiche = document.querySelector(e === 'accueil' ? '#fiche-depart' : `#dossier-${e} .fiche`);
      const haut = fiche.getBoundingClientRect().top + parseFloat(getComputedStyle(fiche).borderTopWidth);
      const boutons = [...document.querySelectorAll(`#depots-${e} button`)];
      return {
        vus: boutons.map((b) => (b.dataset.court && getComputedStyle(b.querySelector('.intitule')).display === 'none' ? b.dataset.court : b.innerText.trim())),
        rangs: new Set(boutons.map((b) => Math.round(b.getBoundingClientRect().top))).size,
        larges: boutons.every((b) => b.getBoundingClientRect().width >= 47.5),
        coupes: boutons.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.getAttribute('aria-label')),
        soude: boutons.filter((b) => b.getAttribute('aria-pressed') === 'true').every((b) => Math.abs(b.getBoundingClientRect().bottom - haut) < 0.75),
        lus: boutons.map((b) => b.getAttribute('aria-label')?.split(',')[0]),
      };
    }, ecran);
    assert.deepEqual([m.vus, m.rangs, m.larges, m.coupes, m.soude], [noms, 1, true, [], true], `${ecran} : ${JSON.stringify(m)}`);
    assert.deepEqual(m.lus, noms.map((n) => n.replace('D1 + D2', 'Dépôt 1 + 2').replace(/^D(\d)$/, 'Dépôt $1')), ecran);
  }
  await fermer();
});

// Demande d'Antoni : le Sans faute se lit comme le camion, en vingt cases de cinq colis, les vies sur la fiche du bas.
test('sans faute : vingt cases de cinq colis, le record marqué, les vies sur la fiche du départ', async () => {
  for (const [width, height] of [[412, 891], [360, 740], [360, 640], [320, 568], [1280, 720]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const ou = `${width}×${height}`;
    await page.evaluate((c) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, sans: { tournees: 12, palettes: 8 }, essais: { tournees: [{ n: 12, t: Date.parse('2026-09-28T10:00:00Z') }] }, vus: c })), CONSIGNES);
    await page.goto(`${url}#sans`);
    await page.reload();
    await page.locator('#sans-series li').first().waitFor({ timeout: 5000 });
    const cases = await page.locator('#sans-series li > *').evaluateAll((l) => l.map((c) => [c.querySelector('b')?.textContent, c.querySelector('.haut')?.innerText.trim().toLowerCase() ?? '', c.classList.contains('express'), c.classList.contains('differe')]));
    assert.equal(cases.length, 20, ou);
    assert.deepEqual([cases[0][0], cases[19][0]], ['1–5', '96–100'], ou);
    assert.deepEqual(cases.map((c) => [c[2], c[3]]).slice(0, 4), [[true, false], [true, false], [false, true], [false, false]], `${ou} : 10 colis pleins, le record en pâle`);
    assert.match(cases[2][1], /^rec/, ou);
    assert.equal(await page.locator('#sans-autres').count(), 0, `${ou} : plus de records des autres modes`);
    assert.match(await page.locator('#regle-sans .etiquette').innerText(), /vies\s+3\s+\/ 3/i, ou);
    assert.equal(await page.locator('#depart-sans').innerText(), 'Départ', ou);
    const coupes = await page.locator('#ecran-sans :is(b, small, .haut span, dt, dd, li)').evaluateAll((l) => l.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    assert.deepEqual(coupes, [], `${ou} : coupé`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
    const [b, barre, fiche, grille] = await Promise.all(['#depart-sans', '#barre', '#fiche-parcours', '#sans-series'].map((s) => page.locator(s).boundingBox()));
    assert.ok(b.height >= 48 && b.y + b.height <= barre.y, `${ou} : départ caché`);
    assert.ok(grille.y >= fiche.y && grille.y + grille.height <= fiche.y + fiche.height + 0.5, `${ou} : les cases débordent de leur fiche`);
    await fermer();
  }
});

// --- Paliers du camion et du Sans faute (demande d'Antoni) ---
const livresDe = (a) => Object.fromEntries(Array.from({ length: a }, (_, i) => [i + 1, 30]));
const TOUT_ANNONCE = [...CONSIGNES, ...['jour', 'palettes', 'fragiles', 'doubles', 'chrono', 'sans', 'rush'].map((i) => `ouvert-${i}`), 'tuto-rush', 'tuto-refs'];

test('paliers : au camion, quatre séries ouvertes ; un cadenas dit quoi finir, un chapitre fini en ouvre quatre', async () => {
  const { page, fermer } = await ouvrirCamion({ compteurs: { livraisons: 40 }, meilleurs: livresDe(6), vus: TOUT_ANNONCE }, { paliers: true });
  const verrous = page.locator('#series button.verrou');
  assert.equal(await page.locator('#series button').count(), 20);
  assert.equal(await verrous.count(), 16);
  assert.equal(await verrous.first().getAttribute('aria-label'), 'Série 5, fermée');
  await verrous.first().click();
  assert.match(await page.locator('#question').innerText(), /Le camion[\s\S]*Séries 5 à 8[\s\S]*Finis d’abord la Tournée 1\. Encore 14 colis/i);
  await page.locator('#question-oui', { hasText: 'Livrer le 7' }).click();
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.evaluate(() => location.hash), '#jeu/7');
  await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ ...JSON.parse(localStorage.getItem('rush-parcels')), meilleurs: m })), livresDe(20));
  await page.goto(`${url}?deux#chrono`);
  await page.locator('#series button').first().waitFor();
  assert.equal(await verrous.count(), 12);
  await fermer();
});

test('paliers : à la dernière série ouverte, « Série suivante » est fermée et dit pourquoi', async () => {
  const { page, fermer } = await ouvrirCamion({ compteurs: { livraisons: 40 }, vus: TOUT_ANNONCE }, { paliers: true });
  await page.locator('#series button').nth(3).click();
  await page.locator('#depart').click();
  await courir(page);
  const suivante = page.locator('#suivant');
  await suivante.waitFor();
  assert.match(await suivante.getAttribute('class'), /ferme/);
  assert.equal(await suivante.isDisabled(), false, 'la toucher explique');
  await suivante.click();
  assert.match(await page.locator('#question').innerText(), /Séries 5 à 8/);
  await page.locator('#question-non').click();
  await fermer();
});

test('paliers : au Sans faute, quatre cases ouvertes et seize cadenas de 48 px au moins, sans défiler', async () => {
  for (const [width, height] of [[412, 891], [320, 568]]) {
    const { page, fermer } = await ouvrir('', { paliers: true, viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await page.locator('#apercu svg').first().waitFor();
    await page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify({ v: 1, classement: 2, meilleurs: {}, compteurs: { livraisons: 40 }, vus: TOUT_ANNONCE }));
    await page.goto(`${url}?p#sans`);
    const verrous = page.locator('#sans-series button.verrou');
    await verrous.first().waitFor({ timeout: 5000 });
    assert.equal(await verrous.count(), 16);
    assert.ok(await verrous.evaluateAll((l) => l.every((b) => b.getBoundingClientRect().height >= 48 && b.getBoundingClientRect().width >= 48)), `${width}×${height} : cadenas trop petits`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${width}×${height} : défile`);
    await verrous.first().click();
    assert.match(await page.locator('#question').innerText(), /Sans faute[\s\S]*Colis 21 à 40[\s\S]*Finis d’abord la Tournée 1\. Encore 20 colis/i);
    await page.locator('#question-non').click();
    await fermer();
  }
});

test('paliers : au Sans faute, le dernier colis ouvert termine le parcours', async () => {
  const { page, fermer } = await ouvrir('', { paliers: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await page.context().addCookies([{ name: 'parcours', value: 'garde', url }]);
  await page.locator('#apercu svg').first().waitFor();
  await page.evaluate((q) => { localStorage.setItem('rush-parcels', q); localStorage.setItem('rush-parcels-sans', '{"tournees":{"n":19,"vies":3}}'); }, JSON.stringify({ v: 1, classement: 2, meilleurs: {}, compteurs: { livraisons: 40 }, vus: TOUT_ANNONCE }));
  await page.goto(`${url}?p#sans`);
  await page.locator('#depart-sans', { hasText: 'Départ' }).click();
  await livrerRang(page, niveaux.slice(0, 100), 20);
  await page.locator('#resultat-sans', { hasText: 'Palier atteint\u00a0: 20 colis' }).waitFor({ timeout: 8000 });
  await fermer();
});

test('paliers : le rideau du chapitre fini annonce les séries ouvertes', async () => {
  const { page, fermer } = await ouvrir('', { paliers: true, reducedMotion: 'reduce' });
  await page.locator('#apercu svg').first().waitFor();
  await page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify({ v: 1, classement: 2, meilleurs: livresDe(19), compteurs: { livraisons: 40 }, vus: TOUT_ANNONCE }));
  await page.goto(`${url}?p#jeu/20`);
  await page.locator('#plateau .piece').first().waitFor();
  await resoudreNiveau(page, 20);
  await page.locator('#suivant').click();
  await page.locator('#rideau').waitFor();
  for (let k = 0; k < 6 && !(await page.locator('#rideau-titre').innerText()).includes('Séries 5 à 8'); k++) { await page.waitForTimeout(700); await page.locator('#rideau').click(); }
  assert.equal((await page.locator('#rideau-titre').innerText()).trim(), 'Séries 5 à 8');
  assert.match(await page.locator('#rideau-texte').innerText(), /camion[\s\S]*Sans faute/i);
  await fermer();
});

// Les fiches et le rideau du 31/12/2026 se voient depuis l'atelier, même à qui a déjà tout fini.
test('atelier de test : les séries fermées, l’abandon du Sans faute et le rideau du palier se voient', async () => {
  const { page, fermer } = await enModeTest();
  await auAtelier(page, 'Annonces');
  for (const [bouton, titre] of [['Séries fermées', /Séries 5 à 8/], ['Colis fermés', /Colis 21 à 40/], ['Abandonner le Sans faute', /Sans faute/]]) {
    await choisir(page, bouton);
    await page.locator('#question[open]').waitFor({ timeout: 5000 });
    assert.match(await page.locator('#question').innerText(), titre, bouton);
    await page.keyboard.press('Escape');
    await page.locator('#question').waitFor({ state: 'hidden' });
  }
  await auAtelier(page, 'Anim.');
  await choisir(page, 'Rideau du palier');
  await page.locator('#rideau-titre', { hasText: 'Séries 5 à 8' }).waitFor({ timeout: 8000 });
  await fermer();
});

const finir = (page) => page.getByRole('button', { name: /finir le niveau/ });
const tamponFinal = (page) => page.locator('#question-niveaux');

test('mode test : « Voir le rideau » a quitté les réglages, l’atelier le garde', async () => {
  const { page, fermer } = await enModeTest();
  await page.evaluate(() => { location.hash = 'reglages'; });
  await deplier(page, 'À propos');
  assert.equal(await page.getByRole('button', { name: 'Voir le rideau' }).count(), 0);
  await auAtelier(page, 'Anim.');
  await page.locator('#atelier-boutons').getByRole('button', { name: 'Rideau de chapitre', exact: true }).waitFor({ timeout: 5000 });
  await fermer();
});

test('mode test : « finir le niveau » livre avec le tampon choisi, et n’existe pas sans lui', async () => {
  const sans = await ouvrir('#jeu/1');
  await sans.page.locator('#plateau svg').first().waitFor();
  assert.equal(await finir(sans.page).count(), 0);
  await sans.fermer();
  const { page, fermer } = await enModeTest();
  assert.equal(await finir(page).count(), 0, 'pas à l’accueil');
  for (const [choix, attendu] of [['Express', 'express'], ['Standard', 'standard'], ['Différé', 'differe'], ['Non livré', 'rate']]) {
    await page.evaluate(() => { location.hash = 'tournees'; });
    await page.locator('#liste .niveaux button').first().waitFor();
    await page.evaluate(() => { location.hash = 'jeu/3'; });
    await finir(page).click({ timeout: 5000 });
    await tamponFinal(page).getByRole('button', { name: choix }).click({ timeout: 5000 });
    const barre = attendu === 'rate' ? '#choix-defaite' : '#choix-victoire';
    await page.locator(barre).waitFor({ timeout: 8000 });
    if (attendu !== 'rate') assert.equal(await page.locator('#tampon').textContent(), choix);
    assert.equal(await finir(page).isVisible(), false, `${choix} : plus rien à finir`);
  }
  await fermer();
});

test('mode test : « finir le niveau » sert aussi au Sans faute et au camion', async () => {
  const { page, fermer } = await enModeTest();
  await page.evaluate(() => { location.hash = 'sans'; });
  await page.locator('#depart-sans').click();
  await finir(page).click({ timeout: 8000 });
  assert.equal(await tamponFinal(page).getByRole('button').count(), 2); // passé ou raté : ni Standard ni Différé
  await tamponFinal(page).getByRole('button', { name: 'Express' }).click();
  await page.locator('#score-note', { hasText: 'Colis 2 sur' }).waitFor({ timeout: 8000 });
  await page.evaluate(() => { location.hash = 'chrono'; });
  await page.locator('#depart').click();
  // Au camion, ni tampon ni fiche : le colis en cours part aussitôt le décompte fini.
  await page.locator('#decompte').waitFor({ timeout: 5000 }); // sinon « caché » serait vrai avant même le décompte
  await page.locator('#decompte').waitFor({ state: 'hidden', timeout: 10000 });
  await finir(page).click({ timeout: 5000 });
  // Le premier colis porte son temps, « ici » passe au deuxième.
  await page.waitForFunction(() => /ici/.test(document.querySelectorAll('#etapes li')[1]?.textContent ?? ''), null, { timeout: 8000 });
  assert.equal(await page.locator('#question[open]').count(), 0);
  await fermer();
});

test('mode test : les indices spéciaux sont illimités comme les normaux', async () => {
  const { page, fermer } = await enModeTest();
  assert.equal(await page.locator('#speciaux-reprise').textContent(), '∞');
  await page.evaluate(() => { location.hash = 'jeu/3'; });
  await page.getByRole('button', { name: 'Indice, ∞ normaux, ∞ spéciaux' }).waitFor({ timeout: 5000 });
  await fermer();
});

test('mode test : avec « finir le niveau », le plateau reste entier au-dessus de la barre', async () => {
  // Sans la taille du zoom à 200 % (206×445) : la pastille TEST y écrase déjà l’en-tête, avec ou sans ce bouton.
  for (const [width, height] of [[320, 568], [384, 824], [440, 956], [1280, 720]]) {
    const { page, fermer } = await enModeTest({ viewport: { width, height } });
    await page.evaluate(() => { location.hash = 'jeu/3'; });
    await finir(page).waitFor({ timeout: 5000 });
    const m = await page.evaluate(() => {
      const plateau = document.querySelector('#plateau').getBoundingClientRect();
      const bouton = document.querySelector('#finir-test').getBoundingClientRect();
      return { dessous: Math.round(plateau.bottom - bouton.top), defile: document.documentElement.scrollHeight - innerHeight, haut: bouton.height };
    });
    const ou = `${width}×${height} : ${JSON.stringify(m)}`;
    assert.ok(m.dessous <= 0 && m.haut >= 47.5, ou);
    assert.ok(m.defile <= 0, ou);
    await fermer();
  }
});

test('indices : fermés avant le colis du jour ; son annonce les donne avec leur tutoriel, sans aucun spécial', async () => {
  const { page, fermer } = await ouvrirPaliers(1, { reducedMotion: 'reduce' }, { meilleurs: { 1: 2 }, vus: ['tuto'] }, '#jeu/2');
  await page.locator('#plateau .piece').first().waitFor();
  assert.equal(await page.locator('#indice').getAttribute('aria-label'), 'Indice, fermé');
  await page.locator('#indice').click();
  assert.match(await page.locator('#question[open]').innerText(), /Tu verras plus tard[\s\S]*colis du jour/i);
  await page.locator('#question-oui').click();
  await resoudreNiveau(page, 2);
  const fiche = page.locator('#question[open]');
  await page.locator('#question.annonce[open]', { hasText: 'Colis du jour' }).waitFor({ timeout: 6000 });
  await page.locator('#question-non').click();
  await page.locator('#question[open]', { hasText: 'Un coup de pouce' }).waitFor({ timeout: 6000 });
  assert.match(await fiche.innerText(), /Indices[\s\S]*5 offerts[\s\S]*Un coup de pouce/i);
  await page.locator('#question-oui').click();
  await page.goto(url);
  await page.locator('#jouer').waitFor();
  assert.equal(await page.locator('#indices-reprise').textContent(), '5');
  assert.equal(await page.locator('#reserve-speciaux').getAttribute('aria-label'), 'Indices spéciaux, fermés');
  assert.equal(await page.locator('#question[open]').count(), 0, 'le tutoriel ne revient pas');
  await fermer();
});

test('atelier de test : « Avant Colis du jour » montre le cadenas puis la fiche des premiers indices, comme à un joueur neuf', async () => {
  const { page, fermer } = await enModeTest();
  await auAtelier(page, 'Jeu');
  await choisir(page, 'Avant Colis du jour');
  await page.locator('#bandeau-atelier').waitFor();
  await page.locator('#titre', { hasText: 'Niveau 2' }).waitFor();
  assert.equal(await page.locator('#indice').getAttribute('aria-label'), 'Indice, fermé');
  await resoudreNiveau(page, 2);
  await page.locator('#question.annonce[open]', { hasText: 'Colis du jour' }).waitFor({ timeout: 8000 });
  await page.locator('#question-non').click();
  await page.locator('#question[open]', { hasText: 'Un coup de pouce' }).waitFor({ timeout: 6000 });
  await fermer();
});

// ---------- Sortir d'un écran ----------
const enTete = (page) => page.evaluate(() => ['retour', 'maison'].filter((id) => document.getElementById(id).offsetParent));
const aller = async (page, hash, ecran = hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.locator(`#ecran-${ecran}`).waitFor(); };

test('sortie : la flèche sur tout écran sauf l’accueil, la maison seulement si elle mène ailleurs', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  await page.locator('#apercu svg').first().waitFor();
  assert.deepEqual(await enTete(page), []);
  for (const ecran of ['tournees', 'palettes', 'fragiles', 'doubles', 'chrono', 'sans', 'collection', 'calendrier', 'stats', 'medailles', 'reglages']) {
    await aller(page, ecran);
    assert.deepEqual(await enTete(page), ['retour'], ecran);
    await page.locator('#retour').click();
    await page.locator('#ecran-accueil').waitFor();
  }
  // Les réglages ouverts par-dessus un autre écran : la flèche y retourne, la maison mène à l'accueil.
  for (const [hash, ecran] of [['tournees', 'tournees'], ['jeu/1', 'jeu']]) {
    await aller(page, hash, ecran);
    await page.locator('#ouvrir-reglages').click();
    await page.locator('#ecran-reglages').waitFor();
    assert.deepEqual(await enTete(page), ['retour', 'maison'], `réglages depuis ${ecran}`);
    await page.locator('#retour').click();
    await page.locator(`#ecran-${ecran}`).waitFor();
  }
  // En partie, un seul bouton ; la partie finie, la maison mène ailleurs que la flèche.
  assert.deepEqual(await enTete(page), ['retour']);
  await resoudreNiveau(page, 1);
  await page.locator('#suivant').waitFor();
  assert.deepEqual(await enTete(page), ['retour', 'maison']);
  await page.locator('#retour').click();
  await page.locator('#ecran-tournees').waitFor();
  assert.equal(await page.locator('#question').evaluate((q) => q.open), false, 'partie finie : pas de fiche');
  await aller(page, 'hasard/jeu/1', 'jeu');
  assert.deepEqual(await enTete(page), ['retour'], 'au hasard');
  await fermer();
});

const fiche = async (page) => {
  await page.locator('#question[open]').waitFor({ timeout: 4000 });
  return { titre: (await page.locator('#question-titre').textContent()).replaceAll('\u00a0', ' '), boutons: await page.locator('#question .reponses button:visible').allTextContents() };
};
const QUITTE = { flèche: (p) => p.locator('#retour').click(), bouton: (p) => p.locator('.actions:visible .sortir').click(), 'geste retour': (p) => p.evaluate(() => history.back()) };

test('sortie : flèche, « Quitter » et geste retour ouvrent la même fiche, même sans coup joué', async () => {
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const CAS = [
    ['jeu/1', 'Quitter ce niveau ?', 'Chapitres', 'tournees'],
    ['pal/1', 'Quitter ce niveau ?', 'Chapitres', 'palettes'],
    ['fra/1', 'Quitter ce niveau ?', 'Chapitres', 'fragiles'],
    ['dou/1', 'Quitter ce niveau ?', 'Chapitres', 'doubles'],
    [`jour/${jour}`, 'Quitter le colis du jour ?', 'Calendrier', 'calendrier'],
    ['hasard/jeu/1', 'Quitter ce niveau ?', null, null],
  ];
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  await page.locator('#apercu svg').first().waitFor();
  for (const [hash, titre, milieu, liste] of CAS) {
    const boutons = ['Accueil', milieu, 'Reprendre'].filter(Boolean);
    for (const [geste, quitter] of Object.entries(QUITTE)) {
      const ou = `${hash}, ${geste}`;
      await aller(page, hash, 'jeu');
      await quitter(page);
      assert.deepEqual(await fiche(page), { titre, boutons }, ou);
      await page.locator('#question-oui').click();
      assert.equal(await page.locator('#ecran-jeu').isVisible(), true, `${ou} : on reprend`);
      await quitter(page);
      await fiche(page);
      await page.locator('#question-non').click();
      await page.locator('#ecran-accueil').waitFor();
      if (!milieu) continue;
      await aller(page, hash, 'jeu');
      await quitter(page);
      await fiche(page);
      await page.locator('#question-milieu').click();
      await page.locator(`#ecran-${liste}`).waitFor();
      await page.locator('#retour').click();
      await page.locator('#ecran-accueil').waitFor();
    }
  }
  await fermer();
});

test('sortie : rush, camion et Sans faute proposent aussi les trois choix', async () => {
  // Rush : quatre colis sans Express l'ouvrent.
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  await page.locator('#apercu svg').first().waitFor();
  await page.evaluate((s) => localStorage.setItem('rush-parcels', s), JSON.stringify({ v: 1, classement: 2, meilleurs: Object.fromEntries(niveaux.slice(0, 8).map((n, i) => [i + 1, n.m + 3])), vus: CONSIGNES }));
  await page.goto(`${url}?rush#tournees`);
  const lancer = async () => {
    await page.locator('.bande-chapitre .ameliorer').click();
    const depart = page.getByRole('button', { name: /Lancer le rush/ });
    await depart.click();
    await page.locator('#titre', { hasText: 'Rush' }).waitFor();
  };
  await lancer();
  await page.locator('#retour').click();
  assert.deepEqual(await fiche(page), { titre: 'Arrêter le rush ?', boutons: ['Accueil', 'Chapitres', 'Reprendre'] });
  await page.locator('#question-milieu').click();
  await page.locator('#ecran-tournees').waitFor();
  await fermer();

  for (const [ou, mode, titre, liste] of [['camion', 'chrono', 'Abandonner la série ?', 'chrono'], ['Sans faute', 'sans', 'Abandonner le parcours ?', 'sans']]) {
    const o = mode === 'chrono' ? await ouvrirCamion() : await ouvrir('#sans', { reducedMotion: 'reduce' });
    if (mode === 'sans') await o.page.evaluate(() => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: {}, vus: ['tuto', 'intro-sans', 'intro-chrono'] })));
    // Depuis l'accueil, comme un joueur : entré par l'adresse, le geste retour n'aurait nulle part où revenir.
    await o.page.goto(url);
    const partir = async () => {
      await aller(o.page, liste);
      const compris = o.page.locator(`#compris-${mode}`);
      if (await compris.isVisible()) await compris.click();
      await o.page.locator(mode === 'chrono' ? '#depart' : '#depart-sans').click();
      await o.page.locator('#ecran-jeu').waitFor();
      if (mode === 'chrono') await attendreGo(o.page);
    };
    for (const [geste, quitter] of Object.entries(QUITTE)) {
      await partir();
      assert.equal(await o.page.locator('#ouvrir-reglages').isVisible(), false, `${ou} : roue en plein jeu`);
      await quitter(o.page);
      assert.deepEqual(await fiche(o.page), { titre, boutons: ['Accueil', 'Les séries', 'Reprendre'] }, `${ou}, ${geste}`);
      await o.page.locator('#question-milieu').click();
      await o.page.locator(`#ecran-${liste}`).waitFor();
    }
    await partir();
    await o.page.locator('#retour').click();
    await fiche(o.page);
    await o.page.locator('#question-non').click();
    await o.page.locator('#ecran-accueil').waitFor();
    await o.fermer();
  }
});

// Refonte du colis du jour : un colis par jour, sa légende comptée, raté et manqué différenciés.
test('calendrier : un colis par jour, raté et manqué différenciés, la légende compte le mois', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.clock.setFixedTime(new Date('2026-12-29T12:00:00Z'));
    const m = (d) => colisDu(colisJour, `2026-12-${d}`).m;
    const jour = { '2026-12-22': m(22), '2026-12-23': m(23) + 1, '2026-12-27': m(27) };
    const tentatives = { '2026-12-26': { n: 4 } };
    await page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify({ v: 1, classement: 2, meilleurs: {}, jour, tentatives, vus: ['tuto', 'jour'], depuis: '2026-12-22' }));
    await page.goto(`${url}?neuf#calendrier`);
    const cases = page.locator('#calendrier button');
    await cases.first().waitFor({ timeout: 5000 });
    const ou = `${width}×${height}`;
    const lire = (n) => cases.nth(n - 1).evaluate((b) => [b.className, b.querySelector('.milieu').textContent, Boolean(b.querySelector('.colis-marque svg')), b.innerText.replace(/\s+/g, ' ').trim()]);
    assert.deepEqual(await lire(22), ['express', '22', true, '22'], ou);
    assert.deepEqual(await lire(23), ['standard', '23', true, '23'], ou);
    assert.deepEqual(await lire(25), ['manque', '25', true, '25'], ou);
    assert.deepEqual(await lire(26), ['rate', '26', true, '26'], ou);
    assert.match(await cases.nth(24).getAttribute('aria-label'), /manqué$/, ou);
    assert.match(await cases.nth(25).getAttribute('aria-label'), /raté$/, ou);
    const legende = await page.locator('#legende-mois li').evaluateAll((l) => l.map((li) => li.textContent.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(legende, ['2 Express', '1 Standard', '0 Différé', '1 Raté', '0 Payé', '3 Manqué'], ou);
    // Demande d’Antoni : le numéro en haut du colis, le tampon à mi-chemin entre lui et le rayon.
    const ecart = await cases.nth(21).evaluate((b) => { const r = (e) => e.getBoundingClientRect(); const c = r(b.querySelector('.milieu b')); const t = r(b.querySelector('.colis-marque')); const haut = r(b).top; return [t.top - c.bottom, r(b).bottom - 4 - t.bottom, c.top - haut]; });
    assert.ok(Math.abs(ecart[0] - ecart[1]) <= 3 && ecart[2] <= 8, `${ou} tampon pas centré : ${ecart}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false, ou);
    await fermer();
  }
});

// Demande d’Antoni : voir dans le calendrier le jour où chaque indice a été débloqué.
test('calendrier : le jour d’un gain porte une pastille au coin de son colis', async () => {
  const ouvertes = ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'];
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), ouvertes }, { viewport: { width, height } }, '2026-12-10', 'calendrier');
    const cases = page.locator('#calendrier button');
    await cases.first().waitFor();
    const pastilles = (n) => cases.nth(n - 1).locator('.gain').evaluateAll((l) => l.map((g) => g.className.replace('gain ', '')));
    assert.deepEqual(await pastilles(2), ['normal']);
    assert.deepEqual(await pastilles(7), ['special'], 'la prime des 7 jours');
    assert.deepEqual(await pastilles(3), []);
    assert.match(await cases.nth(1).getAttribute('aria-label'), /gagné\u00a0: 1 indice$/);
    assert.match(await cases.nth(6).getAttribute('aria-label'), /gagné\u00a0: 2 indices spéciaux$/);
    assert.equal(await cases.nth(1).getAttribute('class'), await cases.nth(2).getAttribute('class'), 'la couleur garde le tampon');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width}×${height}`);
    await fermer();
  }
});

// Demande d’Antoni : toucher un jour livré en donne le résumé, plateau compris.
test('calendrier : un jour livré ouvre sa fiche, avec le plateau, les coups, les gains et la solution', async () => {
  const ouvertes = ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'];
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: { ...livresJusqua(9, 1), '2026-12-03': colisDu(colisJour, '2026-12-03').m }, ouvertes }, { viewport: { width, height } }, '2026-12-10', 'calendrier');
    const cases = page.locator('#calendrier button');
    await cases.first().waitFor();
    await cases.nth(1).click();
    const fiche = page.locator('#question[open]');
    const min = colisDu(colisJour, '2026-12-02').m;
    assert.match(await fiche.innerText(), new RegExp(`2 décembre[\\s\\S]*Standard[\\s\\S]*${min + 1}\\s+tes coups[\\s\\S]*${min}\\s+minimum[\\s\\S]*1\\s+gagné[\\s\\S]*Solution[\\s\\S]*Fermer`));
    assert.ok(await fiche.locator('.apercu > span').count() > 1, 'le plateau du jour');
    const boite = await fiche.evaluate((d) => ({ defile: d.scrollHeight - d.clientHeight, large: d.scrollWidth - d.clientWidth }));
    assert.deepEqual(boite, { defile: 0, large: 0 }, `${width}×${height}`);
    await page.getByRole('button', { name: 'Fermer' }).click();
    assert.equal(await page.evaluate(() => location.hash), '#calendrier');
    await cases.nth(2).click(); // le 3 est en Express : le seul dont la solution s’ouvre
    await page.getByRole('button', { name: 'Solution' }).click();
    await page.locator('#fiche-relecture:visible').waitFor();
    await page.locator('#retour').click();
    await cases.first().waitFor();
    assert.equal(await page.evaluate(() => location.hash), '#calendrier');
    await fermer();
  }
});

test('fiche d’un jour : minimum masqué absent, pas de solution tant que le jour se rejoue', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(10, 1), masquer: true, ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'paire:2026-12-10', 'm7:2026-12'] }, {}, '2026-12-10', 'calendrier');
  const cases = page.locator('#calendrier button');
  await cases.first().waitFor();
  await cases.nth(9).click();
  const texte = await page.locator('#question[open]').innerText();
  assert.match(texte, /tes coups/);
  assert.doesNotMatch(texte, /minimum/);
  assert.equal(await page.locator('#question-non').getAttribute('aria-label'), 'Solution, fermée'); // sans Express, la solution reste fermée
  await fermer();
});
// Vu sur la capture : deux gains le même jour passaient l’un sous l’autre, le second coupé.
test('calendrier : deux gains le même jour, les deux pastilles laissent le numéro et le tampon libres', async () => {
  const ouvertes = [...[2, 4, 6, 8, 10, 12, 14].map((j) => `paire:2026-12-${String(j).padStart(2, '0')}`), 'm7:2026-12', 'm14:2026-12'];
  for (const [width, height] of [[320, 568], [360, 740], [384, 832], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(14, 1), ouvertes }, { viewport: { width, height } }, '2026-12-15', 'calendrier');
    const jour = page.locator('#calendrier button').nth(13);
    await jour.waitFor();
    const m = await jour.evaluate((b) => [b.getBoundingClientRect().toJSON(), ...[...b.querySelectorAll('.gain')].map((g) => g.getBoundingClientRect().toJSON())]);
    assert.equal(m.length, 3);
    const [c, a, z] = m;
    const libres = (x, y) => x.right <= y.left + 0.5 || y.right <= x.left + 0.5 || x.bottom <= y.top + 0.5 || y.bottom <= x.top + 0.5;
    const ou = `${width}×${height}`;
    assert.ok(Math.abs(a.top - z.top) < 1, `${ou} : pas sur la même ligne`);
    if (width >= 384) assert.ok(Math.abs(a.left - z.left) >= a.width / 2 - 1, `${ou} : la pastille du dessous est trop cachée`);
    else {
      assert.ok(Math.abs(a.left - z.left) < 1, `${ou} : il faut une seule pastille`);
      assert.equal(await jour.evaluate((b) => [...b.querySelectorAll('.gain')].filter((g) => getComputedStyle(g).clipPath !== 'none').length), 2, `${ou} : pas en deux moitiés`);
    }
    const num = await jour.locator('.milieu b').evaluate((e) => e.getBoundingClientRect().toJSON());
    const tampon = await jour.locator('.colis-marque').evaluate((e) => e.getBoundingClientRect().toJSON());
    for (const g of [a, z]) assert.ok(libres(g, num) && libres(g, tampon) && g.left >= c.left && g.right <= c.right, `${ou} : une pastille déborde ou couvre`);
    await fermer();
  }
});

test('calendrier : « Jouer » est dans le ticket du jour, en bas seulement quand le ticket n’a pas la place', async () => {
  const date = '2027-05-21';
  const min = colisDu(colisJour, date).m;
  for (const [width, height, court] of [[320, 568, true], [360, 661, false], [412, 802, false]]) {
    for (const [jour, attendu] of [[{}, /^Jouer$/], [{ [date]: min + 2 }, /^Rejouer · \d essais?$/], [{ [date]: min }, null]]) {
      const ou = `${width}×${height} ${attendu}`;
      const { page, fermer } = await ouvrirPrimes({ jour, depuis: '2027-05-01', ouvertes: [] }, { viewport: { width, height } }, date, 'calendrier');
      await page.locator('#primes-cases button').first().waitFor();
      await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
      const bouton = page.locator(court ? '#barre #jouer-jour' : '#fiche-jour #jouer-talon');
      assert.equal(await page.locator('#barre').isVisible(), court && !!attendu, ou);
      if (attendu) {
        assert.match((await bouton.textContent()).trim(), attendu, ou);
        const boite = await bouton.boundingBox();
        assert.ok(boite.height >= 48 && boite.width >= 48, `${ou} : ${boite.width}×${boite.height}`);
      } else {
        assert.equal(await page.locator('#jouer-talon').isVisible(), false, ou);
        if (!court) assert.match(await page.locator('#etiquette-jour').textContent(), /mai/, ou);
      }
      const debord = await page.evaluate(() => { const c = document.querySelector('#calendrier'); return Math.max(...[...c.children].map((e) => e.getBoundingClientRect().bottom)) - c.parentElement.getBoundingClientRect().bottom; });
      assert.ok(debord <= 0.5, `${ou} : le calendrier déborde de ${debord} px`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${ou} : défile`);
      if (attendu) { await bouton.click(); await page.waitForURL(new RegExp(`#jour/${date}$`)); }
      await fermer();
    }
  }
});

// Vu par Antoni : la pastille d’indice chevauchait le colis. Numéro à gauche, pastilles à droite, rien l’un sur l’autre.
test('calendrier : la pastille d’indice reste dans son colis, sans couvrir le numéro', async () => {
  const ouvertes = [...[2, 4, 6, 8, 10, 12, 14].map((j) => `paire:2026-12-${String(j).padStart(2, '0')}`), 'm7:2026-12', 'm14:2026-12'];
  for (const [width, height] of [[320, 568], [360, 740], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(14, 1), ouvertes }, { viewport: { width, height } }, '2026-12-15', 'calendrier');
    await page.locator('#calendrier .gain').first().waitFor();
    const defauts = await page.$$eval('#calendrier button:has(.gain)', (l) => l.flatMap((b) => {
      const r = (e) => e.getBoundingClientRect();
      const c = r(b), n = r(b.querySelector('.milieu b'));
      const coupe = (x, y) => x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5;
      return [...b.querySelectorAll('.gain')].filter((g) => { const a = r(g); return a.left < c.left + 4 || a.right > c.right - 4 || a.top < c.top || coupe(a, n); }).map(() => b.querySelector('.milieu').textContent);
    }));
    assert.deepEqual(defauts, [], `${width}×${height}`);
    await fermer();
  }
});

// Demande d’Antoni : un jour payé est un colis bleu au tampon diamant, compté dans la légende, sans le mot sur la case.
test('calendrier : un jour payé est un colis bleu au diamant, compté à part', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), payes: ['2026-12-10', '2026-12-11'], ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] }, {}, '2026-12-12', 'calendrier');
  const payes = page.locator('#calendrier button.paye');
  await payes.first().waitFor();
  assert.equal(await payes.count(), 2);
  assert.deepEqual([await payes.first().locator('.colis-marque svg').count(), (await payes.first().textContent()).trim()], [1, '10']);
  assert.match((await page.locator('#legende-mois li.paye').textContent()).replace(/\s+/g, ' ').trim(), /^2 Payé$/);
  assert.deepEqual(await page.locator('#legende-indices li').evaluateAll((l) => l.map((e) => e.textContent.trim())), ['Indice gagné', 'Spécial gagné']);
  const [fondPaye, fondLivre] = await page.$$eval('#calendrier button', (l) => [l[10], l[4]].map((b) => getComputedStyle(b, '::before').backgroundColor + getComputedStyle(b, '::before').borderColor));
  assert.notEqual(fondPaye, fondLivre);
  await fermer();
});

// Vu par Antoni : les quatre essais partis, le ticket disait encore « à jouer ».
test('colis du jour : sans essai restant, le ticket dit raté et 0 essai', async () => {
  for (const masquer of [true, false]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), tentatives: { '2026-12-10': { n: 4 } }, ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'], masquer }, {}, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button').first().waitFor();
    assert.equal(await page.locator('#jour-droite').textContent(), '0 essai', String(masquer));
    assert.doesNotMatch(await page.locator('#seuils-jour').textContent(), /à jouer/);
    if (masquer) {
      assert.match(await page.locator('#seuils-jour li').first().textContent(), /raté/);
      assert.equal(await page.locator('#seuils-jour li').first().locator('svg').count(), 1, 'le carton barré du calendrier');
    }
    await fermer();
  }
});

// Vu par Antoni : dans le résumé d’un jour, le chiffre chevauchait l’ampoule, sans la couleur des indices.
test('résumé d’un jour : l’indice gagné est coloré, le chiffre à côté du rond', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] }, {}, '2026-12-10', 'calendrier');
  await page.locator('#calendrier button').first().waitFor();
  await page.locator('#calendrier button:has(.gain.normal)').first().click();
  const m = await page.locator('#question-resume .gain').first().evaluate((g) => {
    const rond = g.querySelector('.icone'); const r = rond.getBoundingClientRect();
    const texte = document.createRange(); texte.selectNodeContents(g.lastChild); const t = texte.getBoundingClientRect();
    return { ecart: t.left - r.right, fond: getComputedStyle(rond).backgroundColor, cadre: getComputedStyle(g).borderTopWidth };
  });
  assert.ok(m.ecart >= 0, JSON.stringify(m));
  assert.equal(m.cadre, '0px', 'plus de cercle autour du tout');
  assert.equal(m.fond, 'rgb(255, 217, 102)');
  await fermer();
});

// Choisi par Antoni (T3) : le mois est une étiquette au centre, entre les deux flèches.
test('calendrier : le mois est centré entre les flèches, sur une étiquette', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] }, { viewport: { width, height } }, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button').first().waitFor();
    const m = await page.evaluate(() => {
      const r = (id) => document.querySelector(id).getBoundingClientRect();
      const a = r('#mois-avant'); const b = r('#mois-apres'); const t = r('#mois'); const h = document.querySelector('#mois');
      return { gauche: t.left - a.right, droite: b.left - t.right, ligne: Math.abs((t.top + t.bottom) / 2 - (a.top + a.bottom) / 2), coupe: h.scrollWidth > h.clientWidth + 1, fond: getComputedStyle(h).backgroundColor };
    });
    assert.ok(m.gauche >= 0 && m.droite >= 0, `${width} : ${JSON.stringify(m)}`);
    assert.ok(Math.abs(m.gauche - m.droite) <= 2, `${width} centré : ${JSON.stringify(m)}`);
    assert.ok(m.ligne <= 2, `${width} même ligne : ${JSON.stringify(m)}`);
    assert.ok(!m.coupe, `${width} coupé`);
    assert.equal(m.fond, 'rgb(255, 250, 240)', 'le blanc des étiquettes');
    await fermer();
  }
});

// Demandé par Antoni : tout effacer, c'est recommencer le jeu ; les mois d'avant ne se revoient pas.
test('« Tout effacer » : le calendrier repart du mois en cours', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), depuis: '2026-10-05' }, {}, '2026-12-10', 'calendrier');
  await page.goto(`${url}#reglages`);
  await deplier(page, 'Ma progression');
  await page.getByRole('button', { name: 'Tout effacer' }).click();
  await page.locator('#question-oui').click();
  await page.waitForFunction(() => !Object.keys(JSON.parse(localStorage.getItem('rush-parcels')).jour).length);
  assert.equal((await sauvee(page)).depuis, '2026-12-10');
  await page.goto(`${url}#calendrier`);
  await page.locator('#calendrier button').first().waitFor();
  assert.equal(await page.locator('#mois-avant').isDisabled(), true);
  await fermer();
});

// Choisi par Antoni : raté et payé ont leur résumé, plateau emballé ; le raté a son carton barré à la place du panneau stop.
const PERDUS = { jour: { ...livresJusqua(9, 1), '2026-12-05': undefined, '2026-12-07': undefined }, payes: ['2026-12-05'], tentatives: { '2026-12-07': { n: 4 }, '2026-12-10': { n: 4 } }, ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-09', 'm7:2026-12'] };

test('résumé d’un jour raté ou payé : plateau emballé, sans minimum ni solution quand il est masqué', async () => {
  for (const masquer of [false, true]) {
    const { page, fermer } = await ouvrirPrimes({ ...PERDUS, masquer }, {}, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button').first().waitFor();
    for (const [classe, mot, bon] of [['rate', 'Raté', /4 \/ 4/], ['paye', 'Payé', /spécial payé/]]) {
      await page.locator(`#calendrier button.${classe}`).first().click();
      await page.locator('#question[open]').waitFor();
      assert.equal(await page.locator('#question-note').textContent(), mot);
      assert.equal(await page.locator('#question-resume .emballage').innerText(), mot.toUpperCase());
      const bons = await page.locator('#question-resume ul').innerText();
      assert.match(bons, bon);
      assert.equal(/minimum/.test(bons), !masquer, bons);
      assert.equal(await page.locator('#question-non').getAttribute('aria-label'), 'Solution, fermée'); // ni raté ni payé ne donnent l’Express
      await page.locator('#question-oui').click();
    }
    // Un jour réussi a son propre carton, sans hériter de celui d'avant.
    await page.locator('#calendrier button:is(.express, .standard, .differe)').first().click();
    await page.locator('#question[open]').waitFor();
    assert.equal(await page.locator('#question-resume .emballage:is(.express, .standard, .differe)').count(), 1);
    await page.locator('#question-oui').click();
    await page.locator('#calendrier button.rate').first().click();
    await page.locator('#question-non').click();
    await page.locator('#question-titre', { hasText: 'Solution fermée' }).waitFor();
    await page.locator('#question-oui').click();
    await fermer();
  }
});

test('colis du jour raté : le ticket dit raté avec le minimum, et le carton barré remplace le panneau stop', async () => {
  const { page, fermer } = await ouvrirPrimes(PERDUS, {}, '2026-12-10', 'calendrier');
  await page.locator('#calendrier button').first().waitFor();
  assert.deepEqual(await page.locator('#seuils-jour li b').allTextContents(), ['Ton record', 'Minimum']);
  assert.match(await page.locator('#seuils-jour li').nth(1).textContent(), /\d+ coups/);
  for (const sel of ['#seuils-jour', '#calendrier button.rate .colis-marque', '#legende-mois li.rate']) assert.ok(await page.locator(`${sel} svg.colis-barre`).count() >= 1, sel);
  const cadre = await page.locator('#calendrier button.rate .colis-marque').first().evaluate((e) => getComputedStyle(e).borderTopWidth);
  assert.notEqual(cadre, '0px', 'le raté a son étiquette, comme les autres tampons');
  await fermer();
});

test('colis du jour : le « ? » ouvre une fiche du jeu, qui dit le mystère avant les indices spéciaux et le révèle après', async () => {
  for (const speciaux of [0, 5]) {
    const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), speciaux, ouvertes: ['paire:2026-12-02', 'paire:2026-12-04', 'paire:2026-12-06', 'paire:2026-12-08', 'm7:2026-12'] }, {}, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button').first().waitFor();
    await page.getByRole('button', { name: 'Comment marchent la série et les primes' }).click();
    await page.locator('#question[open]').waitFor();
    const texte = await page.locator('#question-aide').innerText();
    // Des spéciaux reçus en primes suffisent à les ouvrir : le texte suit ce que le jeu en sait.
    const ouverts = await page.locator('#legende-indices .special').count() === 1;
    assert.equal(/Payé/.test(texte), ouverts, texte);
    assert.match(texte, /Un nouveau colis chaque jour/);
    assert.match(texte, ouverts ? /Le mystère, c’était l’indice spécial/ : /truc mystère/);
    assert.equal(await page.locator('#question-oui').textContent(), 'Fermer');
    await page.locator('#question-oui').click();
    await fermer();
  }
});

// Choisi par Antoni : les colis livrés sont des cartons kraft dans tous les thèmes, seul le ruban prend la couleur du thème.
test('colis du jour : carton kraft dans les huit thèmes, le ruban à la couleur du thème', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: livresJusqua(9, 1), depuis: '2026-12-01' }, {}, '2026-12-10', 'calendrier');
  await page.locator('#calendrier button:is(.express, .standard, .differe)').first().waitFor();
  for (const [mode, theme] of ['light', 'dark'].flatMap((mode) => ['entrepot', 'verrerie', 'froid', 'menuiserie', 'port', 'labo', 'tri', 'aero'].map((t) => [mode, t]))) {
    await page.emulateMedia({ colorScheme: mode });
    const m = await page.evaluate((theme) => {
      document.documentElement.dataset.ambiance = theme;
      const couleur = (v) => { const e = document.body.appendChild(document.createElement('i')); e.style.color = `var(${v})`; const c = getComputedStyle(e).color; e.remove(); return c; };
      const s = getComputedStyle(document.querySelector('#calendrier button:is(.express, .standard, .differe)'), '::before');
      return { fond: s.backgroundColor, dessin: s.backgroundImage, kraft: couleur('--kraft'), accent: couleur('--accent'), trait: couleur('--accent-trait') };
    }, theme);
    assert.equal(m.fond, m.kraft, `${theme} : fond`);
    // En Entrepôt clair, l'orange se confondait avec le kraft : le ruban y prend le brun des traits.
    const ruban = theme === 'entrepot' && mode === 'light' ? m.trait : m.accent;
    assert.ok(m.dessin.includes(ruban), `${theme} ${mode} : ruban ${m.dessin} sans ${ruban}`);
  }
  await fermer();
});

// Vu par Antoni : le jour manqué était le seul sans étiquette autour de son icône.
test('colis du jour : le jour manqué porte une étiquette comme les autres tampons', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: { '2026-12-01': 8 }, depuis: '2026-12-01' }, {}, '2026-12-10', 'calendrier');
  const marque = page.locator('#calendrier button.manque .colis-marque').first();
  await marque.waitFor();
  const m = await marque.evaluate((e) => { const s = getComputedStyle(e); return { bord: parseFloat(s.borderTopWidth), fond: s.backgroundColor, tourne: s.transform }; });
  assert.ok(m.bord > 0, 'bordure');
  assert.notEqual(m.fond, 'rgba(0, 0, 0, 0)');
  assert.notEqual(m.tourne, 'none');
  await fermer();
});

// Refonte validée par Antoni : le mois de Missions montre les mêmes colis et étiquettes que le calendrier, avec leur légende.
test('missions : le mois en colis étiquetés, légende dessous, rien de coupé', async () => {
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: { '2026-12-01': 8, '2026-12-02': 30, '2026-12-08': 8 }, tentatives: { '2026-12-05': 4 }, payes: ['2026-12-07'], depuis: '2026-12-01' }, { viewport: { width, height } }, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button').first().waitFor();
    await page.goto(page.url().replace('#calendrier', '#'));
    await page.locator('[data-vue=defis]').click();
    const ou = `${width}×${height}`;
    const m = await page.evaluate(() => {
      const cases = [...document.querySelectorAll('#mode-mois .mois i:not(.vide, .hors)')].filter((i) => i.offsetParent);
      const visibles = cases.filter((i) => i.matches('.livre, .rate, .paye, .manque'));
      const legende = document.querySelector('#mode-mois .legende-mois');
      return {
        etiquettes: visibles.filter((i) => !i.querySelector('.colis-marque')).map((i) => i.textContent),
        coupees: visibles.filter((i) => i.scrollHeight > i.clientHeight + 1 || i.scrollWidth > i.clientWidth + 1).map((i) => i.textContent),
        legende: legende.offsetParent ? legende.innerText.replace(/\s+/g, ' ') : null,
        defile: document.documentElement.scrollHeight > innerHeight,
      };
    });
    assert.deepEqual([m.etiquettes, m.coupees, m.defile], [[], [], false], ou);
    if (height >= 850) assert.match(m.legende ?? '', /Express.*Standard.*Différé.*Raté.*Payé.*Manqué/, ou);
    await fermer();
  }
});

// La légende s'affichait, à zéro, sur la carte encore fermée.
test('missions : colis du jour fermé, ni mois ni légende', async () => {
  const { page, fermer } = await ouvrir('#', { paliers: true, viewport: { width: 412, height: 891 } });
  await page.locator('[data-vue=defis]').click();
  await page.locator('#carte-mois.ferme').waitFor();
  assert.equal(await page.locator('#mode-mois .legende-mois').isVisible(), false);
  await fermer();
});

// Demandé par Antoni : revoir les mois précédents depuis Missions, sans remonter avant le premier jour de jeu, étiquettes droites.
test('missions : les flèches montrent le mois précédent, les étiquettes sont droites', async () => {
  const { page, fermer } = await ouvrirPrimes({ jour: { '2026-11-03': 1, '2026-11-04': 30, '2026-12-01': 8 }, depuis: '2026-11-01' }, { viewport: { width: 412, height: 891 } }, '2026-12-10', 'calendrier');
  await page.locator('#calendrier button').first().waitFor();
  await page.goto(page.url().replace('#calendrier', '#'));
  // Une surprise de prime peut s'ouvrir sur l'accueil : ce n'est pas le sujet ici.
  await page.locator('#surprise, #ecran-accueil').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(500);
  await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  await page.locator('[data-vue=defis]').click();
  const faits = () => page.locator('#mode-mois .mois i.livre:not(.hors)').count();
  const nom = () => page.locator('#mode-mois .mois-nom').textContent();
  const [avant, apres] = [page.locator('#avant-mini'), page.locator('#apres-mini')];
  for (const b of [avant, apres]) assert.ok(Math.min(...Object.values(await b.boundingBox()).slice(2)) >= 47.5);
  assert.deepEqual([await faits(), await nom(), await apres.isDisabled(), await avant.isDisabled()], [1, 'décembre 2026', true, false]);
  assert.equal(await page.locator('#mode-mois .colis-marque').first().evaluate((e) => getComputedStyle(e).transform), 'none');
  await avant.click();
  assert.deepEqual([await faits(), await nom(), await apres.isDisabled(), await avant.isDisabled()], [2, 'novembre 2026', false, true]);
  assert.equal(await page.locator('#mode-mois .legende-mois .express b').textContent(), '1');
  assert.equal(await page.locator('#ecran-accueil').isVisible(), true, 'les flèches n’ouvrent pas le calendrier');
  await apres.click();
  assert.equal(await nom(), 'décembre 2026');
  assert.deepEqual(await coupes(page, '#vue-defis button, #vue-defis .corps'), []);
  await fermer();
});

// Choisi par Antoni : au camion et au Sans faute, un colis par mode, deux par rangée.
test('missions : camion et sans faute en quatre colis chacun, rien de coupé', async () => {
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrir('#', { viewport: { width, height } });
    await page.addStyleTag({ content: '* { letter-spacing: 0.04em !important; }' });
    await page.locator('[data-vue=defis]').click();
    const ou = `${width}×${height}`;
    for (const id of ['#lignes-camion', '#lignes-sans']) {
      const m = await page.locator(`${id} > button`).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), fond: getComputedStyle(e).backgroundImage, coupe: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('span, b')].some((x) => x.scrollWidth > x.clientWidth + 1) }; }));
      assert.equal(m.length, 4, ou);
      assert.deepEqual([new Set(m.map((c) => c.x)).size, new Set(m.map((c) => c.y)).size], [2, 2], `${ou} ${id}`);
      assert.ok(m.every((c) => c.fond.includes('gradient') && !c.coupe), `${ou} ${id} ${JSON.stringify(m)}`);
    }
    assert.deepEqual(await coupes(page, '#vue-defis button, #vue-defis .corps, #vue-defis .lignes > button'), [], ou);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false, ou);
    await fermer();
  }
});

// Vu par Antoni : le jour manqué était le seul sans résumé.
test('colis du jour : toucher un jour manqué ouvre son résumé', async () => {
  for (const masquer of [false, true]) {
    const { page, fermer } = await ouvrirPrimes({ jour: { '2026-12-01': 8 }, depuis: '2026-12-01', masquer }, {}, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button.manque').first().click();
    await page.locator('#question[open]').waitFor();
    assert.equal(await page.locator('#question-note').textContent(), 'Manqué');
    assert.equal(await page.locator('#question-resume .emballage.manque').innerText(), 'MANQUÉ');
    assert.equal(/minimum/.test(await page.locator('#question-resume ul').innerText()), !masquer);
    assert.equal(await page.locator('#question-non').getAttribute('aria-label'), 'Solution, fermée'); // un jour manqué n’a pas d’Express
    await page.locator('#question-oui').click();
    await fermer();
  }
});

// Choisi par Antoni : fermés, le camion et le Sans faute montrent leurs quatre modes scellés.
test('missions : camion et sans faute fermés en quatre colis scellés, rien de coupé', async () => {
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrir('#', { paliers: true, viewport: { width, height } });
    await page.addStyleTag({ content: '* { letter-spacing: 0.04em !important; }' });
    await page.locator('[data-vue=defis]').click();
    const ou = `${width}×${height}`;
    for (const id of ['camion', 'sans']) {
      const m = await page.locator(`#lignes-${id} > .scelle`).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), nom: e.textContent, trait: getComputedStyle(e).borderTopStyle, cadenas: !!e.querySelector('svg'), coupe: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1 || [...e.children].some((x) => x.scrollWidth > x.clientWidth + 1) }; }));
      assert.deepEqual(m.map((c) => c.nom), ['Tournées', 'Palettes', 'Fragile', 'Double'], ou);
      assert.deepEqual([new Set(m.map((c) => c.x)).size, new Set(m.map((c) => c.y)).size], [2, 2], `${ou} ${id}`);
      assert.ok(m.every((c) => c.trait === 'dashed' && c.cadenas && !c.coupe), `${ou} ${id} ${JSON.stringify(m)}`);
      assert.match(await page.locator(`#but-${id} .but`).innerText(), /encore \d+ colis/, ou);
    }
    assert.deepEqual(await coupes(page, '#vue-defis button, #vue-defis .corps, #vue-defis .lignes > span'), [], ou);
    assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false, ou);
    await fermer();
  }
});

// Demandé par Antoni : les six fiches d'une date arrivent emballées ; un appui découvre le plateau, un autre le remballe.
test('colis du jour : chaque fiche arrive emballée, un appui montre le plateau', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrirPrimes({ jour: { '2026-12-01': 1 }, tentatives: { '2026-12-07': { n: 4 } }, payes: ['2026-12-05'], depuis: '2026-12-01' }, { viewport: { width, height } }, '2026-12-10', 'calendrier');
    await page.locator('#calendrier button').first().waitFor();
    for (const [classe, mot] of [['express', 'EXPRESS'], ['rate', 'RATÉ'], ['manque', 'MANQUÉ'], ['paye', 'PAYÉ']]) {
      const ou = `${width}×${height} ${classe}`;
      const jour = page.locator(`#calendrier button.${classe}`);
      await jour.first().click();
      await page.locator('#question[open]').waitFor();
      const colis = page.locator('#question-resume .emballage');
      const dit = page.locator('#question-voile');
      const voile = () => colis.evaluate((e) => [e.getAttribute('aria-pressed'), getComputedStyle(e.firstElementChild).visibility]);
      assert.equal((await colis.innerText()).trim(), mot, ou);
      assert.match(await dit.innerText(), /Appuie sur le colis pour voir le plateau/, ou);
      assert.ok(Math.min(...Object.values(await colis.boundingBox()).slice(2)) >= 47.5, ou);
      await colis.click();
      assert.deepEqual(await voile(), ['true', 'hidden'], ou);
      assert.match(await dit.innerText(), /Appuie pour remettre le carton/, ou);
      await colis.click();
      assert.deepEqual(await voile(), ['false', 'visible'], ou);
      const f = await page.locator('#question').evaluate((d) => [d.scrollHeight - d.clientHeight, d.scrollWidth - d.clientWidth]);
      assert.ok(f[0] <= 1 && f[1] <= 1, `${ou} : la fiche défile ${f}`);
      await page.locator('#question-oui').click();
    }
    await fermer();
  }
});

// Demandé par Antoni : chaque colis ouvre son onglet ; plus de « Choisir » ni de « Voir » ; fermée, toute la carte ouvre sa fiche.
test('missions : toucher un colis ouvre l’onglet de son mode', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    await page.locator('[data-vue=defis]').click();
    for (const [carte, lignes, adresse] of [['#mode-chrono', '#lignes-camion', '#chrono'], ['#mode-sans', '#lignes-sans', '#sans']]) {
      assert.equal(await page.locator(`${carte} .action`).count(), 0);
      const colis = page.locator(`${lignes} button`);
      assert.equal(await colis.count(), 4, carte);
      for (const c of await colis.all()) assert.ok(Math.min(...Object.values(await c.boundingBox()).slice(2)) >= 47.5, `${width} ${carte}`);
      for (const nom of ['Fragile', 'Double']) {
        await colis.filter({ hasText: nom }).click();
        await page.waitForURL(new RegExp(`${adresse}$`));
        await page.locator('#onglets button[aria-pressed=true]:visible', { hasText: nom }).waitFor({ timeout: 5000 });
        await page.goto(page.url().replace(adresse, '#'));
        await page.locator('[data-vue=defis]').click();
      }
    }
    await fermer();
  }
});

test('missions : carte fermée, un toucher sur un colis scellé ouvre sa fiche', async () => {
  const { page, fermer } = await ouvrir('', { paliers: true });
  await page.locator('[data-vue=defis]').click();
  for (const [carte, titre] of [['#mode-chrono', 'Le camion part'], ['#mode-sans', 'Sans faute']]) {
    assert.equal(await page.locator(`${carte} .action`).count(), 0);
    await page.locator(`${carte} .scelle`).nth(1).click({ force: true });
    await page.locator('#question[open]').waitFor();
    assert.match(await page.locator('#question').innerText(), new RegExp(titre));
    await page.locator('#question-non').click();
  }
  await fermer();
});

// Demandé par Antoni : la jauge d'une carte fermée monte sous le titre, et les colis des deux cartes restent alignés dans tous les états.
test('missions : les colis des deux cartes sont alignés dans tous les états', async () => {
  const livres = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 30]));
  const etats = [
    ['deux fermées', { meilleurs: livres(12) }, 8],
    ['camion seul ouvert, nouveau', { meilleurs: livres(17) }, 4],
    ['camion seul ouvert, déjà visité', { meilleurs: livres(17), vus: ['tuto', 'visite-chrono'] }, 4],
    ['deux ouvertes, nouvelles', { meilleurs: livres(40) }, 0],
    ['une seule visitée, avec un meilleur temps', { meilleurs: livres(40), vus: ['tuto', 'visite-chrono'], series: { 'tournees-1': 61000 } }, 0],
  ];
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [440, 956], [1280, 720]]) {
    const { page, fermer } = await ouvrir('', { paliers: true, viewport: { width, height } });
    for (const [nom, donnees, scelles] of etats) {
      await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, vus: ['tuto'], ...donnees }));
      await page.reload();
      // Une sauvegarde fabriquée peut ouvrir des fiches d'annonce en chaîne : on change d'onglet sans passer par elles.
      await page.evaluate(() => document.querySelector('[data-vue=defis]').click());
      await page.locator('#lignes-sans > *').first().waitFor();
      const ou = `${width}×${height} ${nom}`;
      const bords = (id) => page.locator(`#${id} > :is(button, .scelle)`).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }));
      assert.equal(await page.locator('#vue-defis .scelle').count(), scelles, ou);
      assert.deepEqual(await bords('lignes-camion'), await bords('lignes-sans'), ou);
      // Étiquette et colis prennent toute la carte, centrés.
      for (const id of ['mode-chrono', 'mode-sans']) {
        const m = await page.locator(`#${id}`).evaluate((c) => { const r = (e) => e.getBoundingClientRect(); const [a, e, l] = [r(c), r(c.querySelector('.etiquette')), r(c.querySelector('.lignes'))]; return [a.width - e.width, (l.left - a.left) - (a.right - l.right)]; });
        assert.ok(m[0] <= 5 && Math.abs(m[1]) <= 2, `${ou} ${id} : ${m}`);
      }
      for (const id of ['camion', 'sans']) {
        const but = page.locator(`#but-${id} .but`);
        if (await but.count()) assert.ok((await but.boundingBox()).y < (await bords(`lignes-${id}`))[0][0], `${ou} : la jauge est au-dessus des colis`);
      }
      assert.deepEqual(await coupes(page, '#vue-defis button, #vue-defis .corps, #vue-defis .lignes > *'), [], ou);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false, ou);
    }
    // Les noms des colis ouverts gardent leur petite étiquette grasse, sous le compte.
    const m = await page.locator('#lignes-camion button').first().evaluate((b) => { const [n, c] = [b.querySelector('span'), b.querySelector('b')]; return [getComputedStyle(n).fontWeight, n.getBoundingClientRect().top > c.getBoundingClientRect().top]; });
    assert.deepEqual(m, ['800', true]);
    await fermer();
  }
});

// Demandé par Antoni : Bureau en colis, comme Missions, alignés dans tous les états ; un toucher ouvre l'onglet.
test('bureau : collection et médailles en colis alignés, sans jauge ni « Voir »', async () => {
  const etats = [
    ['collection fermée', 2, 3],
    ['collection entamée', 30, 0],
    ['collection complète', 100, 0],
  ];
  for (const [width, height] of [[320, 568], [360, 740], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrir('', { paliers: true, viewport: { width, height } });
    for (const [nom, n, scelles] of etats) {
      const meilleurs = Object.fromEntries(niveaux.slice(0, n).map((x, i) => [i + 1, x.m]));
      await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, vus: CONSIGNES, meilleurs }));
      await page.reload();
      await page.evaluate(() => document.querySelector('[data-vue=suivi]').click());
      await page.locator('#lignes-medailles > button').first().waitFor();
      const ou = `${width}×${height} ${nom}`;
      const bords = (id) => page.locator(`#${id} > :is(button, .scelle)`).evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }));
      const [c, m] = [await bords('lignes-collection'), await bords('lignes-medailles')];
      assert.deepEqual([c.length, m.length], [3, 4], ou);
      assert.deepEqual([c[0], c[1], c[2]], [m[0], m[1], m[2]], `${ou} : colis alignés`);
      assert.equal(await page.locator('#lignes-collection .scelle').count(), scelles, ou);
      assert.equal(await page.locator('#vue-suivi .deux').locator('.lignes .jauge:visible, .action:visible').count(), 0, ou);
      assert.deepEqual(await coupes(page, '#vue-suivi .deux .corps, #vue-suivi .deux .lignes > *, #vue-suivi .deux .lignes > * > *'), [], ou);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), false, ou);
    }
    await fermer();
  }
});

test('bureau : toucher un colis ouvre son rayon ou son intercalaire ; fermé, la fiche', async () => {
  const { page, fermer } = await ouvrir('', { paliers: true });
  const poser = async (n) => {
    const meilleurs = Object.fromEntries(niveaux.slice(0, n).map((x, i) => [i + 1, x.m]));
    await page.goto(page.url().split('#')[0]);
    await page.evaluate((p) => localStorage.setItem('rush-parcels', p), JSON.stringify({ v: 1, classement: 2, vus: CONSIGNES, meilleurs }));
    await page.reload();
    await page.evaluate(() => document.querySelector('[data-vue=suivi]').click());
    await page.locator('#lignes-medailles > button').first().waitFor();
  };
  await poser(30);
  await page.locator('#lignes-collection button').nth(2).click();
  await page.locator('#rayons [aria-pressed=true]').filter({ hasText: 'Thèmes' }).waitFor({ timeout: 5000 });
  await poser(30);
  await page.locator('#lignes-medailles button').nth(1).click();
  await page.locator('#pages-medailles [aria-pressed=true]:visible, #ecran-medailles [aria-pressed=true]:visible').filter({ hasText: 'Dépôt 2' }).first().waitFor({ timeout: 5000 });
  await poser(2);
  await page.locator('#lignes-collection .scelle').first().click({ force: true });
  await page.locator('#question[open]').waitFor({ timeout: 5000 });
  assert.match(await page.locator('#question').innerText(), /Collection/);
  await fermer();
});

// Demandé par Antoni : les pages de chapitres en colis, sur le modèle du colis du jour.
async function ouvrirChapitre(plus = {}, options = {}) {
  const o = await ouvrir('#tournees', options);
  await o.page.evaluate((q) => localStorage.setItem('rush-parcels', q), JSON.stringify({ v: 1, classement: 2, vus: ['tuto'], meilleurs: melange(), ...plus }));
  await o.page.reload();
  await o.page.locator('#liste .niveaux button').first().waitFor({ timeout: 5000 });
  return o;
}

test('chapitres en colis : le ticket donne les trois seuils, la bande dit où on en est et ouvre le rush', async () => {
  const { page, fermer } = await ouvrirChapitre();
  const m = niveaux[37].m;
  assert.equal(await page.locator('.tete-liste .entete b').first().innerText().then((t) => t.toLowerCase()), `minimum ${m}`);
  assert.equal(await page.locator('.tete-liste .bons li').count(), 3);
  assert.equal(await page.locator('.tete-liste .bons li b svg').count(), 3);
  assert.match(await page.locator('.tete-liste .bons li').first().textContent(), new RegExp(`Express ${m} coups`));
  assert.equal(await page.locator('.bande-chapitre i').textContent(), '17 / 20');
  assert.equal(await page.locator('.bande-chapitre .ameliorer').innerText().then((t) => t.toLowerCase().replace(/\s+/g, ' ')), 'mode rush 2 à améliorer');
  assert.equal(await page.locator('#liste .legende-chapitre li').count(), 5);
  assert.equal(await page.locator('.primes-chapitre .primes-cases li').count(), 5);
  await page.locator('.bande-chapitre .aide-chapitre').click();
  assert.match(await page.locator("#question").innerText(), /Les tampons/i);
  await page.locator('#question-oui').click();
  await page.locator('.tete-liste .principal').click();
  await page.waitForURL(/#jeu\/38$/, { timeout: 5000 });
  await fermer();
});

test('chapitres en colis : masqué, le ticket ne dit rien ; fini, il donne le bilan', async () => {
  const masque = await ouvrirChapitre({ masquer: true });
  assert.equal(await masque.page.locator('.tete-liste .bons').count(), 0);
  assert.match(await masque.page.locator('.tete-liste .corps').innerText(), /minimum masqué/i);
  await masque.fermer();
  const parfaits = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, niveaux[i].m]));
  const { page, fermer } = await ouvrirChapitre({ meilleurs: parfaits });
  await page.locator('#chapitres button').first().click();
  assert.match(await page.locator('.tete-liste .talon').textContent(), /Parfaite/);
  assert.match(await page.locator('.tete-liste .bons li').first().textContent(), /20 colis/);
  assert.equal(await page.locator('.tete-liste .principal').count(), 0);
  assert.equal(await page.locator('#liste .legende-chapitre li b').count(), 0);
  await fermer();
});

test('chapitres en colis : toucher un colis livré ouvre sa fiche, avec Rejouer et Solution', async () => {
  const { page, fermer } = await ouvrirChapitre();
  const colis = page.locator('#liste .niveaux button').nth(1); // niveau 22, deux coups de trop
  assert.equal(await colis.locator('.colis-marque svg').count(), 1);
  await colis.click();
  await page.locator('#question[open]').waitFor();
  assert.match(await page.locator('#question-titre').textContent(), /Niveau 22, Standard/);
  await page.locator('#question-oui').click();
  await page.waitForURL(/#jeu\/22$/, { timeout: 5000 });
  await page.goto(`${url}#tournees`);
  await page.locator('#liste .niveaux button').nth(0).click();
  await page.locator('#question-non').click();
  await page.waitForURL(/#jeu\/21$/, { timeout: 5000 });
  await page.locator('#fiche-relecture').waitFor({ timeout: 5000 });
  await page.locator('#retour').click();
  await page.waitForURL(/#tournees$/, { timeout: 5000 });
  await fermer();
});

test('chapitres en colis : sans défiler, colis d’au moins 48 px et alignés, à toutes les tailles', async () => {
  for (const [width, height] of [[320, 568], [360, 640], [360, 740], [375, 667], [390, 844], [412, 891], [1280, 720]]) {
    const { page, fermer } = await ouvrirChapitre({}, { viewport: { width, height } });
    await page.addStyleTag({ content: '* { font-family: DejaVu Sans, sans-serif !important; }' });
    for (const chap of [0, 1]) {
      await page.locator('#chapitres button').nth(chap).click();
      const m = await page.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const cases = [...document.querySelectorAll('#liste .niveaux button')];
        const visibles = [...document.querySelectorAll('#ecran-tournees button, #ecran-tournees h2, #ecran-tournees .bons li, #ecran-tournees .primes-cases li')].filter((e) => e.offsetParent);
        return {
          defile: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth,
          petits: cases.filter((b) => r(b).width < 47.5 || r(b).height < 47.5).length,
          colonnes: new Set(cases.map((b) => Math.round(r(b).left))).size, hauteurs: new Set(cases.map((b) => Math.round(r(b).height / 2))).size,
          coupes: visibles.filter((e) => e.scrollWidth > e.clientWidth + 1 || r(e).bottom > r(document.getElementById('barre')).top + 1).map((e) => `${e.className || e.tagName} l${e.scrollWidth}/${e.clientWidth} b${Math.round(r(e).bottom)}/${Math.round(r(document.getElementById('barre')).top)}`),
        };
      });
      assert.deepEqual({ defile: m.defile, petits: m.petits, colonnes: m.colonnes, coupes: m.coupes }, { defile: false, petits: 0, colonnes: 4, coupes: [] }, `${width}×${height}, chapitre ${chap + 1}`);
      assert.ok(m.hauteurs <= 2, `${width}×${height} : hauteurs inégales`);
    }
    await fermer();
  }
});

// Demandé par Antoni : la fiche du « ? » mène au tutoriel, elle ne se contente pas de dire où il est.
test('chapitres en colis : la fiche du « ? » relance le tutoriel du mode', async () => {
  const { page, fermer } = await ouvrirChapitre();
  await page.locator('.bande-chapitre .aide-chapitre').click();
  assert.equal(await page.locator('#question-non').textContent(), 'Revoir le tuto');
  await page.locator('#question-non').click();
  await page.waitForURL(/#jeu\/1$/, { timeout: 5000 });
  await page.locator('#guide', { hasText: 'Étape 1' }).waitFor({ timeout: 5000 });
  await fermer();
});

// Demandé par Antoni : les primes d'un chapitre se comportent comme celles du mois.
const GRAND = { viewport: { width: 412, height: 891 } }; // les primes s’effacent sur un écran court
test('chapitres en colis : les primes sont en « ? » tant qu’elles n’ont jamais été gagnées, avec fiche et avancée', async () => {
  const deux = { 1: niveaux[0].m, 2: niveaux[1].m };
  const neuf = await ouvrirChapitre({ meilleurs: deux }, GRAND);
  const bons = neuf.page.locator('.primes-chapitre .primes-cases button');
  assert.deepEqual(await bons.evaluateAll((l) => l.map((b) => b.querySelector('.haut').textContent.trim())), ['?', '?', '?', '?', '?']);
  assert.equal(await neuf.page.locator('.primes-chapitre .prochaine').first().evaluate((li) => li.style.getPropertyValue('--part')), '0.4');
  await bons.first().click();
  assert.match(await neuf.page.locator('#question').innerText(), /Encore un peu de patience[\s\S]*3 Express/);
  await neuf.page.locator('#question-oui').click();
  await bons.nth(1).click();
  assert.match(await neuf.page.locator('#question').innerText(), /découvre d’abord la prime des 5 Express/);
  await neuf.fermer();
  const cinq = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [i + 1, niveaux[i].m + (i < 20 ? 2 : 0)]));
  const { page, fermer } = await ouvrirChapitre({ meilleurs: cinq }, GRAND); // cinq Express en tournée 2, tournée 1 finie
  const hauts = await page.locator('.primes-chapitre .primes-cases button .haut').allTextContents();
  assert.deepEqual(hauts.map((t) => t.trim()), ['1', '?', '?', '?', '5']);
  await page.locator('.primes-chapitre .primes-cases button').first().click();
  assert.match(await page.locator('#question').innerText(), /Gagnée[\s\S]*réserve/);
  await fermer();
});

// Demandé par Antoni : le ticket « Minimum masqué » des chapitres, aussi à l'accueil et au colis du jour.
test('minimum masqué : l’accueil le dit, le colis du jour montre le cadenas jusqu’à la livraison, puis le record', async () => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 412, height: 891 }]) {
    const { page, fermer } = await ouvrir('', { viewport, reducedMotion: 'reduce' });
    const poser = async (plus) => {
      await page.evaluate((s) => localStorage.setItem('rush-parcels', s), JSON.stringify({ v: 1, classement: 2, masquer: true, meilleurs: { 1: niveaux[0].m }, vus: CONSIGNES, ...plus }));
      await page.reload();
      await page.waitForFunction(() => document.querySelector('main > section:not([hidden])'));
      await page.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    };
    const ou = `${viewport.width}×${viewport.height}`;
    await poser({});
    const visee = page.locator('#fiche-depart .visee');
    assert.ok(await visee.isVisible(), ou);
    assert.match(await visee.innerText(), /^\s*minimum masqué\s*$/i, ou);
    assert.equal(await visee.evaluate((e) => e.scrollWidth > e.clientWidth + 1), false, ou);
    await page.evaluate(() => { location.hash = 'calendrier'; });
    await page.locator('#ecran-calendrier').waitFor();
    assert.equal(await page.locator('#seuils-jour li').count(), 0, ou);
    if (viewport.height > 660) {
      assert.match(await page.locator('#fiche-jour .corps .mystere').innerText(), /minimum masqué/i, ou);
      assert.equal(await page.locator('#fiche-jour .entete').isVisible(), false, ou);
    }
    const jour = await page.evaluate(async () => (await import('./js/jour.js')).dateParis(new Date()));
    await poser({ jour: { [jour]: 15 } });
    assert.match(await page.locator('#seuils-jour li').first().textContent(), /Ton record/, ou);
    assert.equal(await page.locator('#fiche-jour .mystere').isVisible(), false, ou);
    await fermer();
  }
});

// Demandé par Antoni : la solution donnait l'Express sans mérite ; il faut l'avoir fait pour la voir.
test('solution : fermée sans Express, ouverte avec, et au dernier coup la fiche « Colis sorti ! »', async () => {
  const { page, fermer } = await ouvrir('', { reducedMotion: 'reduce' });
  const poser = async (coups) => {
    await page.evaluate((s) => localStorage.setItem('rush-parcels', s), JSON.stringify({ v: 1, classement: 2, meilleurs: { 1: coups }, vus: CONSIGNES }));
    await page.goto(`${url}#tournees`);
    await page.reload();
    await page.locator('#liste .niveaux button').first().waitFor();
    await page.locator('#liste .niveaux button').first().click();
    await page.locator('#question-non').waitFor();
  };
  await poser(niveaux[0].m + 2);
  assert.equal(await page.locator('#question-non').getAttribute('aria-label'), 'Solution, fermée');
  await page.locator('#question-non').click();
  await page.locator('#question-titre', { hasText: 'Solution fermée' }).waitFor();
  assert.match(await page.locator('#question-texte').textContent(), /Express/);
  await page.locator('#question-oui').click();
  assert.equal(await page.locator('#relecture').isVisible(), false);
  await poser(niveaux[0].m);
  assert.equal(await page.locator('#question-non').getAttribute('aria-label'), null);
  await page.locator('#question-non').click();
  await page.locator('#piece-suivante').waitFor();
  const avancer = async () => { while (await page.locator('#piece-suivante').isEnabled()) await page.locator('#piece-suivante').click(); };
  await avancer();
  await page.locator('#question-titre', { hasText: 'Colis sorti' }).waitFor();
  assert.equal(await page.locator('#question-non').textContent(), 'Revoir la solution');
  await page.locator('#question-non').click();
  await page.locator('#relecture-rang', { hasText: /^0$/ }).waitFor();
  await avancer();
  await page.locator('#question-titre', { hasText: 'Colis sorti' }).waitFor();
  await page.locator('#question-oui').click();
  await page.locator('#liste').waitFor();
  await fermer();
});

// Choisi par Antoni : derrière une fiche, le jeu passe en noir et blanc, sans flou.
test('fond des fiches : noir et blanc sans flou, surprise et bilan sans rideau compris', async () => {
  const { page, fermer } = await ouvrir('');
  const fonds = await page.evaluate(() => {
    const voile = (e, p) => { const s = getComputedStyle(e, p); return [s.backdropFilter, s.backgroundColor]; };
    const rideau = document.createElement('div');
    rideau.className = 'rideau flou';
    document.body.append(rideau);
    return { fiche: voile(document.querySelector('#question'), '::backdrop'), surprise: voile(document.querySelector('#surprise'), '::backdrop'), rideau: voile(rideau) };
  });
  for (const [nom, [filtre]] of Object.entries(fonds)) assert.equal(filtre, 'grayscale(1)', nom);
  assert.deepEqual(fonds.fiche, fonds.surprise);
  await fermer();
});

// Choisi par Antoni : chaque tampon a sa couleur et son icône, dans la partie, au colis du jour et sur la fiche d'un colis.
test('couleurs des tampons : piste, bons du colis du jour et haut de la fiche', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const ou = `${width}×${height}`;
    const { page, fermer } = await ouvrirChapitre({}, { viewport: { width, height }, reducedMotion: 'reduce' });
    const fond = (q) => page.locator(q).first().evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).backgroundImage]);
    // La fiche d'un colis à deux coups de trop : tout le haut en Standard, l'icône dans la pastille.
    await page.locator('#liste .niveaux button').nth(1).click();
    await page.locator('#question[open]').waitFor();
    assert.equal((await fond('#question .fiche > .entete'))[0], 'rgb(47, 95, 138)', ou);
    assert.equal(await page.locator('#question-note svg').count(), 1, ou);
    await page.locator('#question-oui').click();
    await page.locator('.piece').first().waitFor();
    assert.equal(await page.locator('#bordereau li b svg').count(), 3, ou);
    assert.match((await page.locator('#bordereau li.standard').evaluate((e) => getComputedStyle(e, '::before').backgroundImage)), /rgb\(47, 95, 138\)/, ou);
    assert.equal(await page.locator('#bordereau').evaluate((e) => [...e.querySelectorAll('li')].some((li) => li.scrollWidth > li.clientWidth + 1)), false, ou);
    await page.evaluate(() => { location.hash = 'calendrier'; });
    await page.locator('#seuils-jour li').first().waitFor({ state: 'attached' });
    assert.equal(await page.locator('#seuils-jour li b svg').count(), 3, ou);
    assert.equal((await fond('#seuils-jour li.standard b'))[0], 'rgb(47, 95, 138)', ou);
    assert.equal((await fond('#seuils-jour li.differe b'))[0], 'rgb(107, 79, 51)', ou);
    assert.equal(await page.locator('#seuils-jour').evaluate((e) => [...e.querySelectorAll('b')].some((b) => b.checkVisibility() && b.scrollWidth > b.clientWidth + 1)), false, ou);
    await fermer();
  }
});

// Choisi par Antoni : les barres de l'accueil et les cachets de fin prennent les couleurs des bons des chapitres.
test('couleurs des tampons : barres de l’accueil et cachets de fin', async () => {
  const { page, fermer } = await ouvrirChapitre({}, { reducedMotion: 'reduce' });
  await page.goto(url);
  await page.locator('#avancee i.livre').first().waitFor();
  const fond = (q) => page.locator(q).first().evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(e).backgroundImage]);
  const bleu = 'rgb(47, 95, 138)', brun = 'rgb(107, 79, 51)';
  // La tournée en cours (25 à 40) : des Express et deux coups de trop, donc du bleu sans rayures.
  assert.deepEqual(await fond('#avancee i.standard'), [bleu, 'none']);
  assert.equal((await page.locator('#bilan-tournee i.standard').evaluate((e) => getComputedStyle(e).backgroundColor)), bleu);
  // La case du chapitre en cours se partage entre les tampons de ses colis.
  const premier = await fond('#mode-tournees .avancee i:nth-child(2)');
  assert.match(premier[1], /linear-gradient/);
  assert.ok(premier[1].includes(bleu), premier[1]);
  // Les cachets : plein à la couleur du tampon.
  for (const [id, couleur] of [['standard', bleu], ['differe', brun]]) {
    const vu = await page.evaluate((id) => {
      const t = document.querySelector('#def-tampon');
      t.className = `tampon cachet ${id}`;
      t.innerHTML = '<b>x</b>';
      return [getComputedStyle(t.firstChild).backgroundColor, getComputedStyle(t).color];
    }, id);
    assert.deepEqual(vu, [couleur, couleur]);
  }
  await fermer();
});

// Choisi par Antoni : la fiche d'un colis dit les indices de l'essai du record, en « utilisé », et les indices sont jaunes ou bleus.
test('indices : la fiche d’un colis dit ceux du record, et les pastilles sont en couleur', async () => {
  const jaune = 'rgb(255, 217, 102)', bleu = 'rgb(159, 211, 245)';
  const { page, fermer } = await ouvrirChapitre({ speciaux: 5, usages: { 'jeu/22': [1, 2], 'jeu/23': [0, 0] } }, { viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  const cases = () => page.locator('#question-resume li').allInnerTexts().then((t) => t.map((x) => x.replace(/\s+/g, ' ').trim()));
  const ouvrirFiche = async (n) => { await page.locator('#liste .niveaux button', { has: page.locator(`text="${n}"`) }).first().click(); await page.locator('#question[open]').waitFor(); };
  await ouvrirFiche(22);
  assert.equal((await cases()).filter((t) => t.includes('utilisé')).length, 1);
  assert.equal(await page.locator('#question-resume .gain.normal').innerText(), '1');
  assert.equal(await page.locator('#question-resume .gain.special').innerText(), '2');
  // Le colis emballé est écarté : son étiquette penchée dépasse du carton exprès, mot lisible en entier.
  assert.deepEqual(await page.locator('#question').evaluate((d) => [...d.querySelectorAll('li, button:not(.emballage), .entete')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !(r.top >= 0 && r.bottom <= innerHeight + 0.5 && e.scrollWidth <= e.clientWidth + 1); }).map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 30)} ${e.scrollWidth}/${e.clientWidth}`)), []);
  await page.locator('#question-oui').click();
  await page.goto(`${url}?b#tournees`);
  await ouvrirFiche(23);
  assert.ok((await cases()).some((t) => t.startsWith('aucun utilisé')));
  await page.locator('#question-oui').click();
  await page.goto(`${url}?c#tournees`);
  // Avant la mise à jour, le jeu ne sait pas : pas de case plutôt qu'un « aucun » faux.
  await ouvrirFiche(21);
  assert.equal((await cases()).filter((t) => t.includes('utilisé')).length, 0);
  // Les pastilles, sur l'accueil et sur le bouton en partie.
  await page.goto(`${url}?d`);
  await page.locator('#avancee i').first().waitFor();
  const fond = (q) => page.locator(q).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.equal(await fond('#reserve-speciaux svg[data-nom="diamond"]'), bleu);
  assert.equal(await fond('.reserves svg[data-nom="lightbulb"]'), jaune);
  // Un record fait avec un indice se note, et un meilleur essai sans indice l'efface.
  // Un niveau pas encore livré : sur un record déjà fait sans aide, un essai aidé ne noterait rien.
  await page.goto(`${url}?e#jeu/38`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await fond('#indice svg[data-nom="lightbulb"]'), jaune);
  await page.locator('#indice').click();
  await page.locator('#question[open]').waitFor();
  await page.locator('#question-cartes button[value="normal"]').click();
  await page.locator('#question-oui:visible').click({ timeout: 1500 }).catch(() => {});
  await page.locator('.fantome').waitFor();
  await resoudreNiveau(page, 38);
  await page.locator('#suivant').waitFor();
  const usage = () => page.evaluate(() => JSON.parse(localStorage.getItem('rush-parcels')).usages['jeu/38']);
  assert.deepEqual(await usage(), [1, 0]);
  await page.locator('#rejouer').click();
  await resoudreNiveau(page, 38);
  await page.locator('#suivant').waitFor();
  assert.deepEqual(await usage(), [0, 0]);
  await fermer();
});

// Choisi par Antoni : sur les étagères et dans les légendes, le tampon se voit à la couleur de son icône.
test('couleurs des tampons : étiquettes des cartons et légendes', async () => {
  const { page, fermer } = await ouvrirChapitre();
  const bleu = 'rgb(47, 95, 138)', brun = 'rgb(107, 79, 51)';
  const couleur = (q, prop = 'color') => page.locator(q).first().evaluate((e, p) => getComputedStyle(e)[p], prop);
  assert.equal(await couleur('#liste .niveaux .standard .colis-marque'), bleu);
  assert.equal(await couleur('#liste .niveaux .standard .colis-marque', 'borderTopColor'), bleu);
  assert.equal(await couleur('#liste .niveaux .differe .colis-marque'), brun);
  assert.equal(await couleur('.legende-mois .standard .icone'), bleu);
  assert.equal(await couleur('.legende-mois .differe .icone'), brun);
  await fermer();
});

// Choisi par Antoni : Express est orange partout, dans les huit thèmes ; les boutons gardent la couleur du thème.
test('couleurs des tampons : Express est orange partout, quel que soit le thème', async () => {
  const orange = 'rgb(232, 115, 29)', bleu = 'rgb(47, 95, 138)', brun = 'rgb(107, 79, 51)';
  const { page, fermer } = await ouvrirChapitre({}, { reducedMotion: 'reduce' });
  await page.evaluate(() => { document.documentElement.dataset.ambiance = 'froid'; });
  const fond = (q, pseudo) => page.locator(q).first().evaluate((e, p) => getComputedStyle(e, p).backgroundColor, pseudo);
  assert.equal(await fond('#ecran-tournees .tampons .express b, #liste .tampons .express b, .tampons .express b'), orange);
  await page.goto(`${url}?a`);
  await page.locator('#avancee i').first().waitFor();
  assert.equal(await fond('#bilan-tournee i.express'), orange);
  assert.match(await page.locator('#mode-tournees .avancee i').first().getAttribute('style') ?? '', /--tampon-express/);
  await page.goto(`${url}?b#jeu/25`);
  await page.locator('.piece').first().waitFor();
  assert.equal(await fond('.zones .express', '::before'), orange);
  await page.goto(`${url}?c#stats`);
  await page.locator('#repartition').waitFor();
  assert.equal(await fond('.repartition .express'), orange);
  assert.equal(await fond('.repartition .differe'), brun);
  assert.ok((await page.locator('.repartition .standard').evaluate((e) => getComputedStyle(e).backgroundImage)).includes(bleu));
  await fermer();
});

// Signalé par Antoni : l'ampoule de l'écran de victoire était restée sans couleur. La règle vaut partout où l'icône est dessinée.
test('couleurs : indices et tampons colorés sur l’écran de victoire, les statistiques et les fiches', async () => {
  const jaune = 'rgb(255, 217, 102)', orange = 'rgb(184, 60, 10)', bleu = 'rgb(47, 95, 138)';
  const { page, fermer } = await ouvrirChapitre({ compteurs: { premier: 3, indices: 2 } }, { reducedMotion: 'reduce', colorScheme: 'light' });
  const style = (q, prop) => page.locator(q).first().evaluate((e, p) => getComputedStyle(e)[p], prop);
  await page.goto(`${url}?a#jeu/38`);
  await page.locator('.piece').first().waitFor();
  await resoudreNiveau(page, 38);
  await page.locator('#res-lignes svg[data-nom="lightbulb"]').first().waitFor();
  assert.equal(await style('#res-lignes svg[data-nom="lightbulb"]', 'backgroundColor'), jaune);
  await page.goto(`${url}?b#stats`);
  await page.locator('#repartition').waitFor();
  assert.equal(await style('#ecran-stats svg[data-nom="lightbulb"]', 'backgroundColor'), jaune);
  assert.equal(await style('#ecran-stats svg[data-nom="bolt"]', 'color'), orange);
  await page.goto(`${url}?c#tournees`);
  await page.locator('#liste .niveaux button', { has: page.locator('text="22"') }).first().waitFor();
  await page.locator('#ecran-tournees .aide-chapitre:visible, #liste .aide-chapitre:visible, .aide-chapitre:visible').first().click();
  await page.locator('#question[open]').waitFor();
  assert.equal(await style('#question li.express .marque svg', 'color'), orange);
  assert.equal(await style('#question li.standard .marque svg', 'color'), bleu);
  await fermer();
});

test('fiche du rush : bons des tampons en tête, colis serrés, « Fermer » et « Lancer » en bons coupés', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrir('', { viewport: { width, height } });
    // Chapitre 1 livré : trois Standard (+1), deux Différé (+12), le reste en Express.
    const meilleurs = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, niveaux[i].m + (i < 3 ? 1 : i < 5 ? 12 : 0)]));
    await page.evaluate((m) => localStorage.setItem('rush-parcels', JSON.stringify({ v: 1, classement: 2, meilleurs: m, vus: ['tuto'] })), meilleurs);
    await page.goto(`${url}?neuf#tournees`);
    await page.locator('#chapitres button').first().click();
    await page.locator('#liste .ameliorer').click();
    await page.locator('#question-niveaux button').first().waitFor();
    assert.deepEqual((await page.locator('#question .rush-bons li').evaluateAll((l) => l.map((e) => [...e.firstElementChild.children].map((x) => x.textContent).join(' ')))).map((t) => t.replace(/\s+/g, ' ').trim()), ['Standard 3 colis', 'Différé 2 colis', 'En trop +27 coups']);
    assert.deepEqual(await page.locator('#question .reponses button').evaluateAll((l) => l.filter((b) => b.offsetParent).map((b) => [b.classList.contains('coupon'), b.querySelector('.n')?.textContent])), [[true, 'Fermer'], [true, 'Options'], [true, 'Lancer · 5']]);
    const cases = await page.locator('#question-niveaux button').evaluateAll((l) => l.map((b) => { const r = b.getBoundingClientRect(); return [r.width, r.height, Math.round(r.top)]; }));
    for (const [l, h] of cases) assert.ok(l >= 47.5 && h >= 47.5 && h <= 64, `${width} : case ${l}×${h}`);
    assert.equal(new Set(cases.map((c) => c[2])).size, 1, `${width} : cinq colis sur une ligne`);
    // Rien ne se chevauche : colis sous les bons, boutons sous les colis ; les bons colorés sur toute leur largeur.
    const boite = await page.evaluate(() => { const r = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()); return { bons: Math.max(...r('#question .rush-bons li').map((x) => x.bottom)), haut: Math.min(...r('#question-niveaux button').map((x) => x.top)), bas: Math.max(...r('#question-niveaux button').map((x) => x.bottom)), gestes: Math.min(...r('#question .reponses button').filter((x) => x.height).map((x) => x.top)), ecart: Math.max(...[...document.querySelectorAll('#question .rush-bons li')].map((li) => li.clientWidth - li.querySelector('b').getBoundingClientRect().width)) }; });
    assert.ok(boite.haut >= boite.bons && boite.gestes >= boite.bas && boite.ecart < 1, `${width} : ${JSON.stringify(boite)}`);
    assert.ok(await page.locator('#question').evaluate((q) => q.scrollHeight <= q.clientHeight + 1), `${width} : la fiche défile`);
    // Les autres fiches gardent leurs boutons ordinaires.
    await page.locator('#question-non').click();
    await page.locator('#liste .aide-chapitre').click();
    await page.locator('#question-oui').waitFor();
    assert.equal(await page.locator('#question .reponses .coupon').count(), 0);
    await fermer();
  }
});

// Chapitre 1 livré avec trois Standard et un Différé, chapitre 2 avec deux Différé.
const RATES_RUSH = { 1: 1, 2: 1, 3: 1, 4: 12, 22: 12, 25: 14 };
const ouvrirRush = async (viewport = { width: 412, height: 891 }, extra = {}) => {
  const o = await ouvrir('', { viewport, reducedMotion: 'reduce' });
  const meilleurs = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [i + 1, niveaux[i].m + (RATES_RUSH[i + 1] ?? 0)]));
  await o.page.evaluate((s) => localStorage.setItem('rush-parcels', JSON.stringify(s)), { v: 1, classement: 2, meilleurs, vus: ['tuto', 'tuto-rush'], ...extra });
  await o.page.goto(`${url}?neuf#tournees`);
  await o.page.locator('#chapitres button').first().click();
  await o.page.locator('#liste .ameliorer').click();
  await o.page.locator('#question-niveaux button').first().waitFor();
  return o;
};
const numerosRush = (page) => page.locator('#question-niveaux .milieu').allTextContents();

test('rush : toutes les tournées, filtre par tampon, ordre et cinq au hasard', async () => {
  for (const [width, height] of [[320, 568], [412, 891]]) {
    const { page, fermer } = await ouvrirRush({ width, height });
    const tient = async (quoi) => {
      assert.ok(await page.locator('#question').evaluate((q) => q.scrollHeight <= q.clientHeight + 1), `${width} ${quoi} : la fiche défile`);
      for (const b of await page.locator('#question button:visible').evaluateAll((l) => l.map((e) => [e.textContent.trim(), e.getBoundingClientRect().width, e.getBoundingClientRect().height, e.scrollWidth - e.clientWidth]))) assert.ok(b[1] >= 47.5 && b[2] >= 47.5 && b[3] <= 1, `${width} ${quoi} : ${b}`);
    };
    const lancer = page.locator('#question-oui .n');
    assert.deepEqual(await numerosRush(page), ['1', '2', '3', '4']);
    await tient('une tournée');
    // Toutes : le total change, la liste montre une tournée à la fois, les flèches passent à la suivante.
    await page.locator('#question-portee button', { hasText: 'Toutes' }).click();
    assert.equal(await lancer.textContent(), 'Lancer · 6');
    assert.equal(await page.locator('#question-note').textContent(), '6 colis');
    await page.getByRole('button', { name: 'Tournée suivante' }).click();
    assert.deepEqual(await numerosRush(page), ['22', '25']);
    await tient('toutes');
    // Toucher « Différé » ne garde que les Différé ; retoucher rend tout.
    const differe = page.locator('#question .rush-bons button', { hasText: 'Différé' });
    await differe.click();
    assert.equal(await lancer.textContent(), 'Lancer · 3');
    assert.equal(await differe.getAttribute('aria-pressed'), 'true');
    await differe.click();
    assert.equal(await lancer.textContent(), 'Lancer · 6');
    // Options : faciles d'abord, puis cinq au hasard.
    await page.locator('#question-options').click();
    await tient('options');
    await page.locator('#question-portee button', { hasText: 'Faciles d’abord' }).click();
    await page.locator('#question-portee button', { hasText: '5 au hasard' }).click();
    assert.equal(await lancer.textContent(), 'Lancer · 5');
    await page.locator('#question-oui').click();
    await page.locator('#sous-titre', { hasText: 'Colis 1 sur 5' }).waitFor({ timeout: 5000 });
    assert.ok([1, 2, 3].some((n) => page.url().endsWith(`#rush/jeu/${n}`)), `le plus facile d’abord : ${page.url()}`);
    await fermer();
  }
});

test('rush : minimum masqué, ni total en trop ni ordre ; les autres fiches n’ont pas ces gestes', async () => {
  const { page, fermer } = await ouvrirRush(undefined, { masquer: true });
  assert.equal(await page.locator('#question .rush-bons .trop').count(), 0);
  await page.locator('#question-options').click();
  assert.equal(await page.locator('#question-portee button', { hasText: 'Faciles' }).count(), 0);
  await page.locator('#question-non').click();
  await page.locator('#liste .aide-chapitre').click();
  await page.locator('#question-oui').waitFor();
  assert.equal(await page.locator('#question-portee button:visible, #question-options:visible').count(), 0);
  await fermer();
});

test('rush « Toutes » : il traverse les tournées et le bilan compte le dépôt', async () => {
  const { page, fermer } = await ouvrirRush();
  await page.locator('#question-portee button', { hasText: 'Toutes' }).click();
  await page.locator('#question .rush-bons button', { hasText: 'Différé' }).click();
  await page.locator('#question-oui').click();
  for (const [rang, n] of [[1, 4], [2, 22], [3, 25]]) {
    await page.locator('#sous-titre', { hasText: `Niveau ${n} · colis ${rang} sur 3` }).waitFor({ timeout: 5000 });
    await resoudreNiveau(page, n);
    await page.locator('#res-titre', { hasText: 'Express décroché' }).waitFor();
    await page.locator('#suivant').click();
  }
  await page.locator('#question[open]', { hasText: 'Rush terminé' }).waitFor({ timeout: 5000 });
  assert.match(await page.locator('#question-texte').textContent(), /^Dépôt 1\u00a0: 37 Express sur 100\.$/);
  assert.equal(await page.locator('#question-portee button:visible, #question-options:visible').count(), 0);
  await fermer();
});
