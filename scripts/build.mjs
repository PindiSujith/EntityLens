// Publish only the files consumed by the page. Never copy chats or developer notes.
import { mkdirSync, copyFileSync, existsSync, readdirSync, lstatSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const files = ['index.html', 'styles.css', 'data/companies.csv', 'data/evaluation.json', 'src/registry.mjs',
  'src/similarity.mjs', 'src/directory.mjs', 'src/search.mjs', 'src/identity.mjs', 'src/web/app.mjs'];
const out = resolve(root,'dist');
if (existsSync(out)) {
  if (lstatSync(out).isSymbolicLink()) throw Error('Invalid dist path');
  for (const f of readdirSync(out,{recursive:true})) {
    const stat = lstatSync(resolve(out,f));
    if (stat.isSymbolicLink() || (!stat.isDirectory() && !files.includes(f.replaceAll('\\','/'))))
      throw Error('Unexpected dist file. Move it out before deploying: ' + f);
  }
}
for (const f of files) {
  const target = resolve(out, f);
  mkdirSync(dirname(target),{recursive:true});
  copyFileSync(resolve(root, f),target);
  console.log(relative(root,target));
}
