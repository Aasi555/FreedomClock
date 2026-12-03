import React,{useEffect,useState,useCallback} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const money=n=>n==null?'—':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const number=n=>n==null?'—':n.toLocaleString('en-IN');
async function api(path,options){const r=await fetch('/api'+path,options);const d=await r.json();if(!r.ok)throw Error(d.error||'Request failed');return d;}
function App(){
 const [mode,setMode]=useState(new URLSearchParams(location.search).get('mode')==='kite'?'kite':'demo');
 const [data,setData]=useState(null),[status,setStatus]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({target:10000000,annualReturn:10,monthlySip:0});
 useEffect(()=>{api('/status').then(s=>{setStatus(s);setForm(s.settings);}).catch(e=>setError(e.message));},[]);
 const refresh=useCallback(async()=>{setBusy(true);try{const d=await api('/freedom-clock?mode='+mode);setData(d);setError('');}catch(e){setData(null);setError(e.message);}finally{setBusy(false);}},[mode]);
 useEffect(()=>{setData(null);refresh();const id=setInterval(refresh,300000);return()=>clearInterval(id);},[refresh]);
 async function save(e){e.preventDefault();try{await api('/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});await refresh();}catch(e){setError(e.message);}}
 const d=data?.source===mode?data:null;
 const change=d?.daysCloser;
 return <main><header><div><div className="eyebrow">FREEDOM / CLOCK</div><h1>Time is the real currency.</h1><p>Measure your portfolio in days of freedom.</p></div><div className="actions"><button className={mode==='demo'?'active':''} onClick={()=>setMode('demo')}>Demo</button><button className={mode==='kite'?'active':''} onClick={()=>setMode('kite')}>Kite holdings</button><a className="button primary" href="/api/login">Connect Zerodha ↗</a></div></header>
 {status&&!status.configured&&<p className="notice">Demo ready. Configure your Kite API key and secret in the server .env to connect.</p>}
 {error&&<p role="alert" className="notice error">{error}</p>}
 <section className="hero panel"><div className="hero-top"><span className="eyebrow">ESTIMATED TIME REMAINING</span><span className="tag">{mode==='demo'?'DEMO DATA':'KITE HOLDINGS SNAPSHOT'}</span></div><div className="days">{number(d?.daysRemaining)}<span> days</span></div><p>{d?.daysRemaining!=null?(d.daysRemaining/365).toFixed(2)+' years': 'No estimate available'}</p><p className={change<0?'negative':'positive'}>{change==null?'Prior-close comparison unavailable':change===0?'No change in projected days':`${number(Math.abs(change))} days ${change>0?'closer to':'further from'} freedom vs prior close`}</p><div className="progress-label"><span>Journey to target</span><strong>{d?d.progress.toFixed(1)+'%':'—'}</strong></div><div className="progress"><div style={{width:`${Math.min(100,d?.progress||0)}%`}}/></div><div className="progress-label"><span>{money(d?.portfolioValue)}</span><span>{money(d?.settings.target)}</span></div></section>
 <section className="metrics">{[['Portfolio value',money(d?.portfolioValue)],['Goal amount',money(d?.settings.target)],['Annual return',d?d.settings.annualReturn+'%':'—'],['Monthly contribution',money(d?.settings.monthlySip)]].map(([k,v])=><div className="panel metric" key={k}><span>{k}</span><strong>{v}</strong></div>)}</section>
 <section className="lower"><form className="panel settings" onSubmit={save}><h2>Projection settings</h2>{[['target','Freedom target (₹)',1,1e10],['annualReturn','Annual return (%)',0,50],['monthlySip','Monthly SIP (₹)',0,1e8]].map(([k,label,min,max])=><label key={k}>{label}<input type="number" required min={min} max={max} step="any" value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}<button className="primary" type="submit">Apply settings</button><small>Nominal growth scenario; no taxes, inflation, withdrawals or guaranteed returns.</small></form>
 <section className="panel holdings"><div className="hero-top"><h2>Holdings</h2><button disabled={busy} onClick={refresh}>{busy?'Refreshing…':'Refresh'}</button></div><div className="table-wrap"><table><thead><tr><th>Symbol</th><th>Qty</th><th>Price</th><th>Value</th></tr></thead><tbody>{(d?.holdings||[]).map((h,i)=><tr key={h.exchange+h.symbol+i}><td>{h.symbol}</td><td>{number(h.quantity)}</td><td>{money(h.price)}</td><td>{money(h.value)}</td></tr>)}</tbody></table></div><small>{d?`Fetched: ${new Date(d.fetchedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST`:'No snapshot'} · refresh every 5 min. Prior-close comparison uses the same reported quantities, not actual yesterday's balance.</small></section></section><footer>Personal prototype · Read-only · Equity holdings estimate, not total net worth.</footer></main>;
}
createRoot(document.getElementById('root')).render(<App/>);
