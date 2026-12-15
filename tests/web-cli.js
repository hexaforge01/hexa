// Run the browser engine against the same stdin/stdout fixtures as the C++ executable.
const fs=require('node:fs');
require('../dist/hexa.js');
const source=fs.readFileSync(process.argv[2],'utf8');
const lines=fs.readFileSync(0,'utf8').split(/\r?\n/);
if (lines.at(-1)==='') lines.pop();
try {
  const program=Hexa.run(source,s=>process.stdout.write(s));
  let state=program.next();
  while (!state.done) state=program.next(lines.shift());
} catch(e) {
  console.error('Hexa error: '+e.message);
  process.exitCode=1;
}
