/* Data-driven teaching examples. These are schematic plays, not game footage. */
(function(global){
'use strict';
const W=53.333, mid=W/2;
const offense=[
 ['C','C',-.7,mid],['LG','LG',-.7,mid-2],['RG','RG',-.7,mid+2],['LT','LT',-.7,mid-4],['RT','RT',-.7,mid+4],['TE','TE',-.7,mid+6],['X','WR',-.7,5],
 ['Z','WR',-2,48],['F','WR',-2,40],['QB','QB',-3.5,mid],['RB','RB',-7,mid+1]
];
const defense=[
 ['D1','DL',1.1,mid-4.3],['D2','DL',1.1,mid-1.6],['D3','DL',1.1,mid+1.6],['D4','DL',1.1,mid+4.3],
 ['L1','LB',4.5,mid-7],['L2','LB',4.5,mid],['L3','LB',4.5,mid+7],['C1','CB',5,5],['C2','CB',5,48],['S1','S',12,16],['S2','S',12,39]
];
const actor=(id,label,team,frames,r)=>({id,label,team,frames,r});
const f=(t,x,y)=>[t,x,y];
const phase=(t,label,detail)=>({t,label,detail});
const held=(id,from,to)=>({id,from,to});
const full={min:-10,max:110,height:190};
const close=(los)=>({min:Math.max(-9,los-12),max:Math.min(109,los+21),height:330});
function fieldIntro(){
 return {label:'ゴールを目指す',duration:4,view:full,ball:[f(0,20,mid),f(4,101,mid)],phases:[phase(0,'自陣20ヤード','相手のエンドゾーンへボールを運びます。'),phase(4,'タッチダウン','ゴールラインを越えれば6点。実際には何回ものプレーで進むことが多い。')],annotations:[{type:'arrow',x1:25,y1:mid+8,x2:96,y2:mid+8},{type:'label',x:50,y:mid-10,text:'100ヤード（約91m）'}]};
}
// The same 22 initial positions are available to subsequent lesson pages.
function run(los=20,gain=4,{huddle=false}={}){
 const t0=huddle?4:0,duration=t0+3.6,contact=los+gain,rbY=mid+5.8;
 function positions(team,list){
  return list.map(([id,label,dx,y],i)=>{
   const x=los+dx;let finX=x,finY=y;
   if(team==='O'){
    if(id==='QB'){finX=los-3.8;finY=mid-1.8}
    else if(id==='RB'){finX=contact;finY=rbY}
    else if(['X','Z','F'].includes(id)){finX=los+gain+2;finY=y+(id==='F'?1:0)}
    else{finX=los+2.0+(i%2)*.65;finY=y+(i<3?-.5:i<6?1.2:0)}
   }else{
    if(id==='L3'){finX=contact+.35;finY=rbY+.65}
    else if(id==='D4'){finX=Math.min(contact-.8,los+2.5);finY=mid+3.8}
    else if(id==='L2'){finX=contact+.7;finY=rbY-2.5}
    else if(label==='DL'){finX=los+1.7;finY=y+(i%2?.75:-.75)}
    else if(label==='LB'){finX=Math.min(los+5,contact+1);finY=y+(y<mid?3:-1)}
    else if(label==='CB'){finX=los+gain+2.2;finY=y+(y<mid?1:-1)}
    else{finX=los+8;finY=y+(y<mid?3:-3)}
   }
   let frames=[];
   if(huddle){let a=i*2*Math.PI/11;frames.push(f(0,los+(team==='O'?-8:9)+2.7*Math.cos(a),mid+4.1*Math.sin(a)),f(1.2,los+(team==='O'?-8:9)+2.7*Math.cos(a),mid+4.1*Math.sin(a)),f(3,x,y),f(t0,x,y))}
   else frames.push(f(0,x,y));
   if(id==='RB')frames.push(f(t0+.8,los-4,mid+1.8),f(t0+1.7,los-.5,rbY),f(t0+3,contact,rbY));
   else if(id==='QB')frames.push(f(t0+.8,los-4,mid+.2),f(t0+2,finX,finY));
   else frames.push(f(t0+1.25,x+(finX-x)*.65,y+(finY-y)*.65),f(t0+3,finX,finY));
   frames.push(f(duration,finX,finY));
   return actor(id,label,team,frames,5.8);
  })
 }
 const phases=huddle?[phase(0,'ハドル','チーム内で次の作戦を共有。ハドルを作らない場合もあります。'),phase(1.2,'セット','それぞれのポジションへ。攻撃・守備が向かい合います。'),phase(3,'スナップ直前','ここから既に駆け引きが始まります。')]:[];
 phases.push(phase(t0,'スナップ','センターからQBへボールが渡る。'),phase(t0+.8,'ランプレー','QBからRBへ。味方が走る道を作ります。'),phase(t0+3,'プレー終了','タックルでボールデッド。次はこの地点から。'));
 return {duration,view:close(los),los,trailResets:huddle?[1.2,3]:[],possession:[...(huddle?[held('C',3,t0)]:[]),held('QB',t0+.38,t0+.8),held('RB',t0+.8,duration)],actors:[...positions('O',offense),...positions('D',defense)],ball:[f(0,los,mid),...(huddle?[f(t0,los,mid)]:[]),f(t0+.38,los-3.5,mid),f(t0+.8,los-4,mid+1.8),f(t0+1.7,los-.5,rbY),f(t0+3,contact,rbY),f(duration,contact,rbY)],phases};
}
// Same starting alignment as the run example, with pass protection and routes.
function pass(los=20){
 const duration=3.6,catchX=los+9,catchY=12,finishX=los+13,finishY=16;
 const actors=[...offense.map(([id,label,dx,y],i)=>{
  const x=los+dx;let frames=[f(0,x,y)];
  if(id==='QB')frames.push(f(.38,los-3.5,mid),f(.85,los-4.5,mid),f(1.3,los-4.5,mid),f(duration,los-4.5,mid));
  else if(id==='X')frames.push(f(.8,los+3,5),f(2,catchX,catchY),f(3.2,finishX,finishY),f(duration,finishX,finishY));
  else if(id==='Z')frames.push(f(1.3,los+7,48),f(duration,los+17,48));
  else if(id==='F')frames.push(f(1.3,los+4,40),f(duration,los+10,35));
  else if(id==='TE')frames.push(f(1.3,los+2,y),f(duration,los+8,y+2));
  else if(id==='RB')frames.push(f(.8,los-5,mid+4),f(duration,los-2,mid+6));
  else frames.push(f(.8,los-1.6,y),f(duration,los-1.7,y));
  return actor(id,label,'O',frames,5.8);
 }),...defense.map(([id,label,dx,y],i)=>{
  const x=los+dx;let frames=[f(0,x,y)];
  if(id==='C1')frames.push(f(1.2,los+7,6),f(2,los+10,10.5),f(3.2,finishX+.6,finishY+.4),f(duration,finishX+.6,finishY+.4));
  else if(id==='S1')frames.push(f(1.3,los+14,15),f(3.2,finishX+.7,finishY+1.7),f(duration,finishX+.7,finishY+1.7));
  else if(label==='DL')frames.push(f(.8,los-.1,y),f(duration,los-.6,y));
  else if(label==='LB')frames.push(f(1.4,x+2,y),f(duration,x+4,y-2));
  else frames.push(f(1.4,x+4,y),f(duration,x+7,y));
  return actor(id,label,'D',frames,5.8);
 })];
 return {duration,view:close(los),los,actors,possession:[held('QB',.38,1.3),held('X',2,duration)],ball:[f(0,los,mid),f(.38,los-3.5,mid),f(.85,los-4.5,mid),f(1.3,los-4.5,mid),f(2,catchX,catchY),f(3.2,finishX,finishY),f(duration,finishX,finishY)],phases:[phase(0,'スナップ','ランと同じ陣形からスタート。'),phase(.38,'パスの準備','OLはQBを守り、WRは守備をかわして走る。'),phase(1.3,'前方パス','QBがLOSの後ろから投げる。'),phase(2,'キャッチ','WRが捕球して、さらに前進。'),phase(3.2,'プレー終了','タックル。今回は13ヤード前進。')]};
}
function downRun(los,gain,target){const s=run(los,gain);s.target=target;s.phases[s.phases.length-1].detail='+'+gain+'ヤード。'+(los+gain>=target?'目標地点を突破し、攻撃権を更新！':'ボール位置から次のプレーへ。');return s}
function decision(type){
 const isPunt=type==='punt',end=isPunt?80:30;
 const s={duration:isPunt?4.8:3.5,view:full,los:30,target:37,directionLabel:'青チーム → ／ 赤チーム ←',actors:[],ball:isPunt?[f(0,30,mid),f(.6,18,mid),f(1.1,18,mid),f(2.9,80,mid),f(4.8,80,mid)]:[f(0,30,mid),f(.5,27,mid),f(1.5,29,mid+3),f(2.4,30,mid+3),f(3.5,30,mid+3)],phases:[phase(0,'4th & 7','自陣30ヤード。あと7ヤードが必要。'),phase(.6,isPunt?'パント':'攻撃続行',isPunt?'後方のパンターがボールを蹴る。':'必要な距離を狙って攻撃。'),phase(isPunt?2.9:2.4,'攻守交代',isPunt?'相手の自陣20ヤードでボールが止まった例。':'前進できず失敗した例。この地点から相手の攻撃。')],annotations:[{type:'arrow',x1:end-3,y1:mid+10,x2:2,y2:mid+10,from:isPunt?2.9:2.4},{type:'label',x:end/2,y:mid+18,text:'相手はあと '+end+' yd',from:isPunt?2.9:2.4}]};
 if(isPunt){s.possession=[held('P',.6,1.1),held('R',2.9,s.duration)];s.actors=[actor('P','P','O',[f(0,18,mid),f(4.8,18,mid)]),actor('R','R','D',[f(0,80,mid),f(4.8,80,mid)])]}
 else{s.possession=[held('QB',.5,.9),held('RB',.9,s.duration)];s.actors=[actor('QB','QB','O',[f(0,27,mid),f(1,27,mid),f(3.5,27,mid)]),actor('RB','RB','O',[f(0,24,mid+3),f(.9,27,mid),f(2.4,30,mid+3),f(3.5,30,mid+3)]),actor('LB','LB','D',[f(0,34,mid+3),f(2.4,30.7,mid+3),f(3.5,30.7,mid+3)])]}
 return s;
}
function score(kind){
 const base={duration:3.5,view:{min:66,max:110,height:220},directionLabel:'青チーム 攻撃方向 →',actors:[],phases:[],annotations:[]};
 if(kind==='td'||kind==='two'){const x=kind==='td'?90:97,g=kind==='td'?6:2;return {...base,los:x,possession:[held('RB',0,base.duration)],actors:[actor('RB','RB','O',[f(0,x-3,mid),f(1,x,mid),f(3,101,mid),f(3.5,101,mid)]),actor('DB','DB','D',[f(0,97,mid+7),f(2.8,99,mid+2),f(3.5,101,mid+2)])],ball:[f(0,x-3,mid),f(1,x,mid),f(3,101,mid),f(3.5,101,mid)],phases:[phase(0,kind==='td'?'タッチダウンを狙う':'2点トライ','エンドゾーンへボールを運ぶ。'),phase(3,'+'+g+' 点','ゴールラインをボールが越えた！')]}}
 if(kind==='fg'||kind==='one'){let x=kind==='fg'?75:97,g=kind==='fg'?3:1;return {...base,view:{min:Math.min(66,x-12),max:110,height:220},los:x,possession:[held('H',.6,1)],actors:[actor('K','K','O',[f(0,x-10,mid-3),f(1,x-8,mid),f(3.5,x-8,mid)]),actor('H','H','O',[f(0,x-7,mid),f(3.5,x-7,mid)])],ball:[f(0,x,mid),f(.6,x-7,mid),f(1,x-7,mid),f(3,110,mid),f(3.5,110,mid)],annotations:[{type:'post',x:109,y:mid}],phases:[phase(0,kind==='fg'?'フィールドゴール':'1点キック','ホルダーがボールを置き、キッカーが蹴る。'),phase(1,'キック','ポストの間・クロスバーの上を通す。'),phase(3,'+'+g+' 点','成功！') ]}}
 return {duration:3.5,view:{min:-10,max:20,height:220},directionLabel:'青チーム → ／ 赤チーム守備',los:2,possession:[held('QB',.4,base.duration)],actors:[actor('QB','QB','O',[f(0,-1,mid),f(2.5,-4,mid),f(3.5,-4,mid)]),actor('DL','DL','D',[f(0,3,mid),f(2.5,-3.3,mid),f(3.5,-3.3,mid)])],ball:[f(0,2,mid),f(.4,-1,mid),f(2.5,-4,mid),f(3.5,-4,mid)],phases:[phase(0,'自陣ゴール前','青チームの攻撃。'),phase(2.5,'赤チーム +2 点','ボールを持った攻撃選手が自陣エンドゾーン内でタックルされた例。')]};
}
// Additional teaching plays: the examples are intentionally schematic.
function tactic(kind,los=20){
 if(kind==='slant')return pass(los);
 if(kind==='power'||kind==='zone'){
  const s=run(los,kind==='power'?5:4),mid=53.333/2;
  if(kind==='power'){
   const g=s.actors.find(a=>a.id==='LG');
   g.frames=[f(0,los-.7,mid-2),f(.65,los-2.6,mid-2),f(1.4,los-.2,mid+5.5),f(2.2,los+2.8,mid+6),f(s.duration,los+4,mid+6)];
   s.phases=[phase(0,'スナップ','右側へのパワーラン。'),phase(.4,'プルするガード','左ガードが後ろを回り込み、走路へ先導。'),phase(1.4,'走路を作る','RBはブロックの後ろを走る。'),phase(3,'プレー終了','押し込んで5ヤードを得た例。')];
  }else{
   for(const a of s.actors.filter(a=>a.team==='O'&&['C','LG','RG','LT','RT','TE'].includes(a.id))){
    const p=a.frames[0];a.frames=[p,f(.8,p[1]+1.1,p[2]+2.6),f(1.8,p[1]+2.2,p[2]+3.2),f(s.duration,p[1]+3,p[2]+3.5)];
   }
   s.phases=[phase(0,'スナップ','横方向へ連動するゾーンブロック。'),phase(.4,'OLが同じ方向へ','守備の位置に合わせて担当を受け渡す。'),phase(1.4,'RBが隙間を選ぶ','ブロックを見て走るコースを判断。'),phase(3,'プレー終了','隙間を抜けて4ヤード。')];
  }
  return s;
 }
 const s=pass(los);
 if(kind==='deep'){
  const x=s.actors.find(a=>a.id==='X');
  x.frames=[f(0,los-.7,5),f(1.1,los+7,5),f(2.5,los+19,7),f(3.2,los+24,9),f(3.6,los+24,9)];
  s.view={min:los-12,max:los+30,height:330};
  s.ball=[f(0,los,mid),f(.38,los-3.5,mid),f(1.3,los-4.5,mid),f(2.5,los+19,7),f(3.2,los+24,9),f(3.6,los+24,9)];
  s.possession=[held('QB',.38,1.3),held('X',2.5,3.6)];
  const cb=s.actors.find(a=>a.id==='C1');cb.frames=[cb.frames[0],f(1.2,los+9,6),f(2.5,los+20,8),f(3.2,los+24.6,9.4),f(3.6,los+24.6,9.4)];
  s.phases=[phase(0,'スナップ','レシーバーが縦に走る。'),phase(.38,'パスプロテクション','長いルートが開くまで時間を作る。'),phase(1.3,'ロングパス','深い位置を狙う。'),phase(2.5,'キャッチ','WRが守備の背後で捕球。'),phase(3.2,'プレー終了','24ヤード前進した例。')];
 }
 return s;
}
function outcome(kind,los=20){
 if(kind==='run-stop'){let s=run(los,1);s.phases[s.phases.length-1].detail='守備が前方を埋め、1ヤードしか進めなかった例。';return s}
 if(kind==='sack'){
  const s=pass(los);s.duration=2.2;
  for(const a of s.actors){const p0=a.frames[0],p1=a.frames.find(q=>q[0]>0);a.frames=[p0,f(1.1,p1[1],p1[2]),f(2.2,p1[1],p1[2])]}
  const qb=s.actors.find(a=>a.id==='QB');qb.frames=[qb.frames[0],f(.38,los-3.5,mid),f(1.6,los-5,mid),f(2.2,los-5,mid)];
  const dl=s.actors.find(a=>a.id==='D2');dl.frames=[dl.frames[0],f(1.6,los-4.5,mid),f(2.2,los-4.5,mid)];
  s.ball=[f(0,los,mid),f(.38,los-3.5,mid),f(1.6,los-5,mid),f(2.2,los-5,mid)];
  s.possession=[held('QB',.38,2.2)];
  s.phases=[phase(0,'スナップ','パスを狙う。'),phase(.38,'ラッシュ','守備がOLを突破。'),phase(1.6,'サック','投げる前にQBが倒され、5ヤード後退。')];return s;
 }
 const s=pass(los);
 if(kind==='incomplete'){
  s.ball=[f(0,los,mid),f(.38,los-3.5,mid),f(1.3,los-4.5,mid),f(2,los+10,14),f(3.6,los+10,14)];
  s.possession=[held('QB',.38,1.3)];
  s.phases=[phase(0,'スナップ','パスプレー。'),phase(.38,'パスの準備','QBが投げる場所を探す。'),phase(1.3,'前方パス','WRを狙って投げる。'),phase(2,'パス失敗','捕球できず地面に落ちた。原則、元のLOSから次のダウン。')];
 }else if(kind==='interception'){
  const cb=s.actors.find(a=>a.id==='C1');cb.frames=[cb.frames[0],f(1.2,los+7,6),f(2,los+9,12),f(3.6,los+2,8)];
  s.ball=[f(0,los,mid),f(.38,los-3.5,mid),f(1.3,los-4.5,mid),f(2,los+9,12),f(3.6,los+2,8)];
  s.possession=[held('QB',.38,1.3),held('C1',2,3.6)];
  s.phases=[phase(0,'スナップ','パスプレー。'),phase(.38,'QBの判断','WRを狙う。'),phase(1.3,'前方パス','CBがパスを読む。'),phase(2,'インターセプト','CBが捕球して攻守交代。赤は左へリターン。')];
 }else if(kind==='fumble'){
  const r=run(los,4),a=r.actors.find(a=>a.id==='L3');a.frames=[...a.frames.filter(q=>q[0]<3),f(3,los+4.35,mid+6.45),f(3.6,los+3,mid+7)];
  r.ball=[...r.ball.filter(q=>q[0]<3),f(3,los+4.2,mid+6.5),f(3.2,los+4,mid+7),f(3.6,los+3,mid+7)];
  r.possession=[held('QB',.38,.8),held('RB',.8,3),held('L3',3.2,3.6)];
  r.phases=[phase(0,'スナップ','ランプレー。'),phase(.8,'ラン','RBが進む。'),phase(3,'ファンブル','タックルでボールを落とす。'),phase(3.2,'守備が確保','攻守交代。')];return r;
 }
 return s;
}
function coverage(kind,los=20){
 const s=pass(los),d=s.duration;
 if(kind==='man'){
  for(const [db,wr] of [['C1','X'],['C2','Z'],['L3','F']]){
   let a=s.actors.find(p=>p.id===db),b=s.actors.find(p=>p.id===wr);
   a.frames=[a.frames[0],...b.frames.slice(1).map(([t,x,y])=>f(t,x+.7,Math.min(53,y+.7)))];
  }
  s.phases=[phase(0,'マンカバー','担当の相手を決める。'),phase(.38,'追いかける','CBはWRの走るルートに対応。'),phase(1.3,'前方パス','QBが投げる。'),phase(2,'競り合い','わずかな間に捕球された例。')];
 }else if(kind==='zone'){
  for(const a of s.actors.filter(a=>a.team==='D'&&a.label!=='DL')){
   const [t,x,y]=a.frames[0];a.frames=[a.frames[0],f(1.2,x+3,y),f(2.0,x+3,y),f(d,a.id==='C1'?los+13:x+3,a.id==='C1'?16:y)];
  }
  s.phases=[phase(0,'ゾーンカバー','担当するエリアを分ける。'),phase(.38,'区域へ移動','守備はWRだけでなくQBを見る。'),phase(1.3,'前方パス','ゾーンの隙間を狙われる。'),phase(2,'キャッチ','近い守備が反応してタックルへ。')];
 }else{
  const q=outcome('sack',los),lb=q.actors.find(a=>a.id==='L2');
  lb.frames=[lb.frames[0],f(1.1,los-1,mid+2),f(1.6,los-5,mid+1),f(2.2,los-5,mid+1)];
  q.phases=[phase(0,'ブリッツ','DLに加えLBもQBへ向かう。'),phase(.38,'追加のラッシュ','守備が早くQBへ迫る。'),phase(1.6,'サック','成功例。ただし後方の守備が薄くなるリスクもある。')];return q;
 }
 return s;
}
function coverageTeaching(kind,los=30){
 const s=coverage(kind,los);s.orientation='vertical';s.plans=[planFor(s,'X','route','X',2)];
 if(kind==='zone')s.zones=[
  {x1:los+14,x2:los+21,y1:0,y2:mid,label:'S 左',from:.4},
  {x1:los+14,x2:los+21,y1:mid,y2:W,label:'S 右',from:.4},
  {x1:los+5,x2:los+12,y1:0,y2:12,label:'CB',from:.4},
  {x1:los+5,x2:los+12,y1:12,y2:23,label:'LB',from:.4},
  {x1:los+5,x2:los+12,y1:23,y2:34,label:'LB',from:.4},
  {x1:los+5,x2:los+12,y1:34,y2:43,label:'LB',from:.4},
  {x1:los+5,x2:los+12,y1:43,y2:W,label:'CB',from:.4}
 ];return s
}
function alignment(shell=2,box=6,los=20){
 const s=run(los,4);const deep=s.actors.filter(a=>a.team==='D'&&a.label==='S'),lbs=s.actors.filter(a=>a.team==='D'&&a.label==='LB');
 if(shell===1){deep[0].frames[0]=f(0,los+13,mid);deep[1].frames[0]=f(0,los+3,mid+10);}
 const near=box-4-(shell===1?1:0);
 lbs.forEach((a,i)=>{const p=a.frames[0];p[1]=los+(i<near?3.5:8);});
 const actors=s.actors.map(a=>({...a,frames:[a.frames[0],f(1,a.frames[0][1],a.frames[0][2])]}));
 return {duration:1,view:close(los),los,actors,ball:[f(0,los,mid),f(1,los,mid)],phases:[phase(0,shell+'ディープの例','LOS付近と深い位置の人数を数えてみよう。')]};
}
// v1.1: independent teaching examples, with explicit assignments and planned
// tracks derived from the same keyframes used by the animation.
const FR=(los,id,points)=>points.map(([t,dx,y])=>f(t,los+dx,y));
function setFrames(s,id,points){const a=s.actors.find(a=>a.id===id);a.frames=FR(s.los,id,points);return a}
function pointAt(frames,t){let prev=frames[0];for(const q of frames.slice(1)){if(t===q[0])return q.slice(1);if(t<q[0]){const k=(t-prev[0])/(q[0]-prev[0]);return [prev[1]+(q[1]-prev[1])*k,prev[2]+(q[2]-prev[2])*k]}prev=q}return prev.slice(1)}
function planFor(s,id,kind,label,endTime,extra={}){
 const a=s.actors.find(a=>a.id===id),points=a.frames.filter(q=>q[0]<=endTime).map(q=>q.slice(1));
 if(a.frames.some(q=>q[0]===endTime)===false)points.push(pointAt(a.frames,endTime));
 return {kind,actor:id,label,points,...extra};
}
function teachingRun(kind,los=30){
 const s=run(los,kind==='power'?5:4);s.orientation='vertical';s.target=los+10;s.view={min:los-10,max:los+18,height:330};
 const M=mid, T=s.duration, set=(id,p)=>setFrames(s,id,p);
 // Power right: backside guard pulls; playside down blocks seal inside,
 // TE kicks out the edge, LG leads through the newly created gap.
 if(kind==='power'){
  set('LT',[[0,-.7,M-4],[.55,-.1,M-4.6],[1.6,1.1,M-5.2],[T,1.1,M-5.2]]);
  set('C',[[0,-.7,M],[.6,.3,M-1.1],[1.6,1.8,M-2.2],[T,1.8,M-2.2]]);
  set('RG',[[0,-.7,M+2],[.6,.45,M+1.5],[1.6,1.8,M+.6],[T,1.8,M+.6]]);
  set('RT',[[0,-.7,M+4],[.7,.8,M+3.2],[1.7,3.4,M+2.4],[T,3.4,M+2.4]]);
  set('TE',[[0,-.7,M+6],[.65,.9,M+6.6],[1.6,1.9,M+8.2],[T,1.9,M+8.2]]);
  set('LG',[[0,-.7,M-2],[.4,-2.4,M-2],[1.2,-2.4,M+5.3],[1.8,1.7,M+5.3],[2.5,3.6,M+5.3],[T,3.6,M+5.3]]);
  set('D1',[[0,1.1,M-4.3],[.55,.6,M-5],[1.6,1.9,M-5.5],[T,1.9,M-5.5]]);
  set('D2',[[0,1.1,M-1.6],[.6,1,M-1.5],[1.6,2.5,M-2.7],[T,2.5,M-2.7]]);
  set('D3',[[0,1.1,M+1.6],[.6,1.1,M+1.2],[1.6,2.5,M+.1],[T,2.5,M+.1]]);
  set('D4',[[0,1.1,M+7],[.65,1.5,M+7.2],[1.6,2.2,M+9],[T,2.2,M+9]]);
  set('L2',[[0,4.5,M],[.7,3.3,M+1.8],[1.7,4.1,M+2],[T,4.1,M+2]]);
  set('L3',[[0,4.5,M+7],[1.6,4.5,M+5.5],[2.5,4.4,M+5.3],[T,4.4,M+5.3]]);
  set('RB',[[0,-7,M+1],[.8,-4,M+1.8],[1.6,-2,M+5.3],[2.4,1.5,M+6.7],[3,5,M+6.6],[T,5,M+6.6]]);
  set('S2',[[0,12,39],[1.8,8,M+9],[3,5.7,M+6.8],[T,5.7,M+6.8]]);
  s.blocks=[['LT','D1','ヒンジ'],['C','D2','ダウン'],['RG','D3','ダウン'],['RT','L2','内側へ'],['TE','D4','キックアウト'],['LG','L3','プル→リード']];
  s.plans=s.blocks.map(([id,def,label])=>planFor(s,id,'block',id==='LG'?'LG プル':id==='TE'?'TE 外へ':'',id==='LG'?2.5:id==='RT'?1.7:1.6,{labelDx:id==='TE'?22:0,labelDy:id==='LG'?-9:14}));
  s.phases=[phase(0,'パワー：右へ','内側を封じ、TEが外側のDLを外へ。左ガードLGが回り込む。'),phase(.8,'プル','LGがLOSの後ろを横切り、先に走路へ入る。'),phase(1.8,'リードブロック','LGがLBを受け、RBはその外側を通る。'),phase(3,'５ヤード前進','ブロックの間に走路を作った例。')];
 }else{
  const ids=['LT','LG','C','RG','RT','TE'],targets=['D1','D2','L2','D3','D4','L3'];
  ids.forEach((id,i)=>{const a=s.actors.find(a=>a.id===id),y=a.frames[0][2];set(id,[[0,-.7,y],[.5,-.1,y+1.4],[1.1,1.4,y+2.3],[2.2,i===2?4.4:2.7,y+3.1],[T,i===2?4.4:2.7,y+3.1]])});
  for(const [i,id] of ['D1','D2','D3','D4'].entries()){
   const blocker=['LT','LG','RG','RT'][i],a=s.actors.find(a=>a.id===blocker),y=a.frames[0][2];set(id,[[0,1.1,y+.5],[.5,.7,y+1.6],[1.1,2.2,y+2.5],[2.2,3.5,y+3.3],[T,3.5,y+3.3]]);
  }
  set('L2',[[0,4.5,M],[1.2,4.2,M+2.4],[2.2,5.2,M+3.4],[T,5.2,M+3.4]]);
  set('L3',[[0,4.5,M+7],[1.1,3.7,M+8.5],[2.2,3.5,M+9.3],[T,3.5,M+9.3]]);
  set('RB',[[0,-7,M+1],[.8,-4,M+3],[1.5,-1.6,M+4.8],[2,-.4,M+2.4],[2.5,1.5,M+.3],[3,4,M+.3],[T,4,M+.3]]);
  set('L1',[[0,4.5,M-7],[1.6,4.5,M-3],[3,4.7,M+.1],[T,4.7,M+.1]]);
  s.blocks=ids.map((id,i)=>[id,targets[i],id==='C'?'2列目へ':'右へ連動']);
  s.plans=s.blocks.map(([id])=>planFor(s,id,'block',id==='C'?'C 2列目':'',2.2));
  s.phases=[phase(0,'ゾーン：右へ','OLが同じ方向に踏み出す。'),phase(.8,'横へ動かす','守備の位置に合わせて受け渡す。CはLBへ上がる例。'),phase(1.5,'RBがカットバック','右へ流れる守備を見て、RBは逆側の隙間へ切り返す。'),phase(3,'４ヤード前進','RBが空いた走路を選んだ例。')];
 }
 for(const a of s.actors.filter(a=>a.team==='D'))a.label=a.id;
 const rb=s.actors.find(a=>a.id==='RB');s.ball=[f(0,los,M),f(.38,los-3.5,M),...rb.frames.filter(q=>q[0]>=.8)];
 return s;
}
const routeNames={slant:'スラント',out:'アウト',post:'ポスト',go:'ゴー',curl:'カール'};
const routeSpecs={
 slant:{read:.9,catch:1.6,points:[[0,-.7,5],[.48,2,5],[1.6,6,11]]},
 out:{read:1.5,catch:2.4,points:[[0,-.7,5],[1.45,10,5],[2.4,10,1.9]]},
 post:{read:1.8,catch:2.8,points:[[0,-.7,5],[1.35,10,5],[2.8,18,16]]},
 go:{read:1.8,catch:2.8,points:[[0,-.7,5],[2.8,20,5]]},
 curl:{read:1.6,catch:2.5,points:[[0,-.7,5],[1.65,12,5],[2.5,9,5]]}
};
function routeDemo(kind,los=30){
 const spec=routeSpecs[kind];if(!spec)throw Error('unknown route');
 const T=spec.catch+.5,s=pass(los);s.duration=T;s.orientation='vertical';s.target=los+10;s.view={min:los-9,max:los+26,height:330};
 // The same line/protection, with the target receiver's precise route.
 for(const a of s.actors){const end=pointAt(a.frames,T);a.frames=[...a.frames.filter(q=>q[0]<T),[T,...end]]}
 const x=setFrames(s,'X',[...spec.points,[T,...spec.points.at(-1).slice(1)]]),end=x.frames.at(-1).slice(1);x.label='X';
 const cb=s.actors.find(a=>a.id==='C1');cb.frames=[cb.frames[0],f(spec.catch,end[0]+.9,Math.min(53,end[1]+1.8)),f(T,end[0]+.7,end[1]+.65)];
 const qb=s.actors.find(a=>a.id==='QB');s.ball=[f(0,los,mid),f(.38,los-3.5,mid),[spec.read,...pointAt(qb.frames,spec.read)],[spec.catch,...end],[T,...end]];
 s.possession=[held('QB',.38,spec.read),held('X',spec.catch,T)];
 s.plans=[planFor(s,'X','route',routeNames[kind],spec.catch,{labelDx:kind==='out'?22:0,labelDy:kind==='curl'?13:-8})];
 s.phases=[phase(0,routeNames[kind],'水色の破線はXの予定ルート。'),phase(.38,'ルートを走る','QBとWRがタイミングを合わせる。'),phase(spec.read,'パス','レシーバーの到達位置を狙って投げる。'),phase(spec.catch,'捕球',Math.round(end[0]-los)+'ヤード地点で捕球する例。')];
 return s;
}
const QB_READ=2,QB_CATCH=2.8,QB_END=3.3;
const qbCases={
 two:{title:'2ディープ・ゾーンの例',shell:2,open:'X',covered:'Z',interceptor:'S2',result:{
 X:['complete','ゾーンの中間、CBと深いSの間で捕球。必要な距離を越えた。'],
 F:['complete','短いクロスに通ったが、守備がすぐに止める例。'],
 Z:['interception','外側の深いエリアを守るSがコースを読んで捕球。'],
 TE:['incomplete','中央のLBがパスコースに残っている例。'],
 RB:['complete','チェックダウンは通るが、更新ラインに届かない。']}},
 one:{title:'1ディープ・マンの例',shell:1,open:'Z',covered:'X',interceptor:'C1',result:{
 X:['interception','担当CBが内側の切り返しを読んで先に入り込んだ。'],
 F:['complete','浅いクロスが通るが、必要な距離に届かない。'],
 Z:['complete','外側のWRがCBを振り切り、中央のSが届かない。'],
 TE:['incomplete','中央のSと担当LBが近く、捕球できなかった例。'],
 RB:['complete','短い安全策だが、この例は更新できない。']}}
};
const qbRoutes=[
 ['X','ディグ（内へ）',[[0,-.7,5],[1.4,12,5],[2.8,12,16]]],
 ['F','シャロークロス',[[0,-2,40],[.8,3,40],[2.8,5,29]]],
 ['TE','シーム',[[0,-.7,mid+6],[2.8,15,mid+6]]],
 ['Z','ゴー',[[0,-2,48],[2.8,20,48]]],
 ['RB','チェックダウン',[[0,-7,mid+1],[.9,-3,mid+5],[2.8,3,mid+11]]]
];
function qbDrill(kind='two',choice=null,los=38){
 const c=qbCases[kind];if(!c||choice&&!c.result[choice])throw Error('invalid QB choice');
 const s=pass(los);s.orientation='vertical';s.target=los+8;s.view={min:los-9,max:los+25,height:330};s.duration=QB_END;
 const M=mid, set=(id,p)=>setFrames(s,id,p);
 for(const [id,label,points] of qbRoutes)set(id,[...points,[QB_END,...points.at(-1).slice(1)]]).label=id;
 set('QB',[[0,-3.5,M],[.38,-3.5,M],[.85,-5,M],[QB_END,-5,M]]);
 for(const a of s.actors.filter(a=>a.team==='O'&&!qbRoutes.some(q=>q[0]===a.id)&&a.id!=='QB')){const y=a.frames[0][2];set(a.id,[[0,-.7,y],[.7,-1.8,y],[QB_END,-2,y]])}
 for(const a of s.actors.filter(a=>a.team==='D'&&a.label==='DL')){const y=a.frames[0][2];set(a.id,[[0,1.1,y],[.7,-.2,y],[QB_END,-1,y]])}
 const two=kind==='two';
 const defenders=two?{
 C1:[[0,5,5],[1.1,5,7],[2.8,7,9]], C2:[[0,5,48],[1.1,6,47],[2.8,8,45]],
 L1:[[0,4.5,M-7],[1.2,7,18],[2.8,7,20]],L2:[[0,4.5,M],[1.2,9,M],[2.8,13.7,M+5.4]],L3:[[0,4.5,M+7],[1.2,7,37],[2.8,6,31]],
 S1:[[0,12,16],[1.2,19,15],[2.8,22,13]],S2:[[0,12,39],[1.3,18,42],[2.8,19.1,47.5]]
 }:{
 C1:[[0,5,5],[1.4,12.8,6],[2.8,11.2,15.7]], C2:[[0,5,48],[1.3,9,49],[2.8,15.3,49]],
 L1:[[0,4.5,M-7],[1.1,5,21],[2.8,6,27]],L2:[[0,4.5,M],[1.1,8,32],[2.8,14.1,M+5.5]],L3:[[0,4.5,M+7],[1.1,6,38],[2.8,5.8,30]],
 S1:[[0,13,M],[1.3,17,M],[2.8,19,M]],S2:[[0,3,M+12],[1.3,5,38],[2.8,4,38]]
 };
 for(const [id,points] of Object.entries(defenders))set(id,[...points,[QB_END,...points.at(-1).slice(1)]]);
 s.plans=qbRoutes.map(([id,label])=>planFor(s,id,'route',id,QB_CATCH,{labelDx:id==='Z'?-9:id==='RB'?9:0,labelDy:-7}));
 s.zones=two?[{x1:los+14,x2:los+25,y1:0,y2:M,label:'深い左',from:.5},{x1:los+14,x2:los+25,y1:M,y2:W,label:'深い右',from:.5},{x1:los+4,x2:los+10,y1:0,y2:14,label:'浅い外',from:.5},{x1:los+4,x2:los+10,y1:39,y2:W,label:'浅い外',from:.5}]:[{x1:los+15,x2:los+25,y1:15,y2:38,label:'深い中央',from:.5}];
 s.phases=[phase(0,'3rd & 8','スナップ前にセーフティを確認。'),phase(.38,'QBが読む','レシーバーと守備が動く。'),phase(QB_READ,'判断の瞬間','誰に投げる？ 必要な距離は8ヤード。')];
 s.ball=[f(0,los,M),f(.38,los-3.5,M),f(.85,los-5,M),f(QB_READ,los-5,M)];
 if(!choice){
  s.duration=QB_READ;
  for(const a of s.actors){const end=pointAt(a.frames,QB_READ);a.frames=[...a.frames.filter(q=>q[0]<QB_READ),[QB_READ,...end]]}
  s.possession=[held('QB',.38,QB_READ)];return s;
 }
 const [type,explanation]=c.result[choice];let target=s.actors.find(a=>a.id===choice);const catchPos=pointAt(target.frames,QB_CATCH);
 if(type==='interception')target=s.actors.find(a=>a.id===c.interceptor);
 const end=type==='incomplete'?catchPos:pointAt(target.frames,QB_CATCH);
 s.ball.push([QB_CATCH,...end],[QB_END,...end]);
 s.possession=[held('QB',.38,QB_READ),...(type==='incomplete'?[]:[held(target.id,QB_CATCH,QB_END)])];
 const gain=type==='complete'?Math.round(end[0]-los):0;
 s.result={type,gain,firstDown:type==='complete'&&gain>=8,explanation};
 s.phases.push(phase(QB_READ+.01,'パスを投げる',choice+' を狙う。'),phase(QB_CATCH,type==='interception'?'インターセプト':type==='incomplete'?'不成功':gain>=8?'ファーストダウン':'捕球・更新ならず',explanation));
 return s;
}
global.FootballPlays={fieldIntro,run,pass,downRun,decision,score,tactic,outcome,coverage,alignment,offense,defense,teachingRun,routeDemo,routeNames,coverageTeaching,qbDrill,qbCases,qbRoutes,QB_READ};
})(typeof window!=='undefined'?window:globalThis);
