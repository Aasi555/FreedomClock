import { createHash } from 'node:crypto';
export function growwChecksum(secret,timestamp){return createHash('sha256').update(secret+timestamp).digest('hex');}
export function createGroww(key,secret,request=fetch){
  let token=null,cache=null;
  const configured=Boolean(key&&secret);
  function fail(message,status=502){return Object.assign(new Error(message),{status});}
  async function call(path,authorization,options={}){
    let response,body;
    try{response=await request('https://api.groww.in/v1'+path,{...options,headers:{Accept:'application/json','X-API-VERSION':'1.0',Authorization:'Bearer '+authorization,...options.headers},signal:AbortSignal.timeout(15000)});body=await response.json();}
    catch{throw fail('Groww unavailable. Check network and try again.');}
    if(!response.ok||body?.status==='FAILURE'){
      if(response.status===401||response.status===403){if(path!=='/token/api/access'){token=null;cache=null;}throw fail('Groww access denied. Check daily key approval and free holdings entitlement; use CSV import if unavailable.',response.status);}
      throw fail('Groww request rejected. Check API key type, daily approval, and free plan access.');
    }
    return body;
  }
  return {
    status:()=>({configured,connected:Boolean(token)}),
    async connect(){
      if(!configured)throw fail('Set GROWW_API_KEY and GROWW_API_SECRET in .env and restart.',400);
      const timestamp=String(Math.floor(Date.now()/1000));
      const body=await call('/token/api/access',key,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key_type:'approval',checksum:growwChecksum(secret,timestamp),timestamp})});
      if(typeof body?.token!=='string'||!body.token||body.isActive===false)throw fail('Groww token unavailable. Approve the key on Groww Cloud and retry.',401);
      token=body.token;cache=null;return {connected:true};
    },
    async holdings(){
      if(!token)throw fail('Connect Groww first, or import holdings CSV.',401);
      if(cache&&Date.now()-cache.time<300000)return cache;
      const body=await call('/holdings/user',token);
      if(body.status!=='SUCCESS'||!Array.isArray(body.payload?.holdings))throw fail('Unexpected Groww holdings response.');
      cache={rows:body.payload.holdings,time:Date.now()};return cache;
    }
  };
}
// CSV parser supports quoted cells, escaped quotes, CRLF and BOM.
export function csvRows(input){
  const s=String(input).replace(/^\uFEFF/,'');const rows=[];let row=[],cell='',quoted=false;
  for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;}else if(c==='"'&&cell===''){quoted=true;}else if(c===','){row.push(cell.trim());cell='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=c;}
  if(quoted)throw new Error('Malformed CSV: unterminated quoted field.');
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);
  if(!rows.length)throw new Error('Empty CSV.');
  const headers=rows.shift().map(h=>h.toLowerCase());
  if(new Set(headers).size!==headers.length)throw new Error('Duplicate CSV columns.');
  return {headers,rows:rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])))};
}
const isinOK=s=>/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(s);
const numberOrNull=x=>x!==''&&x!=null&&Number.isFinite(Number(x))?Number(x):null;
export function parsePrices(csv){
  const {headers,rows}=csvRows(csv);
  if(!['isin','clspric','traddt'].every(h=>headers.includes(h)))throw Error('Upload an extracted UDiFF cash-market CSV with ISIN, ClsPric and TradDt columns.');
  const prices=new Map(), dates=new Set();
  for(const r of rows){
    const isin=r.isin.toUpperCase(),price=numberOrNull(r.clspric),date=r.traddt;
    if(!isinOK(isin)||!(price>0))continue;
    if(r.sgmt&&r.sgmt!=='CM')continue;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||date>new Date().toISOString().slice(0,10))throw Error('Invalid or future trading date.');
    dates.add(date);
    const candidate={price,close:numberOrNull(r.prvsclsgpric),date,exchange:(r.src||'NSE').toUpperCase(),series:r.sctysrs||''};
    if(!['NSE','BSE'].includes(candidate.exchange))continue;
    const old=prices.get(isin);
    if(!old||candidate.series==='EQ'&&old.series!=='EQ')prices.set(isin,candidate);
    else if(old.series===candidate.series&&old.price!==candidate.price)throw Error('Conflicting close prices for '+isin+' in this file.');
  }
  if(!prices.size||dates.size!==1)throw Error('Use a nonempty single-day NSE/BSE cash-market CSV.');
  return {prices,date:[...dates][0]};
}
export function parseManualHoldings(csv){
  const {headers,rows}=csvRows(csv);
  if(!['isin','trading_symbol','quantity','average_price'].every(h=>headers.includes(h)))throw Error('Use CSV headers: isin,trading_symbol,quantity,average_price');
  const seen=new Set();
  return rows.map(r=>{
    const isin=r.isin.toUpperCase(),quantity=numberOrNull(r.quantity),average_price=numberOrNull(r.average_price);
    if(!isinOK(isin)||!r.trading_symbol||quantity===null||quantity<0||average_price===null||average_price<0||seen.has(isin))throw Error('Invalid or duplicate holding in CSV: '+(r.trading_symbol||isin));
    seen.add(isin);return {isin,trading_symbol:r.trading_symbol,quantity,average_price};
  });
}
export function normalizeGroww(rows,prices){
  return rows.map(h=>{
    const isin=String(h.isin||'').toUpperCase(),p=prices.get(isin);
    const quantity=numberOrNull(h.quantity);
    if(quantity===null||quantity<0)throw Error('Groww returned invalid net quantity.');
    return {broker:'Groww',isin,tradingsymbol:h.trading_symbol,exchange:p?.exchange||'NSE',quantity,t1_quantity:0,average_price:h.average_price,last_price:p?.price??null,close_price:p?.close??null,priceDate:p?.date??null,priceSource:p?'Exchange close':'Missing'};
  });
}
