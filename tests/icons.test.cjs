// Symbole: ein Satz, einheitlich aufgebaut
const assert=require('assert'),fs=require('fs');
const I=require('../icons.js');
const noTint=['chevron-right','chevron-left','code','repeat','check','trend-up','arrow-up','arrow-down','arrow-left','external','exclaim','dots','minus','tilde','close'];
for(const n of I.names()){
 const [out,tint]=I.P[n];
 assert.ok(out&&!/stroke-width|fill=|stroke=/.test(out),n+': Linienstärke und Farbe kommen nur vom Satz');
 assert.ok(/^(<[a-z]+ [^>]*\/>)+$/.test(out.replace(/\s+/g,' ')),n+': Pfade gut formatiert');
 if(noTint.includes(n))assert.strictEqual(tint,'',n+' ohne Fläche');else assert.ok(/class='t'/.test(tint),n+' hat eine Farbfläche');
 const sv=I.svg(n,22);assert.ok(/stroke-width="1.75"/.test(sv)&&/viewBox="0 0 24 24"/.test(sv));
 assert.ok(/stroke-width="2.1"/.test(I.svg(n,56,true)));
}
// alle in der App genutzten Namen gibt es
const html=require('./quelle.cjs')();
const used=new Set([...html.matchAll(/icon:'([a-z-]+)'/g)].map(m=>m[1]).concat([...html.matchAll(/iconSvg\('([a-z-]+)'/g)].map(m=>m[1])));
for(const u of used)assert.ok(I.P[u],'Symbol fehlt: '+u);
assert.ok(/icons\.js/.test(html)&&/icons\.js/.test(fs.readFileSync(__dirname+'/../sw.js','utf8')));
assert.ok(!/class="solid"|class="detail"/.test(html.slice(html.indexOf('function equipmentDiagram'),html.indexOf('function equipmentDiagram')+300)));
console.log('PASS: einheitliche Symbole ('+I.names().length+')');
