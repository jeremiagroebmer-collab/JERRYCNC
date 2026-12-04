/* Rohling Logo: Zeichen für PDFs (aus Linien gezeichnet, kein Bild nötig). Passt zu logo.svg. */
(function(root){
'use strict';
const NAME='Rohling';
// Zeichnet das Zeichen (grüner Block, weißes R, angefräste Ecke rechts unten) mit der Kantenlänge size (mm) an Position x, y.
function drawPdf(pdf,x,y,size){
 const k=size/64,P=(a,b)=>[x+a*k,y+b*k];
 pdf.setFillColor(22,108,101);pdf.roundedRect(x,y,size,size,14*k,14*k,'F');
 // angefräste Ecke
 const corner=[[64,44],[64,50]];for(let i=1;i<=6;i++){const t=i/6*Math.PI/2;corner.push([50+14*Math.cos(t),50+14*Math.sin(t)])}corner.push([44,64]);
 const c0=P(...corner[0]),rel=[];for(let i=1;i<corner.length;i++){const a=P(...corner[i-1]),b=P(...corner[i]);rel.push([b[0]-a[0],b[1]-a[1]])}
 pdf.setFillColor(11,77,71);pdf.lines(rel,c0[0],c0[1],[1,1],'F',true);
 // R
 const r=[[22,49],[22,15],[35,15]];for(let i=1;i<=8;i++){const t=-Math.PI/2+i/8*Math.PI;r.push([35+10*Math.cos(t),25+10*Math.sin(t)])}r.push([22,35]);
 const r0=P(...r[0]),rr=[];for(let i=1;i<r.length;i++){const a=P(...r[i-1]),b=P(...r[i]);rr.push([b[0]-a[0],b[1]-a[1]])}
 pdf.setDrawColor(255,255,255);pdf.setLineWidth(7*k);if(pdf.setLineJoin)pdf.setLineJoin('miter');if(pdf.setLineCap)pdf.setLineCap('butt');
 pdf.lines(rr,r0[0],r0[1],[1,1],'S',false);
 const l0=P(34,35),l1=P(45,49);pdf.line(l0[0],l0[1],l1[0],l1[1]);
 pdf.setLineWidth(0.2);
}
const api={NAME,drawPdf};
if(typeof module!=='undefined')module.exports=api;
root.CncLogo=api;
})(typeof window!=='undefined'?window:globalThis);
