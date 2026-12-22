const API = "https://gamma-api.polymarket.com/markets";

const state = { markets: [], filter: "all", search: "", watchlist: new Set(JSON.parse(localStorage.getItem("edge-watchlist") || "[]")) };

const $ = (selector) => document.querySelector(selector);

function parseJsonArray(value) {
  if (Array.isArray(value)) return value;
  try { return JSON.parse(value || "[]"); } catch { return []; }
}

function money(value) {
  const n = Number(value) || 0;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function pct(value) { return `${Math.round((Number(value) || 0) * 100)}¢`; }

function normalizeMarket(m) {
  const outcomes = parseJsonArray(m.outcomes);
  const prices = parseJsonArray(m.outcomePrices).map(Number);
  let yesIndex = outcomes.findIndex((x) => String(x).toLowerCase() === "yes");
  if (yesIndex < 0) yesIndex = 0;
  let noIndex = outcomes.findIndex((x) => String(x).toLowerCase() === "no");
  if (noIndex < 0) noIndex = yesIndex === 0 ? 1 : 0;
  const yes = prices[yesIndex] ?? .5;
  const no = prices[noIndex] ?? (1 - yes);
  const spread = Math.abs(1 - yes - no);
  const liquidity = Number(m.liquidityNum ?? m.liquidity ?? 0);
  const volume = Number(m.volume24hr ?? m.volume1wk ?? m.volume ?? 0);

  // A transparent heuristic: markets with greater imbalance and liquidity rank more highly.
  // This is a discovery score, not an expected-value forecast.
  const imbalance = Math.abs(yes - no);
  const edge = imbalance * Math.min(1, liquidity / 100000) * 100;

  return { id: m.id || m.slug || m.question, title: m.question || m.title || "Untitled market", slug: m.slug || "", yes, no, spread, edge, liquidity, volume, category: m.groupItemTitle || m.category || "Market" };
}

function fallbackMarkets() {
  return [
    {id:"demo-1",title:"Federal Reserve rate cut in 2026?",slug:"",yes:.62,no:.38,spread:.02,edge:12.4,liquidity:840000,volume:128000,category:"Economy"},
    {id:"demo-2",title:"Bitcoin above $150,000 by end of year?",slug:"",yes:.44,no:.56,spread:.03,edge:9.8,liquidity:610000,volume:94000,category:"Crypto"},
    {id:"demo-3",title:"US recession before next election?",slug:"",yes:.29,no:.71,spread:.04,edge:8.7,liquidity:420000,volume:51000,category:"Politics"},
    {id:"demo-4",title:"Premier League champion: Arsenal?",slug:"",yes:.51,no:.49,spread:.01,edge:7.2,liquidity:300000,volume:67000,category:"Sports"},
    {id:"demo-5",title:"NASA lunar mission launched by 2027?",slug:"",yes:.68,no:.32,spread:.05,edge:6.9,liquidity:190000,volume:29000,category:"Science"}
  ];
}

async function fetchMarkets() {
  const button = $("#refreshButton");
  button.classList.add("loading");
  $("#feedStatus").textContent = "Syncing";
  try {
    const params = new URLSearchParams({ closed: "false", active: "true", limit: "100", order: "volume24hr", ascending: "false" });
    const response = await fetch(`${API}?${params}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const normalized = data.map(normalizeMarket).filter((m) => m.title && (m.liquidity > 0 || m.volume > 0));
    if (!normalized.length) throw new Error("No active markets returned");
    state.markets = normalized.sort((a, b) => b.edge - a.edge);
    $("#feedStatus").textContent = "Live";
    $(".status-dot").classList.add("live");
  } catch (error) {
    state.markets = fallbackMarkets();
    $("#feedStatus").textContent = "Demo feed";
  } finally {
    button.classList.remove("loading");
    render();
  }
}

function filteredMarkets() {
  const query = state.search.trim().toLowerCase();
  return state.markets.filter((m) => {
    if (query && !`${m.title} ${m.category}`.toLowerCase().includes(query)) return false;
    if (state.filter === "highEdge") return m.edge >= 8;
    if (state.filter === "liquid") return m.liquidity >= 250000;
    if (state.filter === "watchlist") return state.watchlist.has(m.id);
    return true;
  });
}

function render() {
  const markets = filteredMarkets();
  const rows = $("#marketRows");
  rows.innerHTML = markets.length ? markets.map((m) => {
    const watched = state.watchlist.has(m.id);
    const edgeWidth = Math.min(100, m.edge * 3);
    return `<tr>
      <td><div class="market-title"><strong>${escapeHtml(m.title)}</strong><span>${escapeHtml(m.category)}</span></div></td>
      <td><span class="price yes">${pct(m.yes)}</span></td>
      <td><span class="price no">${pct(m.no)}</span></td>
      <td><span class="spread">${pct(m.spread)}</span></td>
      <td><div class="edge"><span class="edge-bar"><i style="width:${edgeWidth}%"></i></span><strong>${m.edge.toFixed(1)}</strong></div></td>
      <td><span class="liquidity">${money(m.liquidity)}</span></td>
      <td><span class="volume">${money(m.volume)}</span></td>
      <td><button class="watch-btn ${watched ? "active" : ""}" data-watch="${escapeHtml(m.id)}" title="${watched ? "Remove from" : "Add to"} watchlist">${watched ? "★" : "☆"}</button></td>
    </tr>`;
  }).join("") : `<tr><td colspan="8" class="loading">No markets match this view.</td></tr>`;

  $("#resultCount").textContent = `${markets.length} market${markets.length === 1 ? "" : "s"}`;
  $("#watchlistCount").textContent = state.watchlist.size;

  const liquidityAvg = state.markets.length ? state.markets.reduce((sum, m) => sum + m.liquidity, 0) / state.markets.length : 0;
  const volume24h = state.markets.reduce((sum, m) => sum + m.volume, 0);
  const top = state.markets[0];
  $("#trackedCount").textContent = state.markets.length;
  $("#trackedNote").textContent = state.filter === "all" ? "Active public markets" : `Filtered: ${state.filter}`;
  $("#liquidityAvg").textContent = money(liquidityAvg);
  $("#topEdge").textContent = top ? top.edge.toFixed(1) : "—";
  $("#topEdgeLabel").textContent = top ? top.title : "Waiting for results";
  $("#volume24h").textContent = money(volume24h);

  document.queryAll = undefined;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
}

$("#searchInput").addEventListener("input", (event) => { state.search = event.target.value; render(); });
$("#refreshButton").addEventListener("click", fetchMarkets);
document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach((item) => item.classList.remove("active"));
  tab.classList.add("active");
  state.filter = tab.dataset.filter;
  render();
}));
$("#marketRows").addEventListener("click", (event) => {
  const button = event.target.closest("[data-watch]");
  if (!button) return;
  const id = button.dataset.watch;
  state.watchlist.has(id) ? state.watchlist.delete(id) : state.watchlist.add(id);
  localStorage.setItem("edge-watchlist", JSON.stringify([...state.watchlist]));
  render();
});

fetchMarkets();
