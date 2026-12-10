/* Token Radar dashboard. Reads window.RADAR (written beside dashboard/ by main.ts)
   and renders the ranked board, the Top 10 spotlight, filters, sorting, per-protocol
   detail with a recomputation check and a multiplier breakdown, the live-token list
   and the model notes. No network. */
(function () {
  'use strict';

  var DATA = window.RADAR;
  function $(id) { return document.getElementById(id); }

  /* ---------- formatting ---------- */
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtUsdFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(3) + 'x';
  }
  function catOf(row) { return row.category ? row.category : 'Uncategorised'; }
  function chainsOf(row) { return row.chains && row.chains.length ? row.chains.join(', ') : '—'; }

  /* ---------- state ---------- */
  var state = { q: '', category: 'all', tab: 'pre', selected: null };
  var preSort = { key: 'rank', dir: 1 };
  var liveSort = { key: 'tvl_usd', dir: -1 };
  var PRE_KEYS = ['rank', 'name', 'tvl_usd', 'change_7d', 'age_days', 'implied_value_usd'];
  var LIVE_KEYS = ['name', 'tvl_usd', 'mcap_usd', 'change_7d'];
  var SORT_LABELS = {
    rank: 'Rank', name: 'Protocol', tvl_usd: 'TVL', change_7d: '7d',
    age_days: 'Age', implied_value_usd: 'Implied value', mcap_usd: 'Market cap'
  };

  if (!DATA) {
    var c = $('count');
    if (c) c.textContent = 'Dashboard data not found (data.js missing).';
    return;
  }
  var ROWS = DATA.rows || [];
  var LIVE = DATA.live || [];
  var MODEL = DATA.model || {};

  /* ---------- hash state: #q= &category= &p= ---------- */
  function parseHash() {
    var params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    state.q = params.get('q') || '';
    state.category = params.get('category') || 'all';
    state.selected = params.get('p') || null;
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category && state.category !== 'all') params.set('category', state.category);
    if (state.selected) params.set('p', state.selected);
    var s = params.toString();
    window.history.replaceState(null, '', s ? '#' + s : window.location.pathname + window.location.search);
  }

  /* ---------- header, stats, model ---------- */
  function renderMeta() {
    $('meta-asof').textContent = DATA.as_of || '—';
    $('meta-model').textContent = DATA.model_version || '—';
    var wl = DATA.watchlist_size || 0;
    $('stat-watchlist').textContent = wl + ' / ' + wl;
    $('stat-board').textContent = String(DATA.board_size || ROWS.length);
    $('stat-early').textContent = String(DATA.early_size || 0);
    $('stat-live').textContent = String(DATA.live_size || LIVE.length);
  }
  function renderSpotlight() {
    var grid = $('spot-grid');
    if (!grid || ROWS.length === 0) return;
    grid.textContent = '';
    var top = ROWS.slice(0, 10);
    var maxVal = top[0].implied_value_usd || 1;
    top.forEach(function (row) {
      var cell = document.createElement('div');
      cell.className = 'spot-row';
      var badge = document.createElement('span');
      badge.className = 'spot-badge' + (row.rank <= 3 ? ' rank-' + row.rank : '');
      badge.textContent = String(row.rank);
      var id = document.createElement('span');
      id.className = 'spot-id';
      var nm = document.createElement('span');
      nm.className = 'spot-name';
      nm.textContent = row.name;
      var ct = document.createElement('span');
      ct.className = 'spot-cat';
      ct.textContent = catOf(row);
      id.appendChild(nm); id.appendChild(ct);
      var wrap = document.createElement('div');
      wrap.className = 'spot-bar-wrap';
      var fill = document.createElement('div');
      fill.className = 'spot-bar-fill';
      fill.style.width = Math.min(100, Math.max(0, row.implied_value_usd / maxVal * 100)).toFixed(1) + '%';
      wrap.appendChild(fill);
      var val = document.createElement('span');
      val.className = 'spot-val';
      val.textContent = fmtUsd(row.implied_value_usd);
      cell.appendChild(badge); cell.appendChild(id); cell.appendChild(wrap); cell.appendChild(val);
      cell.addEventListener('click', function () { openDetail(row.slug); });
      grid.appendChild(cell);
    });
  }
  function renderMultiples() {
    var mults = MODEL.category_multiples || {};
    var entries = Object.keys(mults).filter(function (k) { return k !== '__global__'; })
      .map(function (k) { return [k, mults[k]]; });
    entries.sort(function (a, b) { return b[1] - a[1]; });
    var shown = entries.slice(0, 12);
    var maxMult = shown.length ? shown[0][1] : 1;
    var body = $('multiples-body');
    body.textContent = '';
    shown.forEach(function (e) {
      var tr = document.createElement('tr');
      var td1 = document.createElement('td'); td1.textContent = e[0];
      var td2 = document.createElement('td'); td2.className = 'num'; td2.textContent = fmtMult(e[1]);
      var td3 = document.createElement('td'); td3.className = 'bar';
      var track = document.createElement('div'); track.className = 'mult-bar-track';
      var fill = document.createElement('div'); fill.className = 'mult-bar-fill';
      fill.style.width = Math.min(100, Math.max(0, e[1] / maxMult * 100)).toFixed(1) + '%';
      track.appendChild(fill); td3.appendChild(track);
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
      body.appendChild(tr);
    });
    var fallback = MODEL.global_multiple;
    if (fallback === undefined || fallback === null) fallback = mults.__global__;
    var note = $('multiples-note');
    note.textContent = 'Global fallback multiple ' + fmtMult(fallback) +
      ' is used when a category has fewer than 3 token protocols in the snapshot. ' +
      'Showing the 12 highest category multiples of ' + entries.length +
      '; bars are scaled to the largest shown.';
  }
  function buildCategoryOptions() {
    var seen = {};
    ROWS.concat(LIVE).forEach(function (r) { seen[catOf(r)] = true; });
    var sel = $('category');
    Object.keys(seen).sort().forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c; opt.textContent = c; sel.appendChild(opt);
    });
    if (state.category !== 'all' && !seen[state.category]) state.category = 'all';
    sel.value = state.category;
  }

  /* ---------- filtering & sorting ---------- */
  function matches(row, q) {
    if (!q) return true;
    var hay = (row.name + ' ' + catOf(row) + ' ' + chainsOf(row)).toLowerCase();
    return hay.indexOf(q.toLowerCase()) >= 0;
  }
  function filtered(source) {
    return source.filter(function (r) {
      if (state.category !== 'all' && catOf(r) !== state.category) return false;
      return matches(r, state.q);
    });
  }
  function compareRows(a, b, key, dir) {
    var va = a[key], vb = b[key];
    if (va === null || va === undefined) return 1;
    if (vb === null || vb === undefined) return -1;
    if (typeof va === 'string') return va.localeCompare(vb) * dir;
    return (va - vb) * dir;
  }
  function sorted(list, sort) {
    return list.slice().sort(function (a, b) { return compareRows(a, b, sort.key, sort.dir); });
  }

  /* ---------- table rendering ---------- */
  function cell(text, cls) {
    var td = document.createElement('td');
    if (cls) td.className = cls;
    td.textContent = text;
    return td;
  }
  function nameCell(row) {
    var td = document.createElement('td');
    td.className = 'name';
    var strong = document.createElement('strong');
    strong.textContent = row.name;
    var small = document.createElement('small');
    small.textContent = catOf(row) + ' · ' + chainsOf(row);
    td.appendChild(strong); td.appendChild(small);
    return td;
  }
  function pctCell(n) {
    var td = document.createElement('td');
    td.className = 'num ' + (n === null || n === undefined ? '' : (n >= 0 ? 'up' : 'down'));
    td.textContent = fmtPct(n);
    return td;
  }
  function pillCell(text, cls) {
    var td = document.createElement('td');
    var span = document.createElement('span');
    span.className = 'pill ' + cls; span.textContent = text;
    td.appendChild(span);
    return td;
  }
  function renderBoard() {
    var list = sorted(filtered(ROWS), preSort);
    var body = $('board-body');
    body.textContent = '';
    list.forEach(function (row) {
      var tr = document.createElement('tr');
      tr.appendChild(cell(String(row.rank), 'rank'));
      tr.appendChild(nameCell(row));
      tr.appendChild(cell(fmtUsd(row.tvl_usd), 'num'));
      tr.appendChild(pctCell(row.change_7d));
      tr.appendChild(cell(fmtAge(row.age_days), 'num'));
      tr.appendChild(cell(fmtUsd(row.implied_value_usd), 'num implied'));
      tr.appendChild(pillCell('Pre-token', 'pre'));
      tr.addEventListener('click', function () { openDetail(row.slug); });
      body.appendChild(tr);
    });
    $('board-empty').hidden = list.length !== 0;
    $('count').textContent = 'Showing ' + list.length + ' of ' + ROWS.length + ' pre-token protocols';
    markSorted('board-table', preSort);
  }
  function renderLive() {
    var list = sorted(filtered(LIVE), liveSort);
    var body = $('live-body');
    body.textContent = '';
    list.forEach(function (row) {
      var tr = document.createElement('tr');
      tr.style.cursor = 'default';
      tr.appendChild(nameCell(row));
      tr.appendChild(cell(fmtUsd(row.tvl_usd), 'num'));
      tr.appendChild(cell(fmtUsd(row.mcap_usd), 'num'));
      tr.appendChild(pctCell(row.change_7d));
      tr.appendChild(pillCell('Live token', 'live'));
      body.appendChild(tr);
    });
    $('live-empty').hidden = list.length !== 0;
    $('count').textContent = 'Showing ' + list.length + ' of ' + LIVE.length + ' live-token protocols';
    markSorted('live-table', liveSort);
  }
  function markSorted(tableId, sort) {
    var table = $(tableId);
    Array.prototype.forEach.call(table.querySelectorAll('.sort'), function (btn) {
      var key = btn.getAttribute('data-sort');
      btn.classList.toggle('sorted', key === sort.key);
      btn.textContent = SORT_LABELS[key] + (key === sort.key ? (sort.dir > 0 ? ' ▲' : ' ▼') : '');
    });
  }
  function renderAll() {
    if (state.tab === 'pre') {
      $('board-wrap').hidden = false;
      $('live-wrap').hidden = true;
      renderBoard();
    } else {
      $('board-wrap').hidden = true;
      $('live-wrap').hidden = false;
      renderLive();
    }
    $('tab-pre').classList.toggle('active', state.tab === 'pre');
    $('tab-live').classList.toggle('active', state.tab === 'live');
    $('tab-pre').setAttribute('aria-selected', state.tab === 'pre' ? 'true' : 'false');
    $('tab-live').setAttribute('aria-selected', state.tab === 'live' ? 'true' : 'false');
  }

  /* ---------- detail modal ---------- */
  /* Recompute the row from its raw figures, at full precision, exactly as the model's impliedValue
   * does: the stored growth/maturity multipliers are rounded to four decimals for display, so
   * multiplying them back would drift by a few thousand dollars. Deriving them here from change_7d
   * and age_days keeps the page's number identical to the board's. */
  function recompute(row) {
    var m = MODEL;
    var growth = Math.min(m.growth_cap, Math.max(m.growth_floor,
      row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * m.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? m.unknown_age_days : row.age_days;
    var maturityMult = m.maturity_floor +
      (Math.min(Math.max(age, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.base_multiple * growthMult * maturityMult));
  }
  function breakdownRow(label, value) {
    var tr = document.createElement('tr');
    var td1 = document.createElement('td'); td1.textContent = label;
    var td2 = document.createElement('td'); td2.textContent = value;
    tr.appendChild(td1); tr.appendChild(td2);
    return tr;
  }
  /* Visual build-up of the implied value. Each factor's bar is scaled to its own ceiling,
   * taken from the model's constants, so the picture stays honest if the constants move:
   * TVL to the largest TVL on the board, the category multiple to its cap, the growth
   * multiplier to its ceiling, the maturity multiplier to its ceiling. */
  function updateFactorBars(row) {
    var m = MODEL;
    var maxTvl = 1;
    ROWS.forEach(function (r) { if (r.tvl_usd && r.tvl_usd > maxTvl) maxTvl = r.tvl_usd; });
    var growthCeil = 1 + (m.growth_cap / 100) * m.growth_weight;
    var maturityCeil = m.maturity_floor + m.maturity_range;
    function setBar(fillId, valId, value, scale, fmt) {
      var pct = Math.min(100, Math.max(0, (value || 0) / scale * 100));
      $(fillId).style.width = pct.toFixed(1) + '%';
      $(valId).textContent = fmt(value);
    }
    setBar('fb-tvl-fill', 'fb-tvl-val', row.tvl_usd, maxTvl, fmtUsd);
    setBar('fb-base-fill', 'fb-base-val', row.base_multiple, m.multiple_cap, fmtMult);
    setBar('fb-growth-fill', 'fb-growth-val', row.growth_multiplier, growthCeil, fmtMult);
    setBar('fb-mat-fill', 'fb-mat-val', row.maturity_multiplier, maturityCeil, fmtMult);
    $('fb-implied-val').textContent = fmtUsdFull(row.implied_value_usd);
    $('fb-scale').textContent = 'Bars are scaled per factor: TVL to the largest TVL on the board (' +
      fmtUsd(maxTvl) + '), the category multiple to its ' + fmtMult(m.multiple_cap) +
      ' cap, the growth multiplier to its ' + fmtMult(growthCeil) +
      ' ceiling, the maturity multiplier to its ' + fmtMult(maturityCeil) + ' ceiling.';
    var summary = $('farm-summary');
    var fs = row.farm_summary;
    if (fs && typeof fs.capital_usd === 'number' && typeof fs.hold_days === 'number') {
      summary.textContent = 'Farm: ' + fmtUsd(fs.capital_usd) + ' capital · hold ' + fs.hold_days + ' days';
      summary.hidden = false;
    } else {
      summary.hidden = true;
    }
  }
  function openDetail(slug) {
    var row = null;
    for (var i = 0; i < ROWS.length; i++) {
      if (ROWS[i].slug === slug) { row = ROWS[i]; break; }
    }
    if (!row) return;
    state.selected = slug;
    $('detail-name').textContent = row.name;
    $('detail-sub').textContent = row.slug + ' · ' + catOf(row) + ' · ' + chainsOf(row) +
      ' · first listed ' + (row.listed_at || 'unknown date');
    var body = $('breakdown-body');
    body.textContent = '';
    body.appendChild(breakdownRow('TVL', fmtUsdFull(row.tvl_usd)));
    body.appendChild(breakdownRow('7-day TVL change', fmtPct(row.change_7d)));
    var ageText = row.age_days === null || row.age_days === undefined
      ? 'unknown — model used the ' + (MODEL.unknown_age_days || 365) + '-day fallback'
      : row.age_days + ' days with no token';
    body.appendChild(breakdownRow('Age (no token)', ageText));
    body.appendChild(breakdownRow('Category multiple (' + catOf(row) + ')', fmtMult(row.base_multiple)));
    body.appendChild(breakdownRow('Growth multiplier', fmtMult(row.growth_multiplier)));
    body.appendChild(breakdownRow('Maturity multiplier', fmtMult(row.maturity_multiplier)));
    body.appendChild(breakdownRow('Implied value (board)', fmtUsdFull(row.implied_value_usd)));
    var again = recompute(row);
    body.appendChild(breakdownRow('Implied value (recomputed here)', fmtUsdFull(again)));
    updateFactorBars(row);
    var check = $('recheck');
    if (again === row.implied_value_usd) {
      check.className = 'recheck ok';
      check.textContent = '页面重算一致 — the page recomputes the same implied value from this row’s own figures: ' +
        'TVL × ' + row.base_multiple + ' × ' + row.growth_multiplier + ' × ' + row.maturity_multiplier +
        ' = ' + fmtUsdFull(again) + '.';
    } else {
      check.className = 'recheck bad';
      check.textContent = '页面重算与 board 值不一致 — recomputed ' + fmtUsdFull(again) +
        ' vs board ' + fmtUsdFull(row.implied_value_usd) +
        ' (difference ' + fmtUsdFull(again - row.implied_value_usd) + ').';
    }
    var farm = $('farm-list');
    farm.textContent = '';
    (row.farm_steps || []).forEach(function (step) {
      var li = document.createElement('li');
      li.textContent = step;
      farm.appendChild(li);
    });
    $('modal').hidden = false;
    writeHash();
  }
  function closeDetail() {
    if ($('modal').hidden) return;
    $('modal').hidden = true;
    state.selected = null;
    writeHash();
  }

  /* ---------- events ---------- */
  $('q').addEventListener('input', function (e) {
    state.q = e.target.value;
    renderAll();
    writeHash();
  });
  $('category').addEventListener('change', function (e) {
    state.category = e.target.value;
    renderAll();
    writeHash();
  });
  $('tab-pre').addEventListener('click', function () {
    if (state.tab !== 'pre') { state.tab = 'pre'; renderAll(); }
  });
  $('tab-live').addEventListener('click', function () {
    if (state.tab !== 'live') { state.tab = 'live'; renderAll(); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('.sort'), function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-sort');
      var table = btn.closest('table').id;
      var sort = table === 'live-table' ? liveSort : preSort;
      if (sort.key === key) {
        sort.dir = -sort.dir;
      } else {
        sort.key = key;
        sort.dir = parseInt(btn.getAttribute('data-dir'), 10) || 1;
      }
      renderAll();
    });
  });
  $('modal-close').addEventListener('click', closeDetail);
  $('modal-backdrop').addEventListener('click', closeDetail);
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDetail();
  });
  window.addEventListener('hashchange', function () {
    var was = state.selected;
    parseHash();
    $('q').value = state.q;
    $('category').value = state.category;
    renderAll();
    if (state.selected && state.selected !== was) openDetail(state.selected);
    if (!state.selected) $('modal').hidden = true;
  });

  /* ---------- init ---------- */
  parseHash();
  renderMeta();
  renderSpotlight();
  buildCategoryOptions();
  renderMultiples();
  $('q').value = state.q;
  renderAll();
  if (state.selected) openDetail(state.selected);
})();
