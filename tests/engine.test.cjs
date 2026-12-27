const assert=require('node:assert/strict');
require('../dist/engine-v023.js');
require('../dist/plays-v101.js');
const E=globalThis.FootballEngine,P=globalThis.FootballPlays;
const scenes=[P.fieldIntro(),P.run(20,4,{huddle:true}),P.downRun(20,4,30),P.downRun(24,3,30),P.downRun(27,5,30),P.decision('go'),P.decision('punt'),...['td','fg','one','two','safety'].map(P.score)];
for(const s of scenes){
 assert.equal(E.validate(s),true);
 for(const a of s.actors||[])for(const t of [0,s.duration/2,s.duration])assert.ok(Number.isFinite(E.sample(a.frames,t).x));
}
assert.equal(scenes[1].actors.length,22);
assert.equal(scenes[1].actors.filter(x=>x.team==='O').length,11);
assert.equal(scenes[1].actors.filter(x=>x.team==='D').length,11);
assert.equal(E.sample(scenes[4].ball,scenes[4].duration).x,32);
assert.equal(E.sample(scenes[5].ball,scenes[5].duration).x,30);
assert.equal(E.sample(scenes[6].ball,scenes[6].duration).x,80);
assert.deepEqual(E.sample([[0,0,0],[4,8,12]],2),{x:4,y:6});
console.log('All 12 animation scenes validated.');

const ball={x:100,y:100},carrier={x:100,y:100,r:6,team:'O',id:'RB'};
const forward=E.ballDisplayPosition(ball,carrier);
assert.deepEqual(forward,{x:111.5,y:100});
assert.deepEqual(E.ballDisplayPosition({x:40,y:40},null),{x:40,y:40});
assert.deepEqual(E.ballDisplayPosition(ball,{...carrier,team:'D'}),{x:88.5,y:100});
// Even when a defender stands exactly over the original marker or ahead of
// the carrier, possession selects RB and the offset remains unchanged.
const run=scenes[1],crowd=[{id:'L3',x:111.5,y:100,r:6,team:'D'},carrier,{id:'L2',x:100,y:100,r:6,team:'D'}];
for(let t=4.8;t<=run.duration;t+=.02){
 const holder=crowd.find(a=>a.id===E.carrierAt(run,t));
 assert.equal(holder.id,'RB');
 assert.deepEqual(E.ballDisplayPosition(ball,holder),forward);
}
assert.equal(E.carrierAt(run,0),null);
assert.equal(E.carrierAt(run,3.4),'C');
assert.equal(E.carrierAt(run,4.1),null);
assert.equal(E.carrierAt(run,4.5),'QB');
assert.equal(E.carrierAt(run,run.duration),'RB');
assert.equal(E.carrierAt(scenes[6],2),null);
assert.equal(E.carrierAt(scenes[6],3),'R');
for(const scene of scenes)for(const p of scene.possession||[]){
 assert.equal(E.carrierAt(scene,(p.from+p.to)/2),p.id);
 const a=scene.actors.find(a=>a.id===p.id);
 const pos=E.sample(a.frames,(p.from+p.to)/2);
 assert.ok(Number.isFinite(pos.x)&&Number.isFinite(pos.y));
}
const items=new Map(),store={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)};
E.writePreferences(store,{speed:.5,trails:true,focus:'RB'});
assert.deepEqual(E.readPreferences(store),{speed:.5,trails:true,focus:'RB'});
assert.deepEqual(E.readPreferences({getItem:()=>'{bad json'}),{speed:1,trails:false,focus:''});
console.log('Explicit possession, fixed ball offset, and persistent preferences validated.');

// Trails reset at both set-transition start and formation completion, even
// when scrubbing directly into a later phase. No segment links to the huddle.
const rb=run.actors.find(a=>a.id==='RB');
assert.deepEqual(run.trailResets,[1.2,3]);
for(const f of [rb.frames,run.ball]){
 assert.deepEqual(E.trailPoints(run,f,1.2),[]);
 assert.deepEqual(E.trailPoints(run,f,3),[]);
 assert.deepEqual(E.trailPoints(run,f,4),[]);
 const pts=E.trailPoints(run,f,5.2);
 assert.deepEqual(pts[0],E.sample(f,3));
 assert.deepEqual(pts.at(-1),E.sample(f,5.2));
 assert.ok(pts.length>=2);
}
assert.deepEqual(E.trailPoints(run,rb.frames,2)[0],E.sample(rb.frames,1.2));
const fullRun=scenes[2];
const fullRB=fullRun.actors.find(a=>a.id==='RB');
assert.deepEqual(E.trailPoints(fullRun,fullRB.frames,2)[0],E.sample(fullRB.frames,0));
assert.throws(()=>E.validate({...run,trailResets:[3,1.2]}),/Invalid trail reset/);
console.log('Phase-based trail reset and scrubbing validated.');

const pass=P.pass(20),run2=P.run(20,4);
assert.equal(E.validate(pass),true);
assert.equal(pass.actors.filter(a=>a.team==='O').length,11);
assert.equal(pass.actors.filter(a=>a.team==='D').length,11);
for(const a of pass.actors) assert.deepEqual(E.sample(a.frames,0),E.sample(run2.actors.find(r=>r.id===a.id).frames,0));
assert.equal(E.carrierAt(pass,1),'QB');
assert.equal(E.carrierAt(pass,1.5),null);
assert.equal(E.carrierAt(pass,2),'X');
assert.equal(E.carrierAt(pass,pass.duration),'X');
assert.ok(E.sample(pass.ball,1.3).x<pass.los);
assert.deepEqual(E.sample(pass.ball,2),E.sample(pass.actors.find(a=>a.id==='X').frames,2));
assert.equal(E.sample(pass.ball,pass.duration).x,33);
console.log('Pass animation, possession transfer, and matched formations validated.');

const tactics=['power','zone','slant','deep'].map(k=>P.tactic(k));
const outcomes=['run-stop','incomplete','sack','interception','fumble'].map(k=>P.outcome(k));
const coverages=['man','zone','blitz'].map(k=>P.coverage(k));
const formations=[1,2].flatMap(s=>[6,7].map(b=>P.alignment(s,b)));
for(const scene of [...tactics,...outcomes,...coverages,...formations]){
 assert.equal(E.validate(scene),true);
 assert.equal(scene.actors.filter(a=>a.team==='O').length,11);
 assert.equal(scene.actors.filter(a=>a.team==='D').length,11);
}
assert.equal(E.carrierAt(outcomes[3],2.5),'C1');
assert.equal(E.carrierAt(outcomes[4],3.1),null);
assert.equal(E.carrierAt(outcomes[4],3.5),'L3');
assert.equal(E.carrierAt(outcomes[1],3),null);
for(const s of [1,2])for(const b of [6,7]){
 const a=P.alignment(s,b);const deep=a.actors.filter(p=>p.team==='D'&&p.label==='S'&&p.frames[0][1]>30);
 const near=a.actors.filter(p=>p.team==='D'&&p.frames[0][1]-20<=4&&Math.abs(p.frames[0][2]-26.6665)<12);
 assert.equal(deep.length,s);assert.equal(near.length,b);
}
console.log('16 additional tactics, turnovers, coverages and alignments validated.');
