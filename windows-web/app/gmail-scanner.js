(function (globalScope) {
  'use strict';

  const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

  const CURRENCY_SYMBOL_MAP = {
    'HK$': 'HKD',
    'MOP$': 'MOP',
    'MOP': 'MOP',
    'US$': 'USD',
    'CA$': 'CAD',
    'C$': 'CAD',
    'A$': 'AUD',
    'AU$': 'AUD',
    'NT$': 'TWD',
    'S$': 'SGD',
    'CN¥': 'CNY',
    'RMB': 'CNY',
    'RM': 'MYR',
    '€': 'EUR',
    '£': 'GBP',
    '¥': 'JPY',
    '￥': 'JPY',
    '₹': 'INR',
    '₩': 'KRW',
    '฿': 'THB',
    '₱': 'PHP',
    '澳門元': 'MOP',
    '澳门元': 'MOP',
    '澳門幣': 'MOP',
    '澳门币': 'MOP',
    '葡幣': 'MOP',
    '港幣': 'HKD',
    '港币': 'HKD',
    '港元': 'HKD',
    '人民幣': 'CNY',
    '人民币': 'CNY',
    '新台幣': 'TWD'
  };

  const CURRENCY_CODES = ['HKD', 'MOP', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'INR', 'CNY', 'TWD', 'SGD', 'KRW', 'MYR', 'THB', 'PHP'];
  // Longest tokens first so "MOP$" wins over "$", "HK$" over "$", etc.
  const SYMBOL_TOKENS = Object.keys(CURRENCY_SYMBOL_MAP)
    .concat(['$'])
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[$.*+?^(){}|[\]\\]/g, '\\$&'));
  const NUM_PATTERN = '(\\d{1,3}(?:[,\u00a0 ]\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';

  const KNOWN_SERVICES = [
    { match: /icloud/i, name: 'iCloud+', category: 'cloud', color: '#277bb5', serviceUrl: 'https://www.icloud.com/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /apple\s*one/i, name: 'Apple One', category: 'utilities', color: '#3b4a54', serviceUrl: 'https://www.apple.com/apple-one/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /apple\s*music/i, name: 'Apple Music', category: 'streaming', color: '#c43a4d', serviceUrl: 'https://music.apple.com/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /apple\s*tv\+?/i, name: 'Apple TV+', category: 'streaming', color: '#2b333a', serviceUrl: 'https://tv.apple.com/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /apple\s*arcade/i, name: 'Apple Arcade', category: 'streaming', color: '#c9523b', serviceUrl: 'https://www.apple.com/apple-arcade/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /apple\s*fitness\+?/i, name: 'Apple Fitness+', category: 'fitness', color: '#1e8761', serviceUrl: 'https://www.apple.com/apple-fitness-plus/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /apple\s*news\+?/i, name: 'Apple News+', category: 'news', color: '#b53a4a', serviceUrl: 'https://www.apple.com/apple-news/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /applecare/i, name: 'AppleCare+', category: 'utilities', color: '#4c5b66', serviceUrl: 'https://mysupport.apple.com/', manageUrl: 'https://apps.apple.com/account/subscriptions' },
    { match: /google\s*one/i, name: 'Google One', category: 'cloud', color: '#2a78a8', serviceUrl: 'https://one.google.com/', manageUrl: 'https://one.google.com/settings' },
    { match: /youtube\s*premium/i, name: 'YouTube Premium', category: 'streaming', color: '#b83227', serviceUrl: 'https://www.youtube.com/', manageUrl: 'https://www.youtube.com/paid_memberships' },
    { match: /youtube\s*tv/i, name: 'YouTube TV', category: 'streaming', color: '#b83227', serviceUrl: 'https://tv.youtube.com/', manageUrl: 'https://tv.youtube.com/settings/subscriptions' },
    { match: /fanbox/i, name: 'Pixiv FANBOX', category: 'creators', color: '#1a85c8', serviceUrl: 'https://www.fanbox.cc/', manageUrl: 'https://www.fanbox.cc/manage/relationships' },
    { match: /pixiv/i, name: 'Pixiv Premium', category: 'creators', color: '#0096fa', serviceUrl: 'https://www.pixiv.net/', manageUrl: 'https://www.pixiv.net/premium/cancel' },
    { match: /fantia/i, name: 'Fantia', category: 'creators', color: '#2b8a6e', serviceUrl: 'https://fantia.jp/', manageUrl: 'https://fantia.jp/mypage/users/plans' },
    { match: /onlyfans/i, name: 'OnlyFans', category: 'nsfw', color: '#a8325a', serviceUrl: 'https://onlyfans.com/', manageUrl: 'https://onlyfans.com/my/collections/user-lists/subscriptions/active' },
    { match: /fansly/i, name: 'Fansly', category: 'nsfw', color: '#a8325a', serviceUrl: 'https://fansly.com/', manageUrl: 'https://fansly.com/subscriptions' },
    { match: /pornhub/i, name: 'Pornhub Premium', category: 'nsfw', color: '#a8325a', serviceUrl: 'https://www.pornhubpremium.com/', manageUrl: 'https://www.pornhubpremium.com/user/manage' },
    { match: /manyvids|brazzers|stripchat|chaturbate|dlsite\s*r18|r18\.com/i, name: 'Adult Membership', category: 'nsfw', color: '#a8325a', serviceUrl: '', manageUrl: '' },
    { match: /spotify/i, name: 'Spotify', category: 'streaming', color: '#1b8a4b', serviceUrl: 'https://open.spotify.com/', manageUrl: 'https://www.spotify.com/account/subscription/' },
    { match: /netflix/i, name: 'Netflix', category: 'streaming', color: '#c42b2b', serviceUrl: 'https://www.netflix.com/', manageUrl: 'https://www.netflix.com/cancelplan' },
    { match: /disney\+?/i, name: 'Disney+', category: 'streaming', color: '#1d4d8f', serviceUrl: 'https://www.disneyplus.com/', manageUrl: 'https://www.disneyplus.com/account/subscription' },
    { match: /hulu/i, name: 'Hulu', category: 'streaming', color: '#18885a', serviceUrl: 'https://www.hulu.com/', manageUrl: 'https://secure.hulu.com/account' },
    { match: /\bmax\b|hbo\s*max/i, name: 'Max', category: 'streaming', color: '#24478f', serviceUrl: 'https://www.max.com/', manageUrl: 'https://www.max.com/subscription' },
    { match: /crunchyroll/i, name: 'Crunchyroll', category: 'streaming', color: '#d46a1e', serviceUrl: 'https://www.crunchyroll.com/', manageUrl: 'https://www.crunchyroll.com/account/membership' },
    { match: /bilibili/i, name: 'Bilibili', category: 'streaming', color: '#1a8ec8', serviceUrl: 'https://www.bilibili.com/', manageUrl: 'https://account.bilibili.com/account/big' },
    { match: /chatgpt|openai/i, name: 'ChatGPT Plus', category: 'cloud', color: '#166b62', serviceUrl: 'https://chatgpt.com/', manageUrl: 'https://chatgpt.com/#settings/Subscription' },
    { match: /claude|anthropic/i, name: 'Claude Pro', category: 'cloud', color: '#9b5c34', serviceUrl: 'https://claude.ai/', manageUrl: 'https://claude.ai/settings/billing' },
    { match: /github/i, name: 'GitHub', category: 'productivity', color: '#2c353d', serviceUrl: 'https://github.com/', manageUrl: 'https://github.com/settings/billing/plans' },
    { match: /notion/i, name: 'Notion', category: 'productivity', color: '#2f3a40', serviceUrl: 'https://www.notion.so/', manageUrl: 'https://www.notion.so/my-account' },
    { match: /figma/i, name: 'Figma', category: 'productivity', color: '#0f5b6b', serviceUrl: 'https://www.figma.com/', manageUrl: 'https://www.figma.com/files/settings' },
    { match: /dropbox/i, name: 'Dropbox', category: 'cloud', color: '#1d62b5', serviceUrl: 'https://www.dropbox.com/', manageUrl: 'https://www.dropbox.com/account/plan' },
    { match: /adobe|creative\s*cloud/i, name: 'Adobe Creative Cloud', category: 'productivity', color: '#b82e2e', serviceUrl: 'https://www.adobe.com/', manageUrl: 'https://account.adobe.com/plans' },
    { match: /microsoft\s*365|office\s*365/i, name: 'Microsoft 365', category: 'productivity', color: '#1f64a8', serviceUrl: 'https://www.microsoft365.com/', manageUrl: 'https://account.microsoft.com/services' },
    { match: /amazon\s*prime|prime\s*membership/i, name: 'Amazon Prime', category: 'others', color: '#1f5a7a', serviceUrl: 'https://www.amazon.com/prime', manageUrl: 'https://www.amazon.com/mc/pipelines/cancellation' },
    { match: /audible/i, name: 'Audible', category: 'news', color: '#b56e18', serviceUrl: 'https://www.audible.com/', manageUrl: 'https://www.audible.com/account/overview' },
    { match: /duolingo/i, name: 'Duolingo Super', category: 'productivity', color: '#288a3e', serviceUrl: 'https://www.duolingo.com/', manageUrl: 'https://www.duolingo.com/settings/plus' },
    { match: /headspace/i, name: 'Headspace', category: 'fitness', color: '#c76a22', serviceUrl: 'https://www.headspace.com/', manageUrl: 'https://www.headspace.com/subscription/manage' },
    { match: /calm\b/i, name: 'Calm', category: 'fitness', color: '#2a78a8', serviceUrl: 'https://www.calm.com/', manageUrl: 'https://www.calm.com/profile/manage-subscription' },
    { match: /strava/i, name: 'Strava', category: 'fitness', color: '#c94c24', serviceUrl: 'https://www.strava.com/', manageUrl: 'https://www.strava.com/account' },
    { match: /peloton/i, name: 'Peloton', category: 'fitness', color: '#b82d38', serviceUrl: 'https://members.onepeloton.com/', manageUrl: 'https://members.onepeloton.com/preferences/subscriptions' },
    { match: /1password/i, name: '1Password', category: 'others', color: '#1e66a8', serviceUrl: 'https://1password.com/', manageUrl: 'https://my.1password.com/billing' },
    { match: /nordvpn/i, name: 'NordVPN', category: 'others', color: '#28589c', serviceUrl: 'https://my.nordaccount.com/', manageUrl: 'https://my.nordaccount.com/billing/subscriptions/' },
    { match: /proton/i, name: 'Proton', category: 'cloud', color: '#395a8f', serviceUrl: 'https://account.proton.me/', manageUrl: 'https://account.proton.me/u/0/mail/dashboard' },
    { match: /readwise/i, name: 'Readwise', category: 'news', color: '#9b6b1e', serviceUrl: 'https://readwise.io/', manageUrl: 'https://readwise.io/accounts/manage' },
    { match: /new\s*york\s*times|nytimes/i, name: 'NYTimes', category: 'news', color: '#363e45', serviceUrl: 'https://www.nytimes.com/', manageUrl: 'https://myaccount.nytimes.com/seg/subscription' },
    { match: /substack/i, name: 'Substack', category: 'news', color: '#c45a1e', serviceUrl: 'https://substack.com/', manageUrl: 'https://substack.com/account/subscriptions' },
    { match: /patreon/i, name: 'Patreon', category: 'creators', color: '#c44632', serviceUrl: 'https://www.patreon.com/', manageUrl: 'https://www.patreon.com/settings/memberships' },
    { match: /ko-?fi/i, name: 'Ko-fi', category: 'creators', color: '#247ba0', serviceUrl: 'https://ko-fi.com/', manageUrl: 'https://ko-fi.com/manage/subscriptions' },
    { match: /linkedin\s*premium/i, name: 'LinkedIn Premium', category: 'productivity', color: '#1d5d99', serviceUrl: 'https://www.linkedin.com/', manageUrl: 'https://www.linkedin.com/mypreferences/d/manage-subscription' },
    { match: /nintendo/i, name: 'Nintendo Switch Online', category: 'streaming', color: '#c42b2b', serviceUrl: 'https://accounts.nintendo.com/', manageUrl: 'https://ec.nintendo.com/my/membership' },
    { match: /playstation/i, name: 'PlayStation Plus', category: 'streaming', color: '#1d4d8f', serviceUrl: 'https://www.playstation.com/', manageUrl: 'https://www.playstation.com/acct/management' }
  ];

  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addCycleDate(dateObj, cycle) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
    if (cycle === 'weekly') d.setDate(d.getDate() + 7);
    else if (cycle === 'quarterly') d.setMonth(d.getMonth() + 3);
    else if (cycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
    else d.setMonth(d.getMonth() + 1);
    return d;
  }

  // Sender domains of well-known subscription services (searched directly so they are never missed)
  const KNOWN_SENDER_DOMAINS = [
    'netflix.com', 'spotify.com', 'disneyplus.com', 'hulu.com', 'max.com', 'hbomax.com', 'crunchyroll.com',
    'youtube.com', 'openai.com', 'anthropic.com', 'github.com', 'notion.so', 'figma.com', 'dropbox.com',
    'adobe.com', 'microsoft.com', 'amazon.com', 'audible.com', 'duolingo.com', 'headspace.com', 'calm.com',
    'strava.com', 'onepeloton.com', 'patreon.com', 'pixiv.net', 'fanbox.cc', 'fantia.jp', 'ko-fi.com',
    'nintendo.com', 'nintendo.net', 'playstation.com', 'sony.com', 'nordvpn.com', 'proton.me', '1password.com',
    'nytimes.com', 'substack.com', 'linkedin.com', 'bilibili.com', 'readwise.io', 'canva.com', 'grammarly.com',
    'paramountplus.com', 'peacocktv.com', 'viu.com', 'iq.com', 'kkbox.com', 'mytvsuper.com', 'tvb.com'
  ];

  function buildGmailQueries(monthsBack) {
    const range = monthsBack >= 24 ? '2y' : monthsBack >= 12 ? '1y' : '6m';
    return [
      {
        id: 'apple',
        label: 'Apple App Store & Services',
        budget: 140,
        q: `from:(email.apple.com OR apple.com OR itunes.com) newer_than:${range}`
      },
      {
        id: 'known',
        label: 'Netflix, Spotify & other known services',
        budget: 140,
        q: `from:(${KNOWN_SENDER_DOMAINS.join(' OR ')}) -category:promotions newer_than:${range}`
      },
      {
        id: 'google_play',
        label: 'Google Play Store',
        budget: 60,
        q: `from:(googleplay-noreply@google.com OR payments-noreply@google.com) newer_than:${range}`
      },
      {
        id: 'general',
        label: 'Direct & Billing Receipts',
        budget: 120,
        q: `("subscription" OR "auto-renew" OR "recurring" OR "membership" OR "free trial" OR "your plan" OR "payment") ("receipt" OR "invoice" OR "billed" OR "charged" OR "renews" OR "next billing" OR "canceled" OR "cancelled" OR "payment") -category:promotions -category:social newer_than:${range}`
      },
      {
        id: 'chinese',
        label: '中文收據 (Chinese receipts)',
        budget: 60,
        q: `(訂閱 OR 订阅 OR 續訂 OR 续订 OR 會籍 OR 会员 OR 會員 OR 收據 OR 收据 OR 帳單 OR 账单) -category:promotions -category:social newer_than:${range}`
      }
    ];
  }

  function inferCategoryAndStyle(serviceName, fallbackText) {
    const combined = `${serviceName} ${fallbackText || ''}`;
    for (const item of KNOWN_SERVICES) {
      if (item.match.test(combined)) {
        return {
          canonicalName: item.name === 'Adult Membership' ? serviceName : item.name,
          category: item.category,
          color: item.color
        };
      }
    }
    if (/\b(nsfw|18\+|r-?18|adult|xxx|onlyfans|fansly|hentai|erotic|cam\s*site|porn)\b/i.test(combined)) {
      return { canonicalName: serviceName, category: 'nsfw', color: '#a8325a' };
    }
    if (/\b(pixiv|fanbox|patreon|fantia|ko-?fi|fan\s*club|creator|patron|supporter)\b/i.test(combined)) {
      return { canonicalName: serviceName, category: 'creators', color: '#0077c2' };
    }
    if (/music|video|tv|stream|movie|podcast|anime|game|arcade/i.test(combined)) {
      return { canonicalName: serviceName, category: 'streaming', color: '#c9523b' };
    }
    if (/cloud|storage|ai\b|gpt|backup|drive|hosting|domain|server|vps/i.test(combined)) {
      return { canonicalName: serviceName, category: 'cloud', color: '#2a78a8' };
    }
    if (/gym|fitness|workout|run|yoga|meditat|sleep|health/i.test(combined)) {
      return { canonicalName: serviceName, category: 'fitness', color: '#1e8761' };
    }
    if (/news|times|journal|read|book|magazine|newsletter/i.test(combined)) {
      return { canonicalName: serviceName, category: 'news', color: '#9b6b1e' };
    }
    if (/workspace|editor|design|code|notes|office|pdf|todo|calendar|productivity/i.test(combined)) {
      return { canonicalName: serviceName, category: 'productivity', color: '#0f5b6b' };
    }
    return { canonicalName: serviceName, category: 'others', color: '#5a6d7a' };
  }

  function parseAmount(raw) {
    let v = String(raw).replace(/[\u00a0 ]/g, '');
    if (/^\d+,\d{1,2}$/.test(v)) v = v.replace(',', '.'); // European decimal comma (9,99)
    else v = v.replace(/,/g, ''); // thousands separators (1,234.00)
    return parseFloat(v);
  }

  /* Which currency a bare "$" means, judged from the rest of the email */
  function inferBareDollar(text) {
    if (/\bMOP\b|MOP\$|澳門|澳门|macau|macao/i.test(text)) return 'MOP';
    if (/\bHKD\b|HK\$|港幣|港币|港元|hong\s*kong/i.test(text)) return 'HKD';
    if (/\bTWD\b|NT\$|台幣|taiwan/i.test(text)) return 'TWD';
    if (/\bSGD\b|S\$|singapore/i.test(text)) return 'SGD';
    if (/\bCAD\b|CA\$|canada/i.test(text)) return 'CAD';
    if (/\bAUD\b|A\$|australia/i.test(text)) return 'AUD';
    return 'USD';
  }

  function extractMoney(text) {
    if (!text) return null;
    const bareDollar = inferBareDollar(text);
    const symbolRegex = new RegExp(`(${SYMBOL_TOKENS.join('|')})[ \\t]?${NUM_PATTERN}`, 'g');
    const codeRegex = new RegExp(`\\b(${CURRENCY_CODES.join('|')})[ \\t]?\\$?[ \\t]?${NUM_PATTERN}|${NUM_PATTERN}[ \\t]?(${CURRENCY_CODES.join('|')}|澳門元|澳门元|港幣|港元|港币|元)(?![A-Za-z$])`, 'gi');

    const candidates = [];
    let m;
    while ((m = symbolRegex.exec(text)) !== null) {
      const currency = m[1] === '$' ? bareDollar : CURRENCY_SYMBOL_MAP[m[1]] || bareDollar;
      const val = parseAmount(m[2]);
      if (!Number.isNaN(val) && val > 0 && val < 1000000) {
        candidates.push({ amount: val, currency, index: m.index });
      }
    }
    while ((m = codeRegex.exec(text)) !== null) {
      let code = (m[1] || m[4] || '').toUpperCase();
      if (CURRENCY_SYMBOL_MAP[m[4]]) code = CURRENCY_SYMBOL_MAP[m[4]];
      else if (m[4] === '元') code = bareDollar === 'USD' ? 'CNY' : bareDollar;
      if (!code) continue;
      const val = parseAmount(m[2] || m[3]);
      if (!Number.isNaN(val) && val > 0 && val < 1000000) {
        candidates.push({ amount: val, currency: code, index: m.index });
      }
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.index - b.index);

    // Prioritize amounts near strong billing keywords
    const priorityKeywords = /(total|amount\s*paid|amount\s*charged|renewal\s*price|renews\s*(?:at|for)|price|billed|charged|payment|then|plan|\/\s*mo|\/\s*month|\/\s*year|monthly|yearly|總計|总计|合計|合计|金額|金额|價格|价格|每月|每年|月費|月费|年費|年费|扣款|付款)/i;
    for (const c of candidates) {
      const context = text.slice(Math.max(0, c.index - 45), c.index + 35);
      if (priorityKeywords.test(context)) return { amount: c.amount, currency: c.currency };
    }
    return { amount: candidates[0].amount, currency: candidates[0].currency };
  }

  /* Money that appears closest after a given position (used to pair a service name with its price) */
  function moneyNear(text, startIndex, span) {
    const slice = text.slice(startIndex, startIndex + (span || 260));
    return extractMoney(slice);
  }

  function detectCycle(text) {
    if (!text) return null;
    if (/\b(annual|annually|yearly|per\s*year|\/\s*yr\b|\/\s*year|every\s*year|1\s*year|12\s*months)\b/i.test(text) || /(每年|年費|年费|年度|\/\s*年|1\s*年)/.test(text)) {
      return 'yearly';
    }
    if (/\b(quarterly|every\s*3\s*months|3\s*months|\/\s*quarter)\b/i.test(text)) {
      return 'quarterly';
    }
    if (/\b(weekly|per\s*week|\/\s*wk\b|\/\s*week|every\s*week|7\s*days)\b/i.test(text)) {
      return 'weekly';
    }
    if (/\b(monthly|per\s*month|\/\s*mo\b|\/\s*month|every\s*month|1\s*month)\b/i.test(text) || /(每月|月費|月费|按月|\/\s*月|1\s*個月|1\s*个月)/.test(text)) {
      return 'monthly';
    }
    return null;
  }

  function extractExplicitRenewalDate(text) {
    if (!text) return null;
    const months = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
    const trigger = '(?:renews?(?:\\s+automatically)?\\s*(?:on)?|next\\s*billing\\s*(?:date)?|renewal\\s*date|will\\s*be\\s*charged\\s*on|trial\\s*ends\\s*(?:on)?|starts\\s*on|(?:will\\s+)?expires?\\s*on)';
    const pat1 = new RegExp(`${trigger}[:\\s-]+(${months}\\s+\\d{1,2},?\\s+\\d{4})`, 'i');
    const pat2 = new RegExp(`${trigger}[:\\s-]+(\\d{1,2}\\s+${months}\\s+\\d{4})`, 'i');
    const pat3 = new RegExp(`${trigger}[:\\s-]+(\\d{4}-\\d{2}-\\d{2})`, 'i');

    for (const pat of [pat1, pat2, pat3]) {
      const m = text.match(pat);
      if (m && m[1]) {
        const parsed = new Date(m[1]);
        if (!Number.isNaN(parsed.getTime())) {
          return toISODate(parsed);
        }
      }
    }
    // Chinese: 續訂日期：2027年1月9日 / 下次扣款日期 2027年1月9日
    const zh = text.match(/(?:續訂|续订|續期|续期|下次(?:扣款|付款|收費|收费|計費|计费)|到期|試用期結束|试用期结束)[^0-9]{0,12}(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
    if (zh) {
      return toISODate(new Date(Number(zh[1]), Number(zh[2]) - 1, Number(zh[3])));
    }
    return null;
  }

  function isCancellationEmail(subject, body) {
    const text = `${subject}\n${body}`;
    if (/(已取消|取消了您的|訂閱已取消|订阅已取消|將不會續訂|将不会续订|不會自動續訂|不会自动续订)/.test(text)) return true;
    return /\b(subscription\s+(?:has\s+been\s+|is\s+)?cancel(?:ed|led)|cancel(?:ed|led)\s+your\s+subscription|will\s+not\s+(?:auto-?)?renew|we'?re\s+sorry\s+to\s+see\s+you\s+go|membership\s+(?:has\s+been\s+)?cancel(?:ed|led)|auto-?renewal\s+(?:is\s+)?(?:off|turned\s+off))\b/i.test(
      text
    );
  }

  function isTrialEmail(subject, body) {
    const text = `${subject}\n${body}`;
    return /\b(free\s+trial|trial\s+ends|trial\s+period|day\s+trial|introductory\s+offer)\b/i.test(text) || /(免費試用|免费试用|試用期|试用期)/.test(text);
  }

  function normalizeName(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '');
  }

  function cleanServiceName(raw) {
    if (!raw) return '';
    return raw
      .replace(/["'<>]/g, '')
      .replace(/\s*\((?:monthly|yearly|annual|weekly|auto-?renewing|subscription|1\s*month|1\s*year)\)\s*/gi, ' ')
      .replace(/\b(?:receipt|invoice|billing|no-?reply|noreply|notifications?|support|team|payments?|orders?|subscriptions?)\b/gi, '')
      .replace(/[-–—:|]+$/g, '')
      .replace(/^[-–—:|]+/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function knownServiceFromSender(fromHeader) {
    const from = (fromHeader || '').toLowerCase();
    if (!from) return null;
    for (const ks of KNOWN_SERVICES) {
      if (ks.match.test(from)) return ks;
    }
    return null;
  }

  /* Find every known service mentioned in an email and pair it with the closest following price */
  function scanKnownServices(text, { exclude } = {}) {
    const found = [];
    for (const ks of KNOWN_SERVICES) {
      if (ks.name === 'Adult Membership') continue;
      if (exclude && exclude.test(ks.name)) continue;
      const re = new RegExp(ks.match.source, ks.match.flags.includes('g') ? ks.match.flags : ks.match.flags + 'g');
      let m;
      while ((m = re.exec(text)) !== null) {
        const money = moneyNear(text, m.index, 260);
        found.push({ ks, index: m.index, money, window: text.slice(m.index, m.index + 260) });
        if (money) break;
      }
    }
    // Keep the best hit (one with a price) per service
    const best = new Map();
    for (const f of found) {
      const prev = best.get(f.ks.name);
      if (!prev || (!prev.money && f.money)) best.set(f.ks.name, f);
    }
    return Array.from(best.values());
  }

  /* 1. Apple App Store & Apple Services Parser */
  function parseAppleEmail(email) {
    const text = `${email.subject}\n${email.body}`;
    const lines = email.body
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const results = [];
    const canceled = isCancellationEmail(email.subject, email.body);
    const trial = isTrialEmail(email.subject, email.body);
    const emailDate = email.date ? new Date(email.date) : new Date();
    const explicitRenewal = extractExplicitRenewalDate(text);

    // Pattern A: Multi-line Apple receipt items where a line contains an item and price or next line has Renews/Monthly/Yearly
    const ignoreLine = /^(your\s+receipt|receipt|apple\s+id|apple\s+account|billed\s+to|order\s+id|document\s+no|date|subtotal|tax|total|report\s+a\s+problem|manage\s+your\s+subscriptions|apple\s+inc|apple\s+services|privacy\s+policy|terms\s+of\s+sale|app\s+store|subscriptions?|individual|family|student|personal|standard|basic|premium|plus|pro|voice|monthly|yearly|annual|收據|收据|總計|总计|小計|小计|稅項|税项|帳單寄送至|账单寄送至|訂單編號|订单编号|日期|個人|个人|家庭|學生|学生|標準|标准|基本|高級|高级|方案|計劃|计划)$/i;
    const tierLine = /^(?:individual|family|student|personal|standard|basic|premium|plus|pro|voice|個人|个人|家庭|學生|学生|標準|标准|基本|高級|高级)(?:\s*(?:plan|tier|membership|方案|計劃|计划|會員|会员))?(?:\s*[（(].*[）)])?$/i;

    // Pass 1: known Apple / third-party services billed through Apple (Apple Music, Netflix via App Store, etc.)
    const flatText = lines.join('\n');
    for (const hit of scanKnownServices(flatText, { exclude: /^(iCloud\+|AppleCare\+)$/ })) {
      if (!hit.money && !canceled) continue;
      const cycle = detectCycle(hit.window) || detectCycle(text) || 'monthly';
      results.push({
        name: hit.ks.name,
        price: hit.money ? hit.money.amount : 0,
        currency: hit.money ? hit.money.currency : 'USD',
        cycle,
        nextDate: extractExplicitRenewalDate(hit.window) || explicitRenewal || toISODate(addCycleDate(emailDate, cycle)),
        category: hit.ks.category,
        color: hit.ks.color,
        source: 'apple',
        isTrial: trial,
        canceled,
        emailDate: toISODate(emailDate),
        subject: email.subject
      });
    }
    // iCloud+ only when it is actually the billed item (avoid matching "iCloud" footer links)
    const icloudHit = flatText.match(/iCloud\+[^\n]{0,40}(?:\n[^\n]*){0,4}/);
    if (icloudHit) {
      const money = extractMoney(icloudHit[0]);
      if (money) {
        const cycle = detectCycle(icloudHit[0]) || 'monthly';
        results.push({
          name: 'iCloud+', price: money.amount, currency: money.currency, cycle,
          nextDate: extractExplicitRenewalDate(icloudHit[0]) || explicitRenewal || toISODate(addCycleDate(emailDate, cycle)),
          category: 'cloud', color: '#277bb5', source: 'apple', isTrial: trial, canceled,
          emailDate: toISODate(emailDate), subject: email.subject
        });
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (ignoreLine.test(line) || tierLine.test(line)) continue;

      const windowText = [lines[i], lines[i + 1] || '', lines[i + 2] || '', lines[i + 3] || ''].join(' ');
      const hasSubSignal = /(renews|monthly|yearly|annual|weekly|subscription|icloud\+|apple\s+(?:one|music|tv|arcade|fitness|news)|free\s+trial|續訂|续订|每月|每年|訂閱|订阅|試用|试用)/i.test(
        windowText
      );
      if (!hasSubSignal) continue;

      // Case 1: "Item Name — $9.99" or "Item Name   HK$68.00/mo"
      const inlineMatch = line.match(/^([A-Za-z0-9][A-Za-z0-9\s+.:&'’()-]{1,56}?)\s+(?:[-–—|]\s*)?(?:HK\$|MOP\$|CA\$|A\$|US\$|HKD|MOP|[$€£¥₹])\s?\d+(?:[.,]\d{2})?/);
      if (inlineMatch) {
        const candidateName = cleanServiceName(inlineMatch[1]);
        const money = extractMoney(windowText);
        if (candidateName.length >= 2 && !ignoreLine.test(candidateName) && money) {
          const cycle = detectCycle(windowText) || 'monthly';
          const renewalDate = extractExplicitRenewalDate(windowText) || explicitRenewal || toISODate(addCycleDate(emailDate, cycle));
          const style = inferCategoryAndStyle(candidateName, windowText);
          results.push({
            name: style.canonicalName,
            price: money.amount,
            currency: money.currency,
            cycle,
            nextDate: renewalDate,
            category: style.category,
            color: style.color,
            source: 'apple',
            isTrial: trial || /free\s+trial/i.test(windowText),
            canceled,
            emailDate: toISODate(emailDate),
            subject: email.subject
          });
          continue;
        }
      }

      // Case 2: Standalone title line followed within 2 lines by "Renews ..." or price
      const lineHasMoney = extractMoney(line);
      if (!lineHasMoney && line.length >= 2 && line.length <= 52 && !/^(renews|billed|renewal|price|plan|starts|trial|in-app|annual|monthly|yearly|weekly|quarterly|manage)/i.test(line)) {
        const nextTwo = `${lines[i + 1] || ''} ${lines[i + 2] || ''} ${lines[i + 3] || ''} ${lines[i + 4] || ''}`;
        const nextMoney = extractMoney(nextTwo);
        const nextSubHint = /(renews|monthly|yearly|annual|weekly|subscription|trial|續訂|续订|每月|每年|訂閱|订阅|試用|试用)/i.test(nextTwo);
        if (nextMoney && nextSubHint) {
          const candidateName = cleanServiceName(line);
          if (candidateName.length >= 2 && !ignoreLine.test(candidateName)) {
            const cycle = detectCycle(nextTwo) || detectCycle(text) || 'monthly';
            const renewalDate = extractExplicitRenewalDate(nextTwo) || explicitRenewal || toISODate(addCycleDate(emailDate, cycle));
            const style = inferCategoryAndStyle(candidateName, nextTwo);
            results.push({
              name: style.canonicalName,
              price: nextMoney.amount,
              currency: nextMoney.currency,
              cycle,
              nextDate: renewalDate,
              category: style.category,
              color: style.color,
              source: 'apple',
              isTrial: trial || /free\s+trial/i.test(nextTwo),
              canceled,
              emailDate: toISODate(emailDate),
              subject: email.subject
            });
          }
        }
      }
    }

    // Fallback: Look for explicit "App/Subscription: Name" label or known Apple service in whole body
    if (results.length === 0) {
      const labeled = text.match(/(?:App|Subscription|Service|Plan)\s*:\s*([^\n\r]{2,50})/i);
      const money = extractMoney(text);
      let name = labeled ? cleanServiceName(labeled[1]) : '';
      if (!name) {
        for (const ks of KNOWN_SERVICES) {
          if (ks.match.test(text)) {
            name = ks.name;
            break;
          }
        }
      }
      if (name && (money || canceled)) {
        const cycle = detectCycle(text) || 'monthly';
        const style = inferCategoryAndStyle(name, text);
        results.push({
          name: style.canonicalName,
          price: money ? money.amount : 0,
          currency: money ? money.currency : 'USD',
          cycle,
          nextDate: explicitRenewal || toISODate(addCycleDate(emailDate, cycle)),
          category: style.category,
          color: style.color,
          source: 'apple',
          isTrial: trial,
          canceled,
          emailDate: toISODate(emailDate),
          subject: email.subject
        });
      }
    }

    // Deduplicate items extracted from the same Apple email (first = most specific match wins)
    const seen = new Set();
    return results.filter((r) => {
      const key = normalizeName(r.name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /* 2. Google Play Store Email Parser */
  function parseGooglePlayEmail(email) {
    const text = `${email.subject}\n${email.body}`;
    const isSub =
      /(subscription|auto-?renew|renews|\/month|\/year|\/week|monthly|yearly|annual|free\s+trial|google\s+one|youtube\s+premium)/i.test(
        text
      );
    if (!isSub) return [];

    const emailDate = email.date ? new Date(email.date) : new Date();
    const canceled = isCancellationEmail(email.subject, email.body);
    const trial = isTrialEmail(email.subject, email.body);

    // Google Play item format examples:
    // "Item: YouTube Premium (YouTube)   $13.99/month"
    // "Duolingo Super - Annual (Duolingo)"
    // "Subscription: Google One (100 GB)"
    let name = '';
    const itemLineMatch =
      text.match(/(?:Item|Subscription|Plan)\s*[:\t]+\s*([^\n\r$€£¥₹]{2,70})/i) ||
      text.match(/^\s*([A-Za-z0-9][A-Za-z0-9\s+.:&'’-]{1,48}\([A-Za-z0-9\s+.:&'’-]{2,32}\))/m) ||
      email.subject.match(/subscription\s+(?:to\s+)?([^\n\r-–—]{2,45}?)(?:\s+(?:will|has|was|is)\b|$)/i);

    if (itemLineMatch && itemLineMatch[1]) {
      name = cleanServiceName(itemLineMatch[1].replace(/\s*\([^)]+\)\s*$/, ''));
      // If stripping parentheses left a generic tier like "Monthly Plan", keep the app name inside parens
      if (/^(monthly|annual|yearly|premium|pro|plus|basic|standard|subscription|plan|100\s*gb|200\s*gb|2\s*tb)$/i.test(name)) {
        const paren = itemLineMatch[1].match(/\(([^)]+)\)/);
        if (paren && paren[1]) name = cleanServiceName(paren[1]);
      }
    }

    if (!name) {
      for (const ks of KNOWN_SERVICES) {
        if (ks.match.test(text)) {
          name = ks.name;
          break;
        }
      }
    }
    if (!name) return [];

    const money = extractMoney(text);
    if (!money && !canceled) return [];

    const cycle = detectCycle(text) || 'monthly';
    const renewalDate = extractExplicitRenewalDate(text) || toISODate(addCycleDate(emailDate, cycle));
    const style = inferCategoryAndStyle(name, text);

    return [
      {
        name: style.canonicalName,
        price: money ? money.amount : 0,
        currency: money ? money.currency : 'USD',
        cycle,
        nextDate: renewalDate,
        category: style.category,
        color: style.color,
        source: 'google_play',
        isTrial: trial,
        canceled,
        emailDate: toISODate(emailDate),
        subject: email.subject
      }
    ];
  }

  /* 3. General SaaS / Stripe / PayPal / Direct Subscription Email Parser */
  function parseGeneralEmail(email) {
    const text = `${email.subject}\n${email.body}`;
    const senderService = knownServiceFromSender(email.from);
    const hasSubSignal =
      /(subscription|auto-?renew|recurring|membership|your\s+plan|monthly\s+plan|annual\s+plan|yearly\s+plan|free\s+trial|next\s+billing|renews\s+on|automatic\s+payment|訂閱|订阅|續訂|续订|會籍|會員|会员|自動續|自动续|月費|月费|年費|年费)/i.test(
        text
      );
    const hasBillingSignal = /(payment|receipt|invoice|bill\b|billing|charged|paid|付款|帳單|账单|收據|收据|扣款|發票|发票)/i.test(text);
    if (!hasSubSignal && !(senderService && hasBillingSignal)) return [];
    // Known-service marketing mail (new shows, playlists…) carries no billing info – skip it
    if (senderService && !hasBillingSignal && !isCancellationEmail(email.subject, email.body) && !extractMoney(text)) return [];

    const emailDate = email.date ? new Date(email.date) : new Date();
    const canceled = isCancellationEmail(email.subject, email.body);
    const trial = isTrialEmail(email.subject, email.body);

    let name = '';

    // Check PayPal / Stripe forwarded merchant patterns first
    const paypalMerchant = text.match(/(?:automatic\s+payment\s+to|billing\s+agreement\s+with|merchant\s*:)\s*([^\n\r.,]{2,45}?)(?:\s+(?:was|has|is|for|of|on|in)\b|[.,\n\r]|$)/i);
    const stripeMerchant = email.subject.match(/receipt\s+from\s+([^\n\r#]{2,45})/i);

    if (paypalMerchant && paypalMerchant[1]) {
      name = cleanServiceName(paypalMerchant[1]);
    } else if (stripeMerchant && stripeMerchant[1]) {
      name = cleanServiceName(stripeMerchant[1]);
    }

    // Sender is a known service (e.g. info@account.netflix.com) – most reliable signal
    if (!name && senderService) name = senderService.name;

    // Match known services in subject/from/body
    if (!name) {
      const headerText = `${email.from || ''} ${email.subject || ''}`;
      for (const ks of KNOWN_SERVICES) {
        if (ks.match.test(headerText)) {
          name = ks.name;
          break;
        }
      }
    }

    // Fall back to From display name or domain
    if (!name && email.from) {
      const displayMatch = email.from.match(/^"?([^"<@]{2,40})"?\s*</);
      if (displayMatch) {
        name = cleanServiceName(displayMatch[1]);
      } else {
        const domainMatch = email.from.match(/@(?:[a-z0-9-]+\.)*([a-z0-9-]+)\.[a-z]{2,}/i);
        if (domainMatch && !/^(gmail|yahoo|outlook|hotmail|stripe|paypal|paddle)$/i.test(domainMatch[1])) {
          name = domainMatch[1].charAt(0).toUpperCase() + domainMatch[1].slice(1);
        }
      }
    }

    if (!name || name.length < 2) return [];

    const money = extractMoney(text);
    if (!money && !canceled && !senderService) return [];

    const cycle = detectCycle(text) || 'monthly';
    const renewalDate = extractExplicitRenewalDate(text) || toISODate(addCycleDate(emailDate, cycle));
    const style = inferCategoryAndStyle(name, text);

    return [
      {
        name: style.canonicalName,
        price: money ? money.amount : 0,
        currency: money ? money.currency : 'USD',
        cycle,
        nextDate: renewalDate,
        category: style.category,
        color: style.color,
        source: 'email',
        isTrial: trial,
        canceled,
        emailDate: toISODate(emailDate),
        subject: email.subject
      }
    ];
  }

  function sanitizeHttpUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const cleaned = raw
      .trim()
      .replace(/&amp;/gi, '&')
      .replace(/[)\].,;>]+$/, '');
    if (!/^https?:\/\/[^\s"'<>]+$/i.test(cleaned)) return '';
    return cleaned;
  }

  function deriveServiceUrlFromFromHeader(fromHeader) {
    if (!fromHeader) return '';
    const m = fromHeader.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
    if (!m) return '';
    const host = m[1].toLowerCase();
    const parts = host.split('.');
    const rootDomain = parts.length >= 2 ? parts.slice(-2).join('.') : host;
    const generic = /^(gmail|googlemail|yahoo|outlook|hotmail|icloud|me|apple|google|stripe|paypal|paddle|fastspring|chargebee|recurly|sendgrid|mailgun|amazonses|postmarkapp|sparkpostmail)\./i;
    if (generic.test(rootDomain)) return '';
    return `https://${rootDomain}/`;
  }

  function extractActionLinks(email) {
    const candidates = [];

    // 1. HTML <a href="...">anchor text</a>
    const html = email.htmlBody || '';
    const aRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = aRegex.exec(html)) !== null) {
      const url = sanitizeHttpUrl(m[1]);
      if (!url) continue;
      const anchor = stripHtml(m[2] || '').slice(0, 100);
      candidates.push({ url, label: anchor });
    }

    // 2. Plain text URLs with surrounding line context
    const lines = (email.body || '').split(/\r?\n/);
    const urlRegex = /https?:\/\/[^\s<>()"']+/gi;
    for (const line of lines) {
      let um;
      while ((um = urlRegex.exec(line)) !== null) {
        const url = sanitizeHttpUrl(um[0]);
        if (url) candidates.push({ url, label: line.slice(0, 120) });
      }
    }

    // 3. List-Unsubscribe header (if HTTP URL)
    if (email.listUnsubscribe) {
      const luMatches = email.listUnsubscribe.match(/https?:\/\/[^>,\s]+/gi) || [];
      for (const u of luMatches) {
        const url = sanitizeHttpUrl(u);
        if (url) candidates.push({ url, label: 'list-unsubscribe header', isHeader: true });
      }
    }

    // Score candidates to pick the best direct cancellation / manage-subscription link
    let bestCancel = '';
    let bestScore = -1;
    for (const c of candidates) {
      const hay = `${c.label} ${c.url}`.toLowerCase();
      if (/privacy|terms|support\/article|help\.|facebook\.com|twitter\.com|x\.com|instagram\.com|youtube\.com\/@|mailto:/i.test(hay)) {
        continue;
      }
      let score = 0;
      if (/(cancel[\s_-]?(?:plan|subscription|membership)?|unsubscribe|stop[\s_-]?renew)/i.test(hay)) score += 60;
      if (/(manage[\s_-]?(?:your[\s_-]?)?(?:subscription|plan|membership)|account\/subscriptions|paid_memberships|autopay|billing\/subscriptions)/i.test(hay)) score += 55;
      if (/(billing|subscription|membership|plan|account)/i.test(c.url)) score += 25;
      if (/apps\.apple\.com\/account\/subscriptions|play\.google\.com\/store\/account\/subscriptions|billing\.stripe\.com|paypal\.com\/myaccount\/autopay/i.test(c.url)) score += 40;
      if (c.isHeader && score > 0) score -= 10; // Prefer explicit cancel-subscription body link over newsletter List-Unsubscribe

      if (score > bestScore && score >= 40) {
        bestScore = score;
        bestCancel = c.url;
      }
    }

    return {
      cancelUrl: bestCancel,
      senderWebsite: deriveServiceUrlFromFromHeader(email.from || '')
    };
  }

  function resolveLinksForSubscription(sub) {
    const name = (sub && sub.name) || '';
    const notes = (sub && sub.notes) || '';
    const source = (sub && sub.source) || '';

    let known = null;
    for (const ks of KNOWN_SERVICES) {
      if (ks.match.test(name)) {
        known = ks;
        break;
      }
    }

    const noteUrlMatch = notes.match(/https?:\/\/[^\s<>()"']+/i);
    const noteUrl = noteUrlMatch ? sanitizeHttpUrl(noteUrlMatch[0]) : '';

    // 1. Best one-click Unsubscribe / Manage URL
    let cancelUrl = sanitizeHttpUrl(sub && sub.cancelUrl) || noteUrl;
    if (!cancelUrl) {
      if (source === 'apple') cancelUrl = 'https://apps.apple.com/account/subscriptions';
      else if (source === 'google_play') cancelUrl = 'https://play.google.com/store/account/subscriptions';
      else if (known && known.manageUrl) cancelUrl = known.manageUrl;
    }

    // 2. Best one-click Open Service Website URL
    let serviceUrl = sanitizeHttpUrl(sub && sub.serviceUrl);
    if (!serviceUrl && known && known.serviceUrl) {
      serviceUrl = known.serviceUrl;
    }
    if (known && known.serviceUrl && !sub._customServiceUrl) {
      serviceUrl = known.serviceUrl;
    }
    if (!serviceUrl && cancelUrl && !/apple\.com|play\.google\.com|stripe\.com|paypal\.com/i.test(cancelUrl)) {
      try {
        serviceUrl = new URL(cancelUrl).origin + '/';
      } catch {
        serviceUrl = '';
      }
    }

    // Fallback cancel search if we still have neither direct cancel URL nor service URL
    const cancelFallbackUrl =
      cancelUrl ||
      serviceUrl ||
      `https://www.google.com/search?q=${encodeURIComponent(`${name} cancel subscription`)}`;

    const serviceFallbackUrl =
      serviceUrl ||
      `https://www.google.com/search?q=${encodeURIComponent(name)}`;

    // 3. Direct Open Email in Gmail URL (exact message ID if scanned live, else smart Gmail search)
    const msgId = sub && sub.emailMessageId && !String(sub.emailMessageId).startsWith('demo-') ? String(sub.emailMessageId) : '';
    const emailUrl = msgId
      ? `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(msgId)}`
      : `https://mail.google.com/mail/u/0/#search/${encodeURIComponent(`${name} subscription OR receipt`)}`;

    return {
      cancelUrl: cancelFallbackUrl,
      hasDirectCancel: Boolean(cancelUrl),
      serviceUrl: serviceFallbackUrl,
      hasDirectService: Boolean(serviceUrl),
      emailUrl,
      hasExactEmail: Boolean(msgId)
    };
  }

  function parseEmail(email) {
    const from = (email.from || '').toLowerCase();
    const subject = (email.subject || '').toLowerCase();
    const body = email.body || '';

    let items;
    if (
      from.includes('apple.com') ||
      subject.includes('your receipt from apple') ||
      subject.includes('your invoice from apple') ||
      /apple\s+id\s*:.*app\s+store/is.test(body)
    ) {
      items = parseAppleEmail(email);
    } else if (
      from.includes('googleplay-noreply@google.com') ||
      subject.includes('google play') ||
      /\bGPA\.\d{4}-\d{4}-\d{4}-\d{5}\b/.test(body)
    ) {
      items = parseGooglePlayEmail(email);
    } else {
      items = parseGeneralEmail(email);
    }

    if (!items.length) return items;

    const extracted = extractActionLinks(email);
    return items.map((item) => {
      const resolved = resolveLinksForSubscription({
        ...item,
        cancelUrl: extracted.cancelUrl,
        serviceUrl: extracted.senderWebsite
      });
      return {
        ...item,
        emailMessageId: email.id || '',
        cancelUrl: extracted.cancelUrl || (resolved.hasDirectCancel ? resolved.cancelUrl : ''),
        serviceUrl: (resolved.hasDirectService ? resolved.serviceUrl : '') || extracted.senderWebsite || '',
        emailPreview: {
          from: email.from || '',
          subject: email.subject || '',
          date: email.date || item.emailDate || '',
          body: String(email.body || '').slice(0, 12000),
          htmlBody: String(email.htmlBody || '').slice(0, 60000)
        }
      };
    });
  }

  /* Group multiple receipts for the same subscription, infer cadence from receipt intervals, and flag cancellations */
  function aggregateParsedSubscriptions(rawItems) {
    const groups = new Map();

    for (const item of rawItems) {
      const normKey = normalizeName(item.name);
      if (!normKey) continue;
      if (!groups.has(normKey)) groups.set(normKey, []);
      groups.get(normKey).push(item);
    }

    const merged = [];
    for (const [, items] of groups.entries()) {
      items.sort((a, b) => new Date(b.emailDate) - new Date(a.emailDate));
      const latest = items[0];
      const latestPriced = items.find((x) => x.price > 0) || latest;
      // Prefer a price from a receipt over a price-less notice when reporting the subscription
      const withCancel = items.find((x) => x.cancelUrl) || latest;
      const withService = items.find((x) => x.serviceUrl) || latest;

      // Infer cycle from consecutive receipt dates if we have 2+ receipts
      let inferredCycle = latestPriced.cycle || 'monthly';
      if (items.length >= 2) {
        const d0 = new Date(items[0].emailDate);
        const d1 = new Date(items[1].emailDate);
        const diffDays = Math.abs(Math.round((d0 - d1) / 86400000));
        if (diffDays >= 5 && diffDays <= 9) inferredCycle = 'weekly';
        else if (diffDays >= 25 && diffDays <= 35) inferredCycle = 'monthly';
        else if (diffDays >= 82 && diffDays <= 100) inferredCycle = 'quarterly';
        else if (diffDays >= 350 && diffDays <= 380) inferredCycle = 'yearly';
      }

      const isCanceled = latest.canceled === true;
      const sourceLabel =
        latest.source === 'apple'
          ? 'Apple App Store'
          : latest.source === 'google_play'
            ? 'Google Play'
            : 'Direct Email';

      merged.push({
        id: 'scan-' + (normalizeName(latest.name) || 'item') + '-' + Math.random().toString(36).slice(2, 6),
        name: latestPriced.name,
        price: latestPriced.price,
        currency: latestPriced.currency || 'USD',
        cycle: inferredCycle,
        nextDate: latestPriced.nextDate,
        category: latestPriced.category,
        color: latestPriced.color,
        source: latest.source,
        sourceLabel,
        isTrial: Boolean(latest.isTrial && !isCanceled),
        canceled: isCanceled,
        emailCount: items.length,
        lastEmailDate: latest.emailDate,
        emailMessageId: latest.emailMessageId || '',
        cancelUrl: withCancel.cancelUrl || '',
        serviceUrl: withService.serviceUrl || '',
        sampleSubject: latest.subject || '',
        emailPreview: latestPriced.emailPreview || latest.emailPreview || null,
        selected: !isCanceled && latestPriced.price > 0
      });
    }

    return merged.sort((a, b) => {
      if (a.canceled !== b.canceled) return a.canceled ? 1 : -1;
      return b.price - a.price;
    });
  }

  /* Base64url + Gmail payload text extraction */
  function decodeBase64Url(data) {
    if (!data) return '';
    try {
      const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
      const binary = atob(normalized);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new TextDecoder('utf-8').decode(bytes);
    } catch {
      return '';
    }
  }

  function stripHtml(html) {
    return html
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<(?:br|\/p|\/div|\/tr|\/td|\/th|\/li|\/h[1-6])[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&#39;/gi, "'")
      .replace(/&quot;/gi, '"')
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/\u00a0/g, ' ')
      .replace(/[\u200b-\u200d\ufeff]/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function extractMessageContent(payload) {
    if (!payload) return { text: '', html: '' };
    let plain = '';
    let html = '';

    function walk(part) {
      if (!part) return;
      if (part.mimeType === 'text/plain' && part.body && part.body.data) {
        plain += '\n' + decodeBase64Url(part.body.data);
      } else if (part.mimeType === 'text/html' && part.body && part.body.data) {
        html += '\n' + decodeBase64Url(part.body.data);
      }
      if (Array.isArray(part.parts)) {
        part.parts.forEach(walk);
      }
    }

    walk(payload);
    const trimmedHtml = html.trim();
    const trimmedPlain = plain.trim();
    // Use whichever representation carries more content (Apple/Netflix plain parts are often stubs)
    if (trimmedHtml) {
      const fromHtml = stripHtml(trimmedHtml);
      if (!trimmedPlain || fromHtml.length > trimmedPlain.length * 1.3) return { text: fromHtml, html: trimmedHtml };
    }
    if (trimmedPlain) return { text: trimmedPlain, html: trimmedHtml };
    if (trimmedHtml) return { text: stripHtml(trimmedHtml), html: trimmedHtml };
    if (payload.body && payload.body.data) {
      const decoded = decodeBase64Url(payload.body.data);
      return { text: stripHtml(decoded), html: decoded };
    }
    return { text: '', html: '' };
  }

  function getHeader(headers, name) {
    if (!Array.isArray(headers)) return '';
    const found = headers.find((h) => h.name && h.name.toLowerCase() === name.toLowerCase());
    return found ? found.value : '';
  }

  /* Live Google Identity Services + Gmail API Client */
  function loadGoogleGsiScript() {
    return new Promise((resolve, reject) => {
      if (typeof google !== 'undefined' && google.accounts && google.accounts.oauth2) {
        resolve();
        return;
      }
      const existing = document.querySelector('script[data-gis="true"]');
      if (existing) {
        existing.addEventListener('load', () => resolve());
        existing.addEventListener('error', () => reject(new Error('Failed to load Google Sign-In script')));
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.gis = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load Google Sign-In (check internet connection)'));
      document.head.appendChild(script);
    });
  }

  async function requestGmailAccessToken(clientId) {
    if (typeof window !== 'undefined' && window.SubRadarNative && typeof window.SubRadarNative.requestGmailToken === 'function') {
      return window.SubRadarNative.requestGmailToken(clientId, GMAIL_SCOPE);
    }
    await loadGoogleGsiScript();
    return new Promise((resolve, reject) => {
      const tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GMAIL_SCOPE,
        callback: (resp) => {
          if (resp && resp.access_token) {
            resolve(resp.access_token);
          } else {
            reject(new Error((resp && resp.error_description) || (resp && resp.error) || 'Google sign-in was cancelled'));
          }
        },
        error_callback: (err) => {
          reject(new Error((err && err.message) || 'Google sign-in popup could not open'));
        }
      });
      tokenClient.requestAccessToken({ prompt: 'consent' });
    });
  }

  async function gmailFetch(accessToken, path) {
    const url = `https://gmail.googleapis.com/gmail/v1/users/me/${path}`;
    if (typeof window !== 'undefined' && window.SubRadarNative && typeof window.SubRadarNative.gmailFetch === 'function') {
      return window.SubRadarNative.gmailFetch(url, accessToken);
    }
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Gmail API error (${res.status}): ${body.slice(0, 140)}`);
    }
    return res.json();
  }

  async function scanGmailInbox({ accessToken, monthsBack = 12, maxMessages = 520, onProgress = () => {} }) {
    const queries = buildGmailQueries(monthsBack);
    const idSet = new Set();

    for (let i = 0; i < queries.length; i++) {
      const qObj = queries[i];
      onProgress({ phase: 'search', pct: Math.round(((i + 1) / (queries.length + 1)) * 28), text: `Searching ${qObj.label}…` });

      let pageToken = '';
      let pages = 0;
      let addedForQuery = 0;
      const budget = qObj.budget || 100;
      do {
        const params = new URLSearchParams({ q: qObj.q, maxResults: '100' });
        if (pageToken) params.set('pageToken', pageToken);
        let data;
        try {
          data = await gmailFetch(accessToken, `messages?${params.toString()}`);
        } catch (err) {
          if (i === 0) throw err; // surface auth / network problems
          break;
        }
        if (Array.isArray(data.messages)) {
          for (const m of data.messages) {
            if (addedForQuery >= budget || idSet.size >= maxMessages) break;
            if (!idSet.has(m.id)) {
              idSet.add(m.id);
              addedForQuery++;
            }
          }
        }
        pageToken = data.nextPageToken || '';
        pages++;
      } while (pageToken && pages < 4 && addedForQuery < budget && idSet.size < maxMessages);
    }

    const ids = Array.from(idSet).slice(0, maxMessages);
    if (ids.length === 0) {
      onProgress({ phase: 'done', pct: 100, text: 'No subscription emails found in this range.' });
      return { scannedCount: 0, subscriptions: [] };
    }

    const parsedAll = [];
    const batchSize = 8;

    for (let i = 0; i < ids.length; i += batchSize) {
      const batch = ids.slice(i, i + batchSize);
      const pct = 30 + Math.round((Math.min(i + batchSize, ids.length) / ids.length) * 68);
      onProgress({
        phase: 'fetch',
        pct,
        text: `Reading ${Math.min(i + batchSize, ids.length)} of ${ids.length} matched emails…`
      });

      const fetched = await Promise.all(
        batch.map((id) => gmailFetch(accessToken, `messages/${id}?format=full`).catch(() => null))
      );

      for (const msg of fetched) {
        if (!msg || !msg.payload) continue;
        const headers = msg.payload.headers || [];
        const content = extractMessageContent(msg.payload);
        const email = {
          id: msg.id,
          from: getHeader(headers, 'From'),
          subject: getHeader(headers, 'Subject'),
          listUnsubscribe: getHeader(headers, 'List-Unsubscribe'),
          date: getHeader(headers, 'Date') || new Date(Number(msg.internalDate)).toISOString(),
          body: content.text || msg.snippet || '',
          htmlBody: content.html || ''
        };
        const items = parseEmail(email);
        parsedAll.push(...items);
      }
    }

    const subscriptions = aggregateParsedSubscriptions(parsedAll);
    onProgress({
      phase: 'done',
      pct: 100,
      text: `Scanned ${ids.length} emails · found ${subscriptions.length} subscriptions`
    });

    return { scannedCount: ids.length, subscriptions };
  }

  /* Realistic Demo Emails (Apple App Store, Google Play Store, Pixiv, Stripe, Direct) */
  function buildDemoEmails() {
    const now = new Date();
    const daysAgo = (n) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
      return d.toISOString();
    };
    const daysAheadFormatted = (n) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    return [
      {
        id: 'demo-apple-1',
        from: 'Apple <no_reply@email.apple.com>',
        subject: 'Your receipt from Apple.',
        date: daysAgo(6),
        body: `Apple ID: user@gmail.com\nApp Store\n\niCloud+ with 200 GB of storage\nMonthly Subscription · Renews ${daysAheadFormatted(24)}\nHK$23.00\n\nDuolingo Super (1 Year)\nAnnual Subscription · Renews ${daysAheadFormatted(359)}\nHK$648.00\n\nManage your subscriptions: https://apps.apple.com/account/subscriptions`
      },
      {
        id: 'demo-apple-2',
        from: 'Apple <no_reply@email.apple.com>',
        subject: 'Your subscription is renewing soon',
        date: daysAgo(2),
        body: `App Store Subscription\n\nHeadspace: Meditation & Sleep\nFree Trial ends ${daysAheadFormatted(3)} — Renews for $12.99/month automatically unless canceled.`
      },
      {
        id: 'demo-gplay-1',
        from: 'Google Play <googleplay-noreply@google.com>',
        subject: 'Your Google Play Order Receipt from this month',
        date: daysAgo(12),
        body: `Order number: GPA.3391-8842-1094-55219\nItem: YouTube Premium (YouTube)\nPrice: HK$78.00/month\nAuto-renewing subscription\nNext billing date: ${daysAheadFormatted(18)}\nManage: https://play.google.com/store/account/subscriptions`
      },
      {
        id: 'demo-gplay-2',
        from: 'Google Play <googleplay-noreply@google.com>',
        subject: 'Your Google Play Order Receipt from last month',
        date: daysAgo(42),
        body: `Order number: GPA.3391-7710-2091-11820\nItem: YouTube Premium (YouTube)\nPrice: HK$78.00/month\nAuto-renewing subscription`
      },
      {
        id: 'demo-pixiv-1',
        from: 'pixiv <noreply@pixiv.net>',
        subject: 'pixiv Premium monthly payment receipt',
        date: daysAgo(8),
        body: `Thank you for using pixiv Premium.\nMonthly subscription billed: ¥550/month.\nRenews on ${daysAheadFormatted(22)}.\nCancel or manage subscription: https://www.pixiv.net/premium/cancel`
      },
      {
        id: 'demo-gplay-3',
        from: 'Google Play <googleplay-noreply@google.com>',
        subject: 'Your Google Play Order Receipt',
        date: daysAgo(9),
        body: `Order number: GPA.3388-1029-4410-99012\nItem: Google One (200 GB) (Google One)\nPrice: MOP$23.00/month\nAuto-renewing subscription\nRenewal date: ${daysAheadFormatted(21)}`
      },
      {
        id: 'demo-stripe-1',
        from: 'OpenAI <noreply@tm.openai.com>',
        subject: 'Your receipt from OpenAI',
        date: daysAgo(14),
        body: `ChatGPT Plus Subscription\nAmount paid: $20.00 USD\nMonthly plan · Renews on ${daysAheadFormatted(16)}\nManage billing: https://chatgpt.com/#settings/Subscription`
      },
      {
        id: 'demo-spotify-1',
        from: 'Spotify <no-reply@spotify.com>',
        subject: 'Your Spotify Premium receipt',
        date: daysAgo(19),
        body: `Thanks for staying with Spotify Premium.\nTotal: HK$68.00\nBilled monthly. Next billing date: ${daysAheadFormatted(11)}`
      },
      {
        id: 'demo-netflix-cancel',
        from: 'Netflix <info@account.netflix.com>',
        subject: 'Your Netflix membership has been canceled',
        date: daysAgo(3),
        body: `We're sorry to see you go. Your Netflix subscription has been canceled and will not auto-renew. Previous monthly plan: HK$88.00/month.`
      }
    ];
  }

  const api = {
    GMAIL_SCOPE,
    buildGmailQueries,
    parseEmail,
    aggregateParsedSubscriptions,
    resolveLinksForSubscription,
    requestGmailAccessToken,
    scanGmailInbox,
    buildDemoEmails
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.SubRadarGmail = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
