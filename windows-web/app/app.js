(() => {
  const STORAGE_KEY = 'subradar_state_v1';

  const CATEGORIES = {
    cloud: { label: 'Cloud Services', color: 'var(--cat-cloud)', hex: '#2a78a8' },
    streaming: { label: 'Streaming', color: 'var(--cat-streaming)', hex: '#c9523b' },
    productivity: { label: 'Productivity', color: 'var(--cat-productivity)', hex: '#0f5b6b' },
    creators: { label: 'Creators', color: 'var(--cat-creators)', hex: '#0077c2' },
    fitness: { label: 'Fitness', color: 'var(--cat-fitness)', hex: '#1e8761' },
    news: { label: 'News', color: 'var(--cat-news)', hex: '#9b6b1e' },
    nsfw: { label: 'NSFW / 18+', color: 'var(--cat-nsfw)', hex: '#a8325a' },
    others: { label: 'Others', color: 'var(--cat-others)', hex: '#5a6d7a' }
  };

  function normalizeCategoryKey(cat) {
    if (cat === 'utilities') return 'others';
    return CATEGORIES[cat] ? cat : 'others';
  }

  function getCategoryInfo(cat) {
    return CATEGORIES[normalizeCategoryKey(cat)];
  }

  function openExternalUrl(url) {
    if (!url || !/^https?:\/\//i.test(url)) {
      showToast('No valid link available');
      return;
    }
    if (window.SubRadarNative && typeof window.SubRadarNative.openExternal === 'function') {
      window.SubRadarNative.openExternal(url);
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function getSubLinks(sub) {
    if (window.SubRadarGmail && typeof window.SubRadarGmail.resolveLinksForSubscription === 'function') {
      return window.SubRadarGmail.resolveLinksForSubscription(sub);
    }
    const q = encodeURIComponent((sub && sub.name) || 'subscription');
    return {
      cancelUrl: (sub && sub.cancelUrl) || `https://www.google.com/search?q=${q}+cancel+subscription`,
      hasDirectCancel: Boolean(sub && sub.cancelUrl),
      serviceUrl: (sub && sub.serviceUrl) || `https://www.google.com/search?q=${q}`,
      hasDirectService: Boolean(sub && sub.serviceUrl),
      emailUrl: `https://mail.google.com/mail/u/0/#search/${q}`,
      hasExactEmail: false
    };
  }

  const CURRENCIES = {
    USD: '$',
    HKD: 'HK$',
    MOP: 'MOP$',
    EUR: '€',
    GBP: '£',
    CAD: 'CA$',
    AUD: 'A$',
    JPY: '¥',
    INR: '₹',
    CNY: 'CN¥',
    TWD: 'NT$',
    SGD: 'S$',
    KRW: '₩',
    MYR: 'RM',
    THB: '฿',
    PHP: '₱'
  };

  /* Exchange rates (units per 1 USD). Live rates are fetched and cached; these are offline fallbacks. */
  const FX_FALLBACK = {
    USD: 1, HKD: 7.78, MOP: 8.01, EUR: 0.92, GBP: 0.79, CAD: 1.38, AUD: 1.52, JPY: 150,
    INR: 84, CNY: 7.2, TWD: 32, SGD: 1.34, KRW: 1380, MYR: 4.4, THB: 34, PHP: 57
  };
  const FX_CACHE_KEY = 'subradar-fx-v1';
  const FX_MAX_AGE_MS = 12 * 60 * 60 * 1000;
  let fxRates = { ...FX_FALLBACK };
  let fxUpdatedAt = 0;
  try {
    const cachedFx = JSON.parse(localStorage.getItem(FX_CACHE_KEY) || 'null');
    if (cachedFx && cachedFx.rates) {
      fxRates = { ...FX_FALLBACK, ...cachedFx.rates };
      fxUpdatedAt = Number(cachedFx.updatedAt) || 0;
    }
  } catch {
    /* ignore corrupt cache */
  }

  async function refreshFxRates(force) {
    if (!force && Date.now() - fxUpdatedAt < FX_MAX_AGE_MS) return false;
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data || data.result !== 'success' || !data.rates) return false;
      const picked = {};
      Object.keys(CURRENCIES).forEach((code) => {
        if (Number(data.rates[code]) > 0) picked[code] = Number(data.rates[code]);
      });
      fxRates = { ...FX_FALLBACK, ...picked };
      fxUpdatedAt = Date.now();
      localStorage.setItem(FX_CACHE_KEY, JSON.stringify({ rates: picked, updatedAt: fxUpdatedAt }));
      return true;
    } catch {
      return false;
    }
  }

  function convertAmount(amount, from, to) {
    const value = Number(amount) || 0;
    if (!from || !to || from === to) return value;
    const a = fxRates[from];
    const b = fxRates[to];
    if (!a || !b) return value;
    return (value / a) * b;
  }

  function subCurrency(sub) {
    return sub && CURRENCIES[sub.currency] ? sub.currency : state.currency;
  }

  /* Subscription price converted into the user's display currency */
  function displayPrice(sub) {
    return convertAmount(Number(sub.price) || 0, subCurrency(sub), state.currency);
  }

  /* HTML price label: converted amount, plus original billed amount when it differs */
  function chargedNote(sub) {
    const from = subCurrency(sub);
    if (from === state.currency) return '';
    return `<span class="charged-price">Charged ${formatMoney(sub.price, from)}</span>`;
  }

  function formatSubPrice(sub) {
    return `${formatMoney(displayPrice(sub), state.currency)}${chargedNote(sub)}`;
  }

  const PRESETS = [
    { name: 'Spotify', price: 11.99, cycle: 'monthly', category: 'streaming', color: '#1b8a4b' },
    { name: 'Netflix', price: 15.49, cycle: 'monthly', category: 'streaming', color: '#c42b2b' },
    { name: 'iCloud+', price: 2.99, cycle: 'monthly', category: 'cloud', color: '#277bb5' },
    { name: 'ChatGPT Plus', price: 20.0, cycle: 'monthly', category: 'cloud', color: '#166b62' },
    { name: 'Pixiv Premium', price: 550, cycle: 'monthly', category: 'creators', color: '#0096fa' },
    { name: 'YouTube Premium', price: 13.99, cycle: 'monthly', category: 'streaming', color: '#b83227' },
    { name: 'Amazon Prime', price: 139.0, cycle: 'yearly', category: 'others', color: '#1f5a7a' },
    { name: 'Apple One', price: 19.95, cycle: 'monthly', category: 'others', color: '#3b4a54' },
    { name: 'Gym Membership', price: 39.0, cycle: 'monthly', category: 'fitness', color: '#1e8761' },
    { name: 'Notion Plus', price: 10.0, cycle: 'monthly', category: 'productivity', color: '#2f3a40' }
  ];

  /* Date helpers (local-safe YYYY-MM-DD) */
  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseISODate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function todayDate() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function addDays(date, days) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function addCycle(date, cycle) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    if (cycle === 'weekly') {
      d.setDate(d.getDate() + 7);
    } else if (cycle === 'monthly') {
      const targetDay = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(targetDay, lastDay));
    } else if (cycle === 'quarterly') {
      const targetDay = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + 3);
      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(targetDay, lastDay));
    } else if (cycle === 'yearly') {
      const targetDay = d.getDate();
      const targetMonth = d.getMonth();
      d.setDate(1);
      d.setFullYear(d.getFullYear() + 1);
      d.setMonth(targetMonth);
      const lastDay = new Date(d.getFullYear(), targetMonth + 1, 0).getDate();
      d.setDate(Math.min(targetDay, lastDay));
    }
    return d;
  }

  function nextUpcomingDate(dateStr, cycle) {
    const today = todayDate();
    let d = parseISODate(dateStr);
    let guard = 0;
    while (d < today && guard < 400) {
      d = addCycle(d, cycle);
      guard++;
    }
    return d;
  }

  function daysUntil(dateObj) {
    const msPerDay = 86400000;
    return Math.round((dateObj - todayDate()) / msPerDay);
  }

  function monthlyCost(sub) {
    const p = displayPrice(sub);
    switch (sub.cycle) {
      case 'weekly': return (p * 52) / 12;
      case 'quarterly': return p / 3;
      case 'yearly': return p / 12;
      default: return p;
    }
  }

  function yearlyCost(sub) {
    return monthlyCost(sub) * 12;
  }

  function fillCurrencyField(selected) {
    const sel = document.getElementById('field-currency');
    if (!sel) return;
    sel.innerHTML = Object.entries(CURRENCIES)
      .map(([code, sym]) => `<option value="${code}" ${code === selected ? 'selected' : ''}>${code} (${sym})</option>`)
      .join('');
  }

  function formatMoney(amount, currencyCode) {
    const sym = CURRENCIES[currencyCode] || '$';
    const decimals = currencyCode === 'JPY' || currencyCode === 'KRW' ? 0 : 2;
    return `${sym}${Number(amount).toFixed(decimals)}`;
  }

  function formatShortDate(dateObj) {
    return dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function formatCountdown(days) {
    if (days <= 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    if (days < 7) return `In ${days}d`;
    if (days < 30) return `In ${days} days`;
    const months = Math.round(days / 30);
    return `In ~${months} mo`;
  }

  function getInitials(name) {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[1][0]).toUpperCase();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildStarterData() {
    const t = todayDate();
    return {
      isSample: true,
      currency: 'USD',
      monthlyBudget: 120,
      theme: 'auto',
      installDismissed: false,
      subscriptions: [
        {
          id: 'sub-1',
          name: 'Spotify Duo',
          price: 16.99,
          cycle: 'monthly',
          nextDate: toISODate(addDays(t, 2)),
          category: 'streaming',
          usage: 'daily',
          usesThisMonth: 24,
          isTrial: false,
          paused: false,
          color: '#1b8a4b',
          notes: 'Shared music plan'
        },
        {
          id: 'sub-2',
          name: 'iCloud+ 200GB',
          price: 2.99,
          cycle: 'monthly',
          nextDate: toISODate(addDays(t, 5)),
          category: 'cloud',
          usage: 'daily',
          usesThisMonth: 30,
          isTrial: false,
          paused: false,
          color: '#277bb5',
          notes: 'Photos & device backup'
        },
        {
          id: 'sub-3',
          name: 'ChatGPT Plus',
          price: 20.0,
          cycle: 'monthly',
          nextDate: toISODate(addDays(t, 11)),
          category: 'cloud',
          usage: 'daily',
          usesThisMonth: 21,
          isTrial: false,
          paused: false,
          color: '#166b62',
          notes: 'Work & coding assistant'
        },
        {
          id: 'sub-4',
          name: 'Streaming Bundle',
          price: 15.49,
          cycle: 'monthly',
          nextDate: toISODate(addDays(t, 4)),
          category: 'streaming',
          usage: 'rarely',
          usesThisMonth: 2,
          isTrial: false,
          paused: false,
          color: '#c42b2b',
          notes: 'Check if still watching'
        },
        {
          id: 'sub-5',
          name: 'Fitness Studio',
          price: 39.0,
          cycle: 'monthly',
          nextDate: toISODate(addDays(t, 16)),
          category: 'fitness',
          usage: 'weekly',
          usesThisMonth: 11,
          isTrial: false,
          paused: false,
          color: '#1e8761',
          notes: '3x/week routine'
        },
        {
          id: 'sub-6',
          name: 'Readwise Reader',
          price: 9.99,
          cycle: 'monthly',
          nextDate: toISODate(addDays(t, 3)),
          category: 'news',
          usage: 'unused',
          usesThisMonth: 0,
          isTrial: true,
          paused: false,
          color: '#9b6b1e',
          notes: '14-day free trial — decide before renewal'
        },
        {
          id: 'sub-7',
          name: 'Amazon Prime',
          price: 139.0,
          cycle: 'yearly',
          nextDate: toISODate(addDays(t, 26)),
          category: 'others',
          usage: 'weekly',
          usesThisMonth: 6,
          isTrial: false,
          paused: false,
          color: '#1f5a7a',
          notes: 'Annual renewal'
        }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return buildStarterData();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.subscriptions)) return buildStarterData();
      return {
        isSample: Boolean(parsed.isSample),
        currency: parsed.currency || 'USD',
        monthlyBudget: Number(parsed.monthlyBudget) || 120,
        theme: parsed.theme || 'auto',
        installDismissed: Boolean(parsed.installDismissed),
        googleClientId: parsed.googleClientId || '',
        subscriptions: parsed.subscriptions
      };
    } catch {
      return buildStarterData();
    }
  }

  let state = loadState();
  state.subscriptions.forEach((sub) => {
    if (!CURRENCIES[sub.currency]) sub.currency = state.currency;
  });
  if (typeof state.googleClientId !== 'string') state.googleClientId = '';

  const ui = {
    tab: 'radar',
    period: 'monthly',
    search: '',
    category: 'all',
    sort: 'soonest',
    calYear: todayDate().getFullYear(),
    calMonth: todayDate().getMonth(),
    selectedDay: todayDate().getDate(),
    editingId: null,
    // Gmail scanner in-memory state (OAuth token never persisted to localStorage)
    gmailToken: '',
    scanMonths: 12,
    scanBusy: false,
    scanProgress: { pct: 0, text: '' },
    scanError: '',
    scanResults: null,
    scanMeta: { scannedCount: 0, mode: '' },
    pasteText: ''
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }

  function applyTheme() {
    const root = document.documentElement;
    if (state.theme === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.theme);
    }
    const icon = document.getElementById('theme-icon');
    const isDark =
      state.theme === 'dark' ||
      (state.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    icon.innerHTML = isDark
      ? '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>'
      : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function isIOSSafariNotStandalone() {
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    return isIOS && !isStandalone;
  }

  /* Occurrences of subscriptions within a specific (year, month) */
  function getMonthOccurrences(year, month) {
    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0);
    const map = {};
    let monthTotal = 0;

    state.subscriptions
      .filter((s) => !s.paused)
      .forEach((sub) => {
        let d = parseISODate(sub.nextDate);
        // Rewind if anchor date is after monthEnd (only for monthly/weekly/quarterly)
        let backGuard = 0;
        while (d > monthEnd && backGuard < 60) {
          if (sub.cycle === 'weekly') d.setDate(d.getDate() - 7);
          else if (sub.cycle === 'monthly') d.setMonth(d.getMonth() - 1);
          else if (sub.cycle === 'quarterly') d.setMonth(d.getMonth() - 3);
          else if (sub.cycle === 'yearly') d.setFullYear(d.getFullYear() - 1);
          backGuard++;
        }

        let fwdGuard = 0;
        while (d <= monthEnd && fwdGuard < 120) {
          if (d >= monthStart && d <= monthEnd) {
            const day = d.getDate();
            if (!map[day]) map[day] = [];
            map[day].push(sub);
            monthTotal += displayPrice(sub);
          }
          d = addCycle(d, sub.cycle);
          fwdGuard++;
        }
      });

    return { map, monthTotal };
  }

  /* Render Radar View */
  function renderRadar() {
    const active = state.subscriptions.filter((s) => !s.paused);
    const totalMonthly = active.reduce((sum, s) => sum + monthlyCost(s), 0);
    const totalYearly = totalMonthly * 12;
    const heroAmount = ui.period === 'monthly' ? totalMonthly : totalYearly;
    const budgetRatio = state.monthlyBudget > 0 ? totalMonthly / state.monthlyBudget : 0;
    const budgetPct = Math.min(100, Math.round(budgetRatio * 100));
    const budgetClass = budgetRatio > 1 ? 'over' : budgetRatio > 0.85 ? 'warn' : '';

    // Category totals
    const catTotals = {};
    active.forEach((s) => {
      const k = normalizeCategoryKey(s.category);
      catTotals[k] = (catTotals[k] || 0) + monthlyCost(s);
    });
    const catEntries = Object.entries(catTotals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);

    // Upcoming within 7 days
    const upcoming = active
      .map((s) => {
        const next = nextUpcomingDate(s.nextDate, s.cycle);
        return { sub: s, next, days: daysUntil(next) };
      })
      .filter((item) => item.days <= 7)
      .sort((a, b) => a.days - b.days);

    // Filtered list
    const query = ui.search.trim().toLowerCase();
    const filtered = state.subscriptions
      .filter((s) => {
        if (ui.category !== 'all' && normalizeCategoryKey(s.category) !== ui.category) return false;
        if (query && !s.name.toLowerCase().includes(query) && !(s.notes || '').toLowerCase().includes(query)) {
          return false;
        }
        return true;
      })
      .map((s) => {
        const next = nextUpcomingDate(s.nextDate, s.cycle);
        return { sub: s, next, days: daysUntil(next) };
      })
      .sort((a, b) => {
        if (a.sub.paused !== b.sub.paused) return a.sub.paused ? 1 : -1;
        if (ui.sort === 'expensive') return monthlyCost(b.sub) - monthlyCost(a.sub);
        if (ui.sort === 'name') return a.sub.name.localeCompare(b.sub.name);
        return a.days - b.days;
      });

    let html = '';

    if (isIOSSafariNotStandalone() && !state.installDismissed) {
      html += `
        <div class="install-banner">
          <div>
            <strong>Add SubRadar to your iPhone</strong>
            <p>Tap Safari's Share icon, then choose <b>Add to Home Screen</b>.</p>
          </div>
          <button id="dismiss-install-btn" class="install-dismiss" type="button" aria-label="Dismiss tip">✕</button>
        </div>
      `;
    }

    if (state.isSample && state.subscriptions.length > 0) {
      html += `
        <div class="sample-banner">
          <span>Showing sample subscriptions so you can explore.</span>
          <button id="clear-sample-btn" class="text-link-btn" type="button">Start fresh</button>
        </div>
      `;
    }

    // Hero Summary Card
    html += `
      <section class="card" aria-label="Spend summary">
        <div class="summary-top">
          <div>
            <p class="summary-label">${ui.period === 'monthly' ? 'Monthly Burn' : 'Annual Total'}</p>
            <p class="summary-amount tabular">${formatMoney(heroAmount, state.currency)}</p>
            <p class="summary-sub tabular">
              ${active.length} active · ${
                ui.period === 'monthly'
                  ? `${formatMoney(totalYearly, state.currency)} / year`
                  : `${formatMoney(totalMonthly, state.currency)} / month`
              }
            </p>
          </div>
          <div class="segmented" role="tablist" aria-label="Billing period toggle">
            <button type="button" data-period="monthly" class="${ui.period === 'monthly' ? 'active' : ''}">Mo</button>
            <button type="button" data-period="yearly" class="${ui.period === 'yearly' ? 'active' : ''}">Yr</button>
          </div>
        </div>

        <div class="budget-row">
          <div class="budget-header">
            <span style="color: var(--text-secondary); font-weight: 550;">Monthly budget</span>
            <span class="tabular" style="font-weight: 650; color: ${budgetRatio > 1 ? 'var(--danger)' : 'var(--text-primary)'}">
              ${formatMoney(totalMonthly, state.currency)} / ${formatMoney(state.monthlyBudget, state.currency)}
            </span>
          </div>
          <div class="budget-track" role="progressbar" aria-valuenow="${budgetPct}" aria-valuemin="0" aria-valuemax="100">
            <div class="budget-fill ${budgetClass}" style="width: ${budgetPct}%"></div>
          </div>
        </div>

        ${
          catEntries.length > 0
            ? `
          <div class="category-bar" aria-label="Category distribution">
            ${catEntries
              .map(([cat, val]) => {
                const pct = Math.max(3, (val / totalMonthly) * 100);
                const info = CATEGORIES[cat] || CATEGORIES.others;
                return `<span style="width:${pct}%; background:${info.color}" title="${info.label}: ${formatMoney(val, state.currency)}/mo"></span>`;
              })
              .join('')}
          </div>
          <div class="category-legend">
            ${catEntries
              .slice(0, 4)
              .map(([cat, val]) => {
                const info = CATEGORIES[cat] || CATEGORIES.others;
                return `<span class="legend-item"><span class="legend-dot" style="background:${info.color}"></span>${info.label} <strong class="tabular">${formatMoney(val, state.currency)}</strong></span>`;
              })
              .join('')}
          </div>
        `
            : ''
        }
      </section>
    `;

    // Upcoming Renewals Strip
    if (upcoming.length > 0) {
      html += `
        <section>
          <div class="section-header" style="margin-bottom: 10px;">
            <h2 class="section-title">Due in next 7 days</h2>
            <span class="section-meta tabular">${formatMoney(
              upcoming.reduce((s, x) => s + displayPrice(x.sub), 0),
              state.currency
            )} due</span>
          </div>
          <div class="upcoming-strip">
            ${upcoming
              .map(
                ({ sub, next, days }) => `
              <button class="upcoming-chip" type="button" data-edit-id="${sub.id}">
                <div class="upcoming-top">
                  <span class="upcoming-days ${days <= 2 || sub.isTrial ? 'urgent' : ''}">
                    ${sub.isTrial ? 'Trial · ' : ''}${formatCountdown(days)}
                  </span>
                  <span style="font-size: 11.5px; color: var(--text-muted);">${formatShortDate(next)}</span>
                </div>
                <div class="upcoming-name">${escapeHtml(sub.name)}</div>
                <div class="upcoming-price tabular">${formatMoney(displayPrice(sub), state.currency)} · ${sub.cycle}${chargedNote(sub)}</div>
              </button>
            `
              )
              .join('')}
          </div>
        </section>
      `;
    }

    // Search + Filter + List
    html += `
      <section style="display:flex; flex-direction:column; gap:10px;">
        <div class="controls-bar">
          <div class="search-wrap">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input id="search-input" class="search-input" type="search" placeholder="Search subscriptions..." value="${escapeHtml(ui.search)}" aria-label="Search subscriptions" />
          </div>
          <select id="sort-select" class="sort-select" aria-label="Sort subscriptions">
            <option value="soonest" ${ui.sort === 'soonest' ? 'selected' : ''}>Soonest</option>
            <option value="expensive" ${ui.sort === 'expensive' ? 'selected' : ''}>Highest</option>
            <option value="name" ${ui.sort === 'name' ? 'selected' : ''}>A – Z</option>
          </select>
        </div>

        <div class="filter-pills" role="tablist" aria-label="Filter by category">
          <button type="button" class="pill ${ui.category === 'all' ? 'active' : ''}" data-cat="all">All</button>
          ${Object.entries(CATEGORIES)
            .map(
              ([key, info]) =>
                `<button type="button" class="pill ${ui.category === key ? 'active' : ''}" data-cat="${key}">${info.label}</button>`
            )
            .join('')}
        </div>

        ${
          filtered.length === 0
            ? `
          <div class="card empty-state">
            <h3>${state.subscriptions.length === 0 ? 'No subscriptions yet' : 'No matching subscriptions'}</h3>
            <p>${
              state.subscriptions.length === 0
                ? 'Tap Add above to log your first recurring service in seconds.'
                : 'Try clearing your search or selecting another category.'
            }</p>
            ${
              state.subscriptions.length === 0
                ? '<div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;"><button id="empty-scan-btn" class="mini-btn accent" type="button">Scan Gmail Inbox</button><button id="empty-add-btn" class="mini-btn" type="button">+ Add Manually</button></div>'
                : ''
            }
          </div>
        `
            : `
          <div class="sub-list">
            ${filtered
              .map(({ sub, next, days }) => {
                const catInfo = CATEGORIES[sub.category] || CATEGORIES.others;
                const bgColor = sub.color || catInfo.hex;
                const sourceText =
                  sub.source === 'apple'
                    ? ' · App Store'
                    : sub.source === 'google_play'
                      ? ' · Google Play'
                      : sub.source === 'email'
                        ? ' · Gmail'
                        : '';
                const cycleShort =
                  sub.cycle === 'yearly'
                    ? `${formatMoney(monthlyCost(sub), state.currency)}/mo`
                    : sub.cycle === 'quarterly'
                      ? `${formatMoney(monthlyCost(sub), state.currency)}/mo`
                      : sub.cycle;
                return `
                  <button class="sub-row ${sub.paused ? 'paused' : ''}" type="button" data-edit-id="${sub.id}">
                    <div class="sub-avatar" style="background:${bgColor}">${escapeHtml(getInitials(sub.name))}</div>
                    <div class="sub-info">
                      <div class="sub-name-line">
                        <span class="sub-name">${escapeHtml(sub.name)}</span>
                        ${sub.isTrial ? '<span class="trial-tag">Trial</span>' : ''}
                        ${sub.paused ? '<span class="paused-tag">Paused</span>' : ''}
                      </div>
                      <div class="sub-meta">
                        ${
                          sub.paused
                            ? `${catInfo.label}${sourceText} · Paused`
                            : `${formatCountdown(days)} (${formatShortDate(next)}) · ${catInfo.label}${sourceText}`
                        }
                      </div>
                    </div>
                    <div class="sub-right">
                      <div class="sub-price tabular">${formatSubPrice(sub)}</div>
                      <div class="sub-cycle tabular">${cycleShort}</div>
                    </div>
                  </button>
                `;
              })
              .join('')}
          </div>
        `
        }
      </section>
    `;

    return html;
  }

  /* Render Calendar View */
  function renderCalendar() {
    const year = ui.calYear;
    const month = ui.calMonth;
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthLabel = new Date(year, month, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });
    const today = todayDate();
    const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

    const { map, monthTotal } = getMonthOccurrences(year, month);
    const clampedSelected = Math.min(ui.selectedDay, daysInMonth);
    const selectedSubs = map[clampedSelected] || [];

    const cells = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push('<div class="cal-cell empty"></div>');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const subs = map[d] || [];
      const isToday = isCurrentMonth && d === today.getDate();
      const isSelected = d === clampedSelected;
      const dots = subs
        .slice(0, 3)
        .map((s) => `<span class="cal-dot" style="background:${s.color || (CATEGORIES[s.category] || CATEGORIES.others).hex}"></span>`)
        .join('');
      cells.push(`
        <button class="cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}" type="button" data-cal-day="${d}">
          <span class="tabular">${d}</span>
          <span class="cal-dots">${dots}</span>
        </button>
      `);
    }

    const monthItems = Object.entries(map)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .flatMap(([day, list]) => list.map((sub) => ({ day: Number(day), sub })));

    return `
      <section class="card">
        <div class="cal-header">
          <div>
            <h2 class="cal-month">${monthLabel}</h2>
            <span class="section-meta tabular">${formatMoney(monthTotal, state.currency)} scheduled this month</span>
          </div>
          <div class="cal-nav">
            <button id="cal-prev" class="icon-btn" type="button" aria-label="Previous month">‹</button>
            <button id="cal-next" class="icon-btn" type="button" aria-label="Next month">›</button>
          </div>
        </div>

        <div class="cal-weekdays" aria-hidden="true">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>

        <div class="cal-grid">${cells.join('')}</div>
      </section>

      <section style="display:flex; flex-direction:column; gap:10px;">
        <div class="section-header">
          <h2 class="section-title">
            ${new Date(year, month, clampedSelected).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} renewals
          </h2>
          <span class="section-meta">${selectedSubs.length} due</span>
        </div>

        ${
          selectedSubs.length === 0
            ? `<div class="card" style="padding:16px; color:var(--text-secondary); font-size:13.5px;">No renewals scheduled on this day.</div>`
            : `
          <div class="sub-list">
            ${selectedSubs
              .map(
                (sub) => `
              <button class="sub-row" type="button" data-edit-id="${sub.id}">
                <div class="sub-avatar" style="background:${sub.color || '#0f5b6b'}">${escapeHtml(getInitials(sub.name))}</div>
                <div class="sub-info">
                  <div class="sub-name">${escapeHtml(sub.name)}</div>
                  <div class="sub-meta">${(CATEGORIES[sub.category] || CATEGORIES.others).label} · ${sub.cycle}</div>
                </div>
                <div class="sub-right">
                  <div class="sub-price tabular">${formatSubPrice(sub)}</div>
                </div>
              </button>
            `
              )
              .join('')}
          </div>
        `
        }
      </section>

      ${
        monthItems.length > 0
          ? `
        <section style="display:flex; flex-direction:column; gap:10px;">
          <div class="section-header">
            <h2 class="section-title">All bills in ${new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long' })}</h2>
            <span class="section-meta tabular">${monthItems.length} charges</span>
          </div>
          <div class="sub-list">
            ${monthItems
              .map(
                ({ day, sub }) => `
              <button class="sub-row" type="button" data-edit-id="${sub.id}">
                <div class="sub-avatar" style="background:var(--bg-surface-subtle); color:var(--text-primary); font-size:13px;">
                  ${day}
                </div>
                <div class="sub-info">
                  <div class="sub-name">${escapeHtml(sub.name)}</div>
                  <div class="sub-meta">${sub.isTrial ? 'Trial ends · ' : ''}${sub.cycle}</div>
                </div>
                <div class="sub-right">
                  <div class="sub-price tabular">${formatSubPrice(sub)}</div>
                </div>
              </button>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : ''
      }
    `;
  }

  /* Render Value Audit View */
  function renderAudit() {
    const active = state.subscriptions.filter((s) => !s.paused);
    const paused = state.subscriptions.filter((s) => s.paused);

    const flagged = active.filter((s) => s.usage === 'rarely' || s.usage === 'unused' || s.isTrial);
    const potentialYearly = flagged.reduce((sum, s) => sum + yearlyCost(s), 0);
    const savedYearly = paused.reduce((sum, s) => sum + yearlyCost(s), 0);

    const usageOrder = { unused: 0, rarely: 1, weekly: 2, daily: 3 };
    const sorted = [...active].sort((a, b) => (usageOrder[a.usage] ?? 2) - (usageOrder[b.usage] ?? 2));

    const usageMeta = {
      daily: { label: 'Daily · Great value', cls: 'great' },
      weekly: { label: 'Weekly · Solid', cls: 'ok' },
      rarely: { label: 'Rarely · Review', cls: 'review' },
      unused: { label: 'Unused · Cut?', cls: 'cut' }
    };

    return `
      <section class="audit-kpi-grid">
        <div class="kpi-box">
          <div class="kpi-label">Potential savings</div>
          <div class="kpi-value flagged tabular">${formatMoney(potentialYearly, state.currency)}</div>
          <div class="kpi-hint">${flagged.length} item${flagged.length === 1 ? '' : 's'} to review / yr</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">Already saved</div>
          <div class="kpi-value savings tabular">${formatMoney(savedYearly, state.currency)}</div>
          <div class="kpi-hint">${paused.length} paused / cut per yr</div>
        </div>
      </section>

      <section style="display:flex; flex-direction:column; gap:10px;">
        <div class="section-header">
          <h2 class="section-title">Cost-per-use checkup</h2>
          <span class="section-meta">Tap +1 when you use it</span>
        </div>

        ${
          sorted.length === 0
            ? `<div class="card empty-state"><h3>Nothing to audit</h3><p>Add active subscriptions to track your real cost per use.</p></div>`
            : sorted
                .map((sub) => {
                  const mo = monthlyCost(sub);
                  const uses = Number(sub.usesThisMonth) || 0;
                  const cpu = uses > 0 ? `${formatMoney(mo / uses, state.currency)} / use` : 'No uses logged';
                  const meta = usageMeta[sub.usage] || usageMeta.weekly;
                  const links = getSubLinks(sub);

                  return `
                    <article class="audit-card">
                      <div class="audit-top">
                        <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                          <div class="sub-avatar" style="width:36px; height:36px; border-radius:10px; font-size:13px; background:${sub.color || '#0f5b6b'}">
                            ${escapeHtml(getInitials(sub.name))}
                          </div>
                          <div style="min-width:0;">
                            <div class="sub-name">${escapeHtml(sub.name)}</div>
                            <div class="sub-meta tabular">${formatMoney(mo, state.currency)}/mo · ${uses} use${uses === 1 ? '' : 's'} (${cpu})</div>
                          </div>
                        </div>
                        <span class="usage-badge ${meta.cls}">${meta.label}</span>
                      </div>
                      <div class="audit-actions">
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                          <button class="mini-btn accent" type="button" data-log-use="${sub.id}">+1 Use</button>
                          <button class="mini-btn danger" type="button" data-open-url="${escapeHtml(links.cancelUrl)}">Unsubscribe</button>
                          <button class="mini-btn" type="button" data-open-url="${escapeHtml(links.serviceUrl)}">Open Site</button>
                          <button class="mini-btn" type="button" data-open-url="${escapeHtml(links.emailUrl)}">Email</button>
                        </div>
                        <button class="mini-btn" type="button" data-toggle-pause="${sub.id}">Pause</button>
                      </div>
                    </article>
                  `;
                })
                .join('')
        }
      </section>

      ${
        paused.length > 0
          ? `
        <section style="display:flex; flex-direction:column; gap:10px;">
          <div class="section-header">
            <h2 class="section-title">Paused &amp; Cancelled</h2>
            <span class="section-meta tabular">Saving ${formatMoney(savedYearly, state.currency)}/yr</span>
          </div>
          <div class="sub-list">
            ${paused
              .map(
                (sub) => `
              <div class="sub-row paused" style="cursor:default;">
                <div class="sub-avatar" style="background:${sub.color || '#5a6d7a'}">${escapeHtml(getInitials(sub.name))}</div>
                <div class="sub-info">
                  <div class="sub-name">${escapeHtml(sub.name)}</div>
                  <div class="sub-meta tabular">Saves ${formatMoney(yearlyCost(sub), state.currency)}/yr</div>
                </div>
                <button class="mini-btn" type="button" data-toggle-pause="${sub.id}">Resume</button>
              </div>
            `
              )
              .join('')}
          </div>
        </section>
      `
          : ''
      }
    `;
  }

  /* Render Settings View */
  function renderSettings() {
    return `
      <section class="settings-group">
        <div class="setting-row">
          <div>
            <div class="setting-title">Monthly Budget Target</div>
            <div class="setting-desc">Tracks your progress bar on Radar</div>
          </div>
          <input id="setting-budget" class="inline-input tabular" type="number" min="0" step="5" value="${state.monthlyBudget}" aria-label="Monthly budget target" />
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-title">Currency</div>
            <div class="setting-desc">Display symbol across all amounts</div>
          </div>
          <select id="setting-currency" class="sort-select" aria-label="Currency">
            ${Object.entries(CURRENCIES)
              .map(([code, sym]) => `<option value="${code}" ${state.currency === code ? 'selected' : ''}>${code} (${sym})</option>`)
              .join('')}
          </select>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-title">Appearance</div>
            <div class="setting-desc">Match iPhone or force light/dark</div>
          </div>
          <select id="setting-theme" class="sort-select" aria-label="Appearance theme">
            <option value="auto" ${state.theme === 'auto' ? 'selected' : ''}>System</option>
            <option value="light" ${state.theme === 'light' ? 'selected' : ''}>Light</option>
            <option value="dark" ${state.theme === 'dark' ? 'selected' : ''}>Dark</option>
          </select>
        </div>
      </section>

      <section class="card" style="display:flex; flex-direction:column; gap:10px;">
        <div class="section-header" style="padding:0;">
          <h2 class="section-title">Apple Calendar Reminders</h2>
        </div>
        <p style="margin:0; font-size:13.5px; color:var(--text-secondary);">
          Download an <code>.ics</code> calendar file with 2-day renewal alerts for every active subscription. On iPhone Safari, tap to add directly to Apple Calendar.
        </p>
        <button id="export-ics-btn" class="btn-block btn-primary" type="button">Export Calendar Reminders (.ics)</button>
      </section>

      <section class="card" style="display:flex; flex-direction:column; gap:10px;">
        <div class="section-header" style="padding:0;">
          <h2 class="section-title">Backup &amp; Data</h2>
        </div>
        <p style="margin:0; font-size:13.5px; color:var(--text-secondary);">
          Your data stays privately on your device in local storage. Export a JSON backup anytime.
        </p>
        <div class="sheet-footer-row">
          <button id="export-json-btn" class="btn-block btn-secondary" type="button">Export JSON</button>
          <button id="import-json-btn" class="btn-block btn-secondary" type="button">Import JSON</button>
        </div>
        <button id="reset-all-btn" class="btn-block btn-danger" type="button">Clear All Subscriptions</button>
      </section>
    `;
  }

  /* Export .ics for iPhone Apple Calendar */
  function exportICS() {
    const active = state.subscriptions.filter((s) => !s.paused);
    if (active.length === 0) {
      showToast('No active subscriptions to export');
      return;
    }

    const rruleMap = {
      weekly: 'FREQ=WEEKLY',
      monthly: 'FREQ=MONTHLY',
      quarterly: 'FREQ=MONTHLY;INTERVAL=3',
      yearly: 'FREQ=YEARLY'
    };

    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SubRadar//Subscription Reminders//EN',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:SubRadar Renewals'
    ];

    active.forEach((sub) => {
      const next = nextUpcomingDate(sub.nextDate, sub.cycle);
      const ymd = toISODate(next).replace(/-/g, '');
      const summary = `${sub.isTrial ? 'Trial Ends: ' : 'Renewal: '}${sub.name} (${formatMoney(displayPrice(sub), state.currency)})`;
      const desc = `Category: ${(CATEGORIES[sub.category] || CATEGORIES.others).label}${sub.notes ? ' — ' + sub.notes : ''}`;

      lines.push(
        'BEGIN:VEVENT',
        `UID:${sub.id}@subradar.local`,
        `DTSTART;VALUE=DATE:${ymd}`,
        `RRULE:${rruleMap[sub.cycle] || 'FREQ=MONTHLY'}`,
        `SUMMARY:${summary.replace(/[,;]/g, ' ')}`,
        `DESCRIPTION:${desc.replace(/[,;]/g, ' ')}`,
        'BEGIN:VALARM',
        'TRIGGER:-P2D',
        'ACTION:DISPLAY',
        `DESCRIPTION:${summary.replace(/[,;]/g, ' ')} in 2 days`,
        'END:VALARM',
        'END:VEVENT'
      );
    });

    lines.push('END:VCALENDAR');
    downloadFile('subradar-renewals.ics', lines.join('\r\n'), 'text/calendar;charset=utf-8');
    showToast('Calendar reminders downloaded');
  }

  function exportJSON() {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        currency: state.currency,
        monthlyBudget: state.monthlyBudget,
        subscriptions: state.subscriptions
      },
      null,
      2
    );
    downloadFile(`subradar-backup-${toISODate(todayDate())}.json`, payload, 'application/json');
    showToast('Backup exported');
  }

  function downloadFile(filename, content, mimeType) {
    if (window.SubRadarNative && typeof window.SubRadarNative.shareFile === 'function') {
      window.SubRadarNative.shareFile(filename, content, mimeType);
      return;
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* Sheet Controls */
  const backdrop = document.getElementById('sub-sheet-backdrop');
  const form = document.getElementById('sub-form');
  const trialSwitch = document.getElementById('field-trial-switch');
  const editActionsRow = document.getElementById('edit-actions-row');
  const pauseBtn = document.getElementById('pause-sub-btn');

  function renderPresets() {
    const strip = document.getElementById('preset-strip');
    strip.innerHTML = PRESETS.map(
      (p, idx) => `<button type="button" class="preset-chip" data-preset="${idx}">${escapeHtml(p.name)}</button>`
    ).join('');
  }

  function openSheet(subId = null) {
    ui.editingId = subId;
    const presetStrip = document.getElementById('preset-strip');
    const quickActions = document.getElementById('sheet-quick-actions');
    const title = document.getElementById('sheet-title');

    if (subId) {
      const sub = state.subscriptions.find((s) => s.id === subId);
      if (!sub) return;
      const links = getSubLinks(sub);
      title.textContent = 'Edit Subscription';
      presetStrip.hidden = true;
      quickActions.hidden = false;
      editActionsRow.hidden = false;
      document.getElementById('qa-cancel-btn').dataset.url = links.cancelUrl;
      document.getElementById('qa-service-btn').dataset.url = links.serviceUrl;
      document.getElementById('qa-email-btn').dataset.url = links.emailUrl;
      document.getElementById('field-id').value = sub.id;
      document.getElementById('field-name').value = sub.name;
      document.getElementById('field-price').value = sub.price;
      fillCurrencyField(subCurrency(sub));
      document.getElementById('field-cycle').value = sub.cycle;
      document.getElementById('field-date').value = toISODate(nextUpcomingDate(sub.nextDate, sub.cycle));
      document.getElementById('field-category').value = normalizeCategoryKey(sub.category);
      document.getElementById('field-usage').value = sub.usage || 'weekly';
      document.getElementById('field-cancel-url').value = sub.cancelUrl || (links.hasDirectCancel ? links.cancelUrl : '');
      document.getElementById('field-service-url').value = sub.serviceUrl || (links.hasDirectService ? links.serviceUrl : '');
      document.getElementById('field-notes').value = sub.notes || '';
      trialSwitch.setAttribute('aria-checked', String(Boolean(sub.isTrial)));
      pauseBtn.textContent = sub.paused ? 'Resume' : 'Pause';
    } else {
      title.textContent = 'New Subscription';
      presetStrip.hidden = false;
      quickActions.hidden = true;
      editActionsRow.hidden = true;
      form.reset();
      fillCurrencyField(state.currency);
      document.getElementById('field-id').value = '';
      document.getElementById('field-date').value = toISODate(addDays(todayDate(), 7));
      document.getElementById('field-category').value = 'others';
      document.getElementById('field-usage').value = 'weekly';
      document.getElementById('field-cancel-url').value = '';
      document.getElementById('field-service-url').value = '';
      trialSwitch.setAttribute('aria-checked', 'false');
    }

    backdrop.classList.add('open');
  }

  function closeSheet() {
    backdrop.classList.remove('open');
  }

  /* In-app Email Preview Popup */
  const emailPreviewBackdrop = document.getElementById('email-preview-backdrop');
  const emailPreviewMeta = document.getElementById('email-preview-meta');
  const emailPreviewFrame = document.getElementById('email-preview-frame');
  const emailPreviewText = document.getElementById('email-preview-text');

  function openEmailPreview(item) {
    if (!emailPreviewBackdrop || !item || !item.emailPreview) return;
    const ep = item.emailPreview;
    const titleEl = document.getElementById('email-preview-title');
    if (titleEl) titleEl.textContent = item.name || 'Email Preview';

    const metaParts = [];
    if (ep.subject) metaParts.push(`<div class="ep-subject">${escapeHtml(ep.subject)}</div>`);
    if (ep.from) metaParts.push(`<div><strong>From:</strong> ${escapeHtml(ep.from)}</div>`);
    if (ep.date) metaParts.push(`<div><strong>Date:</strong> ${escapeHtml(ep.date)}</div>`);
    emailPreviewMeta.innerHTML = metaParts.join('') || '<div>Email preview</div>';

    if (ep.htmlBody && /<[a-z][\s\S]*>/i.test(ep.htmlBody)) {
      emailPreviewFrame.hidden = false;
      emailPreviewText.hidden = true;
      emailPreviewFrame.srcdoc = `<base target="_blank">${ep.htmlBody}`;
    } else {
      emailPreviewFrame.hidden = true;
      emailPreviewFrame.removeAttribute('srcdoc');
      emailPreviewText.hidden = false;
      emailPreviewText.textContent = ep.body || '(No email body available)';
    }

    emailPreviewBackdrop.setAttribute('aria-hidden', 'false');
    emailPreviewBackdrop.classList.add('open');
  }

  function closeEmailPreview() {
    if (!emailPreviewBackdrop) return;
    emailPreviewBackdrop.classList.remove('open');
    emailPreviewBackdrop.setAttribute('aria-hidden', 'true');
    if (emailPreviewFrame) emailPreviewFrame.removeAttribute('srcdoc');
  }

  if (emailPreviewBackdrop) {
    const closePreviewX = document.getElementById('close-email-preview-btn');
    const closePreviewDone = document.getElementById('email-preview-done-btn');
    if (closePreviewX) closePreviewX.addEventListener('click', closeEmailPreview);
    if (closePreviewDone) closePreviewDone.addEventListener('click', closeEmailPreview);
    emailPreviewBackdrop.addEventListener('click', (e) => {
      if (e.target === emailPreviewBackdrop) closeEmailPreview();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && emailPreviewBackdrop.classList.contains('open')) {
        closeEmailPreview();
      }
    });
  }

  /* Gmail & Receipt Scan View */
  function isAlreadyTracked(name) {
    const norm = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    return state.subscriptions.some((s) => s.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === norm);
  }

  function renderScan() {
    const isNativeIOS = Boolean(window.SubRadarNative && window.SubRadarNative.platform === 'ios');
    const currentOrigin =
      window.location.origin && window.location.origin !== 'null'
        ? window.location.origin
        : 'http://localhost:8765';
    const selectedCount = Array.isArray(ui.scanResults) ? ui.scanResults.filter((r) => r.selected).length : 0;

    return `
      <section class="card" style="display:flex; flex-direction:column; gap:14px;">
        <div>
          <p class="summary-label" style="margin-bottom:4px;">Private Inbox Scanner</p>
          <h2 style="margin:0 0 6px; font-size:19px; letter-spacing:-0.02em;">Find subscriptions in Gmail</h2>
          <p style="margin:0; font-size:13.5px; color:var(--text-secondary);">
            Signs in read-only ${isNativeIOS ? 'via Apple secure Safari sheet' : 'from your browser'} and scans receipts directly on your device—no external server ever sees your emails.
          </p>
        </div>

        <div class="source-badges-row" aria-label="Supported receipt sources">
          <span class="source-pill apple">Apple App Store &amp; iCloud+</span>
          <span class="source-pill google_play">Google Play Store</span>
          <span class="source-pill email">Stripe · PayPal · Direct</span>
        </div>

        <div class="field">
          <label for="scan-client-id">Google Cloud OAuth Client ID (${isNativeIOS ? 'iOS type' : 'Web type'})</label>
          <input id="scan-client-id" type="text" placeholder="1234567890-xxxx.apps.googleusercontent.com" value="${escapeHtml(state.googleClientId)}" autocomplete="off" />
        </div>

        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
          <label for="scan-months" style="font-size:13px; font-weight:600; color:var(--text-secondary);">Scan history</label>
          <select id="scan-months" class="sort-select" aria-label="Scan history depth">
            <option value="6" ${ui.scanMonths === 6 ? 'selected' : ''}>Last 6 months</option>
            <option value="12" ${ui.scanMonths === 12 ? 'selected' : ''}>Last 12 months (catches yearly)</option>
            <option value="24" ${ui.scanMonths === 24 ? 'selected' : ''}>Last 24 months</option>
          </select>
        </div>

        <button id="gmail-live-scan-btn" class="google-btn" type="button" ${ui.scanBusy ? 'disabled' : ''}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="2" y="4" width="20" height="16" rx="2"></rect>
            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>
          </svg>
          <span>${ui.scanBusy ? 'Scanning Gmail…' : ui.gmailToken ? 'Rescan Connected Gmail' : 'Sign in with Google & Scan Inbox'}</span>
        </button>

        <div class="sheet-footer-row">
          <button id="gmail-demo-scan-btn" class="btn-block btn-secondary" type="button" ${ui.scanBusy ? 'disabled' : ''}>
            Try Demo Scan
          </button>
          ${
            ui.gmailToken
              ? '<button id="gmail-signout-btn" class="btn-block btn-danger" type="button">Disconnect</button>'
              : '<button id="focus-paste-btn" class="btn-block btn-secondary" type="button">Paste Email</button>'
          }
        </div>

        ${
          ui.scanBusy
            ? `
          <div class="scan-progress-box" role="status">
            <div class="scan-progress-text">
              <span>${escapeHtml(ui.scanProgress.text || 'Connecting to Gmail…')}</span>
              <span class="tabular">${ui.scanProgress.pct}%</span>
            </div>
            <div class="budget-track">
              <div class="budget-fill" style="width:${ui.scanProgress.pct}%"></div>
            </div>
          </div>
        `
            : ''
        }

        ${
          ui.scanError
            ? `<div style="padding:11px 13px; border-radius:12px; background:var(--danger-soft); color:var(--danger); font-size:13px; font-weight:550;">${escapeHtml(ui.scanError)}</div>`
            : ''
        }

        <details class="setup-details" ${!state.googleClientId ? 'open' : ''}>
          <summary>
            <span>How to get your free Google Client ID (3 min)</span>
            <span style="color:var(--text-muted); font-size:12px;">Tap to toggle</span>
          </summary>
          <ol class="setup-steps">
            <li>Open <b>console.cloud.google.com</b> → create a free project (e.g. <i>SubRadar Personal</i>).</li>
            <li>Go to <b>APIs &amp; Services → Library</b> and enable the <b>Gmail API</b>.</li>
            <li>Go to <b>OAuth consent screen</b> → choose <b>External</b>, add your own Gmail under <b>Test users</b>, and add scope <code>gmail.readonly</code>.</li>
            ${
              isNativeIOS
                ? `<li>Go to <b>Credentials → Create Credentials → OAuth client ID → iOS</b>.</li>
                   <li>Enter Bundle ID: <span class="origin-code">com.subradar.app</span></li>`
                : `<li>Go to <b>Credentials → Create Credentials → OAuth client ID → Web application</b>.</li>
                   <li>Add this origin under <b>Authorized JavaScript origins</b>: <span class="origin-code">${escapeHtml(currentOrigin)}</span></li>`
            }
            <li>Copy the generated Client ID and paste it above.</li>
          </ol>
        </details>
      </section>

      ${
        Array.isArray(ui.scanResults)
          ? `
        <section style="display:flex; flex-direction:column; gap:10px;">
          <div class="section-header">
            <h2 class="section-title">
              Found ${ui.scanResults.length} subscription${ui.scanResults.length === 1 ? '' : 's'}
            </h2>
            <span class="section-meta">
              ${ui.scanMeta.mode === 'demo' ? 'Demo inbox' : `${ui.scanMeta.scannedCount} emails scanned`}
            </span>
          </div>

          ${
            ui.scanResults.length === 0
              ? `<div class="card empty-state"><h3>No subscriptions detected</h3><p>Try widening the scan range to 24 months or paste a receipt email below.</p></div>`
              : `
            <div class="sub-list">
              ${ui.scanResults
                .map((item, idx) => {
                  const tracked = isAlreadyTracked(item.name);
                  const currentCat = normalizeCategoryKey(item.category);
                  return `
                    <div class="scan-result-row ${item.canceled ? 'canceled' : ''}">
                      <input id="scan-item-${idx}" class="scan-check" type="checkbox" data-scan-toggle="${idx}" ${item.selected ? 'checked' : ''} aria-label="Select ${escapeHtml(item.name)}" />
                      <div class="sub-info">
                        <label class="sub-name-line" style="flex-wrap:wrap; cursor:pointer;" for="scan-item-${idx}">
                          <span class="sub-name">${escapeHtml(item.name)}</span>
                          <span class="source-pill ${item.source}">${escapeHtml(item.sourceLabel)}</span>
                          ${item.isTrial ? '<span class="trial-tag">Free Trial</span>' : ''}
                          ${item.canceled ? '<span class="source-pill canceled">Canceled</span>' : ''}
                          ${tracked ? '<span class="paused-tag">Tracked</span>' : ''}
                        </label>
                        <div class="sub-meta">
                          ${item.emailCount} email${item.emailCount === 1 ? '' : 's'} · Next ${formatShortDate(parseISODate(item.nextDate))}
                        </div>
                        <div class="scan-row-actions">
                          <select class="scan-cat-select" data-scan-cat="${idx}" aria-label="Category for ${escapeHtml(item.name)}">
                            ${Object.entries(CATEGORIES)
                              .map(
                                ([k, info]) =>
                                  `<option value="${k}" ${currentCat === k ? 'selected' : ''}>${info.label}</option>`
                              )
                              .join('')}
                          </select>
                          ${
                            item.emailPreview
                              ? `<button class="scan-preview-btn" type="button" data-scan-preview="${idx}" aria-label="Preview email for ${escapeHtml(item.name)}">View Email</button>`
                              : ''
                          }
                        </div>
                      </div>
                      <div class="sub-right">
                        <div class="sub-price tabular">${formatSubPrice(item)}</div>
                        <div class="sub-cycle">${item.cycle}</div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>

            <div class="sheet-footer-row">
              <button id="scan-select-all-btn" class="btn-block btn-secondary" type="button">Toggle All</button>
              <button id="scan-import-btn" class="btn-block btn-primary" type="button" ${selectedCount === 0 ? 'disabled' : ''}>
                Import ${selectedCount} Selected
              </button>
            </div>
          `
          }
        </section>
      `
          : ''
      }

      <section class="card" style="display:flex; flex-direction:column; gap:10px;">
        <div class="section-header" style="padding:0;">
          <h2 class="section-title">Quick Paste Receipt Email</h2>
          <span class="section-meta">Works offline</span>
        </div>
        <p style="margin:0; font-size:13px; color:var(--text-secondary);">
          Paste any Apple App Store, Google Play, Pixiv, Stripe, or subscription email text to parse it instantly without signing in.
        </p>
        <textarea id="paste-email-input" class="paste-area" placeholder="Paste receipt text (e.g. 'Your receipt from Apple... iCloud+ 200GB HK$23.00/month Renews Jan 12, 2027')">${escapeHtml(ui.pasteText)}</textarea>
        <button id="parse-paste-btn" class="btn-block btn-secondary" type="button">Parse Pasted Receipt</button>
      </section>
    `;
  }

  async function startLiveGmailScan() {
    if (!window.SubRadarGmail) {
      ui.scanError = 'Gmail scanner module did not load.';
      render();
      return;
    }
    const clientId = (state.googleClientId || '').trim();
    if (!clientId) {
      ui.scanError = 'Paste your Google Cloud OAuth Client ID first (see the 3-minute setup guide below), or tap Try Demo Scan.';
      render();
      return;
    }

    ui.scanError = '';
    ui.scanBusy = true;
    ui.scanProgress = { pct: 8, text: 'Opening Google Sign-In…' };
    render();

    try {
      let token = ui.gmailToken;
      if (!token) {
        token = await window.SubRadarGmail.requestGmailAccessToken(clientId);
        ui.gmailToken = token;
      }

      const { scannedCount, subscriptions } = await window.SubRadarGmail.scanGmailInbox({
        accessToken: token,
        monthsBack: ui.scanMonths,
        onProgress: (prog) => {
          ui.scanProgress = prog;
          render();
        }
      });

      ui.scanResults = subscriptions.map((item) => ({
        ...item,
        category: normalizeCategoryKey(item.category),
        selected: item.selected && !isAlreadyTracked(item.name)
      }));
      ui.scanMeta = { scannedCount, mode: 'live' };
      ui.scanBusy = false;
      render();
      showToast(`Found ${subscriptions.length} subscriptions`);
    } catch (err) {
      const msg = (err && err.message) || 'Gmail scan failed';
      if (/401|invalid_token|expired/i.test(msg)) ui.gmailToken = '';
      ui.scanError = msg;
      ui.scanBusy = false;
      render();
    }
  }

  async function runDemoGmailScan() {
    if (!window.SubRadarGmail) return;
    ui.scanError = '';
    ui.scanBusy = true;
    const steps = [
      { pct: 22, text: 'Searching Apple App Store & iCloud+ receipts…' },
      { pct: 52, text: 'Searching Google Play Store order receipts…' },
      { pct: 80, text: 'Parsing Pixiv, Stripe, Spotify & Netflix emails…' }
    ];
    for (const step of steps) {
      ui.scanProgress = step;
      render();
      await new Promise((r) => setTimeout(r, 260));
    }

    const demoEmails = window.SubRadarGmail.buildDemoEmails();
    const raw = demoEmails.flatMap((e) => window.SubRadarGmail.parseEmail(e));
    const aggregated = window.SubRadarGmail.aggregateParsedSubscriptions(raw);

    ui.scanResults = aggregated.map((item) => ({
      ...item,
      category: normalizeCategoryKey(item.category),
      selected: item.selected && !isAlreadyTracked(item.name)
    }));
    ui.scanMeta = { scannedCount: demoEmails.length, mode: 'demo' };
    ui.scanBusy = false;
    render();
    showToast(`Demo scan found ${aggregated.length} subscriptions`);
  }

  function parsePastedEmailText() {
    if (!window.SubRadarGmail) return;
    const rawText = (ui.pasteText || '').trim();
    if (!rawText) {
      showToast('Paste an email receipt first');
      return;
    }

    const fromMatch = rawText.match(/^From:\s*(.+)$/im);
    const subjMatch = rawText.match(/^Subject:\s*(.+)$/im);
    const email = {
      from: fromMatch ? fromMatch[1].trim() : '',
      subject: subjMatch ? subjMatch[1].trim() : rawText.split(/\r?\n/)[0].slice(0, 80),
      date: new Date().toISOString(),
      body: rawText
    };

    const parsed = window.SubRadarGmail.parseEmail(email);
    const agg = window.SubRadarGmail.aggregateParsedSubscriptions(parsed);
    if (agg.length === 0) {
      showToast('No subscription price or renewal found in pasted text');
      return;
    }

    ui.scanResults = agg.map((item) => ({ ...item, category: normalizeCategoryKey(item.category) }));
    ui.scanMeta = { scannedCount: 1, mode: 'paste' };
    ui.scanError = '';
    render();
    showToast(`Parsed ${agg.length} subscription${agg.length === 1 ? '' : 's'}`);
  }

  function importSelectedScanResults() {
    if (!Array.isArray(ui.scanResults)) return;
    const chosen = ui.scanResults.filter((r) => r.selected);
    if (chosen.length === 0) return;

    if (state.isSample) {
      state.subscriptions = [];
      state.isSample = false;
    }

    let added = 0;
    let updated = 0;

    for (const item of chosen) {
      const norm = item.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
      const existingIdx = state.subscriptions.findIndex(
        (s) => s.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === norm
      );
      const catKey = normalizeCategoryKey(item.category);

      const record = {
        id: 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name: item.name,
        price: item.price,
        currency: item.currency || state.currency,
        cycle: item.cycle || 'monthly',
        nextDate: item.nextDate || toISODate(addDays(todayDate(), 30)),
        category: catKey,
        usage: 'weekly',
        usesThisMonth: 4,
        isTrial: Boolean(item.isTrial),
        paused: Boolean(item.canceled),
        source: item.source || 'email',
        cancelUrl: item.cancelUrl || '',
        serviceUrl: item.serviceUrl || '',
        emailMessageId: item.emailMessageId || '',
        color: item.color || (CATEGORIES[catKey] || CATEGORIES.others).hex,
        notes: `Imported from ${item.sourceLabel}`
      };

      if (existingIdx !== -1) {
        state.subscriptions[existingIdx] = {
          ...state.subscriptions[existingIdx],
          price: record.price,
          currency: record.currency,
          cycle: record.cycle,
          nextDate: record.nextDate,
          category: record.category,
          isTrial: record.isTrial,
          paused: record.paused,
          source: record.source,
          cancelUrl: record.cancelUrl || state.subscriptions[existingIdx].cancelUrl || '',
          serviceUrl: record.serviceUrl || state.subscriptions[existingIdx].serviceUrl || '',
          emailMessageId: record.emailMessageId || state.subscriptions[existingIdx].emailMessageId || ''
        };
        updated++;
      } else {
        state.subscriptions.push(record);
        added++;
      }
    }

    saveState();
    ui.scanResults = null;
    ui.tab = 'radar';
    render();
    showToast(`Imported ${added} new${updated ? `, updated ${updated}` : ''}`);
  }

  /* Main Render & Event Binding */
  function render() {
    const main = document.getElementById('app-main');
    if (ui.tab === 'radar') main.innerHTML = renderRadar();
    else if (ui.tab === 'scan') main.innerHTML = renderScan();
    else if (ui.tab === 'calendar') main.innerHTML = renderCalendar();
    else if (ui.tab === 'audit') main.innerHTML = renderAudit();
    else if (ui.tab === 'settings') main.innerHTML = renderSettings();

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const isActive = btn.dataset.tab === ui.tab;
      btn.classList.toggle('active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    bindDynamicEvents();
  }

  function bindDynamicEvents() {
    const main = document.getElementById('app-main');

    const dismissInstall = main.querySelector('#dismiss-install-btn');
    if (dismissInstall) {
      dismissInstall.addEventListener('click', () => {
        state.installDismissed = true;
        saveState();
        render();
      });
    }

    const clearSample = main.querySelector('#clear-sample-btn');
    if (clearSample) {
      clearSample.addEventListener('click', () => {
        state.subscriptions = [];
        state.isSample = false;
        saveState();
        render();
        showToast('Ready for your subscriptions');
      });
    }

    const emptyScan = main.querySelector('#empty-scan-btn');
    if (emptyScan) {
      emptyScan.addEventListener('click', () => {
        ui.tab = 'scan';
        render();
      });
    }

    const emptyAdd = main.querySelector('#empty-add-btn');
    if (emptyAdd) {
      emptyAdd.addEventListener('click', () => openSheet(null));
    }

    // Gmail Scan tab events
    const clientIdInput = main.querySelector('#scan-client-id');
    if (clientIdInput) {
      clientIdInput.addEventListener('input', (e) => {
        state.googleClientId = e.target.value.trim();
        saveState();
      });
    }

    const scanMonthsSel = main.querySelector('#scan-months');
    if (scanMonthsSel) {
      scanMonthsSel.addEventListener('change', (e) => {
        ui.scanMonths = Number(e.target.value) || 12;
      });
    }

    const liveScanBtn = main.querySelector('#gmail-live-scan-btn');
    if (liveScanBtn) liveScanBtn.addEventListener('click', startLiveGmailScan);

    const demoScanBtn = main.querySelector('#gmail-demo-scan-btn');
    if (demoScanBtn) demoScanBtn.addEventListener('click', runDemoGmailScan);

    const signoutBtn = main.querySelector('#gmail-signout-btn');
    if (signoutBtn) {
      signoutBtn.addEventListener('click', () => {
        if (ui.gmailToken && typeof google !== 'undefined' && google.accounts && google.accounts.oauth2) {
          google.accounts.oauth2.revoke(ui.gmailToken, () => {});
        }
        ui.gmailToken = '';
        ui.scanResults = null;
        render();
        showToast('Disconnected Gmail');
      });
    }

    const focusPasteBtn = main.querySelector('#focus-paste-btn');
    if (focusPasteBtn) {
      focusPasteBtn.addEventListener('click', () => {
        const ta = document.getElementById('paste-email-input');
        if (ta) {
          ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
          ta.focus();
        }
      });
    }

    main.querySelectorAll('[data-scan-toggle]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const idx = Number(cb.dataset.scanToggle);
        if (ui.scanResults && ui.scanResults[idx]) {
          ui.scanResults[idx].selected = cb.checked;
          render();
        }
      });
    });

    main.querySelectorAll('[data-scan-cat]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const idx = Number(sel.dataset.scanCat);
        if (ui.scanResults && ui.scanResults[idx]) {
          ui.scanResults[idx].category = normalizeCategoryKey(sel.value);
        }
      });
    });

    main.querySelectorAll('[data-scan-preview]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(btn.dataset.scanPreview);
        if (ui.scanResults && ui.scanResults[idx]) {
          openEmailPreview(ui.scanResults[idx]);
        }
      });
    });

    main.querySelectorAll('[data-open-url]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openExternalUrl(btn.dataset.openUrl);
      });
    });

    const toggleAllBtn = main.querySelector('#scan-select-all-btn');
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener('click', () => {
        if (!Array.isArray(ui.scanResults)) return;
        const allSelected = ui.scanResults.every((r) => r.selected);
        ui.scanResults.forEach((r) => {
          r.selected = !allSelected;
        });
        render();
      });
    }

    const importScanBtn = main.querySelector('#scan-import-btn');
    if (importScanBtn) importScanBtn.addEventListener('click', importSelectedScanResults);

    const pasteArea = main.querySelector('#paste-email-input');
    if (pasteArea) {
      pasteArea.addEventListener('input', (e) => {
        ui.pasteText = e.target.value;
      });
    }

    const parsePasteBtn = main.querySelector('#parse-paste-btn');
    if (parsePasteBtn) parsePasteBtn.addEventListener('click', parsePastedEmailText);

    main.querySelectorAll('[data-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.period = btn.dataset.period;
        render();
      });
    });

    const searchInput = main.querySelector('#search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        ui.search = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const nextInput = document.getElementById('search-input');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }

    const sortSelect = main.querySelector('#sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        ui.sort = e.target.value;
        render();
      });
    }

    main.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.category = btn.dataset.cat;
        render();
      });
    });

    main.querySelectorAll('[data-edit-id]').forEach((el) => {
      el.addEventListener('click', () => openSheet(el.dataset.editId));
    });

    // Calendar events
    const calPrev = main.querySelector('#cal-prev');
    const calNext = main.querySelector('#cal-next');
    if (calPrev && calNext) {
      calPrev.addEventListener('click', () => {
        ui.calMonth--;
        if (ui.calMonth < 0) {
          ui.calMonth = 11;
          ui.calYear--;
        }
        ui.selectedDay = 1;
        render();
      });
      calNext.addEventListener('click', () => {
        ui.calMonth++;
        if (ui.calMonth > 11) {
          ui.calMonth = 0;
          ui.calYear++;
        }
        ui.selectedDay = 1;
        render();
      });
    }

    main.querySelectorAll('[data-cal-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.selectedDay = Number(btn.dataset.calDay);
        render();
      });
    });

    // Audit events
    main.querySelectorAll('[data-log-use]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sub = state.subscriptions.find((s) => s.id === btn.dataset.logUse);
        if (!sub) return;
        sub.usesThisMonth = (Number(sub.usesThisMonth) || 0) + 1;
        if (sub.usesThisMonth >= 12) sub.usage = 'daily';
        else if (sub.usesThisMonth >= 4 && sub.usage === 'unused') sub.usage = 'weekly';
        saveState();
        render();
        showToast(`Logged use for ${sub.name}`);
      });
    });

    main.querySelectorAll('[data-toggle-pause]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sub = state.subscriptions.find((s) => s.id === btn.dataset.togglePause);
        if (!sub) return;
        sub.paused = !sub.paused;
        saveState();
        render();
        showToast(sub.paused ? `Paused ${sub.name}` : `Resumed ${sub.name}`);
      });
    });

    // Settings events
    const budgetInput = main.querySelector('#setting-budget');
    if (budgetInput) {
      budgetInput.addEventListener('change', (e) => {
        state.monthlyBudget = Math.max(0, Number(e.target.value) || 0);
        saveState();
        showToast('Monthly budget updated');
      });
    }

    const currencySelect = main.querySelector('#setting-currency');
    if (currencySelect) {
      currencySelect.addEventListener('change', (e) => {
        const prevCurrency = state.currency;
        state.currency = e.target.value;
        state.monthlyBudget = Math.round(convertAmount(state.monthlyBudget, prevCurrency, state.currency));
        saveState();
        render();
        showToast(`Prices converted to ${state.currency}`);
        refreshFxRates(false).then((updated) => updated && render());
      });
    }

    const themeSelect = main.querySelector('#setting-theme');
    if (themeSelect) {
      themeSelect.addEventListener('change', (e) => {
        state.theme = e.target.value;
        saveState();
        applyTheme();
      });
    }

    const icsBtn = main.querySelector('#export-ics-btn');
    if (icsBtn) icsBtn.addEventListener('click', exportICS);

    const exportJsonBtn = main.querySelector('#export-json-btn');
    if (exportJsonBtn) exportJsonBtn.addEventListener('click', exportJSON);

    const importJsonBtn = main.querySelector('#import-json-btn');
    if (importJsonBtn) {
      importJsonBtn.addEventListener('click', () => {
        document.getElementById('import-file-input').click();
      });
    }

    const resetBtn = main.querySelector('#reset-all-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (!window.confirm('Clear all subscriptions from this device?')) return;
        state.subscriptions = [];
        state.isSample = false;
        saveState();
        ui.tab = 'radar';
        render();
        showToast('All subscriptions cleared');
      });
    }
  }

  /* Static Event Listeners */
  document.getElementById('open-add-btn').addEventListener('click', () => openSheet(null));
  document.getElementById('close-sheet-btn').addEventListener('click', closeSheet);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeSheet();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('open')) closeSheet();
  });

  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const isDark =
      state.theme === 'dark' ||
      (state.theme === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    state.theme = isDark ? 'light' : 'dark';
    saveState();
    applyTheme();
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.tab = btn.dataset.tab;
      render();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });

  trialSwitch.addEventListener('click', () => {
    const next = trialSwitch.getAttribute('aria-checked') !== 'true';
    trialSwitch.setAttribute('aria-checked', String(next));
  });

  document.getElementById('preset-strip').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-preset]');
    if (!chip) return;
    const p = PRESETS[Number(chip.dataset.preset)];
    if (!p) return;
    document.getElementById('field-name').value = p.name;
    document.getElementById('field-price').value = p.price;
    document.getElementById('field-cycle').value = p.cycle;
    document.getElementById('field-category').value = p.category;
    form.dataset.presetColor = p.color;
  });

  ['qa-cancel-btn', 'qa-service-btn', 'qa-email-btn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        openExternalUrl(btn.dataset.url || '');
      });
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('field-name').value.trim();
    const price = parseFloat(document.getElementById('field-price').value);
    const currencyField = document.getElementById('field-currency');
    const currency = currencyField && CURRENCIES[currencyField.value] ? currencyField.value : state.currency;
    const cycle = document.getElementById('field-cycle').value;
    const nextDate = document.getElementById('field-date').value;
    const category = normalizeCategoryKey(document.getElementById('field-category').value);
    const usage = document.getElementById('field-usage').value;
    const cancelUrl = document.getElementById('field-cancel-url').value.trim();
    const serviceUrl = document.getElementById('field-service-url').value.trim();
    const notes = document.getElementById('field-notes').value.trim();
    const isTrial = trialSwitch.getAttribute('aria-checked') === 'true';

    if (!name) {
      showToast('Please enter a service name');
      document.getElementById('field-name').focus();
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      showToast('Please enter a valid price');
      document.getElementById('field-price').focus();
      return;
    }
    if (!nextDate) {
      showToast('Please pick the next renewal date');
      return;
    }

    const catColor = (CATEGORIES[category] || CATEGORIES.others).hex;

    if (ui.editingId) {
      const idx = state.subscriptions.findIndex((s) => s.id === ui.editingId);
      if (idx !== -1) {
        state.subscriptions[idx] = {
          ...state.subscriptions[idx],
          name,
          price,
          currency,
          cycle,
          nextDate,
          category,
          usage,
          cancelUrl,
          serviceUrl,
          notes,
          isTrial
        };
      }
      showToast(`Updated ${name}`);
    } else {
      state.isSample = false;
      state.subscriptions.push({
        id: 'sub-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        name,
        price,
        currency,
        cycle,
        nextDate,
        category,
        usage,
        usesThisMonth: usage === 'daily' ? 15 : usage === 'weekly' ? 4 : 0,
        isTrial,
        paused: false,
        cancelUrl,
        serviceUrl,
        color: form.dataset.presetColor || catColor,
        notes
      });
      delete form.dataset.presetColor;
      showToast(`Added ${name}`);
    }

    saveState();
    closeSheet();
    render();
  });

  pauseBtn.addEventListener('click', () => {
    const sub = state.subscriptions.find((s) => s.id === ui.editingId);
    if (!sub) return;
    sub.paused = !sub.paused;
    saveState();
    closeSheet();
    render();
    showToast(sub.paused ? `Paused ${sub.name}` : `Resumed ${sub.name}`);
  });

  document.getElementById('delete-sub-btn').addEventListener('click', () => {
    const sub = state.subscriptions.find((s) => s.id === ui.editingId);
    if (!sub) return;
    if (!window.confirm(`Delete "${sub.name}"?`)) return;
    state.subscriptions = state.subscriptions.filter((s) => s.id !== ui.editingId);
    saveState();
    closeSheet();
    render();
    showToast(`Deleted ${sub.name}`);
  });

  document.getElementById('import-file-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.subscriptions)) throw new Error('Invalid format');
        state.subscriptions = parsed.subscriptions;
        if (parsed.currency && CURRENCIES[parsed.currency]) state.currency = parsed.currency;
        if (typeof parsed.monthlyBudget === 'number') state.monthlyBudget = parsed.monthlyBudget;
        state.subscriptions.forEach((sub) => {
          if (!CURRENCIES[sub.currency]) sub.currency = state.currency;
        });
        state.isSample = false;
        saveState();
        ui.tab = 'radar';
        render();
        showToast(`Imported ${state.subscriptions.length} subscriptions`);
      } catch {
        showToast('Could not read backup JSON');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  /* Register Service Worker for offline iOS PWA support */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Service worker registration requires HTTPS or localhost
      });
    });
  }

  renderPresets();
  applyTheme();
  render();
  refreshFxRates(false).then((updated) => updated && render());
})();
