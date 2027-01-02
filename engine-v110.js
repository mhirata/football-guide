/* Reusable football play animation. Coordinates: x=yard line from left goal,
   y=width in yards (0..53.33). Time in seconds. All movement is illustrative. */
(function(global){
'use strict';
const NS='http://www.w3.org/2000/svg';
const W=360, FIELD_WIDTH=53.333;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const fmt=n=>Number(n.toFixed(2));
function sample(frames,t){
 if(!frames.length)return null;
 if(t<=frames[0][0])return {x:frames[0][1],y:frames[0][2]};
 if(t>=frames.at(-1)[0])return {x:frames.at(-1)[1],y:frames.at(-1)[2]};
 for(let i=1;i<frames.length;i++){const a=frames[i-1],b=frames[i];if(t===b[0])return {x:b[1],y:b[2]};if(t<b[0]){const q=(t-a[0])/(b[0]-a[0]);return {x:a[1]+(b[1]-a[1])*q,y:a[2]+(b[2]-a[2])*q}}}
}
// A trail belongs to the current phase, not the entire scene. Sampling
// at the reset boundary prevents a line back to an earlier keyframe.
function trailPoints(scene,frames,t){
 const from=(scene.trailResets||[]).filter(time=>time<=t).at(-1)??0;
 if(t<=from||!frames.length)return [];
 const points=[sample(frames,from),...frames.filter(f=>f[0]>from&&f[0]<t).map(f=>({x:f[1],y:f[2]})),sample(frames,t)];
 const unique=points.filter((p,i)=>i===0||p.x!==points[i-1].x||p.y!==points[i-1].y);
 return unique.length>1?unique:[];
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function validate(scene){
 if(!scene||!(scene.duration>0)||!scene.view||!(scene.view.max>scene.view.min))throw Error('Invalid scene');
 const ids=new Set();for(const a of scene.actors||[]){if(ids.has(a.id)||!a.frames.length)throw Error('Invalid actor '+a.id);ids.add(a.id);validateFrames(a.frames,scene.duration)}
 if(scene.ball?.length)validateFrames(scene.ball,scene.duration);
 let previousReset=0;
 for(const reset of scene.trailResets||[]){
  if(!Number.isFinite(reset)||reset<=previousReset||reset>=scene.duration)throw Error('Invalid trail reset '+reset);
  previousReset=reset;
 }
 let lastEnd=0;
 for(const p of scene.possession||[]){
  if(!ids.has(p.id)||!Number.isFinite(p.from)||!Number.isFinite(p.to)||p.from<lastEnd||p.to<=p.from||p.to>scene.duration)throw Error('Invalid possession '+JSON.stringify(p));
  lastEnd=p.to;
 }
 for(const plan of scene.plans||[]){if(!['block','route'].includes(plan.kind)||!ids.has(plan.actor)||!Array.isArray(plan.points)||plan.points.length<2||plan.points.some(p=>p.length!==2||!p.every(Number.isFinite)||p[0]<-10||p[0]>110||p[1]<0||p[1]>FIELD_WIDTH))throw Error('Invalid plan '+JSON.stringify(plan))}
 for(const z of scene.zones||[]){if(![z.x1,z.x2,z.y1,z.y2].every(Number.isFinite)||z.x1>=z.x2||z.y1>=z.y2||z.x1<-10||z.x2>110||z.y1<0||z.y2>FIELD_WIDTH)throw Error('Invalid zone')}
 return true;
}
function validateFrames(f,d){let prev=-1;for(const a of f){if(a.length!==3||!a.every(Number.isFinite)||a[0]<0||a[0]<=prev||a[0]>d||a[1]<-10||a[1]>110||a[2]<0||a[2]>FIELD_WIDTH)throw Error('Invalid keyframe '+JSON.stringify(a));prev=a[0]}}
// Device-local display preferences. Playback time and enlarged mode are intentionally transient.
const PREF_KEY='football-guide-player-preferences';
const DEFAULT_PREFS={speed:1,trails:false,focus:'',orientation:'auto',plans:true};
function normalizePreferences(value){
 return {speed:[.5,1,1.5].includes(value?.speed)?value.speed:1,trails:value?.trails===true,focus:typeof value?.focus==='string'?value.focus:'',orientation:['horizontal','vertical'].includes(value?.orientation)?value.orientation:'auto',plans:value?.plans!==false};
}
function readPreferences(storage){try{return normalizePreferences(JSON.parse(storage?.getItem(PREF_KEY)||'null'))}catch(_){return {...DEFAULT_PREFS}}}
function writePreferences(storage,value){const normalized=normalizePreferences(value);try{storage?.setItem(PREF_KEY,JSON.stringify(normalized))}catch(_){}return normalized}
let preferenceStorage=null;try{preferenceStorage=global.localStorage}catch(_){}
let preferences=readPreferences(preferenceStorage);
function savePreference(patch){preferences=writePreferences(preferenceStorage,{...preferences,...patch})}
// Possession is part of the play data, never inferred from nearby players.
// A held ball follows its carrier at a fixed forward offset. An airborne or
// loose ball continues to use its original timeline coordinates.
function carrierAt(scene,t){
 const interval=(scene.possession||[]).find(p=>t>=p.from&&(t<p.to||(t===scene.duration&&p.to===scene.duration)));
 return interval?.id||null;
}
function project(view,orientation,x,y){
 const h=orientation==='vertical'?Math.max(320,Math.min(690,Math.round((view.max-view.min)*9+100))):(view.height||228), margin=12,top=17;
 return orientation==='vertical'?[margin+y/FIELD_WIDTH*(W-2*margin),h-top-(x-view.min)/(view.max-view.min)*(h-2*top)]:[margin+(x-view.min)/(view.max-view.min)*(W-2*margin),top+y/FIELD_WIDTH*(h-2*top)];
}
function ballDisplayPosition(point,carrier,{radius=6.5,orientation='horizontal'}={}){
 if(!carrier)return point;
 const direction=carrier.team==='D'?-1:1;
 const offset=direction*(carrier.r+radius-1);
 return orientation==='vertical'?{x:carrier.x,y:carrier.y-offset}:{x:carrier.x+offset,y:carrier.y};
}
class Player{
 constructor(host,scene,options={}){
  validate(scene);this.host=host;this.scene=scene;this.options=options;this.t=0;this.speed=preferences.speed;this.playing=false;this.raf=null;this.last=0;this.focus=preferences.focus==='ball'||(scene.actors||[]).some(a=>a.id===preferences.focus)?preferences.focus:'';this.trails=preferences.trails;this.orientation=preferences.orientation;this.plans=preferences.plans;this.id='fg'+(++Player.counter);
  this.build();this.render(); 
 }
 build(){
  const scene=this.scene,actors=scene.actors||[];this.host.innerHTML='<div class="anim"><div class="anim-top"><span class="phase" aria-live="polite"></span><span class="anim-time">0.0秒</span></div><div class="view-tools"><label>視点 <select class="orientation" aria-label="視点"><option value="auto">おすすめ</option><option value="horizontal">横・サイドライン</option><option value="vertical">縦・QB側</option></select></label><label class="plans-label"><input class="plans" type="checkbox"> 作戦図</label></div><div class="pitch-box"><svg class="pitch" role="img" aria-label="アメリカンフットボールの動く模式図"></svg></div><div class="legend"><span><i class="dot offense"></i>青チーム</span><span><i class="dot defense"></i>赤チーム</span><span><i class="dot ball-dot"></i>ボール</span><span class="plan-legend"></span></div><div class="timeline"><input type="range" min="0" max="'+scene.duration+'" step="0.02" value="0" aria-label="再生位置"><span class="time-total">'+scene.duration.toFixed(1)+' s</span></div><div class="transport"><button type="button" class="icon-btn restart" aria-label="最初から">↺</button><button type="button" class="icon-btn prev-frame" aria-label="0.25秒戻る">◀</button><button type="button" class="play-toggle">▶ 再生</button><button type="button" class="icon-btn next-frame" aria-label="0.25秒進む">▶</button><button type="button" class="icon-btn expand" aria-label="拡大表示">⛶</button></div><div class="anim-settings"><label>速度 <select class="speed"><option value="0.5">0.5倍</option><option value="1" selected>1倍</option><option value="1.5">1.5倍</option></select></label><label class="trail-label"><input class="trails" type="checkbox"> 軌跡</label><label class="focus-label">注目 <select class="focus"><option value="">全員</option><option value="ball">ボール</option>'+actors.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.label+(actors.filter(b=>b.team===a.team&&b.label===a.label).length>1?' '+a.id:''))+'（'+(a.team==='O'?'青':'赤')+'）</option>').join('')+'</select></label></div><p class="phase-detail" aria-live="polite"></p></div>';
  const q=s=>this.host.querySelector(s);this.svg=q('.pitch');this.slider=q('input[type=range]');this.toggle=q('.play-toggle');this.phase=q('.phase');this.detail=q('.phase-detail');this.timeLabel=q('.anim-time');
  q('.restart').onclick=()=>{this.pause();this.seek(0)};
  q('.prev-frame').onclick=()=>{this.pause();this.seek(this.t-.25)};
  q('.next-frame').onclick=()=>{this.pause();this.seek(this.t+.25)};
  this.toggle.onclick=()=>this.playing?this.pause():this.play();
  this.slider.oninput=()=>{this.pause();this.seek(Number(this.slider.value))};
  q('.speed').value=String(this.speed);q('.trails').checked=this.trails;q('.focus').value=this.focus;
  q('.speed').onchange=e=>{this.speed=Number(e.target.value);savePreference({speed:this.speed})};
  q('.trails').onchange=e=>{this.trails=e.target.checked;savePreference({trails:this.trails});this.render()};
  q('.focus').onchange=e=>{this.focus=e.target.value;savePreference({focus:this.focus});this.render()};
  q('.expand').onclick=()=>{const b=q('.anim');const expanded=b.classList.toggle('enlarged');document.body.classList.toggle('anim-expanded',expanded);q('.expand').textContent=expanded?'✕':'⛶';q('.expand').setAttribute('aria-label',expanded?'拡大表示を閉じる':'拡大表示')};
  q('.orientation').value=this.orientation;q('.orientation').onchange=e=>{this.orientation=e.target.value;savePreference({orientation:this.orientation});this.drawBase();this.render()};
  q('.plans').checked=this.plans;q('.plans-label').hidden=!(scene.plans?.length||scene.zones?.length);q('.plans').onchange=e=>{this.plans=e.target.checked;savePreference({plans:this.plans});this.render()};
  this.svg.onclick=e=>{const id=e.target.closest('[data-actor]')?.dataset.actor;if(id)this.options.onActorPick?.(id)};
  this.drawBase();
 }
 get direction(){return this.orientation==='auto'?(this.options.orientation||this.scene.orientation||'horizontal'):this.orientation}
 coords(x,y){return project(this.scene.view,this.direction,x,y)}
 drawBase(){
  const s=this.scene,v=this.direction==='vertical';this.h=v?Math.max(320,Math.min(690,Math.round((s.view.max-s.view.min)*9+100))):(s.view.height||228);this.margin=12;this.top=17;
  this.host.querySelector('.anim').classList.toggle('vertical',v);
  const xy=(x,y)=>this.coords(x,y),pt=(x,y)=>xy(x,y).map(fmt).join(' ');
  const rect=(x1,y1,x2,y2,fill)=>{const a=xy(x1,y1),b=xy(x2,y2);return '<rect x="'+fmt(Math.min(a[0],b[0]))+'" y="'+fmt(Math.min(a[1],b[1]))+'" width="'+fmt(Math.abs(a[0]-b[0]))+'" height="'+fmt(Math.abs(a[1]-b[1]))+'" fill="'+fill+'"/>'};
  const line=(x1,y1,x2,y2,color,width=1,opacity=1)=>'<path d="M'+pt(x1,y1)+' L'+pt(x2,y2)+'" stroke="'+color+'" stroke-width="'+width+'" opacity="'+opacity+'" fill="none"/>';
  const text=(x,y,value,cls)=>'<text x="'+fmt(x)+'" y="'+fmt(y)+'" class="'+cls+'">'+esc(value)+'</text>';
  const bounds='<rect x="12" y="17" width="336" height="'+(this.h-34)+'" rx="4"';
  let bg='<defs><clipPath id="'+this.id+'clip">'+bounds+'/></clipPath><marker id="'+this.id+'arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="#f5e6aa"/></marker><marker id="'+this.id+'block" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M5 0 V7" stroke="#ffc66c" stroke-width="2"/></marker><marker id="'+this.id+'route" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="#a8efff"/></marker></defs><rect width="'+W+'" height="'+this.h+'" rx="6" fill="#16382b"/><g clip-path="url(#'+this.id+'clip)">';
  for(let i=-10;i<110;i+=10){const lo=Math.max(i,s.view.min),hi=Math.min(i+10,s.view.max);if(hi<=lo)continue;bg+=rect(lo,0,hi,FIELD_WIDTH,i<0?'#244f79':i>=100?'#943f3c':(i/10)%2?'#386d4a':'#316545')}
  for(let i=Math.ceil(s.view.min/5)*5;i<=s.view.max;i+=5){if(i<0||i>100)continue;const bold=i%10===0;bg+=line(i,0,i,FIELD_WIDTH,'#e5f0dc',i===0||i===100?2:1,bold?.7:.28);
   if(bold&&i>0&&i<100){const a=Math.min(i,100-i),p=xy(i,0),q=xy(i,FIELD_WIDTH);bg+=v?text(p[0]+15,p[1]-3,a,'yard-text')+text(q[0]-15,q[1]-3,a,'yard-text'):text(p[0],p[1]+12,a,'yard-text')+text(q[0],q[1]-5,a,'yard-text')}
   if(i>0&&i<100)for(const yy of [17,36])bg+=line(i,yy-.5,i,yy+.5,'#e5f0dc',1,.6);
  }
  for(const [z,label] of [[-5,'自陣'],[105,'敵陣']])if(z>s.view.min&&z<s.view.max){const [x,y]=xy(z,FIELD_WIDTH/2);bg+='<text class="zone-text" x="'+fmt(x)+'" y="'+fmt(y)+'"'+(v?'':' transform="rotate(-90 '+fmt(x)+' '+fmt(y)+')"')+'>'+label+' END ZONE</text>'}
  if(Number.isFinite(s.target)&&s.target>=s.view.min&&s.target<=s.view.max)bg+=line(s.target,0,s.target,FIELD_WIDTH,'#ffda56',2.5);
  if(Number.isFinite(s.los)&&s.los>=s.view.min&&s.los<=s.view.max)bg+=line(s.los,0,s.los,FIELD_WIDTH,'#8cddff',2);
  bg+='</g>'+bounds+' fill="none" stroke="#b3cdb2" stroke-width="1"/><text x="13" y="12" fill="#e5f0dc" font-size="9">'+esc(v?(s.directionLabel||'青チーム 攻撃方向 →').replaceAll('→','↑').replaceAll('←','↓'):(s.directionLabel||'青チーム 攻撃方向 →'))+'</text><g class="zone-layer" clip-path="url(#'+this.id+'clip)"></g><g class="plan-layer" clip-path="url(#'+this.id+'clip)"></g><g class="trail-layer" clip-path="url(#'+this.id+'clip)"></g><g class="actor-layer"></g><g class="annotation-layer"></g>';
  this.svg.setAttribute('viewBox','0 0 '+W+' '+this.h);this.svg.innerHTML=bg;
 }
 render(){
  const s=this.scene,t=this.t,xy=(x,y)=>this.coords(x,y),actors=s.actors||[],trail=this.svg.querySelector('.trail-layer'),layer=this.svg.querySelector('.actor-layer'),ann=this.svg.querySelector('.annotation-layer');
  let paths='',dots='',plans='',zones='';const displayedPlayers=[];
  const v=this.direction==='vertical';
  if(this.plans){
   for(const zone of s.zones||[]){if(t<(zone.from??0)||t>(zone.to??s.duration))continue;const a=xy(zone.x1,zone.y1),b=xy(zone.x2,zone.y2);const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]);zones+='<rect x="'+fmt(x)+'" y="'+fmt(y)+'" width="'+fmt(Math.abs(a[0]-b[0]))+'" height="'+fmt(Math.abs(a[1]-b[1]))+'" rx="5" fill="#f49d96" fill-opacity=".17" stroke="#ffb5aa" stroke-dasharray="5 4"/><text x="'+fmt((a[0]+b[0])/2)+'" y="'+fmt((a[1]+b[1])/2)+'" class="plan-label">'+esc(zone.label)+'</text>'}
   for(const plan of s.plans||[]){if(t<(plan.from??0)||t>(plan.to??s.duration))continue;const pts=plan.points.map(([x,y])=>xy(x,y));const end=pts.at(-1),isBlock=plan.kind==='block';const color=plan.color||(isBlock?'#ffc66c':'#a8efff');plans+='<polyline points="'+pts.map(p=>p.map(fmt).join(',')).join(' ')+'" stroke="'+color+'" stroke-width="'+(isBlock?2.8:2.4)+'" stroke-dasharray="'+(isBlock?'':'7 4')+'" fill="none" stroke-linejoin="round" opacity=".92" marker-end="url(#'+this.id+(isBlock?'block':'route')+')"/>';
    if(plan.label)plans+='<text x="'+fmt(end[0]+(plan.labelDx??0))+'" y="'+fmt(end[1]+(plan.labelDy??-7))+'" class="plan-label" fill="'+color+'">'+esc(plan.label)+'</text>';
   }
  }
  this.svg.querySelector('.zone-layer').innerHTML=zones;this.svg.querySelector('.plan-layer').innerHTML=plans;
  this.host.querySelector('.plan-legend').textContent=this.plans?(s.plans?.some(p=>p.kind==='block')?'橙線・T＝ブロック予定':s.plans?.length?'水色破線＝予定ルート':'')+(s.zones?.length?'　赤破線枠＝担当エリアの目安':''):'';

  for(const a of actors){const p=sample(a.frames,t);if(!p)continue;const [cx,cy]=xy(p.x,p.y),hilite=this.focus===a.id,dim=this.focus&&this.focus!==a.id&&this.focus!=='ball';
   if(this.trails||hilite){const points=trailPoints(s,a.frames,t).map(p=>xy(p.x,p.y));if(points.length>1)paths+='<polyline points="'+points.map(p=>p.map(fmt).join(',')).join(' ')+'" stroke="'+(hilite?'#ffe17b':a.team==='O'?'#93d5ff':'#ffaaaa')+'" stroke-width="'+(hilite?2.4:1.5)+'" opacity=".75" fill="none" stroke-dasharray="3 3"/>'}
   if(p.x<s.view.min||p.x>s.view.max)continue;const r=a.r||8.1;displayedPlayers.push({id:a.id,x:cx,y:cy,r,team:a.team});
   dots+='<g data-actor="'+esc(a.id)+'" opacity="'+(dim?.32:1)+'"><title>'+esc(a.id+' '+a.label)+'</title><circle cx="'+fmt(cx)+'" cy="'+fmt(cy)+'" r="'+r+'" fill="'+(a.team==='O'?'#a9d9ff':'#f29a95')+'" stroke="'+(hilite?'#ffe17b':'#f5f8ee')+'" stroke-width="'+(hilite?3:1)+'"/><text x="'+fmt(cx)+'" y="'+fmt(cy+2.6)+'" class="player-text" fill="'+(a.team==='O'?'#16334d':'#602e30')+'">'+esc(a.label)+'</text></g>';
  }
  if(s.ball?.length){const p=sample(s.ball,t),[cx,cy]=xy(p.x,p.y);if(this.trails||this.focus==='ball'){const pts=trailPoints(s,s.ball,t).map(p=>xy(p.x,p.y));if(pts.length>1)paths+='<polyline points="'+pts.map(p=>p.map(fmt).join(',')).join(' ')+'" stroke="#ffe17b" stroke-width="2.5" fill="none" stroke-dasharray="3 3"/>'}
   if(p.x>=s.view.min&&p.x<=s.view.max){const displayed=ballDisplayPosition({x:cx,y:cy},displayedPlayers.find(a=>a.id===carrierAt(s,t)),{radius:this.focus==='ball'?8:6.5,orientation:this.direction});dots+='<g transform="translate('+fmt(displayed.x)+' '+fmt(displayed.y)+') rotate('+(v?-90:-23)+')"><ellipse rx="'+(this.focus==='ball'?7:5.5)+'" ry="'+(this.focus==='ball'?4.5:3.5)+'" fill="#b37642" stroke="#fff1cc" stroke-width="1.3"/><path d="M-3 0H3 M-1.5 -1.6V1.6 M1.5 -1.6V1.6" stroke="#fff1cc" stroke-width=".7"/></g>';}
  }
  let annotations='';
  for(const a of (s.annotations||[])){if(t<(a.from??0)||t>(a.to??s.duration))continue;
   if(a.type==='arrow'){const p=xy(a.x1,a.y1),q=xy(a.x2,a.y2);annotations+='<path d="M'+p.map(fmt).join(' ')+' L'+q.map(fmt).join(' ')+'" stroke="#f5e6aa" stroke-width="2.4" fill="none" marker-end="url(#'+this.id+'arrow)"/>'}
   if(a.type==='label'){const p=xy(a.x,a.y);annotations+='<text class="field-label" x="'+fmt(p[0])+'" y="'+fmt(p[1])+'">'+esc(a.text)+'</text>'}
   if(a.type==='post'){const p=xy(a.x,a.y);annotations+='<g transform="translate('+fmt(p[0])+' '+fmt(p[1])+') rotate('+(v?-90:0)+')"><path d="M-7 -12 h14 M7 -12 v24 M-7 12 h14" stroke="#fce07e" stroke-width="2.5" fill="none"/></g>'}
  }
  trail.innerHTML=paths;layer.innerHTML=dots;ann.innerHTML=annotations;
  const phase=(s.phases||[]).filter(p=>p.t<=t+.0001).at(-1);const label=phase?.label||s.label||'プレー';if(this.phase.textContent!==label)this.phase.textContent=label;const detail=phase?.detail||'';if(this.detail.textContent!==detail)this.detail.textContent=detail;
  this.slider.value=t;this.timeLabel.textContent=t.toFixed(1)+'秒';this.toggle.textContent=this.playing?'❚❚ 一時停止':t>=s.duration?'↻ もう一度':'▶ 再生';
  this.options.onTime?.(t, s);
 }
 seek(time){this.t=clamp(time,0,this.scene.duration);this.render()}
 play(){if(this.playing)return;if(this.t>=this.scene.duration)this.t=0;this.playing=true;this.last=0;this.render();
  const tick=now=>{if(!this.playing)return;if(this.last)this.t=clamp(this.t+(now-this.last)/1000*this.speed,0,this.scene.duration);this.last=now;if(this.t>=this.scene.duration){this.playing=false;this.raf=null;this.render();this.options.onEnd?.();return}this.render();this.raf=requestAnimationFrame(tick)};this.raf=requestAnimationFrame(tick)}
 pause(){this.playing=false;if(this.raf)cancelAnimationFrame(this.raf);this.raf=null;this.render()}
 destroy(){this.playing=false;if(this.raf)cancelAnimationFrame(this.raf);this.raf=null;document.body.classList.remove('anim-expanded');this.host.innerHTML=''}
}
Player.counter=0;
global.FootballEngine={Player,sample,validate,FIELD_WIDTH,trailPoints,carrierAt,ballDisplayPosition,project,readPreferences,writePreferences};
})(typeof window!=='undefined'?window:globalThis);
