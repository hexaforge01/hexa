// Test every program shown in the example picker, including interactive programs.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const examples=require('../dist/content.js');
require('../dist/hexa.js');
const answers={input:['Ada','2000'],words:['Code code is fun']};
const expected={
  main:'Hello, Hexa!\nFibonacci sequence:\n[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]\n',
  hello:'Hello, World!\n',
  input:"What's your name? Welcome to Hexa, Ada!\nWhat year were you born? In 2030 you turn 30.\n",
  grades:'Average: 93\nGrade A\n',
  fizzbuzz:'1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz\n16\n17\nFizz\n19\nBuzz\n',
  factorial:'1! = 1\n2! = 2\n3! = 6\n4! = 24\n5! = 120\n6! = 720\n7! = 5040\n',
  collections:'BLUE scored 18\nGREEN scored 15\nRED scored 17\n',
  words:'Type a few words: code × 2\nfun × 1\nis × 1\n'
};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hexa-'));
try {
  for (const [key,title,source] of examples) {
    const file=path.join(dir,key+'.hexa'), inputs=answers[key]||[];
    fs.writeFileSync(file,source);
    const r=spawnSync(process.argv[2]||'./hexa',[file],{input:inputs.join('\n')+'\n',encoding:'utf8',timeout:3000});
    assert.equal(r.status,0,r.stderr);
    assert.equal(r.stdout,expected[key],title);
    let stdout='', i=0;
    const gen=Hexa.run(source,s=>stdout+=s);
    let state=gen.next();
    while (!state.done) state=gen.next(inputs[i++]);
    assert.equal(stdout,expected[key],title);
    assert.equal(i,inputs.length);
    console.log('PASS both engines:',title);
  }
} finally {fs.rmSync(dir,{recursive:true,force:true});}
for(const [source,limit] of [
  ['while true\nend',/Execution limit/],
  ['repeat 30000\nsay "hello"\nend',/Output limit/],
  ['set a=[1]\nrepeat 100\nset a=[a,a]\nend',/Collection size/],
  ['say "x"\n'.repeat(25000),/Source exceeds/]
]) assert.throws(()=>Hexa.run(source,()=>{}).next(),limit);
console.log('PASS browser limits');
