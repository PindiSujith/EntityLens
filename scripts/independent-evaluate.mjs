import { readFileSync } from 'node:fs';
import { parseRegistry } from '../src/registry.mjs';
import { createSearch, separateClues, guide } from '../src/search.mjs';
const rows=parseRegistry(readFileSync(new URL('../data/companies.csv',import.meta.url),'utf8'));
const search=createSearch(rows);
const cases=[
['Yashodeep Chemcials Pvt Ltd','U95885KL2008PTC102329'],
['ORCHIDALE TRADNG INDIA PVT. LTD.','U94768MH1999PTC106713'],
['infra girnar','U67470KL2012PTC111371'],
['Lotusfield Packging Ltd','U69598RJ2010PLC116577'],
['TaranginiChemicals India Pvt Ltd','U63994GJ2001PTC120139'],
['Aarohan Agro Gujarat Strike Off 2013','U84883GJ2013PLC125071'],
['Parvatiya Tradng Karnataka 1993','U32060KA1993PTC130414'],
['Girnar Agro West Bengal 2018','U12898WB2018PTC135209'],
['Manthan Chem Delhi 1997','U52047DL1997PTC143977'],
['Vasundhra Softwrae Pvt Ltd','U75622MH2000PTC154800'],
['Indrayani Pkg India','U80723TN2002PTC165623'],
['Chandika Logistcs Ltd West Bengal','U55625WB2012PLC171651'],
['U28346 DL 1997 PTC 181789','U28346DL1997PTC181789'],
['U28346DL1997PTC181798','U28346DL1997PTC181789'],
['165623','U80723TN2002PTC165623'],
['FALCONRY SOFT WARE INDIA PVT LTD','U28346DL1997PTC181789'],
['Aarohan Agro 2013 Gujarat','U84883GJ2013PLC125071'],
['unexpected mango aviation',''],
['<script>alert(1)</script>','']
];
const results=[];
for(const [q,id] of cases){
 const parts=separateClues(q,rows);
 const found=guide(search(parts.text),parts.filters).matches;
 const rank=id?found.findIndex(x=>x.number===id)+1:0;
 if(id && !rows.some(x=>x.number===id)) throw Error('Expected CIN not present: '+id);
 results.push({query:q,expected:id||'No match',rank:rank||'-',hits:found.length,pass:id?rank>0:found.length===0});
}

console.table(results);
console.log('Fresh cases passed:',results.filter(x=>x.pass).length+'/'+results.length);
if (results.some(result => !result.pass)) process.exitCode = 1;

