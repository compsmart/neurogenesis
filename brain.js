// NeuroGenesis. One tick = 5 ms. This module has no DOM or network dependencies.
'use strict';
const NG = (() => {
  const range = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  class Random {
    constructor(seed) { this.state = seed >>> 0; }
    next() {
      this.state = (Math.imul(1664525, this.state) + 1013904223) >>> 0;
      return this.state / 4294967296;
    }
    int(n) { return Math.floor(this.next() * n); }
  }

  // A world owns its reward schedule. Only observations cross into decide().
  class World {
    constructor(seed) {
      this.rng = new Random(seed);
      this.rule = range(4, () => {
        const a = this.rng.int(3);
        return [a, (a + 1 + this.rng.int(2)) % 3];
      });
      this.shift = 0;
    }
    reward(o, action) {
      return (this.rule[o.symbol][o.context] + this.shift) % 3 === action ? 1 : -1;
    }
    observe() {
      return {symbol:this.rng.int(4), context:this.rng.int(2), texture:this.rng.int(3)};
    }
  }

  class Brain {
    constructor(seed) {
      this.rng = new Random(seed);
      this.ticks = this.spikes = 0;
      // 48 sensory, 64 conjunction, 8 inhibitory, 30 motor cells.
      this.cells = range(150, () => ({v:0, ref:0, spike:0, adapt:0, trace:0}));
      this.edges = [];
      const link = (from,to,w,delay=1,plastic=false,branch=0) =>
        this.edges.push({from,to,w,delay,plastic,branch,e:0});
      for(let i=48;i<112;i++) {
        const group = (i-48)>>3;
        for(let k=0;k<6;k++) {
          link((group>>1)*6+k,i,.16,1,false,1);
          link(24+(group%2)*6+k,i,.19,1,false,2);
        }
        link(36+this.rng.int(12),i,.06);
        link(i,48+group*8+(i-47)%8,.09,2);
        link(i,112+group,.21);
        link(112+group,i,-.24);
        for(let j=120;j<150;j++) link(i,j,.095+.045*this.rng.next(),1,true);
      }
      this.history = [range(150,()=>0),range(150,()=>0)];
    }
    clear() {
      for(const c of this.cells) Object.assign(c,{v:0,ref:0,spike:0,adapt:0,trace:0});
      for(const s of this.edges) s.e=0;
      this.history.forEach(row=>row.fill(0));
    }
    tick(input=[], memory=true) {
      const basal = new Float64Array(150), apical = new Float64Array(150);
      const current = new Float64Array(150);
      for(const id of input) current[id]+=1.3;
      for(const s of this.edges) {
        if(this.history[s.delay-1][s.from])
          (s.branch===1?basal:s.branch===2?apical:current)[s.to]+=s.w;
      }
      const row=this.history.pop();
      this.cells.forEach((c,i)=>{
        c.trace = Math.max(memory ? .965*c.trace : 0, apical[i]);
        // A short context pulse opens a dendritic gate for later symbol spikes.
        current[i]+=basal[i]*(c.trace>.36 ? 1.4 : .08);
        c.adapt*=.88;
        c.spike=0;
        if(c.ref>0) c.ref--;
        else {
          c.v=clamp(.72*c.v+current[i],-2,5);
          if(c.v>=1+c.adapt) {
            c.spike=1; c.ref=1; c.v=0; c.adapt+=.07; this.spikes++;
          }
        }
        row[i]=c.spike;
      });
      for(const s of this.edges) if(s.plastic)
        s.e=.93*s.e+this.history[0][s.from]*row[s.to];
      this.history.unshift(row);
      this.ticks++;
      return row;
    }
    decide(o, {explore=.14,delay=4,memory=true,noise=0,record=false}={}) {
      this.clear();
      const votes=[0,0,0], frames=[];
      const drive=this.rng.next()<explore?this.rng.int(3):-1;
      for(let t=0;t<delay+22;t++) {
        const input=[];
        if(t===0) for(let j=0;j<6;j++) input.push(24+6*o.context+j);
        if(t>=delay+1 && t<delay+19 && (t-delay)%3===1) {
          for(let j=0;j<6;j++) if(this.rng.next()>=noise) input.push(o.symbol*6+j);
          for(let j=0;j<3;j++) input.push(36+o.texture*3+j);
        }
        if(drive>=0 && t>=delay+1) for(let j=0;j<10;j++) input.push(120+drive*10+j);
        const row=this.tick(input,memory);
        for(let j=120;j<150;j++) votes[Math.floor((j-120)/10)]+=row[j];
        if(record) frames.push(row.slice());
      }
      const tied=[0,1,2].filter(k=>votes[k]===Math.max(...votes));
      const action=tied[this.rng.int(tied.length)];
      return {votes,action,frames};
    }
    reinforce(action, reward, rate=.024, lag=3, trace=true) {
      for(let t=0;t<lag;t++) this.tick();
      for(const s of this.edges) if(s.plastic && Math.floor((s.to-120)/10)===action) {
        const eligibility=trace?s.e:0;
        s.w=clamp(s.w+rate*reward*eligibility,.072,.32);
      }
    }
  }
  class Lab {
    constructor(seed=42) {
      this.seed=seed;
      this.world=new World(seed);
      this.brain=new Brain(seed+7919);
      this.log=[]; this.trials=0; this.replays=0;
      this.options={rate:.024,explore:.14,delay:4,lag:3,memory:true,trace:true,noise:0};
      this.prediction=0; this.error=0;
    }
    trial(o=this.world.observe(),feedback=null,record=false) {
      const d=this.brain.decide(o,{...this.options,record});
      const reward=feedback===null?this.world.reward(o,d.action):feedback(d.action);
      this.error=reward-this.prediction;
      this.prediction+=.04*this.error;
      this.brain.reinforce(d.action,this.error,this.options.rate,this.options.lag,this.options.trace);
      const entry={...o,action:d.action,reward,votes:d.votes,trial:++this.trials};
      this.log.push(entry);
      if(this.log.length>256) this.log.shift();
      return {...entry,frames:d.frames};
    }
    replay() {
      // Re-present sensory inputs and reinforce the previously rewarded motor pool.
      for(const item of this.log.slice(-32)) if(item.reward>0) {
        this.brain.decide(item,this.options);
        this.brain.reinforce(item.action,1,this.options.rate*.2,this.options.lag,this.options.trace);
        this.replays++;
      }
    }
    reverse() {
      this.world.shift=(this.world.shift+1)%3;
      this.log=[]; this.prediction=0;
    }
    // Probe a private copy so evaluation cannot teach or perturb training.
    evaluate(extra={}, repeats=3) {
      const b=Object.assign(Object.create(Brain.prototype),structuredClone(this.brain));
      b.rng=new Random(this.seed+43073);
      let hits=0, total=0;
      for(let i=0;i<8*repeats;i++) {
        const o={symbol:(i%8)>>1,context:i%2,texture:3};
        const d=b.decide(o,{...this.options,...extra,explore:0});
        hits+=Number(this.world.reward(o,d.action)>0); total++;
      }
      return hits/total;
    }
    save() { return JSON.stringify({version:1,lab:this}); }
    static load(json) {
      if(typeof json!=='string'||json.length>1500000) throw Error('Invalid size');
      const {version,lab:x}=JSON.parse(json);
      if(version!==1||!Number.isInteger(x.seed)||x.seed<0||x.seed>4294967295) throw Error('Invalid seed or version');
      const lab=new Lab(x.seed);
      function validate(a,b) {
        if(typeof a==='number') {
          if(!Number.isFinite(b)||Math.abs(b)>Number.MAX_SAFE_INTEGER) throw Error('Invalid number');
        } else if(typeof a==='boolean') {
          if(typeof b!=='boolean') throw Error('Invalid switch');
        } else {
          if(!b||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b)||
            Object.keys(a).length!==Object.keys(b).length) throw Error('Invalid shape');
          for(const k of Object.keys(a)) validate(a[k],b[k]);
        }
      }
      if(!Array.isArray(x.log)||x.log.length>256) throw Error('Invalid history');
      lab.log=x.log.map(()=>({symbol:0,context:0,texture:0,action:0,reward:0,votes:[0,0,0],trial:0}));
      validate(lab,x);
      const bounded=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
      for(const e of x.log) if(!bounded(e.symbol,3)||!bounded(e.context,1)||!bounded(e.texture,3)||
        !bounded(e.action,2)||Math.abs(e.reward)!==1) throw Error('Invalid event');
      const p=x.options;
      if(!bounded(p.delay,64)||!bounded(p.lag,64)||p.rate<0||p.rate>.1||
        p.noise<0||p.noise>1||p.explore<0||p.explore>1||!bounded(x.world.shift,2)||
        JSON.stringify(x.world.rule)!==JSON.stringify(lab.world.rule)) throw Error('Invalid parameters');
      lab.brain.edges.forEach((s,i)=>{
        const t=x.brain.edges[i];
        for(const k of ['from','to','delay','plastic','branch']) if(s[k]!==t[k]) throw Error('Invalid wiring');
        if(s.plastic ? t.w<.072||t.w>.32 : t.w!==s.w) throw Error('Invalid weight');
      });
      for(const obj of [x.world,x.brain]) Object.setPrototypeOf(obj.rng,Random.prototype);
      Object.setPrototypeOf(x.world,World.prototype);
      Object.setPrototypeOf(x.brain,Brain.prototype);
      return Object.assign(lab,x);
    }
  }
  return {Lab,Brain,World,Random};
})();
if(typeof module!=='undefined') module.exports=NG;
