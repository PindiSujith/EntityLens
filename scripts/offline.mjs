import {readFileSync, writeFileSync} from 'node:fs';
const read = file => readFileSync(new URL('../'+file, import.meta.url),'utf8');
const modules = ['registry','similarity','directory','search','identity','web/app']
  .map(name=>read('src/'+name+'.mjs').replace(/^(?:import .*|export \{.*)$/gm,'').replace(/^export /gm,'')).join('\n');
const src = modules.replace(/await fetch\(new URL\('\.\.\/\.\.\/data\/(companies\.csv|evaluation\.json)', import\.meta\.url\)\)/g,
  (_,name)=>'new Response('+JSON.stringify(read('data/'+name)).replaceAll('<','\\u003c')+')');
if (src.includes('import.meta') || src.includes('await fetch(')) throw Error('Unresolved dependency');
const page = read('index.html')
  .replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>'+read('styles.css')+'</style>')
  .replace('<script type="module" src="./src/web/app.mjs"></script>',()=>'<script type="module">\n'+src+'\n</script>');
writeFileSync(new URL('../EntityLens.html',import.meta.url),page);
