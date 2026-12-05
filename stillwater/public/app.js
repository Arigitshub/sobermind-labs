'use strict';
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const NS = 'stillwater.v1.';
const practices = {
  count: {title:'Count backward',sub:'Find your own rhythm',icon:'count'},
  water: {title:'Sip water',sub:'A sensory pause',icon:'water'},
  chess: {title:'Play a chess puzzle',sub:'One move to focus',icon:'chess'}
};
const paths = {
  waves:'<path d="M2 10q3-4 7-1t7 0 6-1M2 15q3-4 7-1t7 0 6-1M4 6q3-3 6-1t6 0"/>',
  spark:'<path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4z"/>',
  settings:'<path d="M4 7h8m5 0h3M4 17h3m5 0h8"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  sprout:'<path d="M4 19c7 1 12-4 14-13M12 15C4 16 4 10 3 8c6 0 9 2 9 7Zm2-4c-1-6 3-9 8-9 0 5-3 9-8 9Z"/>',
  count:'<path d="M4 7h16M4 12h12M4 17h8"/><circle cx="18" cy="7" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="7" cy="17" r="2" fill="currentColor"/>',
  water:'<path d="M5 5h14l-2 16H7L5 5Zm1 7q3-2 6 0t6 0M8 3h9"/>',
  chess:'<path d="m6 18 1-3 4-4-4 1-2-2 4-5 4-1 1-2 2 3q4 4 2 13H6Zm-1 3h14M10 7h.3"/>',
  gift:'<rect x="3" y="9" width="18" height="4" rx="1"/><path d="M5 13v8h14v-8m-7-4v12m0-12C4 9 6 2 9 4q2 0 3 5c1-5 3-6 5-5 3 2 0 5-5 5Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18"/>'
};
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
function dayKey(d=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));return [p.year,p.month,p.day].join('-')}
function offset(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function get(k){const v=localStorage.getItem(NS+k);return v?JSON.parse(v):null}
function put(k,v){localStorage.setItem(NS+k,JSON.stringify(v))}
function events(){return Object.keys(localStorage).filter(k=>k.startsWith(NS+'event.')).map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>b.day.localeCompare(a.day)||(b.logged_at||'').localeCompare(a.logged_at||''))}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,3000)}
function dateLabel(day,opts){return new Date(day+'T12:00:00Z').toLocaleDateString('en-US',{...opts,timeZone:'America/New_York'})}
function card(k){const p=practices[k];return '<button class="practice" data-practice="'+k+'"><span class="tile '+k+'">'+icon(k)+'</span><span><strong>'+p.title+'</strong><small>'+p.sub+'</small></span><span class="arrow" aria-hidden="true">↗</span></button>'}

let syncMessage='', busy=false, again=false, syncRetry;
function render(){
  const all=events(),today=dayKey(),reward=get('reward');
  $('date').textContent=dateLabel(today,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();
  $('total').textContent=all.length;$('colTotal').textContent=all.length+' token'+(all.length===1?'':'s');
  const first=all.at(-1)?.day||today;
  const block=Math.max(0,Math.floor((Date.parse(today)-Date.parse(first))/604800000));
  const start=offset(first,block*7);
  const counts=new Map();for(const e of all)counts.set(e.day,(counts.get(e.day)||0)+1);
  $('week').replaceChildren(...Array.from({length:7},(_,i)=>{const d=offset(start,i),num=counts.get(d)||0;const el=document.createElement('div');el.className='day'+(d===today?' today':'');el.setAttribute('aria-label',dateLabel(d,{month:'short',day:'numeric'})+', '+num+' tokens');el.innerHTML='<small>'+dateLabel(d,{weekday:'short'})+'</small><b>'+num+'</b>';return el}));
  $('weekNote').textContent=all.length?dateLabel(start,{month:'short',day:'numeric'})+' – '+dateLabel(offset(start,6),{month:'short',day:'numeric'})+' · New York time':'Your week begins with your first token.';
  $('rewardText').textContent=reward?(all.length>=reward.goal?'Unlocked · ':'')+reward.label+' · '+Math.min(all.length,reward.goal)+' / '+reward.goal+' tokens':'Pick something small to look forward to.';
  $('editReward').textContent=reward?'Edit reward →':'Choose a reward →';
  const hist=$('history');hist.replaceChildren();if(!all.length)hist.textContent='Your first practice will appear here.';
  for (const entry of all) {
    const row = document.createElement('div');
    row.className = 'historyrow';
    const title = document.createElement('strong');
    title.textContent = entry.practice === 'craving' ? 'Craving logged' : practices[entry.practice]?.title || 'Practice';
    let when = dateLabel(entry.day,{month:'short',day:'numeric',year:'numeric'});
    if (entry.logged_at) when += ' · ' + new Date(entry.logged_at).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
    else when += ' · Time not recorded';
    const stamp = document.createElement('time');
    stamp.dateTime = entry.logged_at || entry.day;
    stamp.textContent = when;
    row.append(title, stamp);
    if (entry.started_at && entry.logged_at) {
      const detail = document.createElement('small');
      const seconds = Math.max(0, Math.round((Date.parse(entry.logged_at) - Date.parse(entry.started_at)) / 1000));
      detail.textContent = 'Practice time · ' + Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
      row.append(detail);
    }
    hist.append(row);
  }
  $('saveStatus').textContent=get('key')?(syncMessage||'Cloud backup enabled'):'Saved on this device';
  const still = !!get('quiet') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.classList.toggle('quiet',still);
  $('sceneToggle').textContent = still ? 'Scenery paused' : 'Pause scenery';
  $('sceneToggle').setAttribute('aria-pressed', String(still));
}
function route(){const col=location.hash==='#collection';$('studio').hidden=col;$('collection').hidden=!col;for(const [id,active] of [['studioNav',!col],['collectionNav',col]]){if(active)$(id).setAttribute('aria-current','page');else $(id).removeAttribute('aria-current')}if(col)window.scrollTo(0,0)}
window.addEventListener('hashchange',route);window.addEventListener('storage', event => {
  if (!event.key || event.key.startsWith(NS)) { render(); startWatching(); }
});
function show(tag,title,body){dialog.classList.remove('practicing');$('dialogTag').textContent=tag;$('content').innerHTML='<h2 id="dialogTitle">'+title+'</h2>'+body;if(!dialog.open)dialog.showModal();else $('close').focus()}
$('close').onclick=()=>dialog.close();
$('openLake').onclick = () => {
  show('STILLWATER','Lake view','<div class="lakeVista" role="img" aria-label="A golden sun behind mountain ridges above a forest-lined lake"><canvas class="landscape"></canvas></div><button class="done" id="leaveLake">Back to studio</button>');
  dialog.classList.add('lakeDialog');
  window.paintLake($('content').querySelector('canvas'));
  $('leaveLake').onclick = () => dialog.close();
};
dialog.addEventListener('close', () => dialog.classList.remove('lakeDialog','practicing'));
$('sceneToggle').onclick = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return toast('Your device has reduced motion enabled.');
  put('quiet',!get('quiet')); render();
};
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',render);
$('start').onclick = () => show('CRAVING CHECK-IN', 'What feels doable?',
  '<p>Pick one. Trying it earns a token, even if the urge stays.</p><div class="choices">' +
  ['chess','water','count'].map(card).join('') + '</div>');
document.addEventListener('click',e=>{const b=e.target.closest('[data-practice]');if(b)practice(b.dataset.practice)});
function saveToken(practice, id, started) {
  const now = new Date();
  const entry = {id, day:dayKey(now), practice};
  entry.logged_at = now.toISOString();
  entry.started_at = new Date(Math.min(started, now.getTime())).toISOString();
  try {
    put('event.' + id, entry);
  } catch {
    toast('Could not save. Please allow local storage and try again.');
    return false;
  }
  render();
  queueSync();
  return true;
}
function practice(k){
  const started = Date.now();
  const content={count:'Start at 10,000 and count back by thousands. Tap for the next number, or count in your head.',water:'Hold your glass for a moment. Notice how it feels in your hand, then take a sip at your own pace.',chess:'White to move. Tap the white queen, then the square that gives checkmate.'};
  const extra=k==='count'?'<button class="bigcount" id="countdown" aria-label="Count 10,000, tap for the next number">10,000</button>':k==='chess'?'<div class="board" id="board" aria-label="Chess puzzle"></div><small id="hint" role="status">White queen to move.</small>':'<div class="tile water" style="margin:20px auto;width:84px;height:84px">'+icon('water')+'</div>';
  show('ONE PRACTICE · ONE TOKEN',practices[k].title,'<p>'+content[k]+'</p>'+extra+'<button class="done" id="earn">I tried it · collect 1 token</button>');
  dialog.classList.add('practicing');
  if(k==='count'){$('countdown').onclick=e=>{const b=e.currentTarget,n=Number(b.textContent.replaceAll(',',''))-1000;b.textContent=n>0?n.toLocaleString('en-US'):'✓';b.setAttribute('aria-label',n>0?'Count '+n+', tap for the next number':'Count complete');if(n<1)b.disabled=true}}
  if(k==='chess')chess();
  const id=crypto.randomUUID();$('earn').onclick=()=>{if(!saveToken(k,id,started))return;show('TOKEN COLLECTED','That pause counts.','<div class="center"><div class="coin savedcoin" aria-hidden="true"><span>✦</span></div><p>One token added. It stays yours, whatever happens next.</p></div><button class="done" id="finish">Back to studio</button>');$('finish').onclick=()=>{dialog.close();location.hash='studio'};};
}
function chess(){const mirror=events().filter(e=>e.practice==='chess').length%2;const queen=mirror?'b6':'g6',mate=mirror?'b7':'g7',king=mirror?'c6':'f6',black=mirror?'a8':'h8';let selected=false,solved=false;
  function draw(){const board=$('board');board.replaceChildren();for(let r=8;r>=1;r--)for(let f=0;f<8;f++){const sq='abcdefgh'[f]+r;const q=solved?mate:queen;const btn=document.createElement('button');const piece=sq===q?'white queen':sq===king?'white king':sq===black?'black king':'';btn.className='square'+((r+f)%2?' dark':'')+(selected&&sq===queen?' sel':'');btn.setAttribute('aria-label',sq+(piece?' '+piece:''));btn.textContent=({'white queen':'♕','white king':'♔','black king':'♚'})[piece]||'';btn.onclick=()=>{if(solved)return;if(sq===queen){selected=true;btn.classList.add('sel');$('hint').textContent='Now choose a destination.'}else if(selected&&sq===mate){solved=true;draw();$('hint').textContent='Checkmate. Your queen is protected by your king.'}else{$('hint').textContent=selected?'Try moving the queen one square forward.':'Tap the white queen first.'}};board.append(btn)}}draw()}
$('editReward').onclick=()=>{const r=get('reward');show('YOUR COLLECTION','Choose a reward','<p>Pick something you would enjoy. Unlocking it keeps your full token total.</p><form id="rewardForm"><label for="label">Your reward</label><input id="label" required maxlength="100" placeholder="An evening chess game"><label for="goal">Unlock at this many total tokens</label><input type="number" id="goal" min="1" max="999" value="3" required><button class="done">Save reward</button></form>');if(r){$('label').value=r.label;$('goal').value=r.goal}$('rewardForm').onsubmit=e=>{e.preventDefault();const label=$('label').value.trim();if(!label){$('label').focus();return}put('reward',{label,goal:Number($('goal').value),updated:Date.now()});render();dialog.close();toast('Reward saved');queueSync()}};
function settings() {
  const key = get('key');
  const recovery = '<details><summary>Link an existing collection</summary><form id="restore"><label for="code">Recovery key</label><input id="code" required pattern="[a-f0-9]{64}" autocomplete="off" spellcheck="false"><p>This adds this device’s tokens to the linked collection.</p><button class="done">Link and merge</button></form></details>';
  show('PREFERENCES','Your settings','<label><input id="quiet" type="checkbox" style="width:auto"> Reduce motion</label><hr><h3>Sync across devices</h3>' +
    (key ? '<p>Use your phone camera to scan your private QR code. Anyone with the code can open this collection.</p><button class="done" id="reveal">Show recovery key &amp; QR</button><div id="keyBox" hidden><canvas id="pairQR" aria-label="Private phone pairing QR code"></canvas><code id="keyText"></code><button class="textbtn" id="copyKey">Copy recovery key</button></div>' :
      '<p>Keep your tokens, practice times and reward together across devices.</p><button class="done" id="enable">Enable private sync</button>' + recovery));
  $('quiet').checked = !!get('quiet') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('quiet').disabled = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('quiet').onchange = e => { put('quiet',e.target.checked); render(); };
  if (key) {
    $('reveal').onclick = () => {
      const box = $('keyBox');
      box.hidden = !box.hidden;
      $('reveal').textContent = box.hidden ? 'Show recovery key & QR' : 'Hide recovery key & QR';
      if (box.hidden) return;
      $('keyText').textContent = key;
      const code = qrcode(0,'M');
      code.addData(location.origin + '/#pair=' + key);
      code.make();
      const count = code.getModuleCount(), scale = 6, canvas = $('pairQR');
      canvas.width = canvas.height = (count+8)*scale;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#111';
      for (let y=0;y<count;y++) for (let x=0;x<count;x++)
        if (code.isDark(y,x)) ctx.fillRect((4+x)*scale,(4+y)*scale,scale,scale);
    };
    $('copyKey').onclick = async () => {
      try { await navigator.clipboard.writeText(key); $('copyKey').textContent='Copied'; }
      catch { toast('Select and copy the key below the QR code.'); }
    };
  } else {
    $('enable').onclick = () => {
      put('key',Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''));
      settings(); queueSync(); startWatching();
    };
    $('restore').onsubmit = e => {
      e.preventDefault(); linkDevice($('code').value.trim(),e.currentTarget.querySelector('button'));
    };
  }
}
async function linkDevice(key,button) {
  button.disabled = true;
  try {
    const data = await api(key,{lookup:true});
    if (!data.exists) throw Error();
    if (get('key') && get('key') !== key) { toast('This browser is already linked to another collection.'); return; }
    put('key',key); merge(data); render(); queueSync(); startWatching();
    dialog.close(); location.hash='collection'; toast('Device linked');
  } catch {
    button.textContent='Try linking again'; toast('Could not link yet. Check your connection and the original device’s sync status.');
  } finally { button.disabled = false; }
}
function readPairingLink() {
  const match = /^#pair=([a-f0-9]{64})$/.exec(location.hash);
  if (!match) return;
  history.replaceState(null,'',location.pathname + location.search);
  route();
  if (get('key') === match[1]) { location.hash='collection'; return; }
  if (get('key')) {
    show('DEVICE SYNC','Already linked','<p>This browser belongs to a different collection. Open the code in a fresh browser profile to keep the two collections separate.</p>');
    return;
  }
  show('DEVICE SYNC','Link this device?','<p>Your tokens on this device will be added to the scanned collection.</p><button class="done" id="joinPhone">Link this device</button>');
  $('joinPhone').onclick = e => linkDevice(match[1], e.currentTarget);
}
window.addEventListener('hashchange',readPairingLink);
$('settings').onclick=settings;
async function api(key,data){const res=await fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify(data),signal:AbortSignal.timeout(45000)});if(!res.ok)throw Error('Sync unavailable');return res.json()}
function merge(data){for(const e of data.events){if(!get('event.'+e.id))put('event.'+e.id,e);}const local=get('reward');if(data.reward&&(!local||data.reward.updated>local.updated))put('reward',data.reward)}
async function queueSync(){const key=get('key');if(!key)return;if(busy){again=true;return}clearTimeout(syncRetry);busy=true;syncMessage='Syncing…';render();try{const all=events();for(let i=0;i<Math.max(1,all.length);i+=200){const result=await api(key,{events:all.slice(i,i+200),reward:get('reward')});merge(result)}syncMessage='Collection synced'}catch{syncMessage='Saved here · sync pending';if(navigator.onLine && !document.hidden)syncRetry=setTimeout(queueSync,15000)}finally{busy=false;render();if(again){again=false;queueSync()}}}
let watchController, watchedKey, retryTimer;
function startWatching() {
  const key = document.hidden || !navigator.onLine ? null : get('key');
  if (key && key === watchedKey) return;
  watchController?.abort();
  clearTimeout(retryTimer);
  watchedKey = key;
  if (!key) return;
  const controller = new AbortController();
  watchController = controller;
  watch(key, controller);
}
async function watch(key, controller) {
  try {
    const response = await fetch('/api/changes', {headers:{Authorization:'Bearer '+key}, signal:controller.signal});
    if (!response.ok) throw Error('Live updates unavailable');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!controller.signal.aborted) {
      const {value, done} = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, {stream:true});
      const lines = buffer.split('\n');
      buffer = lines.pop();
      if (lines.includes('data: refresh')) {
        const data = await api(key,{lookup:true});
        if (controller.signal.aborted) return;
        merge(data);
        render();
      }
    }
  } catch {
    // Offline tokens are already durable on this device.
  } finally {
    if (watchController === controller && !controller.signal.aborted) {
      controller.abort();
      watchedKey = null;
      retryTimer = setTimeout(() => { queueSync(); startWatching(); }, 5000);
    }
  }
}
window.addEventListener('online',()=>{queueSync();startWatching()});
window.addEventListener('offline',startWatching);
document.addEventListener('visibilitychange',()=>{startWatching();if(!document.hidden){render();queueSync()}});
try{route();render();readPairingLink();queueSync();startWatching()}catch{$('saveStatus').textContent='Local storage unavailable. Open in a browser with storage enabled.'}
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
