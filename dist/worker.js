importScripts('./hexa.js');
let program, pending='', elapsed=0;
function flush() {
  if (pending) postMessage({type:'output',text:pending});
  pending='';
}
onmessage=({data})=>{
  const start=performance.now();
  try {
    if (data.source!==undefined) program=Hexa.run(data.source,s=>{
      pending+=s;
      if (pending.length>=4096) flush();
    });
    const result=program.next(data.input);
    elapsed+=performance.now()-start;
    flush();
    postMessage(result.done?{type:'done',elapsed}:{type:'input'});
  } catch(e) {
    flush();
    postMessage({type:'error',message:e instanceof RangeError?'Nesting limit reached':e.message,line:e.line});
  }
};
