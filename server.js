import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express();
const PORT=Number(process.env.PORT||3000);
const PASSWORD=process.env.HQ_PASSWORD||'';
const AI_KEY=process.env.OPENAI_API_KEY||'';
const AI_MODEL=process.env.OPENAI_MODEL||'gpt-4.1-mini';
const AI_URL=process.env.OPENAI_BASE_URL||'https://api.openai.com/v1';
const db=new Database(process.env.DB_PATH||path.join(__dirname,'business-hq.sqlite'));
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, updated_at TEXT NOT NULL);`);
db.exec(`CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);`);
app.disable('x-powered-by');
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'","https://fonts.googleapis.com"],fontSrc:["'self'","https://fonts.gstatic.com"],imgSrc:["'self'","data:"],scriptSrc:["'self'"],connectSrc:["'self'"]}}}));
app.use(express.json({limit:'2mb'}));
app.use(rateLimit({windowMs:15*60*1000,limit:180,standardHeaders:true,legacyHeaders:false}));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const cookieName='hq_session';
function setCookie(res,token){res.cookie(cookieName,token,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',maxAge:8*60*60*1000,path:'/'})}
function auth(req,res,next){
 if(!PASSWORD)return res.status(503).json({error:'Set HQ_PASSWORD in .env before enabling protected backend features.'});
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.split('=').slice(1).join('=');
 if(!token)return res.status(401).json({error:'Sign in required.'});
 const row=db.prepare('SELECT expires_at FROM sessions WHERE token_hash=?').get(hash(decodeURIComponent(token)));
 if(!row||row.expires_at<Date.now())return res.status(401).json({error:'Session expired. Sign in again.'});
 next();
}
app.get('/api/health',(req,res)=>res.json({ok:true,authRequired:!!PASSWORD,aiConfigured:!!AI_KEY,model:AI_KEY?AI_MODEL:null}));
app.post('/api/login',rateLimit({windowMs:15*60*1000,limit:8}), (req,res)=>{
 if(!PASSWORD)return res.status(503).json({error:'Set HQ_PASSWORD in .env first.'});
 const supplied=String(req.body?.password||'');
 const a=Buffer.from(hash(supplied)),b=Buffer.from(hash(PASSWORD));
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return res.status(401).json({error:'Incorrect password.'});
 const token=crypto.randomBytes(32).toString('hex');
 db.prepare('INSERT INTO sessions(token_hash,expires_at) VALUES(?,?)').run(hash(token),Date.now()+8*60*60*1000);
 setCookie(res,token);res.json({ok:true});
});
app.post('/api/logout',auth,(req,res)=>{const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.split('=').slice(1).join('=');if(token)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(decodeURIComponent(token)));res.clearCookie(cookieName,{path:'/'});res.json({ok:true})});
app.get('/api/workspace',auth,(req,res)=>{const row=db.prepare('SELECT payload,updated_at FROM workspace WHERE id=1').get();res.json(row?{data:JSON.parse(row.payload),updatedAt:row.updated_at}:{data:null})});
app.put('/api/workspace',auth,(req,res)=>{
 const payload=req.body?.data;
 if(!payload||typeof payload!=='object'||!Array.isArray(payload.tasks))return res.status(400).json({error:'Invalid workspace payload.'});
 const now=new Date().toISOString();
 db.prepare(`INSERT INTO workspace(id,payload,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at`).run(JSON.stringify(payload),now);
 res.json({ok:true,updatedAt:now});
});
app.post('/api/ai',auth,async(req,res)=>{
 if(!AI_KEY)return res.status(503).json({error:'AI provider is not configured. Add OPENAI_API_KEY to the server .env file.'});
 const prompt=String(req.body?.prompt||'').trim();
 if(!prompt||prompt.length>12000)return res.status(400).json({error:'Prompt must be between 1 and 12,000 characters.'});
 const context=JSON.stringify(req.body?.context||{}).slice(0,18000);
 try{
  const response=await fetch(`${AI_URL.replace(/\/$/,'')}/chat/completions`,{method:'POST',headers:{Authorization:`Bearer ${AI_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({model:AI_MODEL,temperature:0.3,messages:[{role:'system',content:'You are the BUSINESS HQ business strategist. Be commercially rigorous, separate facts from assumptions, show calculations, state uncertainty, and provide actionable next steps. Do not fabricate market research, supplier quotes, legal conclusions or financial facts. Ask for evidence when missing. The user operates in the UK unless context says otherwise.'},{role:'user',content:`Workspace context (unverified user-entered assumptions): ${context}\n\nRequest: ${prompt}`} ]})});
  const body=await response.json();
  if(!response.ok)return res.status(502).json({error:body?.error?.message||'AI provider request failed.'});
  const answer=body.choices?.[0]?.message?.content;
  if(!answer)return res.status(502).json({error:'AI provider returned an empty response.'});
  res.json({answer,model:AI_MODEL});
 }catch(err){res.status(502).json({error:'Could not reach AI provider: '+err.message})}
});
app.use(express.static(path.join(__dirname,'../public'),{extensions:['html']}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'../public/index.html')));
app.listen(PORT,()=>console.log(`BUSINESS HQ listening on http://localhost:${PORT}`));
