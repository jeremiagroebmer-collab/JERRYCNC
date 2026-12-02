// Speicher: verlustfreie Kompression (LZW über UTF-8) für den Browser-Speicher.
// Der Browser begrenzt localStorage auf ca. 5 MB (2 Byte pro Zeichen). Große Datenbestände
// werden daher komprimiert abgelegt. Kleine Daten bleiben unverändert lesbar.
(function(root){
  const PREFIX='lz1:',MIN=200000,RESET=32767,OFFSET=32; // 15 Bit pro Zeichen, kein Surrogatbereich
  function compress(str){
    const bytes=new TextEncoder().encode(str),out=[];let dict=new Map(),next=256,w=-1;
    for(let i=0;i<bytes.length;i++){
      const c=bytes[i];
      if(w===-1){w=c;continue}
      const key=w*256+c,hit=dict.get(key);
      if(hit!==undefined){w=hit;continue}
      out.push(w);
      if(next<RESET){dict.set(key,next++)}else{out.push(RESET);dict=new Map();next=256}
      w=c;
    }
    if(w!==-1)out.push(w);
    let s='';const CH=8000;
    for(let i=0;i<out.length;i+=CH)s+=String.fromCharCode.apply(null,out.slice(i,i+CH).map(v=>v+OFFSET));
    return s;
  }
  function decompress(s){
    const prefix=new Int32Array(RESET+1),last=new Uint8Array(RESET+1),len=new Int32Array(RESET+1);
    for(let i=0;i<256;i++){last[i]=i;len[i]=1;prefix[i]=-1}
    let next=256,prev=-1,buf=new Uint8Array(Math.max(1024,s.length*4)),n=0;
    const ensure=k=>{if(n+k>buf.length){const b=new Uint8Array(Math.max(buf.length*2,n+k));b.set(buf);buf=b}};
    const emit=code=>{const l=len[code];ensure(l);let p=n+l-1,c=code;while(c!==-1){buf[p--]=last[c];c=prefix[c]}n+=l};
    const first=code=>{let c=code;while(prefix[c]!==-1)c=prefix[c];return last[c]};
    for(let i=0;i<s.length;i++){
      const code=s.charCodeAt(i)-OFFSET;
      if(code===RESET){next=256;prev=-1;continue}
      if(prev===-1){emit(code);prev=code;continue}
      let firstByte;
      if(code<next){firstByte=first(code);if(next<RESET){prefix[next]=prev;last[next]=firstByte;len[next]=len[prev]+1;next++}emit(code)}
      else if(code===next){firstByte=first(prev);prefix[next]=prev;last[next]=firstByte;len[next]=len[prev]+1;next++;emit(code)}
      else throw Error('Speicher beschädigt');
      prev=code;
    }
    return new TextDecoder().decode(buf.subarray(0,n));
  }
  const pack=text=>text.length>=MIN?PREFIX+compress(text):text;
  const unpack=raw=>raw&&raw.startsWith(PREFIX)?decompress(raw.slice(PREFIX.length)):raw;
  const api={compress,decompress,pack,unpack,PREFIX,MIN};
  if(typeof module!=='undefined')module.exports=api;root.CncPack=api;
})(typeof window!=='undefined'?window:globalThis);
