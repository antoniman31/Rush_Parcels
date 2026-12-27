// Vérification de syntaxe de tous les fichiers JS : sans dépendance, donc pas d'ESLint.
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const fichiers = readdirSync('.', { recursive: true }).filter(
  (f) => /\.m?js$/.test(f) && !f.startsWith('node_modules'),
);
for (const f of fichiers) execFileSync(process.execPath, ['--check', f], { stdio: 'inherit' });
console.log(`${fichiers.length} fichiers vérifiés`);
