// Controllo sintassi di tutti i file JS dell'app (eseguito da npm test).
import { readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
for (const f of [...walk('js'), 'sw.js'].filter((f) => f.endsWith('.js'))) execFileSync(process.execPath, ['--check', f], { stdio: 'inherit' });
console.log('sintassi ok');
