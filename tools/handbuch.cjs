#!/usr/bin/env node
/* Erzeugt BENUTZERHANDBUCH.md aus app-guide.js (gleiche Texte wie die Hilfe in der App) mit den Bildern aus docs/anleitung.
   Aufruf im Projektordner:  node tools/handbuch.cjs   (nach  python3 tools/anleitung-bilder.py ) */
const fs=require('node:fs'),path=require('node:path'),G=require('../app-guide.js');
const root=path.join(__dirname,'..');
const out=['# Rohling · Benutzerhandbuch','','Suche nach einer Aufgabe, zum Beispiel „Werkzeug zusammenbauen“ oder „Groben Arbeitsplan“. Die Bilder zeigen das Demo-Konto mit erfundenen Beispieldaten. Dieses Handbuch wird aus der Hilfe in der App erzeugt und bleibt dadurch gleich.',''];
const missing=[];
const order=[...G.articles.filter(a=>a.id!=='practice'),...G.articles.filter(a=>a.id==='practice')];
for(const a of order){
  out.push('## '+a.title,'','**Weg:** '+a.path,'',a.summary,'');
  a.steps.forEach((s,i)=>out.push((i+1)+'. '+s));out.push('');
  for(const m of a.images||[]){if(!fs.existsSync(path.join(root,m.src)))missing.push(m.src);out.push('!['+m.caption+']('+m.src+')','','*'+m.caption+'*','')}
  out.push('**Hinweis:** '+a.note,'');
}
fs.writeFileSync(path.join(root,'BENUTZERHANDBUCH.md'),out.join('\n'));
console.log('Handbuch mit '+order.length+' Abschnitten geschrieben.'+(missing.length?' FEHLENDE BILDER: '+[...new Set(missing)].join(', '):''));
if(missing.length)process.exitCode=1;
