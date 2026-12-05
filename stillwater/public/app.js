'use strict';
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const NS = 'stillwater.v1.';
const practices = {
  count: {title:'Count backward',sub:'Find your own rhythm',icon:'count',past:'I tried counting'},
  water: {title:'Sip water',sub:'A sensory pause',icon:'water',past:'I tried water'},
  chess: {title:'Play a chess puzzle',sub:'One move to focus',icon:'chess',past:'I tried chess'}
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

let syncMessage='', busy=false, again=false, syncRetry;
function render(){
  const all=events(),today=dayKey(),reward=get('reward');
  $('date').textContent=dateLabel(today,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();
  $('total').textContent=all.length;$('colTotal').textContent=all.length+' token'+(all.length===1?'':'s');
  const logCount = all.filter(entry => entry.practice === 'craving').length;
  const practiceCount = all.length - logCount;
  $('tokenBreakdown').textContent = logCount + (logCount === 1 ? ' craving logged' : ' cravings logged') +
    ' · ' + practiceCount + (practiceCount === 1 ? ' practice tried' : ' practices tried');
  const first=all.at(-1)?.day||today;
  const block=Math.max(0,Math.floor((Date.parse(today)-Date.parse(first))/604800000));
  const start=offset(first,block*7);
  const counts=new Map();for(const e of all)counts.set(e.day,(counts.get(e.day)||0)+1);
  $('week').replaceChildren(...Array.from({length:7},(_,i)=>{const d=offset(start,i),num=counts.get(d)||0;const el=document.createElement('div');el.className='day'+(d===today?' today':'');el.setAttribute('aria-label',dateLabel(d,{month:'short',day:'numeric'})+', '+num+' tokens');el.innerHTML='<small>'+dateLabel(d,{weekday:'short'})+'</small><b>'+num+'</b>';return el}));
  $('weekNote').textContent=all.length?dateLabel(start,{month:'short',day:'numeric'})+' – '+dateLabel(offset(start,6),{month:'short',day:'numeric'})+' · New York time':'Your week begins with your first token.';
  $('rewardText').textContent=reward?(all.length>=reward.goal?'Unlocked · ':'')+reward.label+' · '+Math.min(all.length,reward.goal)+' / '+reward.goal+' tokens':'Pick something small to look forward to.';
  $('editReward').textContent=reward?'Edit reward →':'Choose a reward →';
  const hist=$('history');hist.replaceChildren();if(!all.length)hist.textContent='Your first check-in or practice will appear here.';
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
    if (entry.practice !== 'craving' && entry.started_at && entry.logged_at) {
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
  show('STILLWATER','Lake view','<div class="lakeVista" role="img" aria-label="A golden sun behind mountain ridges above a forest-lined lake"><canvas class="landscape"></canvas><button type="button" class="lakePebble" id="lakePebble" aria-label="Turn the lake pebble" aria-describedby="pebbleHint"><span class="pebbleHalo" aria-hidden="true"></span><span class="pebbleSurface" aria-hidden="true"></span></button></div><p id="pebbleHint">Tap the pebble or slide a finger across it to turn it.</p><button class="done" id="leaveLake">Back to studio</button>');
  dialog.classList.add('lakeDialog');
  window.paintLake($('content').querySelector('canvas'));
  setupPebble($('lakePebble'));
  $('leaveLake').onclick = () => dialog.close();
};
function setupPebble(button) {
  const surface = button.querySelector('.pebbleSurface');
  const halo = button.querySelector('.pebbleHalo');
  let turn = 0;
  let drag = null;
  let moved = false;
  function rotate(value) {
    turn = value % 360;
    surface.style.setProperty('--turn', turn + 'deg');
  }
  button.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    moved = false;
    drag = {x: event.clientX, start: turn, id: event.pointerId};
    button.setPointerCapture(event.pointerId);
  };
  button.onpointermove = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const distance = event.clientX - drag.x;
    if (Math.abs(distance) > 3) moved = true;
    if (moved) rotate(drag.start + distance);
  };
  button.onlostpointercapture = () => { drag = null; };
  button.onclick = event => {
    if (!moved || event.detail === 0) rotate(turn + 30);
    moved = false;
    if (document.body.classList.contains('quiet')) return;
    for (const animation of halo.getAnimations()) animation.cancel();
    halo.animate([{transform:'scale(.75)',opacity:.55},{transform:'scale(1.65)',opacity:0}], {duration:1000,easing:'ease-out'});
  };
}
dialog.addEventListener('close', () => dialog.classList.remove('lakeDialog','practicing'));
$('sceneToggle').onclick = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return toast('Your device has reduced motion enabled.');
  put('quiet',!get('quiet')); render();
};
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',render);
$('start').onclick = () => {
  const choices = Object.entries(practices).map(([kind, item]) =>
    '<button type="button" class="practice" data-practice="' + kind + '">' +
    '<span class="tile ' + kind + '">' + icon(item.icon) + '</span>' +
    '<span><strong>' + item.title + '</strong><small>' + item.sub + '</small></span></button>'
  ).join('');
  show('PRACTICE', 'Choose a practice', '<div class="choices">' + choices + '</div>');
};
$('quickLog').onclick = () => {
  const options = [['craving', 'Craving only', 'waves'], ...Object.entries(practices)
    .map(([kind, item]) => [kind, item.past, item.icon])];
  const buttons = options.map(([kind, title, symbol]) =>
    '<button type="button" class="practice" data-record="' + kind + '">' +
    '<span class="tile ' + kind + '">' + icon(symbol) + '</span><strong>' + title + '</strong></button>'
  ).join('');
  show('QUICK LOG', 'What happened?', '<p>Save one token with the current time.</p><div class="choices" id="quickChoices">' + buttons + '</div>');
  const id = crypto.randomUUID();
  $('quickChoices').onclick = event => {
    const button = event.target.closest('[data-record]');
    if (!button || !dialog.open || button.disabled) return;
    button.disabled = true;
    if (!saveToken(button.dataset.record, id)) {
      button.disabled = false;
      return;
    }
    dialog.close();
    toast(button.dataset.record === 'craving' ? 'Craving logged. One token added.' : 'Practice logged. One token added.');
  };
};
$('logCraving').onclick = event => {
  const button = event.currentTarget;
  if (button.getAttribute('aria-disabled') === 'true') return;
  if (!saveToken('craving', crypto.randomUUID())) return;
  button.setAttribute('aria-disabled', 'true');
  $('logLabel').textContent = 'Logged ✓';
  toast('Craving logged. One token added.');
  setTimeout(() => {
    button.removeAttribute('aria-disabled');
    $('logLabel').textContent = 'Log a craving';
  }, 1800);
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-practice]');if(b)practice(b.dataset.practice)});
function saveToken(practice, id, started) {
  const now = new Date();
  const entry = {id, day:dayKey(now), practice};
  entry.logged_at = now.toISOString();
  if (started !== undefined) entry.started_at = new Date(Math.min(started, now.getTime())).toISOString();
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
  const content={count:'Start at 10,000 and count back by thousands. Tap for the next number, or count in your head.',water:'Hold your glass for a moment. Notice how it feels in your hand, then take a sip at your own pace.',chess:'White to move. Find checkmate in one.'};
  const extra=k==='count'?'<button class="bigcount" id="countdown" aria-label="Count 10,000, tap for the next number">10,000</button>':k==='chess'?'<div class="board" id="board" aria-label="Chess puzzle"></div><p id="hint" role="status"></p><div class="puzzleNav"><small id="puzzleNo"></small><button class="textbtn" id="nextPuzzle">Another puzzle</button></div>':'<div class="tile water" style="margin:20px auto;width:84px;height:84px">'+icon('water')+'</div>';
  const switches = Object.keys(practices).filter(kind=>kind!==k).sort((a,b)=>Number(b==='water')-Number(a==='water'));
  const switcher = '<div class="switchPractice" aria-label="Other practices">'+switches.map(kind=>'<button data-practice="'+kind+'">'+icon(kind)+practices[kind].title+'</button>').join('')+'</div>';
  show('ONE PRACTICE · ONE TOKEN',practices[k].title,switcher+'<p id="chessPrompt">'+content[k]+'</p>'+extra+'<button class="done" id="earn">I tried it · collect 1 token</button><small class="effortNote">Trying counts, even if the urge stays.</small>');
  dialog.scrollTop=0;
  dialog.classList.add('practicing');
  if(k==='count'){$('countdown').onclick=e=>{const b=e.currentTarget,n=Number(b.textContent.replaceAll(',',''))-1000;b.textContent=n>0?n.toLocaleString('en-US'):'✓';b.setAttribute('aria-label',n>0?'Count '+n+', tap for the next number':'Count complete');if(n<1)b.disabled=true}}
  if(k==='chess')chess();
  const id=crypto.randomUUID();
  $('earn').onclick=e=>collectPractice(k,id,started,e.currentTarget);
}
function collectPractice(kind, id, started, button) {
  if (button.disabled) return;
  button.disabled = true;
  if (!saveToken(kind, id, started)) { button.disabled = false; return; }
  const from = button.getBoundingClientRect();
  dialog.close();
  location.hash = 'collection';
  route();
  const destination = document.querySelector('.shelf .coin');
  const heading = $('colTotal');
  heading.focus({preventScroll:true});
  toast('One token added for trying.');
  if (document.body.classList.contains('quiet') || !destination.animate) return;
  const to = destination.getBoundingClientRect();
  const fly = destination.cloneNode(true);
  fly.classList.add('travelling');
  fly.setAttribute('aria-hidden','true');
  document.body.append(fly);
  const dx = from.left + from.width/2 - to.left - to.width/2;
  const dy = from.top + from.height/2 - to.top - to.height/2;
  fly.style.left = to.left+'px';
  fly.style.top = to.top+'px';
  const flight = fly.animate([
    {transform:'translate('+dx+'px,'+dy+'px) scale(.38) rotate(-23deg)',opacity:.85},
    {transform:'translate('+dx*.52+'px,'+(dy*.52-28)+'px) scale(.83) rotate(7deg)',offset:.48,opacity:1},
    {transform:'translate(0,0) scale(1) rotate(-7deg)',opacity:1}
  ],{duration:680,easing:'cubic-bezier(.22,.65,.28,1)'});
  // Stop in place if navigation, resizing or scrolling moves the landing point.
  const cancel = ()=>flight.cancel();
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const cleanup = () => {
    fly.remove();
    for(const event of ['resize','scroll']) window.removeEventListener(event,cancel);
    media.removeEventListener('change',cancel);
  };
  for(const event of ['resize','scroll']) window.addEventListener(event,cancel);
  const onRoute = () => { if(location.hash !== '#collection') cancel(); };
  window.addEventListener('hashchange',onRoute);
  media.addEventListener('change',cancel);
  flight.finished.then(()=>{
    if (location.hash==='#collection' && !document.body.classList.contains('quiet')) {
      destination.animate([{transform:'scale(1.09) rotate(-7deg)'},{transform:'scale(1) rotate(-7deg)'}],{duration:240,easing:'ease-out'});
    }
  },()=>{}).finally(()=>{cleanup();window.removeEventListener('hashchange',onRoute);});
}

const chessPuzzles = [
  {position:'7k/8/5KQ1/8/8/8/8/8',from:'g6',to:'g7',help:'Keep the queen beside your king.',finish:'Your king protects the queen on g7.'},
  {position:'6k1/5ppp/8/8/8/8/8/R5K1',from:'a1',to:'a8',help:'Look along the back rank.',finish:'The rook covers the back rank. The pawns block the king’s escape.'},
  {position:'6rk/6pp/8/4N3/8/8/6K1/8',from:'e5',to:'f7',help:'The knight can jump over the king’s defenders.',finish:'The knight checks from f7. Black’s own pieces surround the king.'},
  {position:'7k/5K1p/8/8/8/8/8/2B5',from:'c1',to:'b2',help:'Find the long diagonal to h8.',finish:'The bishop covers the diagonal, and your king covers g7 and g8.'},
  {position:'k7/8/1QK5/8/8/8/8/8',from:'b6',to:'b7',help:'Keep the queen protected as she approaches the corner.',finish:'Your king protects the queen on b7.'}
];
const chessNames = {k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
const chessArt = {
  p:'<circle cx="20" cy="12" r="5"/><path d="M16 18h8c-1 7 0 9 4 12H12c4-3 5-5 4-12Z"/>',
  k:'<path d="M20 3v9m-4-5h8"/><path d="M13 17c-5-9 3-11 7-5 5-6 12-4 7 5l-3 6 3 7H13l3-7Z"/>',
  q:'<path d="m8 12 6 4 6-9 6 9 6-4-6 12H14Z"/><path d="m15 25-2 5h14l-2-5Z"/><circle cx="8" cy="11" r="2"/><circle cx="20" cy="6" r="2"/><circle cx="32" cy="11" r="2"/>',
  r:'<path d="M10 8h5v4h3V8h4v4h3V8h5v9l-5 3 1 10H14l1-10-5-3Z"/>',
  b:'<path d="M20 5c-3 5-10 8-8 15 1 3 3 4 6 5l-4 5h13l-5-5c9-4 8-11-2-20Z"/><path d="m17 12 5 7" fill="none"/>',
  n:'<path d="M13 29c1-7 7-10 9-15l-7 5-6-2 4-8 6-3 1-4 4 4c6 3 6 12 5 23Z"/><circle cx="17" cy="11" r="1" fill="currentColor"/>'
};
function pieceIcon(piece) {
  const type=piece.toLowerCase(), side=piece===type?'black':'white';
  return '<svg class="chessman '+side+'" viewBox="0 0 40 40" aria-hidden="true">'+chessArt[type]+'<path d="M11 30h18l2 5H9Z"/></svg>';
}
function chess(){
  const board=$('board'),hint=$('hint'),next=$('nextPuzzle');
  let index=events().filter(e=>e.practice==='chess').length%chessPuzzles.length;
  let selected=false,solved=false;
  const files='abcdefgh';
  function draw() {
    const puzzle=chessPuzzles[index], pieces={};
    puzzle.position.split('/').forEach((row,i)=>{
      let file=0;
      for(const char of row) {
        if(/[1-8]/.test(char)) file+=Number(char);
        else pieces[files[file++]+(8-i)]=char;
      }
    });
    if(solved){pieces[puzzle.to]=pieces[puzzle.from];delete pieces[puzzle.from];}
    const source=pieces[solved?puzzle.to:puzzle.from];
    const pieceName=chessNames[source.toLowerCase()];
    $('chessPrompt').textContent='White to move. Find checkmate in one.';
    $('puzzleNo').textContent='Puzzle '+(index+1)+' of '+chessPuzzles.length;
    hint.textContent=solved?'Checkmate. '+puzzle.finish:'Tap the white '+pieceName+' to begin.';
    board.replaceChildren();
    for(let rank=8;rank>=1;rank--)for(let file=0;file<8;file++){
      const square=files[file]+rank,piece=pieces[square],btn=document.createElement('button');
      btn.type='button';btn.className='square'+((rank+file)%2?' dark':'');
      btn.dataset.square=square;
      btn.setAttribute('aria-label',square+(piece?' '+(piece===piece.toLowerCase()?'black ':'white ')+chessNames[piece.toLowerCase()]:''));
      btn.tabIndex=square===(solved?puzzle.to:puzzle.from)?0:-1;
      if(piece)btn.innerHTML=pieceIcon(piece);
      if(file===0 || rank===1) {
        const label=document.createElement('small');label.className='squareCoord';
        label.setAttribute('aria-hidden','true');label.textContent=(file===0?rank:'')+(rank===1?files[file]:'');btn.append(label);
      }
      if(solved && square===puzzle.to) btn.classList.add('mated');
      btn.onclick=()=>{
        if(solved)return;
        if(square===puzzle.from){selected=true;btn.classList.add('sel');hint.textContent='Choose a destination. '+puzzle.help;}
        else if(selected && square===puzzle.to){solved=true;draw();board.querySelector('[tabindex="0"]').focus({preventScroll:true});}
        else hint.textContent=selected?puzzle.help:'Start with the white '+pieceName+'.';
      };
      board.append(btn);
    }
  }
  board.onkeydown=e=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
    const sq=e.target.dataset.square;
    if(!step || !sq)return;
    e.preventDefault();
    const target=files[Math.min(7,Math.max(0,files.indexOf(sq[0])+step[0]))]+Math.min(8,Math.max(1,Number(sq[1])+step[1]));
    board.querySelector('[tabindex="0"]').tabIndex=-1;
    const cell=board.querySelector('[data-square="'+target+'"]');cell.tabIndex=0;cell.focus({preventScroll:true});
  };
  next.onclick=()=>{index=(index+1)%chessPuzzles.length;selected=false;solved=false;draw();};
  draw();
}
$('editReward').onclick=()=>{const r=get('reward');show('YOUR COLLECTION','Choose a reward','<p>Pick something you would enjoy. Unlocking it keeps your full token total.</p><form id="rewardForm"><label for="label">Your reward</label><input id="label" required maxlength="100" placeholder="Something you’d enjoy"><label for="goal">Unlock at this many total tokens</label><input type="number" id="goal" min="1" max="999" required><button class="done">Save reward</button></form>');if(r){$('label').value=r.label;$('goal').value=r.goal}$('rewardForm').onsubmit=e=>{e.preventDefault();const label=$('label').value.trim();if(!label){$('label').focus();return}put('reward',{label,goal:Number($('goal').value),updated:Date.now()});render();dialog.close();toast('Reward saved');queueSync()}};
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
