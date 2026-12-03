import express from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { defaults, validateSettings, summarize } from './clock.js';
const app=express();
app.disable('x-powered-by');
app.use(express.json({limit:'8kb'}));
app.use('/api',(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
const key=process.env.KITE_API_KEY, secret=process.env.KITE_API_SECRET;
let token=null, pending=null, settings={...defaults}, cache=null;
const demo=[{tradingsymbol:'DEMO-A',exchange:'DEMO',quantity:2000,average_price:1000,last_price:1250,close_price:1225},{tradingsymbol:'DEMO-B',exchange:'DEMO',quantity:2500,average_price:1080,last_price:1000,close_price:980}];
async function kite(path,options={}) {
  const response=await fetch(`https://api.kite.trade${path}`,{...options,headers:{'X-Kite-Version':'3',...(options.headers||{})},signal:AbortSignal.timeout(15000)});
  const body=await response.json();
  if (!response.ok || body.status!=='success') {
    const error=new Error(body.error_type==='TokenException'?'Kite session expired. Reconnect.':'Kite request failed. Try again.');
    error.expired=body.error_type==='TokenException'||response.status===403;
    throw error;
  }
  return body.data;
}
app.get('/api/status',(_req,res)=>res.json({configured:!!(key&&secret),connected:!!token,settings}));
app.get('/api/login',(_req,res)=>{
  if(!key||!secret) return res.status(400).send('Set KITE_API_KEY and KITE_API_SECRET in .env first.');
  const state=randomBytes(24).toString('hex');
  pending={state,expires:Date.now()+300000};
  res.cookie('fc_login',state,{httpOnly:true,sameSite:'lax',maxAge:300000,path:'/api/callback'});
  const url=new URL('https://kite.zerodha.com/connect/login');
  url.searchParams.set('v','3');url.searchParams.set('api_key',key);
  url.searchParams.set('redirect_params',new URLSearchParams({state}).toString());
  res.redirect(url.toString());
});
app.get('/api/callback',async(req,res)=>{
  const state=req.query.state||new URLSearchParams(typeof req.query.redirect_params==='string'?req.query.redirect_params:'').get('state');
  const cookie=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('fc_login='))?.slice(9);
  if(!pending||pending.expires<Date.now()||cookie!==pending.state||(state&&state!==pending.state)||typeof req.query.request_token!=='string') return res.status(400).send('Invalid or expired login. Return to the dashboard and reconnect.');
  pending=null;res.clearCookie('fc_login',{path:'/api/callback'});
  try{
    const request_token=req.query.request_token;
    const checksum=createHash('sha256').update(key+request_token+secret).digest('hex');
    const data=await kite('/session/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({api_key:key,request_token,checksum})});
    if(process.env.KITE_USER_ID&&data.user_id!==process.env.KITE_USER_ID) return res.status(403).send('Unexpected Zerodha account.');
    token=data.access_token;cache=null;
    res.redirect('http://127.0.0.1:5173/?mode=kite');
  }catch{res.status(502).send('Kite login failed. Return to dashboard and retry.');}
});
app.put('/api/settings',(req,res)=>{try{settings=validateSettings(req.body);res.json(settings);}catch(e){res.status(400).json({error:e.message});}});
app.get('/api/freedom-clock',async(req,res)=>{
  const mode=req.query.mode||'demo';
  if(!['demo','kite'].includes(mode)) return res.status(400).json({error:'Invalid mode'});
  if(mode==='demo')return res.json(summarize(demo,settings,'demo'));
  if(!token)return res.status(401).json({error:'Connect your Zerodha account first.'});
  try{
    if(!cache||Date.now()-cache.time>=300000){
      const rows=await kite('/portfolio/holdings',{headers:{Authorization:`token ${key}:${token}`}});
      cache={rows,time:Date.now()};
    }
    res.json(summarize(cache.rows,settings,'kite',new Date(cache.time).toISOString()));
  }catch(e){if(e.expired){token=null;cache=null;}res.status(e.expired?401:502).json({error:e.expired?'Session expired. Reconnect to Kite.':'Holdings unavailable. Retry shortly.'});}
});
// Local single-user prototype only; do not expose directly to a network.
app.listen(4000,'127.0.0.1',()=>console.log('FreedomClock API: http://127.0.0.1:4000'));
