import { sectorFor } from './sectors.js';
export const defaults = { target: 10000000, annualReturn: 10, monthlySip: 0 };

// End-of-month SIP; exact monthly payment dates, fractional growth within months.
export function daysToFreedom(value, { target, annualReturn, monthlySip }) {
  if (value >= target) return 0;
  const r = Math.expm1(Math.log1p(annualReturn / 100) / 12);
  if (!r) return monthlySip ? Math.ceil(Math.ceil((target-value)/monthlySip)*365/12) : null;
  if (!value && !monthlySip) return null;
  const n = Math.log((target+monthlySip/r)/(value+monthlySip/r))/Math.log1p(r);
  const m = Math.max(0, Math.floor(n));
  const balance = value*Math.pow(1+r,m)+monthlySip*Math.expm1(m*Math.log1p(r))/r;
  if (balance >= target*(1-1e-12)) return Math.ceil(m*365/12);
  const fraction = balance > 0 ? Math.log(target/balance)/Math.log1p(r) : Infinity;
  return Math.ceil((m+Math.min(1,fraction))*365/12);
}
export function validateSettings(input) {
  const out = {};
  for (const [key,min,max] of [['target',1,1e10],['annualReturn',0,50],['monthlySip',0,1e8]]) {
    const raw=input?.[key]; const n=Number(raw);
    if (raw===undefined || raw===null || raw==='' || !Number.isFinite(n) || n<min || n>max) throw Error(`Invalid ${key}: expected ${min} to ${max}`);
    out[key]=n;
  }
  return out;
}
export function summarize(rows, settings, source, fetchedAt=new Date().toISOString()) {
  const holdings=rows.map(h=>{
    const quantity=Number(h.quantity||0)+Number(h.t1_quantity||0);
    const price=Number(h.last_price), close=Number(h.close_price);
    if (!Number.isFinite(quantity) || quantity<0) throw Error('Invalid holding quantity');
    const validPrice=Number.isFinite(price)&&price>0?price:null;
    const rawAverage=h.average_price;
    const averagePrice=rawAverage!=null && rawAverage!=='' && Number.isFinite(Number(rawAverage)) && Number(rawAverage)>0 ? Number(rawAverage):null;
    const value=validPrice===null?null:quantity*validPrice;
    const investedValue=averagePrice===null?null:quantity*averagePrice;
    const pnl=investedValue===null||value===null?null:value-investedValue;
    return {symbol:h.tradingsymbol,exchange:h.exchange,isin:h.isin||null,sector:sectorFor(h.tradingsymbol,h.exchange),quantity,price:validPrice,broker:h.broker||(source==='demo'?'Demo':'Zerodha'),priceDate:h.priceDate||null,priceSource:h.priceSource||(source==='demo'?'Demo':'Kite snapshot'),close:close>0?close:null,value,currentValue:value,averagePrice,investedValue,pnl,returnPct:pnl!==null&&investedValue>0?pnl/investedValue*100:null};
  }).filter(h=>h.quantity>0);
  const missingPrices=holdings.filter(h=>h.value===null).map(h=>({symbol:h.symbol,isin:h.isin,broker:h.broker}));
  const portfolioValue=missingPrices.length?null:holdings.reduce((a,h)=>a+h.value,0);
  const investedValue=holdings.every(h=>h.investedValue!==null)?holdings.reduce((a,h)=>a+h.investedValue,0):null;
  const pnl=investedValue===null||portfolioValue===null?null:portfolioValue-investedValue;
  const returnPct=pnl!==null&&investedValue>0?pnl/investedValue*100:null;
  const sectorTotals=new Map();
  if(portfolioValue!==null)for(const h of holdings) sectorTotals.set(h.sector,(sectorTotals.get(h.sector)||0)+h.value);
  const sectorAllocation=Array.from(sectorTotals,([sector,value])=>({sector,value,weight:portfolioValue>0?value/portfolioValue*100:0})).sort((a,b)=>b.value-a.value);
  const previousCloseValue=holdings.every(h=>h.close!==null)?holdings.reduce((a,h)=>a+h.quantity*h.close,0):null;
  const daysRemaining=portfolioValue===null?null:daysToFreedom(portfolioValue,settings);
  const previousDays=previousCloseValue===null?null:daysToFreedom(previousCloseValue,settings);
  const daysCloser=daysRemaining===null||previousDays===null?null:previousDays-daysRemaining;
  return {source,fetchedAt,settings,portfolioValue,currentValue:portfolioValue,investedValue,pnl,returnPct,sectorAllocation,previousCloseValue,daysRemaining,daysCloser,progress:portfolioValue===null?null:portfolioValue/settings.target*100,missingPrices,holdings};
}
