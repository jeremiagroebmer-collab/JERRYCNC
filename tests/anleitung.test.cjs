const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const G=require('../app-guide.js'),P=require('../practice.js');
const root=path.join(__dirname,'..');
// jede Anleitung hat Weg, Schritte, Hinweis und vorhandene Bilder
const ids=new Set();
for(const a of G.articles){assert.ok(a.title&&a.path&&a.summary&&a.note,a.id);assert.ok(a.steps.length>=2,a.id);assert.ok(!ids.has(a.id),'doppelt '+a.id);ids.add(a.id);
 for(const m of a.images||[]){assert.ok(fs.existsSync(path.join(root,m.src)),'Bild fehlt: '+m.src);assert.ok(m.caption)}}
for(const id of ['laufende-kosten','diagramme','prognose','steuerberater'])assert.ok(ids.has(id),id);
assert.ok(G.search('Steuerberater').some(a=>a.id==='steuerberater'));
assert.ok(G.search('Auto Versicherung').some(a=>a.id==='laufende-kosten'));
// Handbuch passt zur Hilfe in der App
const md=fs.readFileSync(path.join(root,'BENUTZERHANDBUCH.md'),'utf8');
for(const a of G.articles)assert.ok(md.includes('## '+a.title),'Handbuch veraltet: '+a.title+' (node tools/handbuch.cjs ausführen)');
// neue Übung
assert.deepEqual(P.courses.costs.steps,['cost']);assert.ok(!P.courses.full.steps.includes('cost'));
const bad={finance:[{title:'Übung · Miete Halle',type:'Ausgabe',amount:1200,repeat:'Einmalig',category:'Miete'}]},ok={finance:[{title:'Übung · Miete Halle',type:'Ausgabe',amount:1200,repeat:'Monatlich',category:'Miete'}]};
assert.equal(P.check('cost',bad,false),false);assert.equal(P.check('cost',ok,false),true);
console.log('anleitung ok');
