const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const L=require('../logo.js'),B=require('../belege.js'),S=require('../stammdaten.js'),K=require('../kalkblatt.js'),{jsPDF}=require('../vendor/jspdf-4.2.1.min.js');
const root=path.join(__dirname,'..');
// Name und Standard
assert.equal(L.NAME,'Rohling');assert.equal(B.profile({settings:[]}).company,'Rohling');assert.equal(S.profile({settings:[]}).appName,'Rohling');
// Zeichen in PDF zeichnen, ohne Fehler und mit sichtbarem Inhalt
const pdf=new jsPDF({unit:'mm',format:'a4'});L.drawPdf(pdf,15,10,10);const out=pdf.output('arraybuffer');assert.ok(out.byteLength>1200);
// Dateien und Verweise
for(const f of['logo.svg','kunden-demo/logo.svg','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'])assert.ok(fs.existsSync(path.join(root,f)),f);
const png=fs.readFileSync(path.join(root,'icons/icon-512.png'));assert.equal(png.readUInt32BE(16),512);assert.equal(png.readUInt32BE(20),512);
assert.ok(fs.existsSync(path.join(root,'wortmarke.svg'))&&fs.existsSync(path.join(root,'kunden-demo/wortmarke.svg')));assert.ok(fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('wortmarke.svg'));
const idx=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert.ok(idx.includes('<title>Rohling · Betriebszentrale</title>')&&idx.includes('src="logo.svg"')&&idx.includes('src="logo.js'));
assert.ok(JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8')).short_name==='Rohling');
assert.match(fs.readFileSync(path.join(root,'sw.js'),'utf8'),/'logo\.js(\?v=\d+)?'/);
for(const f of fs.readdirSync(path.join(root,'kunden-demo')).filter(x=>x.endsWith('.html'))){const h=fs.readFileSync(path.join(root,'kunden-demo',f),'utf8');assert.ok(h.includes('src="logo.svg"')&&h.includes('class="word"')&&h.includes('Rohling · Fertigungsservice')&&!h.includes('⌑')&&!/CNC OS · Fertigungsservice/.test(h),f)}
console.log('PASS: Rohling Name und Logo (App, Kundenseite, Icons, PDF-Zeichen).');
