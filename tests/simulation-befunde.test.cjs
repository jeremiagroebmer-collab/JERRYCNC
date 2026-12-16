// Befunde aus der 100er-Simulation: Materialerkennung von der Kundenseite, kurzer Auftragstitel, Knöpfe im Arbeitsplan.
const assert=require('assert'),fs=require('fs'),path=require('path');
const app=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),site=fs.readFileSync(path.join(__dirname,'..','kunden-demo','demo.js'),'utf8');
const inquiryMatGuess=new Function(app.match(/function inquiryMatGuess.*$/m)[0]+';return inquiryMatGuess')();
const shortTitle=new Function(site.match(/function shortTitle.*$/m)[0]+';return shortTitle')();
const ms=[{title:'Aluminium 6082 Platte 100×60×20',grade:'EN AW-6082'},{title:'Stahl C45 Rund Ø40',grade:'C45'},{title:'Edelstahl 1.4301 Rund Ø25',grade:'1.4301'},{title:'PLA Filament schwarz 1 kg',grade:'PLA'}];
assert.strictEqual(inquiryMatGuess('Aluminium 6082',ms).one.title,ms[0].title);
assert.strictEqual(inquiryMatGuess('PLA',ms).one.title,ms[3].title,'PLA darf nicht „Platte“ treffen');
assert.strictEqual(inquiryMatGuess('C45',ms).one.title,ms[1].title);
assert.strictEqual(inquiryMatGuess('Stahl',ms).one,null,'Stahl ist mehrdeutig (Stahl, Edelstahl)');
assert.strictEqual(inquiryMatGuess('Stahl',ms).list.length,2);
assert.strictEqual(inquiryMatGuess('PETG',ms).one,null);
assert.strictEqual(inquiryMatGuess('',ms).one,null);
assert.strictEqual(shortTitle('Halterung für Fahrradlampe, bricht immer ab. Kann man das stabiler drucken?'),'Halterung für Fahrradlampe, bricht immer ab');
const long=shortTitle('Ich brauche ein Ersatzteil für meine Kaffeemaschine, der Hebel ist gebrochen und das Original gibt es nicht mehr');
assert.ok(long.length<=62&&long.endsWith(' …'),long);
assert.strictEqual(shortTitle('Logo'),'Logo');
// Ein einzelner fehlender Zeitwert bekommt einen Knopf, „Rest abschließen“ zählt nur abschließbare Schritte.
assert.ok(/Fehlende Zeiten eintragen \('\+miss\+'\)/.test(app),'Knopf für fehlende Zeiten auch bei einem Schritt');
assert.ok(app.includes('function wfClosable(o)')&&app.includes("wfClosable(o).ok.length"),'Rest-Knopf nutzt abschließbare Schritte');
console.log('Simulation-Befunde: ok');
