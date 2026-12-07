/* Rohling: Hinweis bei neuen Kundenanfragen. Reine Funktionen. Gemerkt werden nur die Nummern schon gemeldeter Anfragen. */
(function(root){
'use strict';
const KEY='cncos_inq_seen',MAX=300;
const ids=a=>(Array.isArray(a)?a:[]).map(r=>r&&r.id).filter(x=>typeof x==='string'&&x);
function readSeen(storage){try{const v=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch(e){return []}}
function writeSeen(storage,list){try{storage.setItem(KEY,JSON.stringify(list.slice(-MAX)))}catch(e){}}
// Welche Anfragen sind neu, seit zuletzt gemeldet wurde?
function fresh(rows,seen){const s=new Set(seen||[]);return (Array.isArray(rows)?rows:[]).filter(r=>r&&r.id&&!s.has(r.id))}
function remember(seen,rows){const out=[...(seen||[])];for(const id of ids(rows))if(!out.includes(id))out.push(id);return out.slice(-MAX)}
function message(list){const n=list.length;if(!n)return '';const r=list[0],who=String(r.company||r.name||'').slice(0,40),part=String(r.part||'').slice(0,50);
 return n===1?'Neue Kundenanfrage: '+part+(who?' von '+who:''):n+' neue Kundenanfragen, zuletzt: '+part+(who?' von '+who:'')}
const UNKNOWN_QTY='Kundenangabe: Stückzahl noch offen.';
const UNKNOWN_SERVICE='Kundenangabe: Leistung noch offen (Beratung erwünscht).';
function encodeDetails(description,{qtyOpen=false,serviceOpen=false}={}){
 const prefix=[qtyOpen?UNKNOWN_QTY:'',serviceOpen?UNKNOWN_SERVICE:''].filter(Boolean).join('\n');
 return (prefix?prefix+'\n\n':'')+String(description||'').slice(0,2000-(prefix?prefix.length+2:0));
}
function readDetails(value){
 const lines=String(value||'').split('\n');let qtyOpen=false,serviceOpen=false;
 if(lines[0]===UNKNOWN_QTY){qtyOpen=true;lines.shift()}
 if(lines[0]===UNKNOWN_SERVICE){serviceOpen=true;lines.shift()}
 if((qtyOpen||serviceOpen)&&!lines[0])lines.shift();
 return {qtyOpen,serviceOpen,desc:lines.join('\n')};
}
const api={fresh,remember,message,readSeen,writeSeen,KEY,encodeDetails,readDetails};
if(typeof module!=='undefined')module.exports=api;
root.CncAnfragen=api;
})(typeof window!=='undefined'?window:globalThis);
