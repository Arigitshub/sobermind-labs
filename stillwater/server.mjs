import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import pg from 'pg';

const assets = new Map([['/scene.js',['scene.js','text/javascript']],['/qr.js',['../node_modules/qrcode-generator/qrcode.js','text/javascript']],['/', ['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/sw.js',['sw.js','text/javascript']],['/style.css',['style.css','text/css']],['/lake.webp',['lake.webp','image/webp']]]);
assets.set('/serif.woff2', ['../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2','font/woff2']);
assets.set('/italic.woff2', ['../node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2','font/woff2']);
assets.set('/sans.woff2', ['../node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2','font/woff2']);
const pool = new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:12000,idleTimeoutMillis:20000});
pool.on('error',()=>console.error('Database connection interrupted'));
const send = (res,status,data) => {res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function validTime(value) {
  if (value == null) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString() === value;
}
function validEvent(e){if(!e||!uuid.test(e.id)||!['count','water','chess','craving'].includes(e.practice)||!validTime(e.logged_at)||!validTime(e.started_at)||(e.started_at && (!e.logged_at || e.started_at > e.logged_at))||!/^\d{4}-\d{2}-\d{2}$/.test(e.day))return false;const d=new Date(e.day+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===e.day}
function validReward(r){return r==null||typeof r.label==='string'&&r.label.trim().length>0&&r.label.length<=100&&Number.isInteger(r.goal)&&r.goal>=1&&r.goal<=999&&Number.isSafeInteger(r.updated)&&r.updated>=0&&r.updated<=Date.now()+300000}
const rates=new Map();
setInterval(()=>{for(const [ip,v] of rates)if(v.until<Date.now())rates.delete(ip)},60000).unref();
// Each stream only receives invalidations for its authenticated collection.
const listeners = new Map();
function changes(req, res) {
 const bearer = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '');
 if (!bearer) return send(res,401,{error:'Recovery key required'});
 const owner = createHash('sha256').update(bearer[1]).digest('hex');
 const peers = listeners.get(owner) || new Set();
 if (peers.size >= 12 || (!peers.size && listeners.size >= 256)) return send(res,429,{error:'Try again shortly'});
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no'});
 listeners.set(owner,peers);
 peers.add(res);
 res.write('data: refresh\n\n');
 const heartbeat = setInterval(()=>res.write(': ping\n\n'),20000);
 res.once('close',()=>{
   clearInterval(heartbeat);
   peers.delete(res);
   if (!peers.size) listeners.delete(owner);
 });
}
async function sync(req,res){
 const bearer=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'');
 if(!bearer)return send(res,401,{error:'Recovery key required'});
 if(req.headers['sec-fetch-site']==='cross-site')return send(res,403,{error:'Same origin required'});
 const ip=req.socket.remoteAddress;const rate=rates.get(ip);if(!rate||rate.until<Date.now())rates.set(ip,{until:Date.now()+60000,count:1});else if(++rate.count>240)return send(res,429,{error:'Try again shortly'});
 let body='';for await(const chunk of req){body+=chunk;if(body.length>50000)return send(res,413,{error:'Request too large'})}
 let input;try{input=JSON.parse(body)}catch{return send(res,400,{error:'Invalid JSON'})}
 if(!input||typeof input!=='object')return send(res,400,{error:'Invalid sync request'});
 const lookup=input.lookup===true;
 if(!lookup&&(!Array.isArray(input.events)||input.events.length>200||!input.events.every(validEvent)||!validReward(input.reward)))return send(res,400,{error:'Invalid practice data'});
 const owner=createHash('sha256').update(bearer[1]).digest('hex');
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  let changed = false;
  if(!lookup){
   await client.query('INSERT INTO practice_collections VALUES ($1) ON CONFLICT DO NOTHING',[owner]);
   if(input.events.length)changed = (await client.query('INSERT INTO practice_tokens (owner_hash,event_id,practice,day,logged_at,started_at) SELECT $1,x.id,x.practice,x.day,x.logged_at,x.started_at FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,practice text,day date,logged_at timestamptz,started_at timestamptz) ON CONFLICT DO NOTHING',[owner,JSON.stringify(input.events)])).rowCount > 0;
   const r=input.reward;if(r)changed = (await client.query('INSERT INTO practice_rewards VALUES ($1,$2,$3,$4) ON CONFLICT(owner_hash) DO UPDATE SET label=excluded.label,goal=excluded.goal,updated=excluded.updated WHERE excluded.updated>practice_rewards.updated',[owner,r.label.trim(),r.goal,r.updated])).rowCount > 0 || changed;
  }
  const exists=(await client.query('SELECT 1 FROM practice_collections WHERE owner_hash=$1',[owner])).rowCount>0;
  const events=(await client.query('SELECT event_id AS id,practice,day::text,logged_at,started_at FROM practice_tokens WHERE owner_hash=$1 ORDER BY day,event_id',[owner])).rows;
  for (const entry of events) {
    if (entry.logged_at == null) delete entry.logged_at;
    if (entry.started_at == null) delete entry.started_at;
  }
  const reward=(await client.query('SELECT label,goal,updated FROM practice_rewards WHERE owner_hash=$1',[owner])).rows[0]||null;
  if(reward)reward.updated=Number(reward.updated);
  await client.query('COMMIT');
  if(changed) for(const peer of listeners.get(owner) || []) peer.write('data: refresh\n\n');
  send(res,200,{exists,events,reward});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 try{const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/api/changes' && req.method==='GET')return changes(req,res);
  if(path==='/api/sync'&&req.method==='POST')return await sync(req,res);
  if(!['GET','HEAD'].includes(req.method))return send(res,405,{error:'Method unavailable'});
  if(path==='/health')return send(res,200,{ok:true});
  const asset=assets.get(path);if(!asset)return send(res,404,{error:'Unknown path'});
  const data=await readFile(new URL('./public/'+asset[0],import.meta.url));res.writeHead(200,{'Content-Type':asset[1],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:data);
 }catch{send(res,503,{error:'Temporarily unavailable. Your local data is safe.'})}
});
server.listen(Number(process.env.PORT)||3000,'0.0.0.0');
