// Liest index.html so, wie der Browser sie zusammensetzt: app.css und app.js wieder eingebettet.
// Damit können Tests den Programmtext weiterhin als Ganzes prüfen.
const fs=require('node:fs'),path=require('node:path');
module.exports=function readIndex(){
 const R=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(R,f),'utf8');
 return read('index.html')
  .replace(/<link rel="stylesheet" href="app\.css(?:\?v=\d+)?">/,()=>'<style>'+read('app.css')+'</style>')
  .replace(/<script src="app\.js(?:\?v=\d+)?"><\/script>/,()=>'<script>'+read('app.js')+'</script>');
};
