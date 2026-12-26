/* Rohling Logo: Zeichen für PDFs (aus Flächen gezeichnet, kein Bild nötig). Passt zu logo.svg: Rohling-Würfel mit ausgefräster Ecke. */
(function(root){
'use strict';
const NAME='Rohling';
// Flächen auf einem 64er Raster: [Eckpunkte, Farbe RGB], von hinten nach vorn gezeichnet
const FACES=[[[[32, 4], [56.2, 18], [44.1, 25], [32, 18], [19.9, 25], [7.8, 18]], [79, 184, 168]], [[[7.8, 18], [19.9, 25], [19.9, 39], [32, 46], [32, 60], [7.8, 46]], [18, 107, 98]], [[[56.2, 18], [44.1, 25], [44.1, 39], [32, 46], [32, 60], [56.2, 46]], [11, 77, 71]], [[[19.9, 25], [32, 18], [32, 32], [19.9, 39]], [10, 69, 64]], [[[44.1, 25], [32, 18], [32, 32], [44.1, 39]], [14, 90, 83]], [[[32, 46], [19.9, 39], [32, 32], [44.1, 39]], [143, 220, 207]]];
// Zeichnet das Zeichen mit der Kantenlänge size (mm) an Position x, y.
function drawPdf(pdf,x,y,size){
 const k=size/64;
 for(const [pts,c] of FACES){
  pdf.setFillColor(c[0],c[1],c[2]);pdf.setDrawColor(c[0],c[1],c[2]);pdf.setLineWidth(0.05);
  const rel=[];for(let i=1;i<pts.length;i++)rel.push([(pts[i][0]-pts[i-1][0])*k,(pts[i][1]-pts[i-1][1])*k]);
  pdf.lines(rel,x+pts[0][0]*k,y+pts[0][1]*k,[1,1],'FD',true);
 }
 pdf.setLineWidth(0.2);
}
const api={NAME,drawPdf};
if(typeof module!=='undefined')module.exports=api;
root.CncLogo=api;
})(typeof window!=='undefined'?window:globalThis);
