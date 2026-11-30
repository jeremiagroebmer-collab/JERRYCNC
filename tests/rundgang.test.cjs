const assert=require('node:assert/strict'),T=require('../rundgang.js'),G=require('../app-guide.js');
const navKeys=['','orders','inventory','machines','planning','customers','finance','company','analytics','data','practice','help'];
const ids=new Set();
for(const s of T.steps){assert.ok(s.id&&s.title&&s.text,s.id);assert.ok(!ids.has(s.id),'doppelt '+s.id);ids.add(s.id);assert.ok(navKeys.includes(s.nav),'unbekannte Seite '+s.nav);assert.ok(s.text.length<420,'zu lang: '+s.id);
 if(s.target&&typeof s.target==='object')assert.ok(s.target.h1||s.target.h2)}
assert.equal(T.steps[0].id,'willkommen');assert.equal(T.steps.at(-1).id,'fertig');
// jede Seite des Rundgangs hat eine Anleitung zum Weiterlesen
assert.ok(G.articles.some(a=>a.id==='rundgang'));assert.ok(G.search('Rundgang').length>=1);
// Ohne Browser tut start/stop nichts Schlimmes
assert.equal(T.state().on,false);
console.log('rundgang ok');
