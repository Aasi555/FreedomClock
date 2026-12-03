// Broad illustrative classifications, not an exchange-maintained security master.
// User corrections can be stored in the browser without publishing holdings.
const groups = {
  'Information Technology': ['TCS','INFY','WIPRO','HCLTECH','TECHM','LTIM','PERSISTENT','COFORGE','MPHASIS','DEMO-A'],
  'Banking': ['HDFCBANK','ICICIBANK','SBIN','AXISBANK','KOTAKBANK','INDUSINDBK','BANKBARODA','PNB','IDFCFIRSTB'],
  'Financial Services': ['BAJFINANCE','BAJAJFINSV','HDFCLIFE','SBILIFE','LICI','JIOFIN','CHOLAFIN','SHRIRAMFIN','CDSL','BSE'],
  'Automobile': ['MARUTI','M&M','TATAMOTORS','BAJAJ-AUTO','HEROMOTOCO','TVSMOTOR','EICHERMOT'],
  'Healthcare': ['SUNPHARMA','CIPLA','DRREDDY','DIVISLAB','APOLLOHOSP','LUPIN','AUROPHARMA','TORNTPHARM'],
  'Consumer Staples': ['HINDUNILVR','ITC','NESTLEIND','BRITANNIA','DABUR','MARICO','TATACONSUM','DEMO-B'],
  'Consumer Discretionary': ['TITAN','TRENT','ASIANPAINT','BERGEPAINT','DMART','VBL'],
  'Energy': ['RELIANCE','ONGC','IOC','BPCL','GAIL','OIL','HINDPETRO'],
  'Power & Utilities': ['NTPC','POWERGRID','TATAPOWER','ADANIPOWER','ADANIGREEN','JSWENERGY'],
  'Metals & Mining': ['TATASTEEL','JSWSTEEL','HINDALCO','VEDL','COALINDIA','NMDC','JINDALSTEL'],
  'Industrials': ['LT','SIEMENS','ABB','BEL','HAL','BHEL','IRCTC','RVNL','IRFC'],
  'Telecommunications': ['BHARTIARTL','IDEA','INDUSTOWER'],
  'Cement': ['ULTRACEMCO','SHREECEM','ACC','AMBUJACEM','DALBHARAT'],
  'Real Estate': ['DLF','GODREJPROP','OBEROIRLTY','PRESTIGE','PHOENIXLTD'],
  'ETF / Fund': ['NIFTYBEES','BANKBEES','GOLDBEES','SILVERBEES','LIQUIDBEES','JUNIORBEES']
};
const lookup = new Map(Object.entries(groups).flatMap(([sector,symbols])=>symbols.map(symbol=>[symbol,sector])));
export function sectorFor(symbol,exchange) {
  if (!['NSE','BSE','DEMO'].includes(exchange)) return 'Unclassified';
  return lookup.get(String(symbol).toUpperCase()) || 'Unclassified';
}
