import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const html=await readFile('dist/index.html');
const file='dist/sw.js';
const sw=await readFile(file,'utf8');
const release=createHash('sha256').update(html).update(sw).digest('hex').slice(0,16);
await writeFile(file,sw.replace("-v1';",`-${release}';`));
