const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const idx=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
// Kalkulation: Werkzeuge und Zusatzkosten lassen sich überspringen (nur ab Schritt 2 und 3)
assert.ok(idx.includes('n===2||n===3?')&&idx.includes('data-quote-step="5">Direkt zum Preis'));
// Angebot festhalten speichert eine ungespeicherte Kalkulation selbst, statt nur einen Fehler zu zeigen
assert.ok(idx.includes("const qf=$('quoteForm');if(qf)persistQuote(qf)"));
assert.ok(idx.includes("throw Error('Kalkulation zuerst speichern.')"));
console.log('PASS: Klickwege (Direkt zum Preis, Angebot speichert Kalkulation selbst).');
