async function load() {
  const [t, b] = await Promise.all([
    fetch('data/tokens.json').then(r => r.json()),
    fetch('data/brief.json').then(r => r.json()).catch(() => null),
  ]);
  document.getElementById('updated').textContent =
    'Updated ' + new Date(t.generated_at).toLocaleString();
  if (b) document.getElementById('brief').textContent = b.brief;
  const tb = document.querySelector('#board tbody');
  tb.innerHTML = t.tokens.map((x, i) => {
    const jup = x.token_address && !x.token_address.startsWith('cg:')
      ? `<a href="https://jup.ag/swap/SOL-${x.token_address}" target="_blank" rel="noopener">Jupiter</a>` : '';
    const cg = x.token_address && !x.token_address.startsWith('cg:')
      ? ` <a href="https://www.coingecko.com/en/coins/${encodeURIComponent(x.token_address)}" target="_blank" rel="noopener">CG</a>` : '';
    const chg = x.change_24h_pct == null ? '—' : x.change_24h_pct.toFixed(1) + '%';
    return `<tr><td>${i + 1}</td><td><b>${esc(x.name)}</b> <span class="muted">${esc(x.symbol)}</span></td>` +
      `<td>${x.score}</td><td>${x.price_usd == null ? '—' : '$' + x.price_usd}</td>` +
      `<td>$${Math.round(x.liquidity_usd).toLocaleString()}</td>` +
      `<td>$${Math.round(x.volume_24h_usd).toLocaleString()}</td><td>${chg}</td>` +
      `<td>${jup}${cg}</td></tr>`;
  }).join('');
}
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
load();
