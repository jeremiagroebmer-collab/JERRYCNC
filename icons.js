/* Rohling Symbole: ein einziger Satz, eine Linienstärke, eine Zeichensprache.
   Raster 24 x 24, runde Enden, dazu eine dezente Farbfläche (Klasse "t", Farbe = Textfarbe mit wenig Deckkraft).
   Reine Pfeile und Zeichen (chevron-right, code, repeat) haben keine Fläche. Die Strichstärke ist auf dem Bildschirm
   überall gleich (1,75 px klein, 2,1 px groß), weil die Linien nicht mitskalieren (vector-effect in der Seite). */
(function(root){
'use strict';
const P={
'chevron-right':["<path d='m9 18 6-6-6-6'/>",''],
'alert-triangle':["<path d='m12 3 10 18H2L12 3Z'/><path d='M12 9.5v4.5m0 3h.01'/>","<path class='t' d='m12 3 10 18H2Z'/>"],
'file':["<path d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z'/><path d='M14 2v6h6M8 13h8m-8 4h5'/>","<path class='t' d='M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z'/>"],
'download':["<path d='M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4'/>","<path class='t' d='M4 17h16v4H4Z'/>"],
'chart-no-axes-column':["<path d='M4 3v17h17'/><path d='M8 16v-4m5 4V8m5 8V5'/>","<path class='t' d='M6.5 12h3v4h-3Zm5 -4h3v8h-3Zm5 -3h3v11h-3Z'/>"],
'clipboard-list':["<path d='M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2'/><rect x='8' y='2' width='8' height='4' rx='1'/><path d='m8 11 1 1 2-2m2 1h3m-8 6 1 1 2-2m2 1h3'/>","<rect class='t' x='5' y='4' width='14' height='17' rx='1'/>"],
'wrench':["<path d='M14 3a5 5 0 0 0-6 6l1 2-6 6a2.8 2.8 0 0 0 4 4l6-6 2 1a5 5 0 0 0 6-6l-4 3-3-3 3-4-3-1Z'/>","<path class='t' d='M14 3a5 5 0 0 0-6 6l1 2 4 4 2 1a5 5 0 0 0 6-6l-4 3-3-3 3-4-3-1Z'/>"],
'package':["<path d='m12 2 9 5-9 5-9-5 9-5ZM3 7v10l9 5 9-5V7M12 12v10M7.5 4.5l9 5'/>","<path class='t' d='m12 2 9 5-9 5-9-5Z'/>"],
'factory':["<path d='M3 21V9l6 4V9l6 4V4h6v17H3ZM7 17h1M12 17h1M17 17h1'/>","<path class='t' d='M3 21V9l6 4V9l6 4V4h6v17Z'/>"],
'code':["<path d='m8 8-4 4 4 4m8-8 4 4-4 4m-3-13-2 18'/>",''],
'layers':["<path d='m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5'/>","<path class='t' d='m12 3 9 5-9 5-9-5Z'/>"],
'settings':["<path d='M3 7h3m6 0h9M3 17h9m6 0h3'/><circle cx='9' cy='7' r='3'/><circle cx='15' cy='17' r='3'/>","<circle class='t' cx='9' cy='7' r='3'/><circle class='t' cx='15' cy='17' r='3'/>"],
'shopping-cart':["<circle cx='9' cy='21' r='1'/><circle cx='20' cy='21' r='1'/><path d='M2 3h2l3 13h13l2-9H5'/>","<path class='t' d='M5 7h17l-2 9H7Z'/>"],
'wallet':["<rect x='2' y='5' width='20' height='16' rx='2'/><path d='M2 9h20M16 15h2'/>","<rect class='t' x='2' y='5' width='20' height='16' rx='2'/>"],
'users':["<circle cx='9' cy='8' r='3'/><path d='M3 21v-2a6 6 0 0 1 12 0v2M17 5a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5'/>","<circle class='t' cx='9' cy='8' r='3'/>"],
'truck':["<path d='M2 5h13v12H2zM15 9h4l3 4v4h-7'/><circle cx='6' cy='18' r='2'/><circle cx='18' cy='18' r='2'/>","<path class='t' d='M2 5h13v12H2Z'/>"],
'check-circle':["<circle cx='12' cy='12' r='10'/><path d='m7 12 3 3 7-7'/>","<circle class='t' cx='12' cy='12' r='10'/>"],
'user-round':["<circle cx='12' cy='8' r='4'/><path d='M4 22a8 8 0 0 1 16 0'/>","<circle class='t' cx='12' cy='8' r='4'/>"],
'chat':["<path d='M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1Z'/><path d='M8 10h8M8 13h5'/>","<path class='t' d='M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1Z'/>"],
'send':["<path d='M21 3 10 14'/><path d='m21 3-7 18-4-7-7-4 18-7Z'/>","<path class='t' d='m21 3-7 18-4-7-7-4 18-7Z'/>"],
'chevron-left':["<path d='m15 18-6-6 6-6'/>",''],
'info':["<circle cx='12' cy='12' r='9'/><path d='M12 11v5m0-8h.01'/>","<circle class='t' cx='12' cy='12' r='9'/>"],
'bell':["<path d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'/><path d='M10.3 21a1.94 1.94 0 0 0 3.4 0'/>","<path class='t' d='M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9'/>"],
'clock':["<circle cx='12' cy='12' r='10'/><path d='M12 6v6l4 2'/>","<circle class='t' cx='12' cy='12' r='10'/>"],
'book-open':["<path d='M12 6c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Zm0 0v15'/>","<path class='t' d='M12 6c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1Z'/>"],
'repeat':["<path d='m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3'/>",''],
'landmark':["<path d='m2 9 10-6 10 6H2Zm2 3v7m5-7v7m6-7v7m5-7v7M2 22h20'/>","<path class='t' d='m2 9 10-6 10 6Z'/>"],
'calendar':["<rect x='3' y='5' width='18' height='17' rx='2'/><path d='M7 2v6m10-6v6M3 11h18'/>","<path class='t' d='M3 11h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'/>"],
'home':["<path d='m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9'/>","<path class='t' d='m3 10 9-7 9 7v10H3Z'/>"],
'grid':["<rect x='3' y='3' width='7' height='7' rx='1'/><rect x='14' y='3' width='7' height='7' rx='1'/><rect x='3' y='14' width='7' height='7' rx='1'/><rect x='14' y='14' width='7' height='7' rx='1'/>","<rect class='t' x='3' y='3' width='7' height='7' rx='1'/><rect class='t' x='14' y='14' width='7' height='7' rx='1'/>"],
'search':["<circle cx='10.5' cy='10.5' r='6.5'/><path d='m16 16 4.5 4.5'/>","<circle class='t' cx='10.5' cy='10.5' r='6.5'/>"],
// bisher feiner gezeichnet, jetzt im selben Stil
'cnc':["<rect x='3' y='4' width='18' height='16' rx='2'/><path d='M15.5 4v16M18.3 8h.01m0 3.5h.01'/><rect x='6' y='7.5' width='7' height='8' rx='1'/><path d='M9.5 7.5v3.5'/>","<rect class='t' x='6' y='7.5' width='7' height='8' rx='1'/>"],
'stock':["<path d='M4 3v18M20 3v18M4 9h16M4 16h16'/><rect x='7' y='4.5' width='4' height='4.5' rx='.5'/><rect x='13' y='11.5' width='4' height='4.5' rx='.5'/>","<rect class='t' x='7' y='4.5' width='4' height='4.5' rx='.5'/><rect class='t' x='13' y='11.5' width='4' height='4.5' rx='.5'/>"],
'office':["<rect x='3' y='7' width='18' height='14' rx='2'/><path d='M8 7V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 12a24 24 0 0 0 18 0m-9 0v3'/>","<rect class='t' x='3' y='7' width='18' height='14' rx='2'/>"],
'endmill':["<path d='M9.5 3h5v7h-5Z'/><path d='M9.5 10h5v8l-2.5 3-2.5-3Z'/><path d='m9.5 13.5 5-2m-5 5 5-2'/>","<path class='t' d='M9.5 10h5v8l-2.5 3-2.5-3Z'/>"],
'assembly':["<path d='M8 3h8l1 4.5H7Z'/><path d='M5.5 7.5h13V10h-13Z'/><path d='M8.5 10h7l-.8 5H9.3Z'/><path d='M10.75 15v4.5l1.25 1.5 1.25-1.5V15'/>","<path class='t' d='M8.5 10h7l-.8 5H9.3Z'/>"],
'material':["<path d='M3 8l9-4 9 4-9 4Z'/><path d='M3 8v3.5l9 4 9-4V8M3 12v3.5l9 4 9-4V12'/>","<path class='t' d='M3 8l9-4 9 4-9 4Z'/>"],
'backup':["<ellipse cx='11' cy='5.5' rx='7' ry='2.5'/><path d='M4 5.5v6c0 1.4 3.1 2.5 7 2.5M18 5.5v3M4 11.5v6c0 1.4 3.1 2.5 7 2.5'/><path d='M15 21v-6m-2.5 2.5L15 15l2.5 2.5'/>","<ellipse class='t' cx='11' cy='5.5' rx='7' ry='2.5'/>"],
'scan':["<path d='M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3'/><path d='M7 12h10'/>","<rect class='t' x='7' y='7' width='10' height='10' rx='1.5'/>"],
'printer':["<rect x='4' y='3' width='16' height='18' rx='2'/><path d='M4 7h16M12 7v3M10 10h4l-2 2.5ZM7 18h10'/><rect x='9.5' y='15' width='5' height='3'/>","<rect class='t' x='9.5' y='15' width='5' height='3'/>"],
'practice':["<path d='M9 3h6m-5 0v7l-6 8a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-8V3M7 15h10m-7 3h.01m4-1h.01'/>","<path class='t' d='m10 10-6 8a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-8Z'/>"],
'ruler':["<rect x='3' y='8' width='18' height='8' rx='1.5'/><path d='M7 8v4m4-4v3m4-3v4m4-4v3'/>","<rect class='t' x='3' y='8' width='18' height='8' rx='1.5'/>"],
'euro':["<path d='M17.5 6.5A6.5 6.5 0 1 0 17.5 17.5M4 10h9M4 14h9'/>","<circle class='t' cx='12.5' cy='12' r='7'/>"],
'hourglass':["<path d='M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9m10-18c0 5-5 6-5 9s5 4 5 9'/>","<path class='t' d='M8.5 19.5c.5-3 3.5-4 3.5-5.5 0 1.5 3 2.5 3.5 5.5Z'/>"],
'check':["<path d='m5 12.5 4.5 4.5L19 7.5'/>",''],
'trend-up':["<path d='m3 17 6-6 4 4 8-8'/><path d='M15 7h6v6'/>",''],
'arrow-up':["<path d='M12 19V6m-6 6 6-6 6 6'/>",''],
'arrow-down':["<path d='M12 5v13m-6-6 6 6 6-6'/>",''],
'arrow-left':["<path d='M19 12H6m6-6-6 6 6 6'/>",''],
'external':["<path d='M14 4h6v6M20 4l-9 9'/><path d='M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'/>",''],
'exclaim':["<path d='M12 5v9m0 4.5h.01'/>",''],
'dots':["<path d='M6 12h.01M12 12h.01M18 12h.01'/>",''],
'minus':["<path d='M6 12h12'/>",''],
'camera':["<path d='M4 8h3l2-3h6l2 3h3v11H4Z'/><circle cx='12' cy='13' r='3.5'/>","<circle class='t' cx='12' cy='13' r='3.5'/>"],
'sun':["<circle cx='12' cy='12' r='4'/><path d='M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'/>","<circle class='t' cx='12' cy='12' r='4'/>"],
'moon':["<path d='M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z'/>","<path class='t' d='M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z'/>"],
'close':["<path d='M6 6l12 12M18 6 6 18'/>",''],
'tilde':["<path d='M5 13c2-3 4-3 7-1s5 2 7-1'/>",'']
};
const names=()=>Object.keys(P);
const inner=n=>{const p=P[n]||P.file;return p[1]+p[0]};
// size: Kantenlänge in px; big: großes Kachelbild (etwas kräftigere Linie, gleiche Zeichnung)
function svg(n,size,big){
 const s=size||22;
 return '<svg class="cnc-icon'+(big?' equipment-diagram':'')+'" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(big?2.1:1.75)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+inner(n)+'</svg>';
}
const api={P,names,inner,svg};
if(typeof module!=='undefined')module.exports=api;
root.CncIcons=api;
})(typeof window!=='undefined'?window:globalThis);
