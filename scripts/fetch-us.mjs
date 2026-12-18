// Fetch real US Stocks & Commodity Futures from Yahoo Finance + SEC EDGAR 13F filings
import { writeFileSync, mkdirSync } from 'fs';

const US_TICKERS = [
  { symbol: 'NVDA', name: 'NVIDIA Corp.' },
  { symbol: 'AAPL', name: 'Apple Inc.' },
  { symbol: 'MSFT', name: 'Microsoft Corp.' },
  { symbol: 'GOOGL', name: 'Alphabet Inc.' },
  { symbol: 'AMZN', name: 'Amazon.com Inc.' },
  { symbol: 'META', name: 'Meta Platforms' },
  { symbol: 'TSLA', name: 'Tesla Inc.' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust' },
  { symbol: 'ES=F', name: 'S&P 500 E-Mini Futures', fut: true },
  { symbol: 'NQ=F', name: 'Nasdaq 100 E-Mini Futures', fut: true },
  { symbol: 'GC=F', name: 'Gold Futures (Vàng)', fut: true },
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/134.0.0.0 Safari/537.36';

async function fetchYahoo(sym) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d&includePrePost=false`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  const r = j?.chart?.result?.[0];
  if (!r) throw new Error('No result');
  const meta = r.meta || {};
  const ts = r.timestamp || [];
  const q = r.indicators?.quote?.[0] || {};
  const map = new Map();
  for (let i = 0; i < ts.length; i++) {
    const c = q.close?.[i];
    if (!c || !Number.isFinite(c)) continue;
    const o = q.open?.[i] || c;
    const h = q.high?.[i] || Math.max(o, c);
    const l = q.low?.[i] || Math.min(o, c);
    map.set(ts[i], {
      time: ts[i],
      open: +o.toFixed(2),
      high: +Math.max(h, o, c).toFixed(2),
      low: +Math.min(l, o, c).toFixed(2),
      close: +c.toFixed(2),
      volume: Math.round(q.volume?.[i] || 0),
    });
  }
  const bars = [...map.values()].sort((a, b) => a.time - b.time);
  const last = bars[bars.length - 1];
  const price = meta.regularMarketPrice || last.close;
  const prev = meta.chartPreviousClose || meta.previousClose || (bars[bars.length - 2]?.close ?? price);
  return {
    price: +price.toFixed(2),
    changePct: prev ? +(((price - prev) / prev) * 100).toFixed(2) : 0,
    high: +(meta.regularMarketDayHigh || last.high).toFixed(2),
    low: +(meta.regularMarketDayLow || last.low).toFixed(2),
    vol: Math.round(meta.regularMarketVolume || last.volume),
    exchange: meta.fullExchangeName || 'US Market',
    bars,
  };
}

const FUNDS = [
  { cik: '0001067983', name: 'Berkshire Hathaway (Warren Buffett)' },
  { cik: '0001364742', name: 'BlackRock Inc.' },
  { cik: '0000102909', name: 'Vanguard Group' },
  { cik: '0001350694', name: 'Bridgewater Associates (Ray Dalio)' },
  { cik: '0001697748', name: 'ARK Investment Management' },
];

async function fetchSec13F() {
  const out = [];
  for (const f of FUNDS) {
    try {
      const res = await fetch(`https://data.sec.gov/submissions/CIK${f.cik}.json`, {
        headers: { 'User-Agent': 'MarketPulseAI/1.0 (contact@marketpulse.local)' },
      });
      if (!res.ok) continue;
      const d = await res.json();
      const rec = d?.filings?.recent;
      if (!rec?.form) continue;
      for (let i = 0; i < rec.form.length; i++) {
        const form = rec.form[i];
        if (!['13F-HR', '13F-HR/A', 'SC 13G'].includes(form)) continue;
        const acc = String(rec.accessionNumber[i] || '').replace(/-/g, '');
        const doc = rec.primaryDocument[i] || '';
        out.push({
          fund: f.name,
          form,
          date: rec.filingDate[i],
          url: `https://www.sec.gov/Archives/edgar/data/${Number(f.cik)}/${acc}/${doc}`,
        });
        break;
      }
    } catch {}
  }
  return out;
}

mkdirSync('data', { recursive: true });
const stocks = {};
for (const t of US_TICKERS) {
  try {
    stocks[t.symbol] = { ...t, ...(await fetchYahoo(t.symbol)) };
    console.log('OK', t.symbol, stocks[t.symbol].price);
  } catch (e) {
    console.warn('SKIP', t.symbol, e.message);
  }
}

const sec13f = await fetchSec13F();
writeFileSync(
  'data/us-stocks.json',
  JSON.stringify({ updatedAt: new Date().toISOString(), stocks, sec13f })
);
console.log('Saved data/us-stocks.json, count=', Object.keys(stocks).length, 'sec13f=', sec13f.length);
