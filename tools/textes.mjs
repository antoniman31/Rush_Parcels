// Espaces insécables des textes du jeu : sans elles, un « ? » ou un guillemet part seul à la ligne sur un écran étroit.
// Sans option : dit où il en manque. Avec « corriger » : les pose.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const INSECABLE = '\u00a0';
// Une espace simple après « ou avant » ? ! : ; et devant %.
const FAUTE = /(?<=«) | (?=»)|(?<=^|[^\s:?|&={}()]) (?=[?!;%](?:\s|$|<|[)»]))|(?<=^|[^\s?|&={}()]) (?=:(?:\s|$|<))/g;

// Les morceaux de texte d'un fichier JS : ses chaînes et ses gabarits, sans le code des `${}` ni les commentaires.
export function morceauxJs(source) {
  const morceaux = [];
  const pile = []; // les gabarits ouverts, chacun avec le nombre d'accolades de son `${}`
  let i = 0;
  let avant = ''; // dernier caractère utile : dit si une barre ouvre une expression régulière ou divise
  const gabarit = () => {
    let debut = i;
    while (i < source.length) {
      if (source[i] === '\\') { i += 2; continue; }
      if (source[i] === '`') { morceaux.push([debut, i]); i++; pile.pop(); avant = '`'; return; }
      if (source[i] === '$' && source[i + 1] === '{') { morceaux.push([debut, i]); i += 2; pile[pile.length - 1] = 0; avant = '{'; return; }
      i++;
    }
  };
  while (i < source.length) {
    const c = source[i];
    if (c === '/' && source[i + 1] === '/') { while (i < source.length && source[i] !== '\n') i++; continue; }
    if (c === '/' && source[i + 1] === '*') { i = source.indexOf('*/', i) + 2; continue; }
    if (c === '/' && (/[(,=:[!&|?{};>]/.test(avant) || avant === '')) {
      for (let classe = false, j = ++i; ; j++, i = j) {
        if (source[j] === '\\') { j++; continue; }
        if (source[j] === '[') classe = true;
        else if (source[j] === ']') classe = false;
        else if (source[j] === '/' && !classe) { i = j + 1; break; }
      }
      avant = '/';
      continue;
    }
    if (c === "'" || c === '"') {
      const debut = ++i;
      while (source[i] !== c) i += source[i] === '\\' ? 2 : 1;
      morceaux.push([debut, i++]);
      avant = c;
      continue;
    }
    if (c === '`') { i++; pile.push(0); gabarit(); continue; }
    if (pile.length && c === '{') pile[pile.length - 1]++;
    if (pile.length && c === '}') {
      if (pile[pile.length - 1] === 0) { i++; gabarit(); continue; }
      pile[pile.length - 1]--;
    }
    if (!/\s/.test(c)) avant = c;
    i++;
  }
  return morceaux;
}

// Ceux d'une page : le texte entre les balises et les libellés pour lecteur d'écran.
export function morceauxHtml(source) {
  const sans = source.replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, (m) => ' '.repeat(m.length));
  const dans = (re) => [...sans.matchAll(re)].map((m) => [m.index + m[0].indexOf(m[1]), m.index + m[0].indexOf(m[1]) + m[1].length]);
  return [...dans(/>([^<>]+)</g), ...dans(/(?:aria-label|title|alt|content)="([^"]+)"/g)].sort((a, b) => a[0] - b[0]);
}

// Rend [ligne, extrait] pour chaque espace à corriger, et le texte corrigé.
export function verifier(source, html) {
  const fautes = [];
  let corrige = '';
  let fin = 0;
  for (const [a, b] of (html ? morceauxHtml : morceauxJs)(source)) {
    const texte = source.slice(a, b);
    // Sans une lettre ou un guillemet, ce n'est pas une phrase : un style ou un sélecteur garde ses espaces.
    corrige += source.slice(fin, a) + texte.replace(FAUTE, (_, position) => {
      fautes.push([source.slice(0, a + position).split('\n').length, texte.slice(Math.max(0, position - 20), position + 12)]);
      return html ? '&nbsp;' : '\\u00a0';
    }).replaceAll(INSECABLE, html ? '&nbsp;' : '\\u00a0');
    fin = b;
  }
  return { fautes, corrige: corrige + source.slice(fin) };
}

export const FICHIERS = ['index.html', ...readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`)];

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let total = 0;
  for (const f of FICHIERS) {
    const chemin = new URL(`../${f}`, import.meta.url);
    const { fautes, corrige } = verifier(readFileSync(chemin, 'utf8'), f.endsWith('.html'));
    total += fautes.length;
    for (const [ligne, extrait] of fautes) console.log(`${f}:${ligne}  ${extrait}`);
    if (process.argv[2] === 'corriger') writeFileSync(chemin, corrige);
  }
  console.log(`${total} espace${total > 1 ? 's' : ''} à rendre insécable${total > 1 ? 's' : ''}`);
  if (process.argv[2] !== 'corriger') process.exitCode = total ? 1 : 0;
}
