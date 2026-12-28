// Petit serveur de fichiers pour les essais : les modules JS ne se chargent pas depuis file://.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const RACINE = resolve(import.meta.dirname, '..');

// « retoucher » laisse un essai modifier un fichier servi (service worker compris) sans rien ajouter au jeu.
export function servir(port = 0, retoucher = (chemin, corps) => corps) {
  const serveur = createServer(async (req, res) => {
    try {
      const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const fichier = join(RACINE, chemin === '/' ? 'index.html' : chemin);
      if (!fichier.startsWith(RACINE + sep)) throw new Error('hors du dépôt');
      const corps = retoucher(chemin, await readFile(fichier), req);
      res.writeHead(200, { 'Content-Type': `${TYPES[extname(fichier)] ?? 'application/octet-stream'}; charset=utf-8` });
      res.end(corps);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => serveur.listen(port, '127.0.0.1', () => ok(serveur)));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const s = await servir(8080);
  console.log(`http://127.0.0.1:${s.address().port}`);
}
