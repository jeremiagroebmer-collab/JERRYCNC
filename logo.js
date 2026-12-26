/* Rohling Logo: Zeichen für PDFs (aus Flächen gezeichnet, kein Bild nötig). Passt zu logo.svg: Rohling-Block mit Fase, Zentrierkreuz und Signalecke. */
(function(root){
'use strict';
const NAME='Rohling';
// Flächen auf einem 64er Raster: [Eckpunkte, Farbe RGB], von hinten nach vorn gezeichnet
const FACES=[[[[6,6],[40,6],[58,24],[58,58],[6,58]],[23,25,27]],[[[45,6],[58,6],[58,19]],[242,106,33]]];
// Zentrierkreuz: Kreis (Mitte, Radius) und zwei Linien, hell auf dem Block
const MARK={cx:30,cy:34,r:7.5,ring:3,arm:13,line:2,color:[241,239,233]};
// Zeichnet das Zeichen mit der Kantenlänge size (mm) an Position x, y.
function drawPdf(pdf,x,y,size){
 const k=size/64;
 for(const [pts,c] of FACES){
  pdf.setFillColor(c[0],c[1],c[2]);pdf.setDrawColor(c[0],c[1],c[2]);pdf.setLineWidth(0.05);
  const rel=[];for(let i=1;i<pts.length;i++)rel.push([(pts[i][0]-pts[i-1][0])*k,(pts[i][1]-pts[i-1][1])*k]);
  pdf.lines(rel,x+pts[0][0]*k,y+pts[0][1]*k,[1,1],'FD',true);
 }
 const m=MARK,c=m.color;pdf.setDrawColor(c[0],c[1],c[2]);
 pdf.setLineWidth(m.ring*k);pdf.circle(x+m.cx*k,y+m.cy*k,m.r*k,'S');
 pdf.setLineWidth(m.line*k);pdf.line(x+m.cx*k,y+(m.cy-m.arm)*k,x+m.cx*k,y+(m.cy+m.arm)*k);pdf.line(x+(m.cx-m.arm)*k,y+m.cy*k,x+(m.cx+m.arm)*k,y+m.cy*k);
 pdf.setLineWidth(0.2);
}
const api={NAME,drawPdf};
if(typeof module!=='undefined')module.exports=api;
root.CncLogo=api;
})(typeof window!=='undefined'?window:globalThis);
