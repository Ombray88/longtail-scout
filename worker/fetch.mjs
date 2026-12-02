// LongTail Scout worker — polls CoinGecko Pro API for long-tail Solana tokens,
// scores them deterministically, writes docs/data/tokens.json.
// Node 22, no dependencies. Key via COINGECKO_API_KEY env var only.
import { writeFileSync, mkdirSync } from 'node:fs';

const KEY = process.env.COINGECKO_API_KEY;
if (!KEY) { console.error('COINGECKO_API_KEY missing'); process.exit(1); }
const BASE = 'https://pro-api.coingecko.com/api/v3';

async function get(path) {
  const r = await fetch(BASE + path, { headers: { 'x-cg-pro-api-key': KEY } });
  if (!r.ok) throw new Error(`GET ${path} -> ${r.status}`);
  return r.json();
}

function score(p) {
  const a = p.attributes || {};
  const liq = a.reserve_in_usd ? Number(a.reserve_in_usd) : 0;
  const vol = a.volume_usd?.h24 ? Number(a.volume_usd.h24) : 0;
  const chg = a.price_change_percentage?.h24 ? Number(a.price_change_percentage.h24) : 0;
  const ageH = a.pool_created_at ? (Date.now() - Date.parse(a.pool_created_at)) / 3.6e6 : 9999;
  const liqScore = Math.min(30, Math.log10(liq + 1) * 6);
  const volScore = Math.min(30, Math.log10(vol + 1) * 6);
  const momScore = Math.max(0, Math.min(20, 10 + chg / 5));
  const freshScore = ageH < 24 ? 20 : ageH < 72 ? 12 : ageH < 168 ? 6 : 2;
  return Math.round((liqScore + volScore + momScore + freshScore) * 10) / 10;
}

const out = { generated_at: new Date().toISOString(), tokens: [] };
const seen = new Map();

function addPool(p, source) {
  const a = p.attributes || {};
  const addr = p.id || a.address || '';
  if (!addr || seen.has(addr)) return;
  const rel = p.relationships || {};
  const base = rel.base_token?.data?.id || '';
  const name = a.name || base;
  const t = {
    pool: addr,
    token_address: base,
    name,
    symbol: (name.split('/')[0] || '').trim(),
    price_usd: a.base_token_price_usd ? Number(a.base_token_price_usd) : null,
    liquidity_usd: a.reserve_in_usd ? Number(a.reserve_in_usd) : 0,
    volume_24h_usd: a.volume_usd?.h24 ? Number(a.volume_usd.h24) : 0,
    change_24h_pct: a.price_change_percentage?.h24 ? Number(a.price_change_percentage.h24) : null,
    pool_created_at: a.pool_created_at || null,
    dex: a.dex_id || '',
    source,
  };
  t.score = score(p);
  seen.set(addr, true);
  out.tokens.push(t);
}

try {
  const [fresh, trending] = await Promise.all([
    get('/onchain/networks/solana/new_pools?include=base_token&page=1'),
    get('/onchain/networks/solana/trending_pools?include=base_token&page=1'),
  ]);
  (fresh.data || []).forEach(p => addPool(p, 'new_pool'));
  (trending.data || []).forEach(p => addPool(p, 'trending_pool'));
} catch (e) {
  console.error('onchain fetch failed:', e.message);
}

try {
  const g = await get('/coins/top_gainers_losers?vs_currency=usd&duration=24h');
  (g.top_gainers || []).slice(0, 10).forEach(c => {
    const id = c.id;
    if (!id || seen.has('cg:' + id)) return;
    seen.set('cg:' + id, true);
    out.tokens.push({
      pool: 'cg:' + id,
      token_address: c.symbol || '',
      name: c.name || id,
      symbol: (c.symbol || '').toUpperCase(),
      price_usd: c.current_price ?? null,
      liquidity_usd: 0,
      volume_24h_usd: c.total_volume ?? 0,
      change_24h_pct: c.price_change_percentage_24h ?? null,
      pool_created_at: null,
      dex: 'coingecko',
      source: 'top_gainer',
      score: Math.round(Math.min(100, 50 + (c.price_change_percentage_24h || 0) / 2) * 10) / 10,
    });
  });
} catch (e) {
  console.error('gainers fetch failed:', e.message);
}

out.tokens.sort((a, b) => b.score - a.score);
out.tokens = out.tokens.slice(0, 30);
mkdirSync('docs/data', { recursive: true });
writeFileSync('docs/data/tokens.json', JSON.stringify(out, null, 2));
console.log(`wrote ${out.tokens.length} tokens, top: ${out.tokens[0]?.name} (${out.tokens[0]?.score})`);
