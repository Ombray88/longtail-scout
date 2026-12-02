// LongTail Scout brief — Gemini writes a short daily brief over the scored
// leaderboard (docs/data/tokens.json) -> docs/data/brief.json.
// Falls back to a template brief when GEMINI_API_KEY is not set.
// Node 22, no dependencies.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const data = JSON.parse(readFileSync('docs/data/tokens.json', 'utf8'));
const top = data.tokens.slice(0, 10);
const lines = top.map((t, i) =>
  `${i + 1}. ${t.name} (${t.symbol}) score ${t.score}, price $${t.price_usd ?? 'n/a'}, ` +
  `liq $${Math.round(t.liquidity_usd).toLocaleString()}, vol24 $${Math.round(t.volume_24h_usd).toLocaleString()}, ` +
  `24h ${t.change_24h_pct ?? 'n/a'}%`).join('\n');

const date = new Date().toISOString().slice(0, 10);
let briefText = null;
const gkey = process.env.GEMINI_API_KEY;
if (gkey) {
  try {
    const prompt = `You are LongTail Scout, an AI agent tracking long-tail Solana tokens. ` +
      `Write a short daily brief (max 180 words) in English about these top-scored tokens. ` +
      `Call out the 2-3 most interesting movers, note liquidity/volume risks, and end with one ` +
      `cautious takeaway. Do not give financial advice. Data:\n${lines}`;
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${gkey}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
    if (!r.ok) throw new Error(`Gemini ${r.status}`);
    const j = await r.json();
    briefText = j.candidates?.[0]?.content?.parts?.map(p => p.text).join('')?.trim() || null;
  } catch (e) { console.error('Gemini brief failed, using template:', e.message); }
}
if (!briefText) {
  const best = top[0];
  briefText = `LongTail Scout daily brief (${date}). ${top.length} long-tail Solana tokens scored. ` +
    `Top of the board: ${best ? `${best.name} (${best.symbol}) at score ${best.score}` : 'no data today'}. ` +
    `Fresh pools and rising volume dominate the list — treat thin-liquidity tokens with caution, ` +
    `verify contracts before any action, and remember this is research, not financial advice.`;
}
mkdirSync('docs/data', { recursive: true });
writeFileSync('docs/data/brief.json', JSON.stringify({ date, brief: briefText }, null, 2));
console.log('brief written,', briefText.length, 'chars');
