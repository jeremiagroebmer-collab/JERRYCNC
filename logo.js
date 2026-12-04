/* Rohling Logo: Zeichen für PDFs (aus Linien gezeichnet, kein Bild nötig). Passt zu logo.svg. */
(function(root){
'use strict';
const NAME='Rohling';
// Zeichnet das Zeichen (grüner Block, weißes R, angefräste Ecke rechts unten) mit der Kantenlänge size (mm) an Position x, y.
function drawPdf(pdf,x,y,size){
 const k=size/64,P=(a,b)=>[x+a*k,y+b*k];
 const rel=pts=>{const o=[];for(let i=1;i<pts.length;i++)o.push([(pts[i][0]-pts[i-1][0])*k,(pts[i][1]-pts[i-1][1])*k]);return o};
 const arc=(cx,cy,r,a0,a1,n=6)=>{const o=[];for(let i=0;i<=n;i++){const t=(a0+(a1-a0)*i/n)*Math.PI/180;o.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}return o};
 // Block mit abgeschrägter Ecke oben rechts
 const tile=[[12,0],[44,0],[64,20],[64,52],...arc(52,52,12,0,90),[12,64],...arc(12,52,12,90,180),[0,12],...arc(12,12,12,180,270)];
 pdf.setFillColor(22,108,101);pdf.lines(rel(tile),x+12*k,y,[1,1],'F',true);
 // R
 const r=[[22,51],[22,15],[34,15],...arc(34,25,10,-90,90,8),[22,35]];
 pdf.setDrawColor(255,255,255);pdf.setLineWidth(9.5*k);if(pdf.setLineJoin)pdf.setLineJoin('miter');if(pdf.setLineCap)pdf.setLineCap('butt');
 const r0=P(...r[0]);pdf.lines(rel(r),r0[0],r0[1],[1,1],'S',false);
 const l0=P(34,35),l1=P(45,51);pdf.line(l0[0],l0[1],l1[0],l1[1]);
 pdf.setLineWidth(0.2);
}
const api={NAME,drawPdf};
if(typeof module!=='undefined')module.exports=api;
root.CncLogo=api;
})(typeof window!=='undefined'?window:globalThis);
