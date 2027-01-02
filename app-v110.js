'use strict';
const $=id=>document.getElementById(id);
const screens=Array.from(document.querySelectorAll('.screen'));
function route(){
 const id=location.hash.slice(1)||'home';
 const target=screens.some(x=>x.id===id)?id:'home';
 for(const screen of screens)screen.hidden=screen.id!==target;
 $('navhome').classList.toggle('active',target!=='offline');
 $('navoffline').classList.toggle('active',target==='offline');
 window.scrollTo(0,0);
 if(target==='offline')refreshStatus();
 if(target==='play')initLesson();else if(player)player.pause();
 if(target==='roles')initRoles();else if(rolePlayer)rolePlayer.pause();
 if(extraPlayer){extraPlayer.destroy();extraPlayer=null}
 for(const key of Object.keys(extraPages))if(key!==target)$(key).replaceChildren();
 if(extraPages[target])renderExtra(target);
}
let deferredInstall=null;

const APP_VERSION='v1.1.0';
const EXPECTED_WORKER='football-guide-v1.1.0';
let installError='',installLog='初期化中',registering=false,registration=null,initTimer=null;
function detail(text){installLog=text;$('detail').textContent='アプリ '+APP_VERSION+'\n'+text;}
function setConnection(){const online=navigator.onLine;$('network').textContent=online?'オンライン':'オフライン';$('connection').textContent=online?'オンライン':'オフライン'}
function setFailure(message){installError=message;detail(message);$('swstatus').textContent='登録・保存失敗';$('cached').textContent='未完了';$('ready').textContent=message;$('ready').classList.add('error');$('cachetest').disabled=true;$('diagnostic').open=true}
function workerStatus(worker){
 return new Promise((resolve,reject)=>{if(!worker){reject(new Error('Service Worker 未制御'));return}const c=new MessageChannel();const t=setTimeout(()=>{c.port1.close();reject(new Error('応答なし'))},4000);c.port1.onmessage=e=>{clearTimeout(t);c.port1.close();resolve(e.data)};worker.postMessage({type:'STATUS'},[c.port2])});
}
async function refreshStatus(){
 setConnection();$('displaymode').textContent=(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)?'ホーム画面アプリ':'ブラウザ';
 if(!('serviceWorker' in navigator)){setFailure('この環境ではService Workerが利用できません。');return}
 const controlling=navigator.serviceWorker.controller;
 if(!controlling){if(!installError){$('swstatus').textContent=registration?.installing?'保存処理中':'登録確認中';$('cached').textContent='確認待ち';$('ready').textContent='端末に教材を保存しています。';$('cachetest').disabled=true}return}
 try{
  const s=await workerStatus(controlling);
  if(s.version!==EXPECTED_WORKER){$('swstatus').textContent='更新中';$('ready').textContent='新しい教材を取得中です。新しいバージョンが保存されたら再読み込みしてください。';$('cachetest').disabled=true;return}
  clearTimeout(initTimer);installError='';$('swstatus').textContent='登録・制御中';
  $('cached').textContent=s.count+' / '+s.total+' ファイル';$('progress').max=s.total;$('progress').value=s.count;$('navstatus').style.color=s.ready?'#a9dea3':'#d8b86f';
  $('ready').textContent=s.ready?'検証版の保存完了。オフライン起動の準備ができました。':'保存が不完全です。オンラインで再試行してください。';$('ready').classList.toggle('error',!s.ready);$('cachetest').disabled=!s.ready;detail(s.version+' / '+s.count+' of '+s.total+' cached');
  if(new URL(location.href).searchParams.has('cache-test'))$('testresult').textContent=s.ready?'キャッシュ起動確認済み':'未完了';
 }catch(e){if(!installError)setFailure('Service Workerと通信できません：'+e.message)}
}
async function preflight(){
 const list=['./','sw.js','app-v110.js','style-v110.css','engine-v110.js','plays-v110.js','content.json','manifest.webmanifest','icon-192.png','icon-512.png'];
 const results=await Promise.all(list.map(async f=>{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),6000);
  try{const r=await fetch(f,{cache:'no-store',credentials:'same-origin',signal:c.signal});return f+' : '+r.status+' '+(r.headers.get('content-type')||'')+(r.redirected?' (転送あり)':'')+(new URL(r.url||location.href).origin!==location.origin?' (別サイト)':'')}
  catch(e){return f+' : '+e.message}finally{clearTimeout(timer)}
 }));
 detail((installError||installLog)+'\n接続テスト：\n'+results.join('\n'));$('diagnostic').open=true;
}
function watch(worker){
 if(!worker)return;
 const handler=()=>{
  detail('Service Worker: '+worker.state);
  if(worker.state==='redundant'&&!navigator.serviceWorker.controller){
   clearTimeout(initTimer);if(!installError)setFailure('Service Workerの保存処理が中断されました。再試行してください。');preflight();
  }else if(worker.state==='activated')refreshStatus();
 };
 worker.addEventListener('statechange',handler);handler();
}
async function initWorker(force=false){
 if(registering)return;
 if(!('serviceWorker'in navigator)){refreshStatus();return}
 registering=true;installError='';clearTimeout(initTimer);detail('Service Worker 登録開始');
 $('swstatus').textContent='登録確認中';$('ready').classList.remove('error');$('cachetest').disabled=true;
 initTimer=setTimeout(()=>{if(!navigator.serviceWorker.controller){setFailure('30秒以内に保存が完了しませんでした。診断情報を確認してください。');preflight()}},30000);
 try{
  registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
  registration.addEventListener('updatefound',()=>watch(registration.installing));watch(registration.installing||registration.waiting);
  if(force&&registration.active&&navigator.onLine)await registration.update();
  await refreshStatus();
 }catch(e){clearTimeout(initTimer);if(!navigator.serviceWorker.controller){setFailure('Service Workerの登録に失敗しました：'+e.message);preflight()}else refreshStatus()}
 finally{registering=false}
}
$('check').onclick=async()=>{if(navigator.serviceWorker?.controller){await refreshStatus();if(installError&&navigator.onLine)initWorker(true)}else initWorker(true)};
$('cachetest').onclick=()=>{const url=new URL('./',location.href);url.searchParams.set('cache-test','1');url.searchParams.set('t',Date.now());url.hash='offline';location.href=url.href};
$('update').onclick=async()=>{
 if(!navigator.onLine){$('ready').textContent='最新版の確認には通信が必要です。';return}
 $('update').disabled=true;$('ready').textContent='最新版を確認しています…';
 try{
  const reg=await navigator.serviceWorker.getRegistration();
  if(!reg){await initWorker(true);return}
  const old=navigator.serviceWorker.controller;await reg.update();
  const pending=reg.installing||reg.waiting;
  if(pending&&pending.state!=='activated')await new Promise(resolve=>{
   const timeout=setTimeout(resolve,30000);
   pending.addEventListener('statechange',()=>{if(['activated','redundant'].includes(pending.state)){clearTimeout(timeout);resolve()}});
  });
  if(old!==navigator.serviceWorker.controller||pending?.state==='activated')location.reload();
  else {await refreshStatus();$('ready').textContent=installError||'最新版です。保存状態も確認してください。'}
 }catch(e){$('ready').textContent='最新版の確認に失敗：'+e.message}
 finally{$('update').disabled=false}
};
window.addEventListener('hashchange',route);window.addEventListener('online',refreshStatus);window.addEventListener('offline',refreshStatus);
if('serviceWorker'in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',async()=>{try{const status=await workerStatus(navigator.serviceWorker.controller);if(status.version!==EXPECTED_WORKER&&status.ready){location.reload();return}}catch(e){}refreshStatus()});
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='INSTALL_PROGRESS'&&e.data.version===EXPECTED_WORKER){if(e.data.error){setFailure(e.data.text);preflight()}else{detail(e.data.text);if(!navigator.serviceWorker.controller){$('swstatus').textContent='保存処理中';$('ready').textContent=e.data.text}}}});
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;$('install').hidden=false});
$('install').onclick=async()=>{if(deferredInstall){await deferredInstall.prompt();deferredInstall=null;$('install').hidden=true}};
/* lesson code follows */

// PAGE 01 — five guided, self-contained scenes.
const P=FootballPlays,E=FootballEngine;
const sceneTitles=['ゴール','1プレー','4回で10yd','パント','得点'];
let sceneIndex=0,player=null,rendered=false,downIndex=0,decisionChoice=null,seenDecisions=new Set(),scoreKind='td';
const lesson=$('scene');
function playerMount(scene,options={}){
 if(player)player.destroy();
 player=new E.Player($('player-host'),scene,options);
 if(options.autoplay)player.play();
 return player;
}
function setScene(index){
 if(player){player.destroy();player=null}sceneIndex=Math.max(0,Math.min(4,index));rendered=true;
 $('scene-count').textContent=(sceneIndex+1)+' / 5';
 $('scene-progress').innerHTML=sceneTitles.map((_,i)=>'<span class="'+(i<=sceneIndex?'done':'')+'"></span>').join('');
 $('scene-nav').innerHTML=sceneTitles.map((s,i)=>'<button type="button" data-scene="'+i+'" class="'+(i===sceneIndex?'active':'')+'"><strong>'+(i+1)+'</strong>'+s+'</button>').join('');
 $('scene-nav').querySelectorAll('button').forEach(b=>{b.onclick=()=>setScene(Number(b.dataset.scene))});
 $('scene-prev').disabled=sceneIndex===0;$('scene-next').textContent=sceneIndex===4?'第2講へ':'次のシーン';
 [renderIntro,renderFlow,renderDown,renderDecision,renderScore][sceneIndex]();
 window.scrollTo(0,0);
}
function initLesson(){if(!rendered)setScene(0)}
function notes(content){return '<details class="presenter"><summary>説明するときのヒント</summary><p>'+content+'</p></details>'}
function renderIntro(){
 lesson.innerHTML='<h2>相手陣地の一番奥へ</h2><p class="lead">ボールを相手のエンドゾーンまで運ぶ。まずはこれだけ。</p><div id="player-host"></div><div class="insight"><strong>フィールドは100ヤード。</strong> 両端に10ヤードずつのエンドゾーンがあります。少しずつ前進して得点を目指します。</div>'+notes('アメフトはボールを相手の陣地の一番奥まで運べばいい。1ヤードは約91cm。何回かに分けて少しずつ進んでいくんだよ。');
 playerMount(P.fieldIntro());
}
function renderFlow(){
 lesson.innerHTML='<h2>1プレーずつ作戦を立てる</h2><p class="lead">22人の準備から、ボールが止まるまで。今回はラン（持って走る）の例。パス（投げる）は第2講で比べます。</p><div class="phase-chips"><button data-jump="0">ハドル</button><button data-jump="1.2">セット</button><button data-jump="4">スナップ</button><button data-jump="7">終了</button></div><div id="player-host"></div><div class="insight">野球の1球のように、<strong>プレーとプレーの間にも駆け引きがある。</strong> ハドルを作らない攻撃もあります。</div>'+notes('作戦を共有し、セットして、スナップで一斉に動き始める。タックルなどでプレーが終わるとボール位置が決まり、次の作戦へ。テレビだと球を追うけど、現地では全員を見られるよ。');
 playerMount(P.run(20,4,{huddle:true}));
 lesson.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{player.pause();player.seek(Number(b.dataset.jump))});
}
const DOWN_STEPS=[
 {los:20,target:30,gain:4,before:'1st & 10',after:'2nd & 6',yard:24,summary:'4ヤードの前進は悪くない。次に6ヤード進めば更新できる。'},
 {los:24,target:30,gain:3,before:'2nd & 6',after:'3rd & 3',yard:27,summary:'あと3ヤード。次のプレーの選択肢が広がった。'},
 {los:27,target:30,gain:5,before:'3rd & 3',after:'1st & 10',yard:32,summary:'目標を突破！ 新しい目標は自陣42ヤード。再び4回のチャンス。'}
];
function renderDown(){
 lesson.innerHTML='<h2>4回で10ヤード</h2><p class="lead">4回以内に10ヤード進めば、また4回の攻撃チャンスがもらえます。</p><div class="scoreline"><div><small>ダウンと残り距離</small><strong id="down-board">1st &amp; 10</strong></div><div><small>ボール位置</small><strong id="yard-board">自陣20 yd</strong></div></div><div class="play-chips" id="down-chips"></div><div id="player-host"></div><p id="down-result" class="insight" aria-live="polite"></p><div class="controls"><button id="advance-down">次のプレー</button><button id="reset-down" class="secondary">最初から</button></div><p class="tiny-note">青線：現在の攻撃開始位置、黄線：そのプレーの更新目標。ゴール直前は目標が10ヤード未満になることもあります。</p>'+notes('4ヤードしか進んでいないけど、成功かな？ 1st &amp; 10なら次の選択肢が広がる。試合中はスコアボードやサイドラインのダウンマーカーを見て、何回目で何ヤード必要かを確認しよう。');
 function showStep(i,auto=false){
  downIndex=i;const d=DOWN_STEPS[i];
  $('down-chips').innerHTML=DOWN_STEPS.map((_,n)=>'<button class="'+(n===i?'active':'')+'" data-down="'+n+'">'+(n+1)+'回目 · +'+DOWN_STEPS[n].gain+' yd</button>').join('');
  $('down-chips').querySelectorAll('button').forEach(b=>b.onclick=()=>showStep(Number(b.dataset.down),true));
  let ended=null;
  playerMount(P.downRun(d.los,d.gain,d.target),{autoplay:auto,onTime:(t,scene)=>{
   const complete=t>=scene.duration-.001;if(complete===ended)return;ended=complete;
   $('down-board').textContent=complete?d.after:d.before;$('down-board').classList.toggle('new-down',complete&&i===2);
   $('yard-board').textContent='自陣'+(complete?d.yard:d.los)+' yd';
   $('down-result').textContent=complete?d.summary:'次のプレーを再生して、ボールがどこまで進むか見よう。';
   $('advance-down').disabled=complete&&i===2;$('advance-down').textContent=complete?'次のプレー':'このプレーを進める';
  }});
 }
 $('advance-down').onclick=()=>{if(player.t<player.scene.duration-.001){player.play()}else if(downIndex<2)showStep(downIndex+1,true)};
 $('reset-down').onclick=()=>showStep(0);
 showStep(0);
}
function renderDecision(){
 decisionChoice=null;seenDecisions=new Set();
 lesson.innerHTML='<h2>自分から攻撃権を手放す？</h2><p class="lead">自陣30ヤード。最後の攻撃で、あと7ヤード必要。</p><div class="scoreline"><div><small>現在の状況</small><strong>4th &amp; 7</strong></div><div><small>ボール位置</small><strong>自陣30 yd</strong></div></div><div id="player-host"></div><p class="prompt">あなたならどうする？</p><div class="choice-grid"><button id="choose-go" class="secondary">攻撃を続ける<small>7ヤード獲得を狙う</small></button><button id="choose-punt" class="secondary">パントする<small>ボールを遠くに蹴る</small></button></div><div id="decision-result" hidden><div class="comparison"><div class="mini-result"><span>攻撃して失敗した場合</span><strong>30 yd</strong><small>相手のTDまでの距離</small></div><div class="mini-result"><span>パントが成功した場合</span><strong>80 yd</strong><small>相手のTDまでの距離</small></div></div><div class="insight"><strong>陣地そのものに価値がある。</strong> どちらも攻守交代ですが、相手が前進しなければならない距離が大きく違います。</div><p id="decision-tip" class="tiny-note">もう一方も選んで比較しよう。</p></div>'+notes('4thダウンで7ヤードを獲得できれば攻撃を続けられる。でも今回は失敗・パント成功の例を比較して、リスクと陣地の価値に気づいてもらおう。パントの距離や結果は毎回違う。');
 const still={duration:1,view:{min:-10,max:110,height:190},los:30,target:37,ball:[[0,30,26.666],[1,30,26.666]],phases:[{t:0,label:'4th & 7',detail:'黄色線が更新目標。どちらの作戦を選びますか？'}]};
 playerMount(still);$('player-host').querySelector('.anim').classList.add('static');
 function choose(kind){
  decisionChoice=kind;$('choose-go').classList.toggle('selected',kind==='go');$('choose-punt').classList.toggle('selected',kind==='punt');
  let revealed=false;playerMount(P.decision(kind),{autoplay:true,onTime:(t,s)=>{
   if(t>=s.duration-.001&&!revealed){revealed=true;seenDecisions.add(kind);$('decision-result').hidden=false;$('decision-tip').textContent=seenDecisions.size===2?'2つの結果を比較できました。パントは陣地を取り戻すための作戦。':'もう一方も選んで比較しよう。'}
  }});
 }
 $('choose-go').onclick=()=>choose('go');$('choose-punt').onclick=()=>choose('punt');
}
const SCORE_INFO={td:'相手のゴールラインを越えてボールを持ち込む、またはエンドゾーンでパスを捕球。',fg:'キックがポストの間・クロスバーの上を通れば3点。',one:'TD後の追加点。キック成功で1点。',two:'TD後の追加点。プレーで相手のエンドゾーンに到達すれば2点。',safety:'相手が自陣エンドゾーン内でボールデッドになるなど、条件を満たすと守備側に2点。'};
function renderScore(){
 scoreKind='td';lesson.innerHTML='<h2>得点の方法は4つ</h2><p class="lead">ゴールまで届かなくても点が取れることが、作戦の幅を生みます。</p><div class="score-tiles"><button data-score="td"><span>タッチダウン</span><b>6点</b></button><button data-score="fg"><span>フィールドゴール</span><b>3点</b></button><button data-score="one"><span>トライフォーポイント</span><b>1・2点</b></button><button data-score="safety"><span>セーフティ</span><b>2点</b></button></div><div class="subscore" id="subscore" hidden><button id="one-point">1点キック</button><button id="two-point" class="secondary">2点プレー</button></div><div id="player-host"></div><div id="score-info" class="insight"></div><h2>攻撃権が移るとき</h2><div class="quick-ref"><div><strong>キックオフ</strong>試合開始や得点後の再開で蹴る。</div><div><strong>パント・4th失敗</strong>相手の攻撃へ。</div><div><strong>インターセプト</strong>守備がパスを奪う。</div><div><strong>ファンブル</strong>ボールを落とし、相手が確保すれば攻守交代。</div></div><div class="insight"><strong>点を取るだけでなく、有利な場所で戦う。</strong> 4thダウンでは距離・陣地・点差・残り時間を考えて選択します。</div><p class="scene-finish">第1講 完了！ 次はランとパス。</p>'+notes('得点の種類を紹介したら、4thダウンで攻撃・フィールドゴール・パントという選択があることに戻る。キックオフはここで軽く補足。');
 function pick(k,auto=false){
  scoreKind=k;lesson.querySelectorAll('[data-score]').forEach(b=>b.classList.toggle('active',b.dataset.score===(k==='two'?'one':k)));
  $('subscore').hidden=!['one','two'].includes(k);$('one-point').classList.toggle('secondary',k!=='one');$('two-point').classList.toggle('secondary',k!=='two');$('score-info').textContent=SCORE_INFO[k];playerMount(P.score(k),{autoplay:auto});
 }
 lesson.querySelectorAll('[data-score]').forEach(b=>b.onclick=()=>pick(b.dataset.score,true));$('one-point').onclick=()=>pick('one',true);$('two-point').onclick=()=>pick('two',true);pick('td');
}
$('scene-prev').onclick=()=>setScene(sceneIndex-1);
$('scene-next').onclick=()=>{if(sceneIndex<4)setScene(sceneIndex+1);else location.hash='runpass'};

// PAGE 02 — roles, complementary abilities, two ways to move the ball.
const roleInfo={
 QB:{name:'クォーターバック',desc:'ボールを受け取り、渡す・投げる。守備を見て判断する攻撃の司令塔。',ability:'投球精度・判断力・視野',size:'中〜大柄'},
 RB:{name:'ランニングバック',desc:'ボールを持って走る。ブロックの隙間を見つけ、タックルをかわす。',ability:'瞬発力・バランス・パワー',size:'比較的コンパクト'},
 OL:{name:'オフェンシブライン',desc:'5人で走る道を作り、パスではQBを守る。ボールを持たない主役。',ability:'パワー・足運び・連携',size:'特に大柄'},
 WR:{name:'ワイドレシーバー',desc:'決められたルートを走り、守備をかわしてパスを受ける。ランではブロックもする。',ability:'スピード・切り返し・捕球',size:'細身〜大柄'},
 TE:{name:'タイトエンド',desc:'ラインの隣でブロックし、ときにはパスを受ける。力と捕球の両方を要求される。',ability:'パワー・走力・捕球',size:'大柄'},
 DL:{name:'ディフェンシブライン',desc:'最前線でブロックを破り、ランを止めたりQBに迫ったりする。',ability:'パワー・初速・手の使い方',size:'特に大柄'},
 LB:{name:'ラインバッカー',desc:'ラインの後ろでランを止め、パスにも対応する。状況判断の要。',ability:'タックル・判断力・機動力',size:'中〜大柄'},
 CB:{name:'コーナーバック',desc:'主にWRをカバーする。相手の動きに反応し、パスを防ぐ。',ability:'スピード・反応・切り返し',size:'比較的細身'},
 S:{name:'セーフティ',desc:'後方から守備全体を見て、深いパスや抜けてきたランを止める。',ability:'視野・判断力・走力',size:'中程度'}
};
const roleSceneTitles=['攻撃','守備','能力','攻守交代'];
let roleSceneIndex=0,roleRendered=false,rolePlayer=null;
const roleLesson=$('role-scene');
const roleGroup=id=>['C','LG','RG','LT','RT'].includes(id)?'OL':id==='X'||id==='Z'||id==='F'?'WR':id.startsWith('D')?'DL':id.startsWith('L')?'LB':id.startsWith('C')?'CB':id.startsWith('S')?'S':id;
function roleMap(selected='',reverse=false){
 const active=selected?roleInfo[selected]:null;
 const xy=(dx,y)=>[180+(reverse?-dx:dx)*9,16+y/53.333*288];
 const player=(row,side)=>{
  const [id,label,dx,y]=row,g=roleGroup(id),[x,py]=xy(dx,y),isBlue=reverse?side==='D':side==='O',on=!active||g===selected;
  return '<g opacity="'+(on?1:.32)+'"><circle cx="'+x+'" cy="'+py+'" r="5.9" fill="'+(isBlue?'#a9d9ff':'#f29a95')+'" stroke="'+(active&&on?'#ffe17b':'#eef5e9')+'" stroke-width="'+(active&&on?2:1)+'"/><text x="'+x+'" y="'+(py+2.4)+'" font-size="6.6" font-weight="800" text-anchor="middle" fill="'+(isBlue?'#16334d':'#602e30')+'">'+label+'</text></g>';
 };
 return '<svg viewBox="0 0 360 320" role="img" aria-label="攻撃11人と守備11人の配置" class="role-map"><rect width="360" height="320" rx="8" fill="#356d49"/><g stroke="#dce7d5" opacity=".22"><path d="M45 0V320 M90 0V320 M135 0V320 M225 0V320 M270 0V320 M315 0V320"/></g><path d="M180 0V320" stroke="#8cddff" stroke-width="2"/><text x="12" y="12" fill="#e5f0dc" font-size="10" font-weight="700">'+(reverse?'← 赤チームの攻撃':'青チームの攻撃 →')+'</text>'+P.offense.map(a=>player(a,'O')).join('')+P.defense.map(a=>player(a,'D')).join('')+'</svg>';
}
function roleNav(index){
 if(rolePlayer){rolePlayer.destroy();rolePlayer=null}
 roleSceneIndex=Math.max(0,Math.min(3,index));roleRendered=true;
 $('role-scene-count').textContent=(roleSceneIndex+1)+' / 4';
 $('role-progress').innerHTML=roleSceneTitles.map((_,i)=>'<span class="'+(i<=roleSceneIndex?'done':'')+'"></span>').join('');
 $('role-nav').innerHTML=roleSceneTitles.map((s,i)=>'<button type="button" data-rscene="'+i+'" class="'+(i===roleSceneIndex?'active':'')+'"><strong>'+(i+1)+'</strong>'+s+'</button>').join('');
 $('role-nav').querySelectorAll('button').forEach(b=>b.onclick=()=>roleNav(Number(b.dataset.rscene)));
 $('role-prev').disabled=roleSceneIndex===0;$('role-next').textContent=roleSceneIndex===3?'第4講へ':'次のシーン';
 [()=>renderPositions('O'),()=>renderPositions('D'),renderAbilities,renderSwap][roleSceneIndex]();
 window.scrollTo(0,0);
}
function initRoles(){if(!roleRendered)roleNav(0)}
function renderPositions(side){
 const offense=side==='O',groups=offense?['QB','RB','OL','WR','TE']:['DL','LB','CB','S'];
 const counts=offense?[1,1,5,3,1]:[4,3,2,2];
 roleLesson.innerHTML='<h2>'+(offense?'攻撃は、役割を分担する11人':'守備も、連携する11人')+'</h2><p class="lead">'+(offense?'ボールを運ぶ人だけでなく、走る道を作る人、守る人がいる。':'前方で止める人、レシーバーについていく人、後方を守る人。')+'</p><div id="positions-map" class="role-pitch"></div><p class="tiny-note">配置の一例。青線はLOS（プレー開始の基準線）。</p><div class="role-picks" id="position-picks">'+groups.map((g,i)=>'<button data-role="'+g+'" class="'+(offense?'off-role':'def-role')+'"><strong>'+g+'</strong><small>'+counts[i]+'人</small></button>').join('')+'</div><div id="position-info" class="position-info" aria-live="polite"></div><div class="insight">'+(offense?'<strong>ボールを持たない選手も攻撃の主役。</strong> ブロックで走路を作ったり、レシーバーの動きが守備を引きつけたりします。':'<strong>相手の作戦を読んで封じる。</strong> 守備側はそれぞれの担当を守りながら、全体でプレーを止めます。')+'</div>'+notes(offense?'まずQBとRB、WRを紹介。それからOLを選んで、体の大きな選手がボールに触れずに勝敗を左右することを伝えよう。':'DLとLBが前方、CBとSが後方。Sの人数とLOS近くの守備の人数を試合中に一緒に数えることを次のページにつなげよう。');
 function pick(g){const a=roleInfo[g];$('positions-map').innerHTML=roleMap(g);$('position-info').innerHTML='<h3>'+g+' <span>'+a.name+'</span></h3><p>'+a.desc+'</p><div class="role-facts"><div><small>体格の傾向</small><strong>'+a.size+'</strong></div><div><small>求められる能力</small><strong>'+a.ability+'</strong></div></div>';roleLesson.querySelectorAll('[data-role]').forEach(b=>{b.classList.toggle('active',b.dataset.role===g);b.setAttribute('aria-pressed',String(b.dataset.role===g))})}
 roleLesson.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>pick(b.dataset.role));pick(groups[0]);
}
const comparisons=[
 {id:'OL',body:5,power:5,speed:2,agility:3,skill:'押す力と足運び'},
 {id:'RB',body:3,power:4,speed:4,agility:5,skill:'一瞬の加速と突破'},
 {id:'WR',body:3,power:2,speed:5,agility:4,skill:'速さと捕球'},
 {id:'CB',body:2,power:2,speed:5,agility:5,skill:'反応と切り返し'}
];
function renderAbilities(){
 roleLesson.innerHTML='<h2>同じスポーツ、違う才能</h2><p class="lead">大柄で力が強い人も、小柄で素早い人も、同じチームで必要とされる。</p><div class="ability-visual"><div class="body-compare">'+comparisons.map(a=>'<div><div class="body-figure" style="--body:'+a.body+'"><i></i><b></b><em></em></div><strong>'+a.id+'</strong><small>'+roleInfo[a.id].size+'</small></div>').join('')+'</div><p class="tiny-note">体格のイメージ（身長・体重の実測値ではありません）</p><div class="ability-grid"><div></div>'+comparisons.map(a=>'<strong>'+a.id+'</strong>').join('')+[['パワー','power'],['走る速さ','speed'],['切り返し','agility']].map(([label,key])=>'<span>'+label+'</span>'+comparisons.map(a=>'<div class="ability-meter" aria-label="'+a.id+' '+label+' '+a[key]+' / 5"><i style="--level:'+a[key]+'"></i></div>').join('')).join('')+'</div><p class="tiny-note">各能力の重要性のイメージ。選手個人の能力を採点したものではありません。</p></div><div class="quick-ref">'+comparisons.map(a=>'<div><strong>'+a.id+' · '+roleInfo[a.id].name+'</strong>'+a.skill+'</div>').join('')+'</div><div class="insight"><strong>体格だけで選手の優劣は決まらない。</strong> OLも素早い足運びが必要。WRもブロックするし、DBもタックルする。役割によって求められる能力が違います。</div>'+notes('自分がどのポジションに向いていそうか、あるいはどの選手を見たいか聞いてみよう。CB・Sの守備の役割も選手の動きを見ながら説明しよう。');
}
function renderSwap(){
 roleLesson.innerHTML='<h2>攻撃と守備は別の選手</h2><p class="lead">攻撃権が移ると、両チームの選手が一斉に入れ替わる。</p><div class="swap-teams" id="swap-teams"></div><div id="swap-map" class="role-pitch"></div><button id="swap-button" class="swap-button">攻守交代する</button><div class="insight" id="swap-detail"></div><div class="quick-ref"><div><strong>オフェンス</strong>攻撃を担当する選手たち。</div><div><strong>ディフェンス</strong>守備を担当する選手たち。</div><div><strong>スペシャルチーム</strong>キックオフ・パント・FGなどを担当。</div><div><strong>交代</strong>基本はプレー間に選手交代が可能。</div></div><p class="scene-finish">第3講 完了！ 次は作戦の駆け引き。</p>'+notes('パントなどで攻撃権が変わったら、サイドラインを見よう。攻撃ユニットが戻り、守備ユニットが出てくる。兼任する選手もいるよ。');
 let swapped=false;
 function update(){
  $('swap-teams').innerHTML='<div class="swap-blue"><small>青チーム</small><strong>'+(swapped?'守備11人':'攻撃11人')+'</strong></div><div class="swap-red"><small>赤チーム</small><strong>'+(swapped?'攻撃11人':'守備11人')+'</strong></div>';
  $('swap-map').innerHTML=roleMap('',swapped);
  $('swap-detail').innerHTML=swapped?'<strong>赤が攻撃、青が守備。</strong> 青の攻撃選手はサイドラインへ。青の守備選手がフィールドに入り、赤も入れ替わりました。':'<strong>青が攻撃、赤が守備。</strong> ここからパントなどで攻撃権が渡ったと想像してみよう。';
  $('swap-button').textContent=swapped?'元の状態に戻す':'攻守交代する';
 }
 $('swap-button').onclick=()=>{swapped=!swapped;update();const map=$('swap-map');map.classList.remove('swap-flash');void map.offsetWidth;map.classList.add('swap-flash')};update();
}
$('role-prev').onclick=()=>roleNav(roleSceneIndex-1);
$('role-next').onclick=()=>{if(roleSceneIndex<3)roleNav(roleSceneIndex+1);else location.hash='strategy'};

// Shared teaching-page navigation; each page can be opened directly from the guide.
let extraPlayer=null;
const extraPages={
 runpass:{num:2,title:'ランとパスの違い',time:'約8分',sections:['2つの攻め方','ラン','パス','使い分け'],render:[rpIntro,rpRun,rpPass,rpCompare],next:'roles'},
 strategy:{num:4,title:'作戦を選ぶ面白さ',time:'約7分',sections:['まず何を見る？','守備の配置','作戦を選ぶ','振り返り'],render:[strategyRead,strategyShell,strategyChoose,strategyReview],next:'home'},
 offense:{num:5,title:'オフェンスの作戦',time:'観戦中',sections:['ラン・ブロック','パスルート','QB体験'],render:[offenseRun,offensePass,qbExperience],next:'defense'},
 defense:{num:6,title:'ディフェンスの駆け引き',time:'観戦中',sections:['マンとゾーン','ブリッツ','守備の読み方'],render:[defenseCoverage,defenseBlitz,strategyShell],next:'rules'},
 rules:{num:7,title:'反則とボールの行方',time:'観戦中',sections:['反則','攻守交代','キック'],render:[rulesFouls,rulesTurnover,rulesKicks],next:'clock'},
 clock:{num:8,title:'時間と試合の流れ',time:'観戦中',sections:['時計','終盤の選択'],render:[clockBasics,clockChoice],next:'watch'},
 watch:{num:9,title:'現地観戦の見どころ',time:'観戦中',sections:['見る順番','音と迫力','チェックリスト'],render:[watchRead,watchLive,watchChecklist],next:'ricebowl'},
 ricebowl:{num:10,title:'今回のライスボウル',time:'観戦中',sections:['対戦カード','注目選手','当日の楽しみ方'],render:[riceMatch,ricePlayers,riceWatch],next:'home'}
};
const extraIndex={};
let currentExtra=null;
function renderExtra(id,index=extraIndex[id]??0){
 if(extraPlayer){extraPlayer.destroy();extraPlayer=null}
 const p=extraPages[id];index=Math.max(0,Math.min(p.sections.length-1,index));extraIndex[id]=index;currentExtra=id;
 $(id).innerHTML='<div class="lesson-title"><div><p class="eyebrow">'+(p.num<=4?'第'+p.num+'講':'PAGE '+String(p.num).padStart(2,'0'))+' · '+p.time+'</p><h1>'+p.title+'</h1></div><span class="page-counter">'+(index+1)+' / '+p.sections.length+'</span></div><div class="scene-progress">'+p.sections.map((_,n)=>'<span class="'+(n<=index?'done':'')+'"></span>').join('')+'</div><div class="scene-nav extra-nav" style="--count:'+p.sections.length+'" aria-label="シーン選択">'+p.sections.map((x,n)=>'<button data-extra="'+n+'" class="'+(index===n?'active':'')+'"><strong>'+(n+1)+'</strong>'+x+'</button>').join('')+'</div><div class="lesson-scene" id="extra-scene"></div><div class="scene-next"><button id="extra-prev" class="secondary" '+(index===0?'disabled':'')+'>前へ</button><button id="extra-next">'+(index===p.sections.length-1?(p.next==='roles'?'第3講へ':p.next==='home'?'ガイドに戻る':'次のページ'):'次のシーン')+'</button></div>';
 $(id).querySelectorAll('[data-extra]').forEach(b=>b.onclick=()=>renderExtra(id,Number(b.dataset.extra)));
 $('extra-prev').onclick=()=>renderExtra(id,index-1);
 $('extra-next').onclick=()=>{if(index<p.sections.length-1)renderExtra(id,index+1);else location.hash=p.next};
 p.render[index]();
 window.scrollTo(0,0);
}
const body=html=>{$('extra-scene').innerHTML=html};
const lead=(title,text)=>'<h2>'+title+'</h2><p class="lead">'+text+'</p>';
const insight=html=>'<div class="insight">'+html+'</div>';
const host='<div id="extra-player-host"></div>';
const pair=(label,desc)=>'<div><strong>'+label+'</strong>'+desc+'</div>';
const refs=(items)=>'<div class="quick-ref">'+items.map(([a,b])=>pair(a,b)).join('')+'</div>';
const choiceButtons=(items)=>'<div class="choice-grid extra-choices">'+items.map(([id,label,sub])=>'<button class="secondary" data-demo="'+id+'">'+label+(sub?'<small>'+sub+'</small>':'')+'</button>').join('')+'</div>';
function mountExtra(scene,auto=false,isStatic=false,options={}){
 if(extraPlayer)extraPlayer.destroy();
 extraPlayer=new E.Player($('extra-player-host'),scene,options);
 if(isStatic)$('extra-player-host').querySelector('.anim').classList.add('static');
 if(auto)extraPlayer.play();
 return extraPlayer;
}
function demos(items,defaultId,getScene,descriptions,{isStatic=false}={}){
 const buttons=$('extra-scene').querySelectorAll('[data-demo]');
 function pick(id,auto=false){buttons.forEach(b=>{b.classList.toggle('selected',b.dataset.demo===id);b.setAttribute('aria-pressed',String(b.dataset.demo===id))});$('demo-info').innerHTML=descriptions[id];mountExtra(getScene(id),auto,isStatic)}
 buttons.forEach(b=>b.onclick=()=>pick(b.dataset.demo,!isStatic));pick(defaultId);
}
function rpIntro(){
 body(lead('2つの攻め方、同じ目的','ゴールに向かって前に進む。ランとパスは、そのための異なる手段。')+choiceButtons([['run','ラン','ボールを持って走る'],['pass','パス','前方へ投げる']])+host+'<div id="demo-info" class="insight"></div>'+refs([['共通点','1プレーずつ陣地を獲得する。'],['違い','走る道を作るか、投げる時間と捕球する場所を作るか。']])+notes('まず同じ陣形から両方を再生。ボールが誰に渡るか、他の選手は何をしているかを見せる。'));
 demos([], 'run',id=>id==='run'?P.run(20,4):P.pass(20),{run:'<strong>ラン：</strong> ボールを渡して走る。今回は4ヤード。',pass:'<strong>パス：</strong> 投げて捕球し、そこからも走れる。今回は13ヤード。'});
}
function rpRun(){
 body(lead('ラン：小さく積み上げる','走路を作り、守備の隙間を抜ける。数ヤードでも次の作戦に価値がある。')+choiceButtons([['success','4ヤード進む','走路が開いた例'],['stop','1ヤードで止まる','守備が前方を埋めた例']])+host+'<div id="demo-info" class="insight"></div><div class="tradeoff"><div><h3>メリット</h3><ul><li>ボールを保持しやすく、短い距離を着実に狙える。</li><li>成功すれば試合時計を進めやすい（インバウンズの場合）。</li><li>守備を前に引きつけ、次のパスにもつながる。</li></ul></div><div><h3>デメリット</h3><ul><li>走路を塞がれると前進しにくい。後退もある。</li><li>相手がランを警戒すると突破が難しい。</li><li>タックルでファンブルするリスクがある。</li></ul></div></div>'+insight('<strong>4ヤード × 3回なら12ヤード。</strong> 10ヤードを更新できる。地味なランも大きな意味を持つ。')+notes('短い距離ならランが必ず成功するわけではない。守備の人数、ブロックの成否、RBの判断が重要。'));
 demos([], 'success',id=>id==='success'?P.run(20,4):P.outcome('run-stop'),{success:'OLのブロックが成功し、RBが進んだ例。',stop:'守備が早く集まり、RBが止められた例。'});
}
function rpPass(){
 body(lead('パス：大きく前に進む','守備の隙間や背後にボールを投げる。短いパスも長いパスもある。')+choiceButtons([['complete','捕球成功','13ヤード前進'],['incomplete','パス失敗','原則0ヤード'],['sack','サック','投げる前に倒される'],['interception','インターセプト','相手に捕られる']])+host+'<div id="demo-info" class="insight"></div><div class="tradeoff"><div><h3>メリット</h3><ul><li>守備の前線を飛び越え、一度に長い距離を狙える。</li><li>短いパスで着実に進む作戦もある。</li><li>終盤、失敗時は原則時計が止まる。</li></ul></div><div><h3>デメリット</h3><ul><li>失敗すると原則前進せず、ダウンを消費する。</li><li>投げる前に倒されると後退する。</li><li>守備に捕球されると攻守交代。</li></ul></div></div>'+refs([['前方パスの制限','1プレーの前方パスは1回まで。原則LOSを越える前に投げる。'],['ブロック','QBを守る時間と、レシーバーが空く時間の両方が必要。']])+notes('パス＝常に大きな前進ではないし、ランにもロングゲインがある。メリット・デメリットは傾向。失敗、サック、インターセプトを比較。'));
 demos([], 'complete',id=>id==='complete'?P.pass():P.outcome(id),{complete:'WRが捕球し、そこからさらに走った例。',incomplete:'ボールが地面に落ちた。原則、元のLOSから次のダウン。',sack:'投げる前にQBが倒された。今回は5ヤード後退。',interception:'守備のCBがボールを捕球。攻撃権を奪って逆方向へ走れる。'});
}
function rpCompare(){
 body(lead('どっちが有利？','作戦選びに唯一の正解はない。残り距離、点差、時間、守備の配置で変わる。')+
 '<div class="compare-table"><div class="compare-head"><span>比較</span><strong>ラン</strong><strong>パス</strong></div>'+[
 ['前進距離','短く積み上げやすい','一度に大きく狙える'],
 ['失敗時','止められる・後退','不成功・サック'],
 ['攻守交代のリスク','ファンブル','インターセプト・ファンブル'],
 ['時計','場内なら進みやすい','不成功なら原則止まる'],
 ['見どころ','ブロックと走路','QBを守る時間・WRのルート']
 ].map(row=>'<div>'+row.map(x=>'<span>'+x+'</span>').join('')+'</div>').join('')+'</div>'+
 insight('<strong>一方を警戒させて、もう一方を通す。</strong> ランが得意でもパスを見せる、パスが得意でもランを見せる。そこに作戦の面白さがある。')+refs([['あと2ヤード','ランで狙う案も、短いパスで裏をかく案もある。'],['あと10ヤード','パスが有力になりやすいが、時間と陣地によってはランも。']])+notes('次の講ではそれを実際に行う11人の役割を説明。次々講で守備の配置と残り距離を見ながら選んでもらう。'));
}
function strategyRead(){
 body(lead('プレー前に3つを見る','ボールが動く前に、次の作戦を想像できる。')+'<div class="scoreline"><div><small>ダウン・距離</small><strong>3rd &amp; 2</strong></div><div><small>陣地</small><strong>自陣30 yd</strong></div></div>'+refs([['① ダウンと残り距離','あと何回で何ヤード必要か。'],['② LOS付近の守備の人数','前方に何人集まっているか。'],['③ 深い位置のセーフティ','1人か、2人か。守備の狙いを想像する。'],['点差・残り時間','同じ状況でも終盤ほど選択が変わる。']])+insight('スコアボード → フィールド全体 → 注目選手、の順に見てみよう。')+notes('試合中の見方を説明しよう。Sの人数とLOS付近の数を当ててもらう。守備の配置はあくまでヒント。'));
}
function strategyShell(){
 body(lead('守備の配置からヒントを探す','スナップ前に、深い位置のセーフティとLOS付近の守備の人数を数えてみよう。')+'<div class="choice-grid"><button id="shell-one" class="secondary">1ディープ<small>深いSが1人</small></button><button id="shell-two">2ディープ<small>深いSが2人</small></button></div><div class="choice-grid" style="margin-top:8px"><button id="box-six">前方6人</button><button id="box-seven" class="secondary">前方7人</button></div>'+host+'<div id="shell-info" class="insight"></div>'+notes('ここではスナップ前に深く構えるSの人数を1ディープ・2ディープと呼ぶ。配置だけで実際のカバレッジやマン・ゾーンは断定できない。スナップ後のローテーションもある。前方の人数が多いならランの走路は狭まりやすいが、ブロック次第。'));
 let shell=2,box=6;
 function draw(){['one','two'].forEach((x,i)=>$('shell-'+x).classList.toggle('secondary',shell!==i+1));['six','seven'].forEach((x,i)=>$('box-'+x).classList.toggle('secondary',box!==i+6));mountExtra(P.alignment(shell,box),false,true);$('shell-info').innerHTML='<strong>深いS '+shell+'人 / 前方 '+box+'人</strong>（この模式図の例）。'+(shell===1?'中央奥に1人いる形。':'深いエリアを2人で守る形。')+(box===7?'前方が厚めでランに対応しやすい。':'前方が比較的薄いが、必ずランが有利とは限らない。')}
 $('shell-one').onclick=()=>{shell=1;draw()};$('shell-two').onclick=()=>{shell=2;draw()};$('box-six').onclick=()=>{box=6;draw()};$('box-seven').onclick=()=>{box=7;draw()};draw();
}
function strategyChoose(){
 const situations=[
 {title:'3rd & 2',yard:30,desc:'あと2ヤード。守備は前方に人数を集めている。',shell:1,box:7,run:'run-stop',pass:'complete',runText:'前方を埋められ1ヤード。次は4th & 1。',passText:'守備の前方警戒をパスで裏をかいた例。更新成功。'},
 {title:'1st & 10',yard:20,desc:'新しい攻撃権。守備は深いSが2人で前方は比較的薄い。',shell:2,box:6,run:'run',pass:'incomplete',runText:'4ヤード進んで2nd & 6。選択肢が広がる。',passText:'捕球できず2nd & 10。もちろん成功する場合もある。'},
 {title:'3rd & 10',yard:40,desc:'あと10ヤード。守備は深いパスも警戒。',shell:2,box:6,run:'run',pass:'complete',runText:'4ヤード前進。この例では4th & 6。',passText:'13ヤード前進して更新。ただし投げる時間と捕球が必要。'}
 ];
 body(lead('あなたが作戦を決めるなら？','状況を選んで、ランかパスを決めてみよう。結果は一例。')+'<div class="play-chips" id="situations">'+situations.map((s,i)=>'<button data-sit="'+i+'">'+s.title+'</button>').join('')+'</div><div class="scoreline"><div><small>状況</small><strong id="sit-title"></strong></div><div><small>ボール位置</small><strong id="sit-yard"></strong></div></div><p id="sit-desc" class="prompt"></p>'+host+'<div class="choice-grid"><button id="sim-run">ランを選ぶ</button><button id="sim-pass">パスを選ぶ</button></div><div id="sim-result" class="insight" aria-live="polite"></div><button id="sim-reset" class="secondary swap-button">同じ状況からやり直す</button>'+notes('選択の理由を聞く。結果は固定の例で、当たり外れを判定するゲームではない。守備との相性や実行力によって結果は変化する。'));
 let n=0;
 function show(i){n=i;const s=situations[n];$('sit-title').textContent=s.title;$('sit-yard').textContent='自陣'+s.yard+' yd';$('sit-desc').textContent=s.desc;$('sim-result').textContent='どちらを選ぶ？';$('situations').querySelectorAll('button').forEach((b,j)=>b.classList.toggle('active',i===j));mountExtra(P.alignment(s.shell,s.box,s.yard),false,true)}
 function pick(kind){const s=situations[n],v=s[kind];let sc=v==='run'?P.run(s.yard,4):v==='complete'?P.pass(s.yard):P.outcome(v,s.yard);const setup=P.alignment(s.shell,s.box,s.yard);for(const a of sc.actors){const initial=setup.actors.find(b=>b.id===a.id);if(initial)a.frames[0]=[...initial.frames[0]]}mountExtra(sc,true);$('sim-result').innerHTML='<strong>結果の一例：</strong>'+s[kind+'Text']+'<br>別の選択と比べてみよう。'}
 $('situations').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>show(i));$('sim-run').onclick=()=>pick('run');$('sim-pass').onclick=()=>pick('pass');$('sim-reset').onclick=()=>show(n);show(0);
}
function strategyReview(){body(lead('次のプレーを予想してみよう','当たるかどうかより、何を考えて選んだかが楽しさ。')+refs([['オフェンス','守備がどこを警戒しているかを見て、そこから裏をかく。'],['ディフェンス','相手の好きな作戦や距離を読み、狙う場所を塞ぐ。'],['地味な成功','3〜4ヤードの前進、パスを投げられなくした守備にも価値がある。'],['現地なら','ボールが来ない選手まで見える。自分の注目選手を追う。']])+insight('<strong>ここまでで観戦前の説明は完了。</strong> あとは試合を楽しみながら、気になったときに次のページを開こう。')+notes('説明しすぎず、相手が興味を持ったポイントを会話の中心に。ボール以外の選手を見る、Sの人数を数える、衝突音を聞く、どれか一つでいい。'))}
function offenseRun(){
 body(lead('ラン：ブロックで走路を作る','QB側から見て、右へのパワーとゾーンを比較。橙のT字線はブロッカーの予定移動。軌跡をONにすると実際の動きも追えます。')+choiceButtons([['power','パワー','ダウン・キックアウト・プル'],['zone','ゾーン','横の連動・カットバック']])+host+'<div id="demo-info" class="insight"></div><div id="block-assignments"></div>'+notes('右へ走るだけでなく、守備をどちらへ動かしたいかが重要。パワーは内側を封じ、外側をキックアウトし、引いたLGが先導。ゾーンは右へ流す中でRBが切り返す例。ブロックは相手の位置によって変わるため、あくまで一例。'));
 const descriptions={power:'<strong>パワー右：</strong> C・RGは内へダウンブロック。TEは外のDLを外へ押し出し、LGが後ろを回ってLBをブロック。RBはその間を通る。',zone:'<strong>ゾーン右：</strong> OLが右に踏み出す。守備が流れた例で、RBは途中で逆側の隙間にカットバック。Cが2列目のLBへ上がる。'};
 function pick(id,auto=false){
  const scene=P.teachingRun(id);$('extra-scene').querySelectorAll('[data-demo]').forEach(b=>{b.classList.toggle('selected',b.dataset.demo===id);b.setAttribute('aria-pressed',String(b.dataset.demo===id))});
  $('demo-info').innerHTML=descriptions[id];$('block-assignments').innerHTML='<details class="block-details"><summary>ブロック担当の例（誰が誰を）</summary><div class="block-list">'+scene.blocks.map(([o,d,why])=>'<span><b>'+o+' → '+d+'</b> '+why+'</span>').join('')+'</div><p class="tiny-note">DL・LBの番号は模式図内で区別するための識別子。現実は守備の反応で変わる。</p></details>';
  mountExtra(scene,auto);
 }
 $('extra-scene').querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>pick(b.dataset.demo,true));pick('power');
}
function offensePass(){
 body(lead('レシーバーのルートを見比べる','水色の破線は捕球地点までの予定ルート。ルートごとに、縦に何ヤード進んで、どこへ切るかを確認。')+choiceButtons([['slant','スラント','早く内へ斜め'],['out','アウト','縦から外へ'],['post','ポスト','深く内へ斜め'],['go','ゴー','縦へ走る'],['curl','カール','縦から手前に戻る']])+host+'<div id="demo-info" class="insight"></div>'+notes('左側のXを例にしているので、内は中央へ、外はサイドラインへ。反対側なら左右が逆。ルートの深さはチームや作戦で変わる。予定ルートと実際の軌跡を分けて見る。'));
 demos([], 'slant',id=>P.routeDemo(id),{slant:'<strong>スラント：</strong> 短いステムから内側へ斜め。素早く投げて守備の手前を狙う。',out:'<strong>アウト：</strong> 縦に走ってサイドライン側へ90度近く切る。',post:'<strong>ポスト：</strong> 縦に深く走ってゴールポスト側へ斜めに切る。',go:'<strong>ゴー：</strong> ほぼまっすぐ縦に走り、守備の背後を狙う。',curl:'<strong>カール：</strong> 縦に走った後、QB側へ数ヤード戻って捕球する。'});
}
function qbExperience(){
 body(lead('あなたがQBなら誰に投げる？','3rd & 8、自陣38ヤード。スナップ前と後の守備を観察し、8ヤード先の黄色いラインを越えるパスを考えよう。')+choiceButtons([['two','2ディープ','ゾーンの例'],['one','1ディープ','マンの例']])+'<div class="scoreline"><div><small>ダウンと距離</small><strong>3rd &amp; 8</strong></div><div><small>ボール位置</small><strong>自陣38 yd</strong></div></div>'+host+'<div class="qb-action"><button id="qb-snap">スナップして判断する</button></div><p id="qb-instruction" class="prompt" aria-live="polite"></p><div id="qb-targets" class="choice-grid qb-targets">'+P.qbRoutes.map(([id,label])=>'<button class="secondary" data-target="'+id+'" disabled><b>'+id+'</b><small>'+label+'</small></button>').join('')+'</div><div id="qb-result" class="insight" aria-live="polite">まず守備の配置を確認。</div><button id="qb-reset" class="secondary swap-button">もう一度</button>'+notes('2秒で判断する練習。黄色い線を越えるか、守備がパスコースにいるかを見る。成功・失敗は固定の教材例で確率予測ではない。深いSの人数からマン・ゾーンは断定できない。'));
 let kind='two',stage='pre',revealed=false;
 const buttons=[...$('qb-targets').querySelectorAll('button')];
 const enable=on=>buttons.forEach(b=>b.disabled=!on);
 const pick=id=>{
  if(stage!=='read'||!buttons.some(b=>b.dataset.target===id))return;
  stage='result';enable(false);$('qb-snap').disabled=true;
  const next=P.qbDrill(kind,id),result=next.result;revealed=false;
  $('qb-instruction').textContent=id+' を選択。パスの行方を見よう。';$('qb-result').textContent='パスを投げます…';
  const player=mountExtra(next,false,false,{orientation:'vertical',onTime:t=>{
   if(t>=2.8&&!revealed){revealed=true;const title=result.type==='interception'?'インターセプト・攻守交代':result.type==='incomplete'?'パス不成功':result.firstDown?'ファーストダウン獲得':'捕球成功・更新ならず';
    $('qb-result').innerHTML='<strong>'+title+(result.type==='complete'?'（+'+result.gain+' yd）':'')+'</strong><br>'+result.explanation+(result.type==='complete'&&!result.firstDown?'<br>次は4th &amp; '+(8-result.gain)+'。':result.type==='incomplete'?'<br>次は4th &amp; 8。':'')+'<br>同じ守備で別の投げ先も試そう。';
   }
  }});player.seek(P.QB_READ);player.play();
 };
 const show=k=>{
  kind=k;stage='pre';revealed=false;enable(false);$('qb-snap').disabled=false;
  $('extra-scene').querySelectorAll('[data-demo]').forEach(b=>{b.classList.toggle('selected',b.dataset.demo===kind);b.setAttribute('aria-pressed',String(b.dataset.demo===kind))});
  $('qb-instruction').textContent='深い位置にいるSは何人？ スナップすると2秒で止まります。';$('qb-result').textContent='まず守備の配置を確認。';
  mountExtra(P.qbDrill(kind),false,false,{orientation:'vertical',onActorPick:pick,onTime:t=>{
   if(t>=P.QB_READ&&stage==='pre'){stage='read';enable(true);$('qb-snap').disabled=true;$('qb-instruction').textContent='誰に投げる？ 選手をタップするか、下のボタンで選択。';$('qb-result').textContent='黄色い更新ラインと守備の位置を見て判断。'}
   else if(t<P.QB_READ&&stage==='read'){stage='pre';enable(false);$('qb-snap').disabled=false;$('qb-instruction').textContent='もう一度、2秒まで再生しよう。'}
  }});
 };
 $('extra-scene').querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>show(b.dataset.demo));buttons.forEach(b=>b.onclick=()=>pick(b.dataset.target));
 $('qb-reset').onclick=()=>show(kind);$('qb-snap').onclick=()=>extraPlayer.play();show('two');
}
function defenseCoverage(){
 body(lead('マンとゾーン','相手を追うのか、エリアを守るのか。DBの動きを見比べよう。')+choiceButtons([['man','マンカバー','人を担当する'],['zone','ゾーンカバー','エリアを担当する']])+host+'<div id="demo-info" class="insight"></div>'+notes('CBの動きに着目する場面。マンとゾーンの混合もあり、深いSの人数だけで断定できない。攻撃は同じでも守備の動きが違う。'));
 demos([], 'man',id=>P.coverageTeaching(id),{man:'<strong>マン：</strong> CBは担当WRのルートに対応する。切り返しや反応が重要。',zone:'<strong>ゾーン：</strong> 守備が担当エリアへ移動し、ボールと周囲の選手を確認する。赤い破線枠は担当範囲の目安。空いた隙間を攻撃に狙われることも。'});
}
function defenseBlitz(){
 body(lead('ブリッツ：前に出る守備','通常のパスラッシュに人数を加え、QBが投げる時間を奪う。')+choiceButtons([['normal','通常ラッシュ','後方カバーを確保'],['blitz','ブリッツ','LBもQBへ']])+host+'<div id="demo-info" class="insight"></div>'+insight('サックできれば大きな成功。ただし、前に出た分だけ後方のカバーが薄くなる場合がある。')+notes('ボールを持つQBの前に赤い選手が迫るのを見よう。サックだけが成功ではない。投げ急がせるのも守備の勝ち。'));
 demos([], 'normal',id=>id==='normal'?P.pass():P.coverage('blitz'),{normal:'DLがQBを狙い、LB・DBはパスとランに対応。',blitz:'追加のラッシュでQBが倒され、攻撃が後退した例。'});
}
function rulesFouls(){body(lead('黄色いフラッグが飛んだら','審判が反則の可能性を示す。すぐ結果が確定するとは限らない。')+refs([['フォルススタート','スナップ前に攻撃選手が不正な動き。一般に5ヤード。'],['オフサイド','スナップ時などに守備が不正にLOSを越える。一般に5ヤード。'],['ホールディング','相手を不正につかむ・拘束する。攻撃側は通常10ヤード。'],['パスインターフェア','パス捕球の機会を不正に妨げる。状況で罰則が異なる。'],['ブロック','押す・進路をふさぐことは許されるが、つかむ、危険な当たり方などは反則。'],['前方パス','1プレー1回まで。原則LOSを越える前に投げる。']])+insight('審判の説明、罰退の位置、ダウンがどうなったかを確認しよう。例外も多いので最初は大まかに。'))}
function rulesTurnover(){
 body(lead('攻撃権を一瞬で奪う','守備の大きな見せ場。ボールを取ったら逆方向へ進める。')+choiceButtons([['interception','インターセプト','パスを奪う'],['fumble','ファンブル','落とした球を確保']])+host+'<div id="demo-info" class="insight"></div>'+notes('ファンブルは落としただけで攻守交代ではない。どちらが確保したかが重要。パス失敗との違いも説明。'));
 demos([], 'interception',id=>P.outcome(id),{interception:'守備が前方パスを空中で捕球。攻守交代し、左へリターン。',fumble:'ボールを落とし、守備が確保した例。攻撃側が確保する場合もある。'});
}
function rulesKicks(){
 body(lead('キックは何のため？','陣地を変えるキック、得点するキック、試合を再開するキック。')+choiceButtons([['punt','パント','陣地を取り戻す'],['fg','フィールドゴール','3点を狙う']])+host+'<div id="demo-info" class="insight"></div>'+refs([['キックオフ','試合・後半開始や得点後などにゲームを再開するキック。'],['トライ','TD後に1点キックか2点プレー。'],['パント','通常4thダウンで、相手を遠い位置から攻撃させる。']]));
 demos([], 'punt',id=>id==='punt'?P.decision('punt'):P.score('fg'),{punt:'遠くへ蹴り、攻撃権は相手に渡るが陣地が有利になる。',fg:'ボールをポストの間、クロスバーの上に通す。成功なら3点。'});
}
function clockBasics(){body(lead('試合時間は60分、でも長くなる','ライスボウルは15分×4クオーター。時計が止まる場面がある。')+'<div class="quarter-strip">'+['1Q','2Q','ハーフタイム','3Q','4Q'].map(x=>'<div>'+x+'</div>').join('')+'</div>'+refs([['ゲームクロック','プレー終了後も状況によって進む。パス不成功、タイムアウトなどで止まる。'],['プレークロック','次のスナップまでの制限時間。遅れると反則。'],['タイムアウト','時計を止めたり、次の作戦を相談したり。'],['延長戦','第4Q終了時に同点の場合はタイブレーク方式。']])+insight('ボールが止まったら、時計とダウン表示を見て次の状況を確認。時計の扱いにはクオーター終盤などの例外がある。'))}
function clockChoice(){
 body(lead('終盤は時間も陣地の一部','点差と残り時間で、同じラン・パスでも価値が変わる。')+'<div class="choice-grid"><button data-clock="lead">勝っている<small>あと2分</small></button><button data-clock="trail" class="secondary">負けている<small>あと2分</small></button></div><div id="clock-scenario" class="panel" style="margin-top:12px"></div>'+notes('点差、残り時間、タイムアウト数、ダウンを合わせて考える。実際に選ばれた作戦の理由を話そう。'));
 function pick(kind){$('extra-scene').querySelectorAll('[data-clock]').forEach(b=>b.classList.toggle('secondary',b.dataset.clock!==kind));$('clock-scenario').innerHTML=kind==='lead'?'<div class="scoreline"><div><small>青</small><strong>21</strong></div><div><small>赤</small><strong>17</strong></div></div><h3>時計を使う</h3><p>場内にとどまるランや、攻撃権を更新するプレーで時間を消費したい。無理なパスで時計を止めるのは避けたいことも。</p>':'<div class="scoreline"><div><small>青</small><strong>17</strong></div><div><small>赤</small><strong>21</strong></div></div><h3>時間を残して前進</h3><p>TDが必要。パスで大きく進む、サイドラインへ出る、タイムアウトを使うなど、時計を意識して攻撃する。</p>'}
 $('extra-scene').querySelectorAll('[data-clock]').forEach(b=>b.onclick=()=>pick(b.dataset.clock));pick('lead');
}
function watchRead(){body(lead('まず、何を見る？','全員を一度に見ようとしなくていい。')+refs([['プレー前','スコアボードでダウンと距離 → LOS付近の守備人数 → 深いSの人数。'],['スナップ直後','QBがボールを渡した？ 持ったまま？ 投げる？'],['プレー中','注目選手を1人選んで、ボールから目を離してみる。'],['終了後','何ヤード進んだ？ 攻撃権は更新？ 次の作戦は？']])+insight('テレビではボールを追う映像が中心。スタンドなら22人全員の動きを観察できる。'))}
function watchLive(){body(lead('目だけでなく、耳でも楽しむ','短いプレーの中に、判断、技術、力が詰まっている。')+refs([['ラインの衝突音','スナップ直後に大型選手が当たる迫力。'],['レシーバーとDB','ボールが来なくても、ルートとカバーの勝負が続いている。'],['長いパス','空中をボールが移動する間の緊張感と捕球の歓声。'],['小さな前進','4ヤードのラン、守備が数ヤードで止めたタックルも重要。']])+insight('音と迫力、陣地、選手、作戦。いちばん面白いと思ったものから楽しもう。'))}
function watchChecklist(){
 body(lead('今日、見つけたもの','気が向いたらチェック。全部探す必要はありません。')+'<div class="watch-checklist" id="live-checks"></div>'+insight('一つでも見つけたら、どうしてそうなったかを話してみよう。'));
 const list=['4ヤード前後の地味なラン','WRがボールを受けずに守備を引きつけた','OLのブロックや衝突音','深いセーフティが1人／2人','守備がQBを急がせた','攻守交代で選手が入れ替わった','パントで陣地が変わった','次の作戦を予想できた'];
 let checked=[];try{checked=JSON.parse(localStorage.getItem('football-guide-watch')||'[]')}catch(_){}
 $('live-checks').innerHTML=list.map((a,i)=>'<label><input type="checkbox" data-watch="'+i+'" '+(checked.includes(i)?'checked':'')+'><span>'+a+'</span></label>').join('');
 $('live-checks').querySelectorAll('input').forEach(b=>b.onchange=()=>{try{localStorage.setItem('football-guide-watch',JSON.stringify([...$('live-checks').querySelectorAll('input:checked')].map(x=>Number(x.dataset.watch))))}catch(_){}});
}
function riceMatch(){
 body(lead('第80回ライスボウル','2027年1月3日（日）15:00 キックオフ · 東京ドーム')+'<div class="bowl-match"><div class="bowl-team bowl-pan"><small>3塁側</small><strong>パナソニック<br>インパルス</strong><b>8勝2敗</b><span>大会3連覇を目指す</span></div><div class="bowl-team bowl-fuj"><small>1塁側</small><strong>富士通<br>フロンティアーズ</strong><b>8勝1敗1分</b><span>3年ぶりの王座奪還を狙う</span></div></div>'+refs([['パナソニック','今季ラン攻撃リーグ2位。準決勝でノジマ相模原を23–14で下した。'],['富士通','今季パス攻撃リーグ3位。準決勝でエレコム神戸を28–14で下した。']])+insight('今季の直接対決は富士通が24–20で勝利。ランの強いパナソニックとパスが強い富士通だが、逆の作戦が鍵となる可能性も。')+'<p class="tiny-note">2026/12/27時点。<a class="lesson-source" href="https://www.xleague.jp/news/game-day-guide-2026ricebowl-panasonic-fujitsu" target="_blank" rel="noopener">Xリーグ公式来場案内</a> · <a class="lesson-source" href="https://ricebowl.xleague.jp/80/" target="_blank" rel="noopener">大会公式サイト</a></p>');
}
function ricePlayers(){body(lead('注目選手を追ってみよう','準決勝や大会前の公式発表から選んだ観戦の入り口。出場は当日の状況次第。')+'<h3 class="team-heading">パナソニック インパルス</h3>'+refs([['QB 荒木優也','準決勝で前半に2本のTDパス。投げる判断とタイミングに注目。'],['WR 鈴木崇与','準決勝で36ヤードのTD捕球。ボールが来る前の走りも見る。'],['K 横井晃生','準決勝終盤に2本のFGを決めた。キックの重要性を体感。'],['WR 山下宗馬','主将。パスが来なくても動きやブロックを見る。']])+'<h3 class="team-heading">富士通フロンティアーズ</h3>'+refs([['WR #10 サマジー','準決勝でランと捕球から計2TD。ボールの渡り方に注目。'],['OL 大久保壮哉','主将。ボールを持たないOLの仕事を追うのにぴったり。']])+'<p class="tiny-note">出典：<a class="lesson-source" href="https://www.xleague.digital/news/game-report-2026sf-panasonic-nojimasagamihara" target="_blank" rel="noopener">Xリーグ準決勝レポート</a> · <a class="lesson-source" href="https://sports.jp.fujitsu.com/frontiers/news/35930" target="_blank" rel="noopener">富士通の試合情報</a> · <a class="lesson-source" href="https://news.livedoor.com/article/detail/33057966/" target="_blank" rel="noopener">両チーム主将の会見報道</a></p>')}
function riceWatch(){body(lead('当日はここを見る','ラン・パスの説明を、選手と作戦の観察につなげよう。')+refs([['パナソニックの攻撃','ランで少しずつ前進できるか。守備が前に集まった後のパスは？'],['富士通の攻撃','QBを守るOL、WRのルート、捕球後の前進に注目。'],['守備の勝負','LOS付近の人数・Sの人数。相手の得意なプレーをどう封じる？'],['試合終盤','点差・時計・4thダウン。どの選択が日本一につながる？']])+insight('まずは一緒に試合を楽しもう。ルールを全部覚えなくても大丈夫。')+'<a class="start-link back-home" href="#home">ガイドに戻る</a>')}
route();initWorker();
