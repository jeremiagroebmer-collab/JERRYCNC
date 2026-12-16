// Demo-Konto: beim Wechsel hinein frisch gebaut, beim Neuladen im selben Tab bleibt der Stand.
const assert=require('node:assert/strict'),fs=require('fs');
const a=fs.readFileSync(__dirname+'/../app.js','utf8');
assert.ok(/if\(demoMode\)\{try\{const ss=globalThis\.sessionStorage,stamp=demoStamp\(\);if\(ss\.getItem\('cncos_demo_tab'\)!=='1'\|\|localStorage\.getItem\('cncos_demo_stamp'\)!==stamp\)\{localStorage\.clear\(\)/.test(a),'Demo wird beim Wechsel frisch gebaut');
assert.ok(a.indexOf("sessionStorage.removeItem('cncos_demo_tab')")>0,'Wechsel-Knöpfe setzen den Tab-Merker zurück');
assert.ok(a.indexOf('demoStamp')<a.indexOf("localStorage.getItem('cncos_demo_seeded')"),'Prüfung vor dem Befüllen');
console.log('PASS: Demo-Konto immer aktuell.');
