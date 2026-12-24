/* Rohling Gründungs-Checkliste: Punkte, Fristen und Erinnerungen. Reine Funktionen, ohne Oberfläche. Beispielliste, kein Rechtsrat. */
(function(root){
'use strict';
const ID='cncos-checklist';
const list=v=>Array.isArray(v)?v:[];
const groups=[['Vor dem Start',[['name','Firmennamen auf Marken prüfen (TMview) und bei der Handelskammer nachfragen'],['domain','Internetadresse sichern (zum Beispiel .it und .com)'],['stammdaten','Stammdaten in der App eintragen (Firma, Adresse, Partita IVA, IBAN)'],['datenschutz','Datenschutzseite der Kundenwebsite rechtlich prüfen lassen und Platzhalter füllen'],['vergleich','Steuerberater: OHG gegen zwei Einzelfirmen im Pauschalsystem (regime forfettario) durchrechnen lassen'],['einlagen','Einlagen festlegen: welches Geld und welche Drucker bringt jeder ein, oder werden Geräte an die OHG vermietet?']]],['Gründung',[['rechtsform','Rechtsform wählen und Gesellschaftsvertrag beim Notar (bei Gesellschaft)'],['vertrag','Gesellschaftsvertrag: Gewinn und Verlust je 50 %, Entnahmen, Unterschriftsgrenze, Ausscheiden und Streit regeln'],['albo','Handelskammer: Eintragung ins Verzeichnis der Handwerksbetriebe klären'],['piva','Partita IVA beim Finanzamt eröffnen'],['cciaa','Eintragung bei der Handelskammer (Camera di Commercio)'],['scia','Tätigkeitsmeldung bei der Gemeinde und ATECO-Code klären (SCIA)'],['pec','PEC-Adresse einrichten'],['konto','Geschäftskonto eröffnen'],['stb','Steuerberater beauftragen'],['inps','INPS und INAIL anmelden'],['sdi','Zugang für elektronische Rechnungen (SdI) einrichten'],['website','Partita IVA, Sitz und REA-Nummer in die Fußzeile der Kundenseite eintragen']]],['Versicherungen',[['haftpflicht','Betriebshaftpflicht'],['produkt','Produkthaftpflicht für gelieferte Teile'],['maschinen','Maschinenversicherung (Bruch, Ausfall)'],['inhalt','Inhaltsversicherung für Werkstatt und Lager'],['betriebsunterbrechung','Betriebsunterbrechung'],['unbeaufsichtigt','Mit der Versicherung klären: sind Drucker im unbeaufsichtigten Betrieb (nachts) gedeckt?']]],['Sicherheit',[['dvr','Risikobewertung und Sicherheitsunterweisung (Arbeitssicherheit)'],['elektro','Prüfung der Elektroanlage und der Maschinen (CE)'],['erste-hilfe','Erste Hilfe und Brandschutz'],['rauchmelder','Rauchmelder und Feuerlöscher bei den Druckern'],['agb','Geschäftsbedingungen: keine sicherheitsrelevanten Teile, übliche Toleranzen und Farbabweichungen'],['gpsr','Etikett mit Hersteller und Anschrift für Produkte an Privatkunden (EU-Produktsicherheit)']]]];
const all=()=>groups.flatMap(g=>g[1]);
const row=db=>list(db.settings).find(x=>x.id===ID)||null;
const done=db=>({...(row(db)?.done)});
const dues=db=>({...(row(db)?.due)});
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d||''))&&!Number.isNaN(Date.parse(d+'T12:00:00Z'));
function ensure(db){db.settings=list(db.settings);let r=row(db);if(!r){r={id:ID,number:'CHECKLISTE',title:'Gründungs-Checkliste',done:{}};db.settings.push(r)}r.done=r.done||{};r.due=r.due||{};return r}
function toggle(db,key){if(!all().some(i=>i[0]===key))throw Error('Unbekannter Punkt.');const r=ensure(db);r.done[key]=!r.done[key];return r.done[key]}
function setDue(db,key,day){if(!all().some(i=>i[0]===key))throw Error('Unbekannter Punkt.');const r=ensure(db);if(day===''||day===null||day===undefined){delete r.due[key];return ''}if(!validDay(day))throw Error('Bitte ein gültiges Datum wählen.');r.due[key]=day;return day}
function addDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
// Offene Punkte mit Frist, die überfällig sind oder in den nächsten "days" Tagen anstehen. Sortiert nach Frist.
function dueSoon(db,today,days=14){
 const d=done(db),u=dues(db),limit=addDays(today,days),txt=Object.fromEntries(all());
 return Object.keys(u).filter(k=>txt[k]&&!d[k]&&validDay(u[k])&&u[k]<=limit).map(k=>({key:k,text:txt[k],due:u[k],overdue:u[k]<today})).sort((a,b)=>a.due.localeCompare(b.due));
}
function progress(db){const d=done(db),a=all();return {done:a.filter(i=>d[i[0]]).length,total:a.length}}
const api={ID,groups,all,done,dues,toggle,setDue,dueSoon,progress,validDay,addDays};
if(typeof module!=='undefined')module.exports=api;
root.CncStart=api;
})(typeof window!=='undefined'?window:globalThis);
