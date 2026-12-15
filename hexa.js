// Hexa 0.1.0 browser interpreter. No eval, host imports, or dynamically compiled JS.
// Calling run() returns a generator. A yielded string asks the host for one input line.
(function (root) {
  'use strict';
  const binary = new Map(Object.entries({
    'or': 1, '||': 1, 'and': 2, '&&': 2, '==': 4, '!=': 4,
    '<': 5, '<=': 5, '>': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '**': 9
  }));
  const keywords = new Set(('show let const if else true false ask num say set keep end repeat ' +
      'while for in define return break continue and or not').split(' '));
  const builtins = new Set(('size len range text type abs floor ceil round sqrt min max lower upper ' +
      'split join keys values has sum reverse contains').split(' '));
  const encoder = new TextEncoder();
  const isList = Array.isArray;
  const isMap = x => x instanceof Map;
  const kind = x => isList(x) ? 'array' : isMap(x) ? 'dictionary' : typeof x;
  const sortedKeys = d => [...d.keys()].sort((a,b) => {
    const x=Array.from(a), y=Array.from(b);
    for (let i=0; i<Math.min(x.length,y.length); i++) {
      const diff=x[i].codePointAt(0)-y[i].codePointAt(0);
      if (diff) return diff;
    }
    return x.length-y.length;
  });
  function equal(a,b) {
    if (a===b) return true;
    if (isList(a) && isList(b)) return a.length===b.length && a.every((x,i)=>equal(x,b[i]));
    if (isMap(a) && isMap(b) && a.size===b.size) {
      for (const [k,v] of a) if (!b.has(k) || !equal(v,b.get(k))) return false;
      return true;
    }
    return false;
  }
  function formatNumber(x) {
    if (Number.isSafeInteger(x)) return String(x);
    const [mantissa, exponent]=x.toExponential(14).split('e');
    if (+exponent < -4 || +exponent >= 15) {
      return String(+mantissa)+'e'+(+exponent<0?'-':'+')+String(Math.abs(+exponent)).padStart(2,'0');
    }
    return String(+x.toPrecision(15));
  }
  class HexaError extends Error {
    constructor(line, message) { super('Line '+line+': '+message); this.line=line; }
  }
  function tokenize(code) {
    if (code.length>150000) throw new HexaError(1,'Source exceeds 150,000 characters');
    const tokens=[];
    const pattern=/[ \t\r\f\v]+|\n|#[^\n]*|\/\/[^\n]*|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|"(?:[^"\\\n]|\\.)*"|==|!=|<=|>=|&&|\|\||\*\*|./gy;
    let line=1, m;
    while ((m=pattern.exec(code))) {
      const word=m[0];
      if (word==='\n') { line++; continue; }
      if (/^\s|^#|^\/\//.test(word)) continue;
      let tag=word, value=word;
      if (word[0]==='"') {
        if (word.length===1) throw new HexaError(line,'Unclosed string');
        tag=':string';
        value=word.slice(1,-1).replace(/\\(.)/g,(_,c)=>{
          if (!'nt"\\'.includes(c)) throw new HexaError(line,'Unknown escape sequence');
          return c==='n'?'\n':c==='t'?'\t':c;
        });
      } else if (/^[\d.]/.test(word) && word!=='.') {
        tag=':number'; value=Number(word);
      } else if (/^[A-Za-z_]/.test(word)) {
        if (!keywords.has(word)) tag=':name';
      } else if (word.length===1 && !'+-*/%=(),[]{};:<>!'.includes(word)) {
        throw new HexaError(line,'Unexpected character: '+word);
      }
      tokens.push({tag,value,line});
      if (tokens.length>60000) throw new HexaError(line,'Too many tokens');
    }
    tokens.push({tag:':eof',line});
    return tokens;
  }
  const BREAK=Symbol('break'), CONTINUE=Symbol('continue');
  class ReturnValue { constructor(value){this.value=value;} }
  class Interpreter {
    constructor(source,write) {
      this.tokens=tokenize(source);
      this.write=write;
      this.pos=0;
      this.scopes=[new Map()];
      this.functions=new Map();
      this.loops=0;
      this.calls=0;
      this.blocks=0;
      this.depth=0;
      this.steps=0;
      this.output=0;
      this.allocated=0;
      this.sizes=new WeakMap();
    }
    get here(){return this.tokens[this.pos];}
    get prev(){return this.tokens[Math.max(0,this.pos-1)];}
    fail(msg,line=this.prev.line){throw new HexaError(line,msg);}
    tick(){if (++this.steps>2000000) this.fail('Execution limit reached. Check your loop conditions.');}
    spend(n) {
      this.allocated+=n;
      if (this.allocated>12000000) this.fail('Allocation limit reached');
    }
    // Values are immutable. Updating a path copies only the changed containers.
    collection(v) {
      let units=1, depth=1;
      const check=(x,key='')=>{
        const sub=this.sizes.get(x);
        units+=key.length+(sub?sub.units:typeof x==='string'?x.length+1:1);
        if (sub) depth=Math.max(depth,1+sub.depth);
        if (units>1500000 || depth>128) this.fail('Collection size or nesting limit reached');
      };
      if (isMap(v)) { for (const [k,x] of v) check(x,k); }
      else for (const x of v) check(x);
      this.spend(isMap(v)?v.size:v.length);
      this.sizes.set(v,{units,depth});
      return v;
    }
    text(v) {
      let n=0;
      const parts=[];
      const put=s=>{
        if ((n+=s.length)>250000) this.fail('Text limit reached');
        parts.push(s);
      };
      const render=(x,nested=false)=>{
        if (isList(x)) {
          put('[');
          x.forEach((a,i)=>{if (i) put(', '); render(a,true);});
          put(']');
        } else if (isMap(x)) {
          put('{');
          sortedKeys(x).forEach((k,i)=>{if (i) put(', '); put(JSON.stringify(k)+': '); render(x.get(k),true);});
          put('}');
        } else if (typeof x==='number') put(formatNumber(x));
        else put(nested?JSON.stringify(x):String(x));
      };
      render(v);
      this.spend(n);
      return parts.join('');
    }
    print(s) {
      if ((this.output+=s.length)>150000) this.fail('Output limit reached');
      this.write(s);
    }
    eat(tag) {
      if (this.here.tag!==tag) return false;
      this.pos++; return true;
    }
    need(tag,msg="Expected '"+tag+"'") {if (!this.eat(tag)) this.fail(msg); return this.prev.value;}
    id(){return this.need(':name','Expected a name');}
    finish(legacy=false) {
      if (this.eat(';')) return;
      if (!legacy && (this.here.tag===':eof' || this.here.line>this.prev.line)) return;
      this.fail(legacy?"Expected ';'":"Expected a new line or ';'");
    }
    header(){if (this.here.tag===':eof' || this.here.line===this.prev.line) this.fail('Expected a new line after block header');}
    find(name) {
      for (let i=this.scopes.length-1;i>=0;i--) if (this.scopes[i].has(name)) return this.scopes[i].get(name);
    }
    variable(name,mutable=false) {
      const v=this.find(name);
      if (!v) this.fail('Undefined variable: '+name);
      if (mutable && v.constant) this.fail('Cannot modify constant: '+name);
      return v;
    }
    set(name,value) {
      const v=this.find(name);
      if (v) this.variable(name,true).value=value;
      else this.scopes.at(-1).set(name,{value});
    }
    num(x){if (typeof x!=='number') this.fail('Expected a number');return x;}
    finite(x){if (!Number.isFinite(x)) this.fail('Numeric result out of range');return x;}
    bool(x){if (typeof x!=='boolean') this.fail('Expected a boolean');return x;}
    str(x){if (typeof x!=='string') this.fail('Expected a string');return x;}
    list(x){if (!isList(x)) this.fail('Expected an array');return x;}
    index(x,i) {
      this.num(i);
      if (!Number.isInteger(i) || i<0 || i>=x.length) this.fail('Array index out of bounds');
      return i;
    }
    read(x,i) {
      if (isMap(x)) {
        if (!x.has(this.str(i))) this.fail('Missing key: '+i);
        return x.get(i);
      }
      if (typeof x==='string') x=Array.from(x);
      return this.list(x)[this.index(x,i)];
    }
    update(x,path,value,k=0) {
      if (k===path.length) return value;
      if (!isList(x) && !isMap(x)) this.fail('Expected an array or dictionary');
      const i=path[k];
      const next=k+1===path.length ? value : this.update(this.read(x,i),path,value,k+1);
      if (isMap(x)) return this.collection(new Map(x).set(this.str(i),next));
      const result=x.slice();
      result[this.index(x,i)]=next;
      return this.collection(result);
    }
    builtin(name,args) {
      const [a,b]=args;
      if (name==='range') {
        if (!args.length || args.length>3) this.fail('range() expects 1 to 3 arguments');
        const [start,stop,step=1]=args.length===1?[0,a]:args;
        if (![start,stop,step].every(n=>Number.isSafeInteger(this.num(n)))) this.fail('range() expects safe whole numbers');
        if (step===0) this.fail('range() step cannot be zero');
        const count=Math.max(0,Math.ceil((stop-start)/step));
        if (count>1000000) this.fail('range() permits at most 1000000 items');
        let v=start;
        return this.collection(Array.from({length:count},()=>{const n=v;v+=step;return n;}));
      }
      const pair=['min','max','join','split','has','contains'].includes(name);
      if (args.length!==(pair?2:1)) this.fail('Wrong number of arguments: '+name);
      switch (name) {
        case 'type':return kind(a);
        case 'text':return this.text(a);
        case 'len':case 'size':
          if (typeof a==='string') return name==='size'?encoder.encode(a).length:Array.from(a).length;
          return isMap(a)?a.size:this.list(a).length;
        case 'keys':case 'values':case 'has': {
          if (!isMap(a)) this.fail('Expected a dictionary');
          if (name==='has') return a.has(this.str(b));
          const keys=sortedKeys(a);
          return this.collection(name==='keys'?keys:keys.map(k=>a.get(k)));
        }
        case 'contains':return typeof a==='string'?a.includes(this.str(b)):this.list(a).some(x=>equal(x,b));
        case 'join': {
          const sep=this.str(b), items=this.list(a);
          if (sep.length*(items.length-1)>250000) this.fail('Text limit reached');
          let length=0;
          const s=items.map(x=>{
            const t=this.text(x);
            if ((length+=t.length)>250000) this.fail('Text limit reached');
            return t;
          }).join(sep);
          this.spend(s.length);
          return s;
        }
        case 'split':this.str(a);return this.collection(this.str(b)===''?Array.from(a):a.split(b));
        case 'reverse':
          if (typeof a==='string') {this.spend(a.length);return Array.from(a).reverse().join('');}
          return this.collection(this.list(a).slice().reverse());
        case 'lower':case 'upper':
          this.spend(this.str(a).length);
          return name==='lower'?a.replace(/[A-Z]/g,c=>c.toLowerCase()):a.replace(/[a-z]/g,c=>c.toUpperCase());
        case 'sum':return this.list(a).reduce((t,x)=>this.finite(t+this.num(x)),0);
        case 'round':return Math.sign(this.num(a))*Math.round(Math.abs(a));
        case 'sqrt':if (this.num(a)<0) this.fail('sqrt() expects a non-negative number');return Math.sqrt(a);
        case 'max':case 'min':return Math[name](this.num(a),this.num(b));
        default:return Math[name](this.num(a));
      }
    }
    *call(name,args) {
      if (builtins.has(name)) return this.builtin(name,args);
      const fn=this.functions.get(name);
      if (!fn) this.fail('Undefined function: '+name);
      if (fn.params.length!==args.length) this.fail('Wrong number of arguments: '+name);
      if (this.calls>=128) this.fail('Maximum function call depth exceeded');
      const outer={pos:this.pos,scopes:this.scopes,loops:this.loops};
      const locals=new Map(fn.params.map((n,i)=>[n,{value:args[i]}]));
      this.scopes=[this.scopes[0],locals];
      this.pos=fn.start; this.loops=0; this.calls++;
      try {yield* this.body(true,false,false);}
      catch (e) {if (e instanceof ReturnValue) return e.value; throw e;}
      finally {Object.assign(this,outer); this.calls--;}
      this.fail('Function did not return a value: '+name);
    }
    *input(prompt) {
      const s=this.text(prompt);
      this.print(s);
      const value=yield s;
      if (value==null) this.fail('No input available');
      this.spend(value.length);
      return value;
    }
    *atom(run) {
      if (this.eat(':number')) return run ? this.finite(this.prev.value) : 0;
      if (this.eat(':string')) return this.prev.value;
      if (this.eat('true')) return true;
      if (this.eat('false')) return false;
      if (this.eat('(')) {const v=yield* this.expr(run); this.need(')');return v;}
      if (this.eat('[')) {
        const items=[];
        if (!this.eat(']')) {
          do {items.push(yield* this.expr(run));} while (this.eat(','));
          this.need(']');
        }
        if (run) return this.collection(items);
        return;
      }
      if (this.eat('{')) {
        const d=new Map();
        if (!this.eat('}')) {
          do {
            const key=yield* this.expr(run);
            this.need(':');
            const value=yield* this.expr(run);
            if (run) {
              if (d.has(this.str(key))) this.fail('Duplicate key: '+key);
              d.set(key,value);
            }
          } while (this.eat(','));
          this.need('}');
        }
        if (run) return this.collection(d);
        return;
      }
      if (this.eat('ask') || this.eat('num')) {
        const name=this.prev.tag;
        this.need('(');
        const v=yield* this.expr(run);
        this.need(')');
        if (!run) return;
        if (name==='ask') return yield* this.input(v);
        if (typeof v==='number') return v;
        if (typeof v!=='string') this.fail('num() expects a string or number');
        if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v.trim()) || !Number.isFinite(Number(v)))
          this.fail('Invalid number: '+v);
        return Number(v);
      }
      if (this.eat(':name')) {
        const name=this.prev.value;
        if (!this.eat('(')) return run?this.variable(name).value:undefined;
        const args=[];
        if (!this.eat(')')) {
          do {args.push(yield* this.expr(run));} while (this.eat(','));
          this.need(')');
        }
        if (run) return yield* this.call(name,args);
        return;
      }
      this.fail('Expected an expression');
    }
    op(op,x,y) {
      if (op==='==' || op==='!=') return equal(x,y)===(op==='==');
      if (op==='and' || op==='&&') return this.bool(x) && this.bool(y);
      if (op==='or' || op==='||') return this.bool(x) || this.bool(y);
      if (op==='+' && (typeof x==='string' || typeof y==='string')) {
        const result=this.text(x)+this.text(y);
        if (result.length>250000) this.fail('Text limit reached');
        return result;
      }
      this.num(x); this.num(y);
      if ((op==='/' || op==='%') && y===0) this.fail('Division by zero');
      switch (op) {
        case '+':return this.finite(x+y);
        case '-':return this.finite(x-y);
        case '*':return this.finite(x*y);
        case '/':return this.finite(x/y);
        case '%':return x%y;
        case '**':return this.finite(x**y);
        case '>':return x>y;
        case '<':return x<y;
        case '>=':return x>=y;
        case '<=':return x<=y;
      }
    }
    *expr(run,min=0) {
      this.tick();
      if (++this.depth>512) this.fail('Expression is nested too deeply');
      let x;
      if (this.eat('-') || this.eat('+') || this.eat('!') || (min<=3 && this.eat('not'))) {
        const op=this.prev.tag;
        x=yield* this.expr(run,op==='not'?3:8);
        if (run) x=op==='-'?-this.num(x):op==='+'?this.num(x):!this.bool(x);
      } else {
        x=yield* this.atom(run);
        while (this.eat('[')) {
          const i=yield* this.expr(run);
          this.need(']');
          if (run) x=this.read(x,i);
        }
      }
      while (binary.has(this.here.tag) && binary.get(this.here.tag)>=min) {
        const op=this.tokens[this.pos++].tag;
        let active=run;
        if (run && (op==='and' || op==='&&')) active=this.bool(x);
        if (run && (op==='or' || op==='||')) active=!this.bool(x);
        const y=yield* this.expr(active,binary.get(op)+(op==='**'?0:1));
        if (run) x=this.op(op,x,y);
      }
      --this.depth;
      return x;
    }
    *body(run,braces,scope=true) {
      if (++this.blocks>256) this.fail('Block is nested too deeply');
      if (run && scope) this.scopes.push(new Map());
      try {
        while (braces ? this.here.tag!=='}' : !['end','else'].includes(this.here.tag)) {
          if (this.here.tag===':eof') this.fail(braces?"Expected '}'":"Expected 'end'");
          yield* this.statement(run);
        }
      } finally {
        if (run && scope) this.scopes.pop();
        this.blocks--;
      }
    }
    close(braces){this.need(braces?'}':'end');if (!braces) this.finish();}
    *condition(run,english=false) {
      const test=yield* this.expr(run);
      const take=run && this.bool(test), braces=this.eat('{');
      if (english && braces) this.fail("Use 'end' for this if block");
      if (!braces) this.header();
      yield* this.body(take,braces);
      if (braces) this.need('}');
      if (this.eat('else')) {
        if (this.eat('if')) return yield* this.condition(run && !take,!braces);
        if (braces) this.need('{'); else this.header();
        yield* this.body(run && !take,braces);
        if (braces) this.need('}');
      }
      if (!braces) this.close(false);
    }
    *loop(run,tag) {
      const each=tag==='for', repeat=tag==='repeat';
      let name,items;
      if (each) {name=this.id();this.need('in');}
      const cond=this.pos;
      items=yield* this.expr(run && each);
      const braces=!each && this.eat('{');
      if (!braces) this.header();
      const start=this.pos;
      this.loops++;
      try {
        yield* this.body(false,braces);
        this.close(braces);
        if (!run) return;
        const after=this.pos;
        let count=Infinity;
        if (repeat) {
          this.pos=cond; count=this.num(yield* this.expr(true));
          if (count<0 || !Number.isSafeInteger(count)) this.fail('repeat expects a non-negative whole number');
        } else if (each) {
          if (isMap(items)) items=sortedKeys(items);
          if (typeof items==='string') items=Array.from(items);
          count=this.list(items).length;
        }
        for (let i=0;i<count;i++) {
          this.tick();
          if (tag==='while') {
            this.pos=cond;
            if (!this.bool(yield* this.expr(true))) break;
          }
          this.pos=start;
          if (each) this.scopes.push(new Map([[name,{value:items[i]}]]));
          try {yield* this.body(true,braces,!each);}
          catch (e) {if (e===BREAK) break; if (e!==CONTINUE) throw e;}
          finally {if (each) this.scopes.pop();}
        }
        this.pos=after;
      } finally {this.loops--;}
    }
    *statement(run) {
      this.tick();
      const {tag,value,line}=this.here;
      this.pos++;
      switch (tag) {
        case 'if':return yield* this.condition(run);
        case 'while':case 'repeat':case 'for':return yield* this.loop(run,tag);
        case 'define': {
          if (this.blocks || this.calls) this.fail('Functions must be defined at the top level');
          const name=this.id(), params=[];
          if (builtins.has(name)) this.fail('Reserved built-in function: '+name);
          this.need('(');
          if (!this.eat(')')) {
            do {
              const p=this.id();
              if (params.includes(p)) this.fail('Duplicate parameter: '+p);
              params.push(p);
            } while (this.eat(','));
            this.need(')');
          }
          this.header();
          const start=this.pos;
          this.calls++;
          yield* this.body(false,false);
          this.calls--;
          this.close(false);
          if (this.functions.has(name)) this.fail('Function already defined: '+name,line);
          this.functions.set(name,{start,params});return;
        }
        case 'return': {
          if (!this.calls) this.fail('return is only allowed inside a function');
          const result=yield* this.expr(run); this.finish();
          if (run) throw new ReturnValue(result);
          return;
        }
        case 'break':case 'continue':
          if (!this.loops) this.fail('break and continue are only allowed inside a loop');
          this.finish();
          if (run) throw tag==='break'?BREAK:CONTINUE;
          return;
        case 'show':case 'say': {
          const old=tag==='show';
          if (old) this.need('(');
          const x=yield* this.expr(run);
          if (old) this.need(')');
          this.finish(old);
          if (run) this.print(this.text(x)+'\n');
          return;
        }
        case 'ask': {
          const name=this.id(), prompt=yield* this.expr(run);
          this.finish();
          if (run) {
            if (this.find(name)?.constant) this.fail('Cannot modify constant: '+name,line);
            this.set(name,yield* this.input(prompt));
          }
          return;
        }
        case 'const':case 'keep':case 'let':case 'set': {
          const name=this.id(), path=[];
          if (tag==='set') {
            while (this.eat('[')) {path.push(yield* this.expr(run));this.need(']');}
          } else if (run && this.scopes.at(-1).has(name)) this.fail('Variable already declared: '+name);
          this.need('=');
          const x=yield* this.expr(run);
          this.finish(tag==='let'||tag==='const');
          if (!run) return;
          if (tag!=='set') this.scopes.at(-1).set(name,{value:x,constant:tag!=='let'});
          else if (path.length) {
            const v=this.variable(name,true);
            v.value=this.update(v.value,path,x);
          } else this.set(name,x);
          return;
        }
        case ':name': {
          if ((value==='add' || value==='remove') && this.here.tag!=='=') {
            const adding=value==='add', item=yield* this.expr(run);
            const word=adding?'to':'from';
            if (this.id()!==word) this.fail("Expected '"+word+"'");
            const name=this.id();
            this.finish();
            if (run) {
              const v=this.variable(name,true), list=this.list(v.value).slice();
              if (adding) list.push(item);
              else {
                const i=list.findIndex(x=>equal(x,item));
                if (i>=0) list.splice(i,1);
              }
              v.value=this.collection(list);
            }
          } else {
            const dest=run && this.variable(value,true);
            this.need('=');
            const x=yield* this.expr(run);
            this.finish(true);
            if (run) dest.value=x;
          }
          return;
        }
        default:this.fail('Expected a command (say, set, ask, if, repeat, while, define...)',line);
      }
    }
    *run(){while (this.here.tag!==':eof') yield* this.statement(true);}
  }
  root.Hexa=Object.freeze({version:'0.1.0',run:(source,write)=>new Interpreter(source,write).run()});
})(globalThis);
