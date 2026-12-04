// Launch flow for /now-tv/ user tests: the splash (Figma: Fix issues, Splash Screen 1124:27052) on every launch, then a
// welcome popup (join, or browse first), the package picker, and a checkout whose main source of funds is the viewer's
// TrueOnline internet bill (or a TrueMoney QR). Shares app.js's globals; while an overlay is up, app.js hands it the
// remote keys (`OV`).
// the current NOW packages that play on a TV; the sport family from the clone catalog's Sport tiers. Each card reads top to
// bottom in the same order so they compare by position: who it's for (`who`; its colour from `tierOf`), price,
// screens (drawn as TVs), two lines on what's in it (`lines`; ENT299 starts "ทุกอย่างใน ENT199" instead of repeating
// it), partner apps (/img/packages/, optional tier label under the icon)
const TV_PLANS = [
  { id: 'ent199', name: 'ENT199', who: 'สำหรับคุณคนเดียว', price: 199, screens: 1, apps: [['netflix', 'Mobile']], lines: ['หนัง ซีรีส์ อนิเมะ', '13 ช่องชั้นนำ'] },
  { id: 'ent299', name: 'ENT299', who: 'สำหรับครอบครัว', price: 299, screens: 2, rec: 'ยอดนิยม', apps: [['netflix', 'Mobile'], ['iqiyi'], ['wetv']], lines: ['ทุกอย่างใน ENT199', 'เพิ่ม iQIYI และ WeTV'] },
  // Football ฿199 (Thai League + futsal; football titles only), Sport ฿499, Sport 2 screens ฿699
  { id: 'football', name: 'FOOTBALL199', who: 'สำหรับแฟนบอลไทย', price: 199, screens: 1, sport: 1, foot: 1, apps: [], lines: ['ไทยลีกและฟุตซอล', '12 ช่องฟุตบอล'] },
  { id: 'sports', name: 'SPORTS499', who: 'สำหรับคอกีฬา', price: 499, screens: 1, sport: 1, rec: 'ยอดนิยม', apps: [], lines: ['กีฬาสดทุกลีก', 'มวยไทยทุกสัปดาห์'] },
  { id: 'sports2', name: 'SPORTS699', who: 'สำหรับคอกีฬาทั้งบ้าน', price: 699, screens: 2, sport: 1, apps: [], lines: ['กีฬาสดทุกลีก', 'ดูคนละแมตช์ได้'] },
  { id: 'max', name: 'MAX', who: 'บันเทิงและกีฬาครบ', price: 1599, screens: 4, rec: 'พรีเมียม', gold: 1, apps: [['netflix', 'Basic'], ['iqiyi'], ['wetv'], ['viu']], lines: ['รวม ENT + SPORTS', '60 ช่องชั้นนำ'] },
];
// the lines a pass lists (checkout): what's in it, then screens
const featsOf = p => [...p.lines, `ดูได้ ${p.screens} จอ`];
const TV_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8"/></svg>';
// Thai words the browser would split mid-word at a line end ("อนิ / เมะ")
const keep = t => esc(t).replace(/อนิเมะสุดฮิต|อนิเมะ/, w => `<span class="nw">${w}</span>`);
const cost = p => `${thb(p.price)}/เดือน`;
const TRUEONLINE = { account: '103-560-888', name: 'อินเทอร์เน็ตบ้าน True Online' };
const QR_MINUTES = 5;        // the QR's countdown
const QR_PAID_MS = 8000;     // the test has no real payment: the QR "gets paid" after this long
const thb = n => `฿${n.toLocaleString('en-US')}`;
const check = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

let OV = null;          // the overlay that has the remote: { el, items(), i, ok(), back(), cols }
let SUB = null;         // the plan bought in this session

// an overlay: its focusable entries are [data-f] in order; arrows move along them (left/right too, for button rows)
function overlay(html, cls, handlers) {
  clearToast();
  const el = document.createElement('section');
  el.className = `ov ${cls}`;
  el.innerHTML = html;
  $('#stage').appendChild(el);
  const ov = { el, i: 0, ...handlers };
  ov.items = () => [...el.querySelectorAll('[data-f]')];
  ov.paint = () => { ov.items().forEach((x, j) => x.classList.toggle('focus', j === ov.i)); if (ov.onFocus) ov.onFocus(ov.i); };
  ov.move = (dx, dy) => { ov.i = Math.max(0, Math.min(ov.items().length - 1, ov.i + (dx || dy))); ov.paint(); };
  ov.close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 250); if (OV === ov) OV = ov.under || null; if (OV) OV.paint(); };
  ov.under = OV;
  // later overlays always stack on top (the player under the plans it opened, the plans under checkout)
  for (let o = OV, n = 1; ; o = o.under, n++) if (!o) { el.style.zIndex = 20 + n; break; }
  OV = ov;
  requestAnimationFrame(() => el.classList.add('on'));
  ov.paint();
  return ov;
}
const closeAll = () => { while (OV) OV.close(); };

// ---- splash (splash.js): shown by index.html from the first frame; leaves once the home is drawn and the splash has
// played through (SPLASH_GO: its length, once it starts)
function endSplash(ready) {
  SPLASH_GO.then(ms => {
    const t0 = performance.now();
    ready.then(() => setTimeout(() => {
      // the login screen goes up under the splash before it fades, so the home never shows through for a frame
      if (!LOGGED_IN) login();
      $('#splash').classList.add('out');
      setTimeout(() => { $('#splash').remove(); if (LOGGED_IN && !OV) welcome(); }, 400);
    }, Math.max(0, ms - (performance.now() - t0))));
  });
}

// ---- login (Figma: Fix issues, Login บน TrueID Box 1167:30596): the TrueID account already signed in on the box stays
// at left the whole time ("sign in with this account", focused); → reaches ใช้บัญชี TrueID อื่น at right, and OK on it
// reveals the QR to scan with the NOW app (counts down 05:00, then an error tile that OK refreshes; Back hides it again).
// ?account=none = no account on the box: only the QR card, already showing. The phone "scans" QR_PAID_MS after the QR
// shows, or at once with OK / a click on it / the demo bar's สแกน QR. เปลี่ยนภาษา switches the copy TH/EN. Every launch
// starts signed out unless ?login=skip
let LOGGED_IN = new URLSearchParams(location.search).get('login') === 'skip';
const BOX_ACCOUNT = new URLSearchParams(location.search).get('account') !== 'none';
const BOX_PHONE = '098-765-4321';   // the TrueID account signed in on the box, shown in full
const LOGIN_COPY = {
  th: { title: 'เลือกบัญชีเพื่อเข้าสู่ระบบ', desc: 'เราพบบัญชี TrueID บนกล่องนี้', btn: 'กด <i class="okkey">OK</i> ครั้งเดียวก็เข้าสู่ระบบได้ทันที',
    or: 'หรือ', qr: BOX_ACCOUNT ? 'ใช้เบอร์โทรศัพท์อื่น' : 'เข้าสู่ระบบด้วย TrueID',
    qrDesc: 'สแกนด้วยกล้องมือถือหรือแอปใดก็ได้<br>แล้วเข้าสู่ระบบ TrueID บนมือถือ', show: 'แสดง QR Code', pick: 'สแกน QR ด้วยกล้องมือถือ<br>หรือแอปใดก็ได้',
    err: 'QR Code หมดอายุ กด OK เพื่อรับใหม่', lang: 'เปลี่ยนภาษา', ok: 'เข้าสู่ระบบสำเร็จ', wait: 'กำลังเข้าสู่ระบบ…', need: 'เข้าสู่ระบบก่อนเพื่อเริ่มใช้งาน' },
  en: { title: 'Select an account to sign in', desc: 'We found a TrueID account on this box', btn: 'One press of <i class="okkey">OK</i> and you’re in',
    or: 'Or', qr: BOX_ACCOUNT ? 'Use another phone number' : 'Sign in with TrueID',
    qrDesc: 'Scan with your phone camera or any app,<br>then sign in to TrueID on your phone', show: 'Show QR code', pick: 'Scan the QR code with your<br>phone camera or any app',
    err: 'QR code expired. Press OK to refresh.', lang: 'Language', ok: 'Logged in', wait: 'Signing in…', need: 'Please log in to continue' },
};
let scanLogin = null;   // the open login's "phone scanned the QR" (the demo bar's สแกน QR)
// the backdrop: two slanted rows of the trending series and movies (TRENDING: the feed's Top 10 TV and movie shelves,
// the Trending Series / Trending Movies rails, one of each in turn), or the Figma's static image if the feed didn't load
const LOGIN_COLS = 9;
const loginBg = () => TRENDING.length < LOGIN_COLS * 2 ? '<img src="img/login-bg.png" alt="">'
  : `<div class="lg-wall">${TRENDING.slice(0, LOGIN_COLS * 2).map(it => `<img src="${esc(it.poster)}" alt="">`).join('')}</div>`;
function upgradeLoginBg() {
  const bg = document.querySelector('.login .lg-bg');
  if (bg && !bg.querySelector('.lg-wall') && TRENDING.length >= LOGIN_COLS * 2) bg.innerHTML = loginBg();
}
function login() {
  let lang = 'th', left = QR_MINUTES * 60, busy = false, scanT = 0, shown = false, lastCard = 0;
  const ov = overlay(`<div class="login${BOX_ACCOUNT ? '' : ' solo'}"><div class="lg-bg">${loginBg()}</div>
    <img class="lg-logo" src="img/now-logo.svg?v=2" width="158" height="90" alt="TrueVisions NOW">
    <div class="lg-cards">
      ${BOX_ACCOUNT ? `<div class="lg-card lg-acct"><div class="lg-head"><h2 data-c="title"></h2><p data-c="desc"></p></div>
        <div class="lg-box"><div class="lg-id"><img src="img/trueid.png" width="80" height="80" alt=""><div><span>TrueID</span><b>${BOX_PHONE}</b></div></div>
          <span class="lg-btn" data-f data-c="btn"></span></div></div>
      <div class="lg-or"><i></i><span data-c="or"></span><i></i></div>` : ''}
      <div class="lg-card lg-qr" data-f><div class="lg-head"><h3 data-c="qr"></h3><p data-c="qrDesc"></p><p class="lg-sub" data-c="pick"></p></div>
        <i class="lg-pick"><i class="lg-phone"><i class="lg-finder"><svg class="lg-glyph" viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg><i class="lg-scan"></i></i></i></i><span class="lg-show" data-c="show"></span>
        <div class="lg-code"><div class="lg-tile">${qrSvg(77)}<div class="lg-err"><img src="img/refresh.svg" width="59" height="59" alt=""><span data-c="err"></span></div>
          <i class="lg-done">${check}</i></div><span class="lg-time">05:00</span></div></div>
    </div>
    <div class="lg-lang" data-f><img src="img/language.svg" width="24" height="24" alt=""><span data-c="lang"></span></div></div>`, 'loginov', {
    ok() {
      if (busy) return;
      const f = ov.items()[ov.i];
      if (f.matches('.lg-lang')) { lang = lang === 'th' ? 'en' : 'th'; return copy(); }
      if (f.matches('.lg-btn')) { busy = true; f.textContent = LOGIN_COPY[lang].wait; return setTimeout(() => finish(), 900); }
      if (!shown) return reveal(true);
      if (!left) return refresh();
      scan();
    },
    back() { if (shown && BOX_ACCOUNT && !busy) reveal(false); else toast(LOGIN_COPY[lang].need); },
    // the two cards side by side, the language button under them; up returns to the card you came from
    move(dx, dy) {
      const n = ov.items().length - 1;   // the language button is last
      if (dy > 0) ov.i = n; else if (dy < 0) ov.i = lastCard; else if (ov.i < n && dx) ov.i = dx > 0 ? n - 1 : 0;
      ov.paint();
    },
    onFocus(i) { if (i < this.items().length - 1) lastCard = i; },
  });
  const root = ov.el.querySelector('.login');
  // the QR card is a menu entry until OK picks it: then a fresh code, and the phone scans it after QR_PAID_MS
  function reveal(on) {
    shown = on;
    root.classList.toggle('qr', on);
    clearTimeout(scanT); scanT = 0;
    if (on) { refresh(); scanT = setTimeout(scan, QR_PAID_MS); }
  }
  const copy = () => ov.el.querySelectorAll('[data-c]').forEach(e => { e.innerHTML = LOGIN_COPY[lang][e.dataset.c]; });
  const clock = () => { ov.el.querySelector('.lg-time').textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; };
  const refresh = () => { left = QR_MINUTES * 60; ov.el.querySelector('.lg-qr').classList.remove('expired'); clock(); };
  const tick = setInterval(() => {
    if (busy || !left || !shown) return;
    left--; clock();
    if (!left) { ov.el.querySelector('.lg-qr').classList.add('expired'); clearTimeout(scanT); scanT = 0; }
  }, 1000);
  const finish = () => { clearInterval(tick); clearTimeout(scanT); scanLogin = null; LOGGED_IN = true; ov.close(); welcome(); };
  // the phone scans: the QR card ticks, then the app opens
  function scan() {
    if (busy || OV !== ov) return;
    if (!shown) reveal(true);
    busy = true;
    if (!left) refresh();
    ov.i = ov.items().length - 2; ov.paint();
    ov.el.querySelector('.lg-qr').classList.add('ok');
    ov.el.querySelector('.lg-time').textContent = LOGIN_COPY[lang].ok;
    setTimeout(finish, 1400);
  }
  scanLogin = scan;
  copy();
  if (!BOX_ACCOUNT) reveal(true);
}

const FREE_PLAN = { id: 'free', name: 'NOW Free', price: 0, feats: [] };   // everyone without a telco bundle starts here
// test case: the free pack plays titles with an ad break first, or (no ads) plays nothing but free-to-air channels, so
// watch on a title goes straight to the plans for it (the paywall)
const ADS_CASES = { on: 'ฟรีแบบมีโฆษณา', off: 'ไม่มีโฆษณา · เจอหน้าสมัครแทน' };
let ADS = ADS_CASES[new URLSearchParams(location.search).get('ads')] ? new URLSearchParams(location.search).get('ads') : 'on';
function setAds(v) {
  ADS = v;
  const u = new URL(location.href); u.searchParams.set('ads', v); history.replaceState(null, '', u);
  document.querySelectorAll('[data-ads]').forEach(b => b.classList.toggle('on', b.dataset.ads === v));
  toast(`เคสทดสอบ: ผู้ใช้ฟรี${ADS_CASES[v]}`);
}
document.querySelectorAll('[data-ads]').forEach(b => b.classList.toggle('on', b.dataset.ads === ADS));

// ---- shared purchase UI: every buy/claim screen is a pass for what you get (left) and a header, a panel and a CTA row
// (right); every scan uses the same QR block (tile, title, three steps, waiting + expiry line)
function passCard(p) {
  return `<div class="pass ${p.cls}"${p.hex ? ` style="--tier:${p.hex}"` : ''}><div class="pass-top"><img src="img/now-logo.svg?v=2" width="70" height="39.87" alt="NOW"></div>
    <b class="pass-name">${p.name}</b>
    <div class="pass-price"><b>${p.price}</b><span>${p.unit}</span></div>
    <ul>${p.feats.map(f => `<li>${check}<span>${keep(f)}</span></li>`).join('')}</ul>
    <div class="pass-cut"></div><p class="pass-foot">${p.foot}</p></div>`;
}
function qrBlock({ seed, logo, title, steps }) {
  return `<div class="qrb"><div class="qrp-code">${qrSvg(seed)}<img src="${logo}" alt=""></div>
    <div class="qrb-info"><b>${title}</b><ol>${steps.map(([k, t]) => `<li><i>${STEP_IC[k]}</i><span>${t}</span></li>`).join('')}</ol>
      <span class="qr-time"><i class="spin"></i><em></em></span></div></div>`;
}
// the QR block's status line: a spinner and the QR's expiry countdown; returns the interval
function qrWait(root) {
  let left = QR_MINUTES * 60;
  const tick = () => { const t = root.querySelector('.qr-time em'); if (t) t.textContent = `QR หมดอายุใน ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; left--; };
  tick();
  return setInterval(tick, 1000);
}

// ---- Telco Privilege: the TrueID account's telco bundles, checked in the background at sign-in. The demo account's
// bundles: ?telco=one|many|none
const TELCO_PACKS = [
  { name: 'สิทธิ์ลูกค้าทรูมูฟ เอช 5G', src: 'มือถือ True 5G Max Speed 1199 · 096-609-7705', plan: 'ent299' },
  { name: 'สิทธิ์ทรูออนไลน์ Gigatex', src: `อินเทอร์เน็ตบ้าน 1 Gbps · บัญชี ${TRUEONLINE.account}`, plan: 'max' },
];
const telcoFor = q => q === 'many' ? TELCO_PACKS : q === 'none' ? [] : TELCO_PACKS.slice(0, 1);
let TELCO_CASE = new URLSearchParams(location.search).get('telco') || 'none', TELCO = telcoFor(TELCO_CASE);
// the demo bar's case switch: kept in the URL so เริ่มใหม่ (reload) keeps it
function setTelco(q) {
  TELCO_CASE = q; TELCO = telcoFor(q);
  const u = new URL(location.href); u.searchParams.set('telco', q); history.replaceState(null, '', u);
  document.querySelectorAll('[data-telco]').forEach(b => b.classList.toggle('on', b.dataset.telco === q));
  toast(`เคสทดสอบ: ${q === 'many' ? 'บัญชีมี 2 สิทธิ์' : q === 'none' ? 'บัญชีไม่มีสิทธิ์' : 'บัญชีมี 1 สิทธิ์'} · มีผลเมื่อกดเริ่มใหม่`);
}
document.querySelectorAll('[data-telco]').forEach(b => b.classList.toggle('on', b.dataset.telco === TELCO_CASE));
const packPlan = p => TV_PLANS.find(x => x.id === p.plan);
const kindOf = pl => pl.gold ? 'max' : pl.sport ? 'sport' : 'ent';
// after sign-in the TrueID account is checked in the background: a bundle is switched on by itself and announced in a
// popup (the telco photo at left); with more than one the widest plan is the one that counts (MAX covers everything). No
// bundle -> no popup at all: the viewer starts on the free tier (with ads) and meets the plans when a title needs one
function welcome() {
  if (!TELCO.length) { SUB = FREE_PLAN; return toast(ADS === 'on' ? 'คุณกำลังดูแบบฟรี มีโฆษณาคั่น · สมัครแพ็กเกจได้ทุกเมื่อ' : 'ดูช่องฟรีทีวีได้เลย · สมัครแพ็กเกจเพื่อดูหนังและซีรีส์'); }
  SUB = TELCO.map(packPlan).sort((p, q) => q.price - p.price)[0];
  // a present on first sign-in: the box wobbles, the lid pops with confetti, the plan's ticket rises out of it, then one
  // line on where it's from and one button. Several bundles: the widest plan is the gift, the rest a small "+ n" line
  const plan = SUB, src = TELCO.find(p => packPlan(p) === plan) || TELCO[0], more = TELCO.length - 1, tier = tierOf(plan);
  const ov = overlay(`<div class="gift" style="--tier:${tier}">
      <div class="gift-stage"><div class="burst">${confetti(tier, 1.05)}${confetti(tier, 1.9, 36)}</div>
        <div class="gift-card"><img src="img/now-logo.svg?v=2" width="88" height="50" alt="TrueVisions NOW"><b>${plan.name}</b><span>ดูได้ไม่มีโฆษณา</span></div>
        <div class="gift-box"><i class="gb-lid"></i><i class="gb-body"></i></div></div>
      <p class="gift-kicker rise" style="--d:1.5s">ของขวัญจากทรูสำหรับคุณ</p>
      <h2 class="rise" style="--d:1.6s">ดู ${plan.name} ฟรี</h2>
      <p class="gift-src rise" style="--d:1.7s">${esc(src.name)}${more ? ` · และอีก ${more} สิทธิ์` : ''}</p>
      <div class="obtn buy rise" style="--d:1.85s" data-f>เริ่มดูเลย</div></div>`, 'offer gift-ov', {
    ok() { this.close(); },
    back() { this.close(); },
  });
  return ov;
}
// ---- package picker: cards carry a tier colour and icon (ENT white, ENT299 magenta, SPORTS green, MAX gold); the focused
// plan's tier colour lights the page
// a plan's colour, the same rule for entertainment and sport: the recommended one magenta, MAX gold, the rest grey
const tierOf = p => p.gold ? '#f5c518' : p.rec ? '#fb008d' : '#d1d1d1';
// the plans that unlock a title: sport (live events, sports genre) -> SPORTS and MAX; everything else -> ENT199, ENT299
// and MAX. No title (the launch popup) -> every plan
// channels are sport by name (the feed has no genre for them); live events count as sport
const SPORT_CH = /sport|bein|spotv|tennis|golf|premier|football|motogp|ball|ฟุตบอล|มวย/i;
// (channels can carry a start date too, so a channel is told apart by being on the Live TV shelf, not by `start`)
const isChannel = it => CHANNELS.some(c => c.id === it.id);
const isSport = it => it.type === 'tvs-live' ? (it.start && !isChannel(it) ? true : SPORT_CH.test(it.t)) : ((DETAILS[it.id] || {}).genres || it.genres || []).includes('sports');
// the Football plan only unlocks football (Thai League, futsal...), by title
const FOOTBALL = /football|ฟุตบอล|ฟุตซอล|futsal|ไทยลีก|thai league|premier league|\bbein\b|\bball\b|\buefa\b|คัพ ออฟ เนชันส์|cup of nations/i;
const plansFor = it => it ? TV_PLANS.filter(p => p.gold || !!p.sport === isSport(it) && (!p.foot || FOOTBALL.test(it.t))) : TV_PLANS;
// the viewer's pack unlocks this title; the free pack plays everything but sport and paid channels, with ads (with
// ?ads=off, only free-to-air channels)
const covers = it => (it.type === 'tvs-live' && !it.pay) || !!SUB && (   // free-to-air channels need no pack
  SUB === FREE_PLAN ? ADS === 'on' && !isSport(it) && !it.pay : plansFor(it).includes(SUB));
const PK_FIT = 3;      // plan cards that fit beside the poster; more scroll as a carousel
let BUY_FOR = null;     // the title the viewer was trying to watch when the purchase flow opened
// opened from a title, its poster stays on the left so the viewer keeps sight of what they're buying for; the plans
// take the rest. Focus starts on ENT299, or SPORTS for sport
function packages(it) {
  BUY_FOR = it || null;
  const plans = plansFor(it);
  const card = p => `<div class="pk${p.gold ? ' gold' : ''}${p.rec ? ' has-rec' : ''}" style="--tier:${tierOf(p)}" data-f>${p.rec ? `<i class="pk-rec">${p.rec}</i>` : ''}
      <div class="pk-body"><b class="pk-name">${p.name}</b><span class="pk-who">${p.who}</span>
      <div class="pk-price"><b>${thb(p.price)}</b><span>/เดือน</span></div>
      <div class="pk-screens">${TV_IC}<span>${p.screens > 1 ? `ดูพร้อมกัน ${p.screens} จอ` : 'ดูได้ 1 จอ'}</span></div>
      <ul>${p.lines.map(f => `<li>${check}<span>${keep(f)}</span></li>`).join('')}</ul>
      <div class="pk-apps">${p.apps.map(([a, tier]) => `<span><img src="/img/packages/${a}.${a === 'netflix' ? 'svg' : 'png'}" alt="${a}">${tier ? `<em>${tier}</em>` : ''}</span>`).join('')}</div>
      <div class="pk-go">เลือก ${p.name}<i>›</i></div></div></div>`;
  // the title's poster, whole, in a column at left with its name and genre right under it; a blur of it tints the page
  const ov = overlay(`<div class="ov-page packs-page${it ? ' for' : ''}"${it ? ` style="--art:url('${titleArt(it).art}')"` : ''}>${it ? titleSide(it) : ''}
    <div class="pk-head"><h2>เลือกแพ็กเกจ</h2><p class="ov-sub">ไม่มีโฆษณา · ต่ออายุทุกเดือน ยกเลิกได้ทุกเมื่อ</p></div>
    ${it ? '<div class="pk-view">' : ''}<div class="pk-row n${plans.length}">${plans.map(card).join('')}</div>${it ? '</div>' : ''}
    ${it && plans.length > PK_FIT ? `<div class="pk-dots">${plans.map(() => '<i></i>').join('')}</div>` : ''}</div>`, 'packs', {
    ok() { checkout(plans[this.i]); },
    back() { this.close(); },
  });
  // the page glows in the focused plan's tier colour
  // the page glows in the focused plan's tier colour; past PK_FIT cards the row slides so the focused one and its
  // neighbours show (focus on the 2nd..: one card of context on its left)
  ov.onFocus = i => {
    const tier = getComputedStyle(ov.items()[i]).getPropertyValue('--tier');
    ov.el.querySelector('.packs-page').style.setProperty('--glow', tier);
    const view = ov.el.querySelector('.pk-view'), n = plans.length;
    if (!view || n <= PK_FIT) return;
    const shift = Math.max(0, Math.min(i - 1, n - PK_FIT)), step = ov.items()[0].offsetWidth + 24;
    view.querySelector('.pk-row').style.transform = `translateX(${-shift * step}px)`;
    view.classList.toggle('more-l', shift > 0);
    view.classList.toggle('more-r', shift < n - PK_FIT);
    const dots = ov.el.querySelector('.pk-dots');
    dots.style.top = `${view.offsetTop + view.offsetHeight - 8}px`;
    dots.style.setProperty('--dot', tier);
    dots.querySelectorAll('i').forEach((d, j) => d.classList.toggle('on', j === i));
  };
  ov.i = Math.max(0, plans.findIndex(p => p.id === (it && isSport(it) ? 'sports' : 'ent299')));
  ov.paint();
}
// the title being bought for: its poster (live titles: landscape art) and what it is
function titleArt(it) {
  const d = DETAILS[it.id] || {};
  return { wide: it.type === 'tvs-live' || !it.poster, art: it.type === 'tvs-live' ? artFor(it) : it.poster || it.land,
    what: it.type === 'tvs-live' ? (isChannel(it) ? 'ช่องทีวี' : 'ถ่ายทอดสด') : (d.genres || it.genres || []).slice(0, 2).map(g => GENRE_TH[g] || g).join(' · ') };
}
// the poster column (plans page, and checkout's left side in the title summary); `head` goes above the poster, `foot`
// under the name
// so the purchase doesn't read as buying one title: a few trending titles lie scattered under it (other paid live
// events for sport, the Top 10 shelves otherwise), with one line saying there's more
const STACK = 4;
function stackFor(it, wide) {
  const pool = isSport(it) ? LIVE_EVENTS : TRENDING;
  return pool.filter(x => x.id !== it.id).map(x => wide ? x.land : x.poster).filter(Boolean).slice(0, STACK);
}
// the title on top of its pile
function pile(it) {
  const { art } = titleArt(it), wide = titleArt(it).wide;
  return `<div class="pk-stack">${stackFor(it, wide).map((a, n) => `<img class="bk f${n + 1}" src="${a}" alt="">`).join('')}<img class="front" src="${art}" alt=""></div>`;
}
function titleSide(it, foot = '', head = '', lead = 'สมัครเพื่อดู') {
  const { wide } = titleArt(it), more = stackFor(it, wide).length;
  return `<div class="pk-side${wide ? ' wide' : ''}">${head}${pile(it)}
    <span>${lead}</span><b>${esc(it.t).split(' ').map(w => `<span class="nw">${w}</span>`).join(' ')}</b>
    ${more ? `<i class="pk-more">${isSport(it) ? 'พร้อมกีฬาสดอีกเพียบทุกสัปดาห์' : 'พร้อมหนังและซีรีส์อีกมากมาย'}</i>` : ''}${foot}</div>`;
}
// art for a live title: events have their own; channels have none in the feed, so sport channels borrow a live sport
// event's and the rest a feed title's (k picks which, so neighbouring channels differ)
function artFor(c, k = CHANNELS.findIndex(x => x.id === c.id)) {
  if (!isChannel(c)) return c.land || c.poster;
  const pool = SPORT_CH.test(c.t) ? LIVE_EVENTS : FEED_ITEMS.filter(x => x.land);
  return (pool[(Math.max(0, k) * 7 + 3) % Math.max(1, pool.length)] || {}).land || c.land;
}

// ---- checkout: the plan as a NOW pass at left; at right a preview of next month's TrueOnline bill with the plan added,
// the primary CTA (focused) confirms it, focusing the secondary swaps the preview for a TrueMoney QR, T&C a minor link. TrueMoney shows its QR in place with a countdown and three steps (scan, pay, watch); the test marks it paid.
const STEP_IC = {
  scan: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="13" y="4" width="22" height="40" rx="4"/><path d="M19 15h4v4h-4zM25 15h4v4h-4zM19 21h4v4h-4zM27 23v2h2"/><path d="M21 38h6"/></svg>',
  pay: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="13" y="4" width="22" height="40" rx="4"/><path d="m18 22 4 4 8-8"/><path d="M18 33h12"/></svg>',
  watch: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="40" height="26" rx="3"/><path d="M16 42h16"/><path d="m21 16 8 5-8 5z" fill="currentColor"/></svg>',
};
// the other ways to pay: each is a QR on the TV, scanned with the phone (a card is typed on the phone's payment page, not
// with the remote)
const PAY_ALT = [
  { id: 'truemoney', t: 'TrueMoney', logo: '/img/cp/truemoney.png', seed: 1, done: 'TrueMoney', hint: 'สแกน QR บนจอด้วยแอป TrueMoney',
    get sub() { return TMN_BOUND ? `วอลเล็ต ${TMN_WALLET}` : ''; },
    steps: [['scan', 'สแกนด้วยแอป TrueMoney'], ['pay', 'ยืนยันบนมือถือ'], ['watch', 'ดูบนทีวีได้ทันที']] },
  { id: 'promptpay', sub: 'ทุกธนาคาร', t: 'พร้อมเพย์', logo: 'img/pay-promptpay.svg', seed: 2, done: 'พร้อมเพย์', hint: 'สแกน QR บนจอด้วยแอปธนาคาร',
    steps: [['scan', 'สแกนด้วยแอปธนาคาร'], ['pay', 'ยืนยันในแอป'], ['watch', 'ดูบนทีวีได้ทันที']] },
  { id: 'card', sub: 'สแกน QR หรือกรอกบนทีวี', t: 'บัตรเครดิต / เดบิต', logo: 'img/pay-card.svg', seed: 3, done: 'บัตรเครดิต/เดบิต', hint: 'สแกน QR เพื่อกรอกบัตรบนมือถือ',
    steps: [['scan', 'สแกนเพื่อเปิดหน้าชำระเงิน'], ['pay', 'กรอกบัตรและ OTP'], ['watch', 'ดูบนทีวีได้ทันที']] },
];
// two checkout styles for user tests (demo bar ชำระเงิน, ?checkout=list|simple):
//   list   = the plan pass + one column of payment rows; the focused row opens in place (bill or QR)
//   simple = one decision: the plan and a big ยืนยัน · เพิ่มในบิลทรูออนไลน์; "ชำระด้วยวิธีอื่น" opens the other methods
//            as a list on their own screen
//   pin    = simple, then a 4-digit TrueID PIN on an on-screen keypad before the bill is charged (Roku Pay / carrier billing)
//   approve= simple, then "confirm on your phone": a TrueID app push to approve, a QR as fallback (Apple TV's pattern)
//   handoff= no payment on the TV at all: one QR, the whole purchase finishes on the phone (Max / Netflix sign-in pattern)
const CHECKOUT_STYLES = { list: 'รายการ', simple: 'ขั้นตอนเดียว', pin: 'ยืนยัน PIN', approve: 'ยืนยันบนมือถือ', handoff: 'สมัครบนมือถือ' };
let CHECKOUT_STYLE = CHECKOUT_STYLES[new URLSearchParams(location.search).get('checkout')] ? new URLSearchParams(location.search).get('checkout') : 'list';
function setCheckout(v) {
  CHECKOUT_STYLE = v;
  const u = new URL(location.href); u.searchParams.set('checkout', v); history.replaceState(null, '', u);
  document.querySelectorAll('[data-checkout]').forEach(b => b.classList.toggle('on', b.dataset.checkout === v));
  toast(`เคสทดสอบ: หน้าชำระเงินแบบ${CHECKOUT_STYLES[v]}`);
}
document.querySelectorAll('[data-checkout]').forEach(b => b.classList.toggle('on', b.dataset.checkout === CHECKOUT_STYLE));

// TrueOnline bill: linked to the TrueID account, or not yet (?bind=no, demo bar บิลทรู): then OK first asks for the
// circuit number and Thai ID (`bindForm`) and the row shows the linked account after
let BOUND = new URLSearchParams(location.search).get('bind') !== 'no';
function setBind(v) {
  BOUND = v === 'yes';
  const u = new URL(location.href); u.searchParams.set('bind', v); history.replaceState(null, '', u);
  document.querySelectorAll('[data-bind]').forEach(b => b.classList.toggle('on', b.dataset.bind === v));
  toast(`เคสทดสอบ: บิลทรูออนไลน์${BOUND ? 'เชื่อมบัญชีแล้ว' : 'ยังไม่เชื่อมบัญชี'}`);
}
document.querySelectorAll('[data-bind]').forEach(b => b.classList.toggle('on', b.dataset.bind === (BOUND ? 'yes' : 'no')));
// TrueMoney wallet linked to the TrueID account (?tmn=no, demo bar ทรูมันนี่): then it pays like the bill, one OK, no QR
const TMN_WALLET = '098-•••-4321';
let TMN_BOUND = new URLSearchParams(location.search).get('tmn') !== 'no';
function setTmn(v) {
  TMN_BOUND = v === 'yes';
  const u = new URL(location.href); u.searchParams.set('tmn', v); history.replaceState(null, '', u);
  document.querySelectorAll('[data-tmn]').forEach(b => b.classList.toggle('on', b.dataset.tmn === v));
  toast(`เคสทดสอบ: TrueMoney ${TMN_BOUND ? 'เชื่อมวอลเล็ตแล้ว' : 'ยังไม่เชื่อมวอลเล็ต'}`);
}
document.querySelectorAll('[data-tmn]').forEach(b => b.classList.toggle('on', b.dataset.tmn === (TMN_BOUND ? 'yes' : 'no')));
const billMethod = () => ({ id: 'trueonline', logo: 'img/pay-trueonline.svg', mark: 1, t: 'บิลทรูออนไลน์', sub: BOUND ? `บัญชี ${TRUEONLINE.account}` : 'ยังไม่ได้เชื่อมบัญชี', tag: 'แนะนำ' });
// TrueMove H: direct carrier billing, the way app stores charge Thai mobile numbers: the number, then an SMS OTP that
// also confirms the charge; postpaid lines pay on the next bill, prepaid from the balance (`truemoveForm`)
const TRUEMOVE = { id: 'truemove', logo: 'img/pay-truemoveh.svg', mark: 1, t: 'บิลทรูมูฟ เอช', sub: 'รายเดือนหรือเติมเงิน · ยืนยันด้วย OTP' };
const planPass = plan => { const k = kindOf(plan);
  return passCard({ cls: `${k}${plan.rec && !plan.gold ? ' rec' : ''}`, name: plan.name, price: thb(plan.price), unit: '/เดือน',
    feats: featsOf(plan), foot: 'ต่ออายุทุกเดือน · ยกเลิกได้ทุกเมื่อ' }); };
// checkout's left side, a test option (demo bar ฝั่งซ้าย, ?summary=pass|title): pass = the plan's NOW pass with its
// benefits; title = the title being bought for carries on from the plans page, the plan shrunk to one line under it
// (they've just picked it, no need to sell it again). With no title it's always the pass
const SUMMARIES = { pass: 'บัตรแพ็กเกจ', title: 'เรื่องที่เลือก' };
let SUMMARY = SUMMARIES[new URLSearchParams(location.search).get('summary')] ? new URLSearchParams(location.search).get('summary') : 'title';
function setSummary(v) {
  SUMMARY = v;
  const u = new URL(location.href); u.searchParams.set('summary', v); history.replaceState(null, '', u);
  document.querySelectorAll('[data-summary]').forEach(b => b.classList.toggle('on', b.dataset.summary === v));
  toast(`เคสทดสอบ: หน้าชำระเงินแสดง${SUMMARIES[v]}`);
}
document.querySelectorAll('[data-summary]').forEach(b => b.classList.toggle('on', b.dataset.summary === SUMMARY));
// the plan as one line in its colour (title summary, PIN, approve-on-phone)
const planChip = plan => `<div class="co-plan" style="--tier:${tierOf(plan)}"><b>${plan.name}</b><span>${cost(plan)}</span></div>`;
// renewal, said once where the viewer pays (the pass says it in pass mode)
const RENEW = '<p class="co-renew">ดูได้ทันที · ต่ออายุอัตโนมัติทุกเดือน · ยกเลิกได้ทุกเมื่อ</p>';
const titleMode = () => SUMMARY === 'title' && BUY_FOR;
// checkout's left side: the title (title mode), or the plan's ticket, laid on the title's pile when bought for one so the
// story carries on from the plans page
// lead: the line over the title (the package page says it's ready instead)
const coSide = (plan, lead) => titleMode() ? `<div class="co-title">${titleSide(BUY_FOR, '', '', lead)}</div>`
  : BUY_FOR ? `<div class="co-pile${titleArt(BUY_FOR).wide ? ' wide' : ''}" style="--tier:${tierOf(plan)}">${pile(BUY_FOR)}${planPass(plan)}</div>` : planPass(plan);
// the checkout's heading; in title mode the plan and price sit right under it, unboxed (on a TV the top is read first:
// what you pay, then how)
const coHead = (plan, title) => `<h2>${title}</h2>${titleMode() ? `<div class="co-plan bare" style="--tier:${tierOf(plan)}"><b>${plan.name}</b><span>${cost(plan)}</span></div>${RENEW}` : ''}`;
const termsToast = () => toast('ต่ออายุอัตโนมัติทุกเดือน ยกเลิกได้ทุกเมื่อในการตั้งค่าบัญชี ไม่มีค่าธรรมเนียม');
// fills `el` with what a method does (the bill + confirm bar, or its QR) and starts the QR's wait; returns a stop function
function payBody(el, plan, id, finish) {
  const alt = PAY_ALT.find(p => p.id === id);
  if (id === 'truemoney' && TMN_BOUND) { el.innerHTML = '<div class="pgo">กด OK เพื่อยืนยัน · ตัดเงินจากวอลเล็ต TrueMoney</div>'; return () => {}; }
  if (id === 'truemove') { el.innerHTML = '<div class="pgo">กด OK เพื่อใส่เบอร์ · รับรหัส OTP ทาง SMS</div>'; return () => {}; }
  if (!alt) {
    el.innerHTML = `<div class="pgo">${BOUND ? 'กด OK เพื่อยืนยัน · รวมในบิลรอบถัดไป' : 'กด OK เพื่อเชื่อมบัญชีทรูออนไลน์'}</div>`;
    return () => {};
  }
  el.innerHTML = qrBlock({ seed: plan.price + alt.seed, logo: alt.logo, title: `สแกนจ่าย ${thb(plan.price)}`, steps: alt.steps });
  if (id === 'card') el.querySelector('.qrb-info').insertAdjacentHTML('beforeend', '<span class="qr-or">หรือกด <span class="k">OK</span> เพื่อกรอกบัตรด้วยรีโมท</span>');
  const timer = qrWait(el), paid = setTimeout(() => finish(alt.id), QR_PAID_MS);
  return () => { clearInterval(timer); clearTimeout(paid); };
}
const methodHead = m => `<div class="prow-head"><span class="plogo mark${m.mark ? ' word' : ''}"><img src="${m.logo}" alt=""></span><span><b>${m.t}</b>${m.sub ? `<em>${m.sub}</em>` : ''}</span>${m.tag ? `<i class="prow-tag">${m.tag}</i>` : ''}</div>`;
function checkout(plan) {
  if (CHECKOUT_STYLE === 'handoff') return checkoutHandoff(plan);
  if (CHECKOUT_STYLE !== 'list') return checkoutSimple(plan, CHECKOUT_STYLE === 'pin' ? pinConfirm : CHECKOUT_STYLE === 'approve' ? phoneApprove : null);
  return checkoutList(plan, [billMethod(), TRUEMOVE, ...PAY_ALT]);
}

// list: one column of payment rows; the focused row opens in place, so the eye stays on the focus
function checkoutList(plan, methods, title = 'เลือกวิธีชำระเงิน') {
  let pay = null, stop = () => {};
  const ov = overlay(`<div class="ov-page co">${coSide(plan)}
    <div class="co-main">${coHead(plan, title)}
      <div class="plist">${methods.map(m => `<div class="prow ${m.id === 'trueonline' ? 'main' : ''}" data-f data-pay="${m.id}">${methodHead(m)}<div class="prow-body"></div></div>`).join('')}</div>
      <a class="co-terms" data-f data-terms>อ่านเงื่อนไขการใช้บริการ</a></div></div>`, 'checkout', {
    ok() {
      const x = this.items()[this.i];
      if (x.dataset.terms) return termsToast();
      if (x.dataset.pay === 'trueonline') return BOUND ? finish('trueonline') : bindForm(plan, relink);
      if (x.dataset.pay === 'truemove') return truemoveForm(plan);
      if (x.dataset.pay === 'truemoney' && TMN_BOUND) return finish('truemoney');
      if (x.dataset.pay === 'card') return cardForm(plan);
      toast(PAY_ALT.find(p => p.id === x.dataset.pay).hint);
    },
    back() { stop(); this.close(); },
  });
  const finish = how => { stop(); if (OV === ov) { ov.close(); while (OV && OV.el.classList.contains('checkout')) OV.close(); done(plan, how); } };
  // linked: the bill row shows the account and its confirm bar
  const relink = () => { const row = ov.el.querySelector('[data-pay="trueonline"]'); if (!row) return;
    row.querySelector('.prow-head').outerHTML = methodHead(billMethod()); pay = null; ov.onFocus(ov.i); };
  ov.onFocus = i => {
    const p = ov.items()[i].dataset.pay || null;
    if (p === pay) return;
    pay = p; stop(); stop = () => {};
    ov.el.querySelectorAll('.prow-body').forEach(b => { b.innerHTML = ''; });
    if (p) stop = payBody(ov.el.querySelector(`[data-pay="${p}"] .prow-body`), plan, p, finish);
  };
  ov.paint();
}

// simple: the plan, one big confirm on the bill, and a quiet way out to the other methods
function checkoutSimple(plan, confirm) {
  const ov = overlay(`<div class="ov-page co co-simple">${coSide(plan)}
    <div class="co-main">${coHead(plan, 'ยืนยันการสมัคร')}
      <div class="sbill"><div class="bill-head"><span class="plogo mark"><img src="img/pay-trueonline.svg" alt="TrueOnline"></span><div><b>รวมในบิลทรูออนไลน์รอบถัดไป</b><span>${BOUND ? `บัญชี ${TRUEONLINE.account}` : 'ยังไม่ได้เชื่อมบัญชี · กด ยืนยัน เพื่อเชื่อม'}</span></div></div></div>
      <div class="obtn buy sgo" data-f>ยืนยัน</div>
      <div class="obtn alt sgo" data-f>ชำระด้วยวิธีอื่น</div>
      <a class="co-terms" data-f data-terms>อ่านเงื่อนไขการใช้บริการ</a></div></div>`, 'checkout', {
    ok() {
      if (this.i === 0) {
        if (!BOUND) return bindForm(plan, () => { ov.el.querySelector('.bill-head span').textContent = `บัญชี ${TRUEONLINE.account}`; });
        if (confirm) return confirm(plan); this.close(); return done(plan, 'trueonline');
      }
      if (this.i === 1) return checkoutList(plan, [TRUEMOVE, ...PAY_ALT], 'ชำระด้วยวิธีอื่น');
      termsToast();
    },
    back() { this.close(); },
  });
}

// the step after ยืนยัน in the pin/approve styles closes every checkout screen and celebrates
const buyOnBill = plan => { while (OV && /checkout|confirm/.test(OV.el.className)) OV.close(); done(plan, 'trueonline'); };

// pin: 4 digits on a 3×4 keypad (arrows move, OK presses; the remote's number keys type directly). Any 4 digits pass
// in the test
function pinConfirm(plan) {
  let pin = '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  const ov = overlay(`<div class="cf-card"><img src="/img/cp/true.png" alt="" class="cf-logo"><h2>ใส่ PIN TrueID เพื่อยืนยัน</h2>
      ${planChip(plan)}<p class="cf-bill">รวมในบิลทรูออนไลน์ · บัญชี ${TRUEONLINE.account}<br>ต่ออายุอัตโนมัติทุกเดือน · ยกเลิกได้ทุกเมื่อ</p>
      <div class="pin-dots">${[0, 1, 2, 3].map(() => '<i></i>').join('')}</div>
      <div class="pad">${keys.map(k => `<div class="pk-key${k === 'ok' ? ' go' : ''}" data-f data-k="${k}">${k === 'del' ? '⌫' : k === 'ok' ? 'ยืนยัน' : k}</div>`).join('')}</div>
      <span class="cf-note">ลืม PIN? ตั้งใหม่ในแอป TrueID (ทดสอบ: เลขใดก็ได้)</span></div>`, 'confirm', {
    ok() { press(keys[this.i]); },
    back() { this.close(); },
  });
  ov.move = (dx, dy) => { const n = ov.i + dx + dy * 3; if (n >= 0 && n < keys.length) { ov.i = n; ov.paint(); } };
  ov.digit = d => press(d);
  const dots = () => ov.el.querySelectorAll('.pin-dots i').forEach((d, j) => d.classList.toggle('on', j < pin.length));
  const press = k => {
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'ok') { if (pin.length < 4) return toast('ใส่ PIN ให้ครบ 4 หลัก'); }
    else if (pin.length < 4) pin += k;
    dots();
    if (pin.length === 4) { ov.el.querySelector('.pin-dots').classList.add('ok'); setTimeout(() => { if (OV === ov) buyOnBill(plan); }, 500); }
  };
  ov.i = 4; ov.paint();
}

// approve: the TV waits while the phone gets a TrueID push; a QR opens the same approval if the push doesn't arrive
function phoneApprove(plan) {
  // the phone mock shows what arrives; the text side: what to do, the wait, then (under a rule) the QR fallback and cancel
  const ov = overlay(`<div class="cf-card wide"><div class="ap-phone"><div class="ap-push"><img src="/img/cp/true.png" alt=""><div><b>TrueID</b>
      <span>ยืนยันสมัคร NOW ${plan.name}<br>${cost(plan)}</span></div></div><div class="ap-btns"><i>ปฏิเสธ</i><i class="y">อนุมัติ</i></div></div>
    <div class="ap-text"><h2>ยืนยันบนมือถือของคุณ</h2>${planChip(plan)}${RENEW}<p>กด <b>อนุมัติ</b> ในแอป TrueID บน <b>096-•••-7705</b></p>
      <span class="qr-time"><i class="spin"></i><em>กำลังรอการอนุมัติ…</em></span>
      <div class="ap-or"><div class="qrp-code">${qrSvg(55)}<img src="/img/cp/true.png" alt=""></div><span>ไม่ได้รับแจ้งเตือน?<br>สแกน QR นี้ด้วยแอป TrueID แทน</span></div>
      <div class="obtn alt" data-f>ยกเลิก</div></div></div>`, 'confirm', {
    ok() { clearTimeout(t); this.close(); },
    back() { clearTimeout(t); this.close(); },
  });
  const t = setTimeout(() => { if (OV !== ov) return; ov.el.querySelector('.ap-btns .y').classList.add('tap'); setTimeout(() => { if (OV === ov) buyOnBill(plan); }, 700); }, QR_PAID_MS);
}

// handoff: the plan is picked; everything else (sign-in, method, payment) happens on the phone
function checkoutHandoff(plan) {
  const ov = overlay(`<div class="ov-page co co-hand">${coSide(plan)}
    <div class="co-main">${coHead(plan, 'สมัครต่อบนมือถือ')}
      <div class="co-panel">${qrBlock({ seed: plan.price + 9, logo: 'img/now-app-icon.svg', title: 'สแกนด้วยกล้องมือถือ',
        steps: [['scan', 'สแกน QR'], ['pay', 'เลือกวิธีชำระและยืนยัน'], ['watch', 'ทีวีเริ่มเล่นเอง']] })}</div>
      <div class="co-ctas"><div class="cta alt" data-f><b>ส่งลิงก์ทาง SMS</b></div></div>
      <a class="co-terms" data-f data-terms>อ่านเงื่อนไขการใช้บริการ</a></div></div>`, 'checkout', {
    ok() { if (this.i === 0) return toast('ส่งลิงก์ทาง SMS แล้ว เปิดลิงก์บนมือถือเพื่อสมัครต่อ'); termsToast(); },
    back() { clearInterval(w); clearTimeout(t); this.close(); },
  });
  const w = qrWait(ov.el);
  const t = setTimeout(() => { clearInterval(w); if (OV === ov) { ov.close(); done(plan, 'trueonline'); } }, QR_PAID_MS);
}

// ---- typing numbers with the remote: one screen for every form in checkout. Fields on the left (each a row of digit
// slots in its own groups), a 3×4 keypad on the right; the remote's number keys type straight in. A full field moves on
// to the next; ⌫ on an empty field goes back one. The last key reads ถัดไป until every field is complete, then the
// form's own CTA. `done(values, ov)` takes over from there (busy state, next step)
// a picture of where each number comes from, beside its field
const sv = d => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const FIELD_IC = {
  router: sv('<rect x="4" y="17" width="24" height="9" rx="2"/><path d="M9 21.5h.01M13 21.5h.01M20 21.5h4M11 17l-2-7M21 17l2-7"/><path d="M12 7.5a6 6 0 0 1 8 0M14.5 10.5a2.4 2.4 0 0 1 3 0"/>'),
  idcard: sv('<rect x="3" y="7" width="26" height="18" rx="3"/><circle cx="11" cy="15" r="3"/><path d="M6.5 21.5c.8-2 2.5-3 4.5-3s3.7 1 4.5 3M19 13h6M19 17h6M19 21h4"/>'),
  phone: sv('<rect x="9" y="3" width="14" height="26" rx="3"/><path d="M14 25h4"/>'),
  card: sv('<rect x="3" y="7" width="26" height="18" rx="3"/><path d="M3 12.5h26M7 20h6"/>'),
  expiry: sv('<rect x="4" y="6" width="24" height="22" rx="3"/><path d="M4 12h24M10 3v5M22 3v5M10 17h3M10 22h3M17 17h5"/>'),
  cvv: sv('<rect x="3" y="7" width="26" height="18" rx="3"/><path d="M3 11.5h26"/><rect x="16" y="15.5" width="9" height="5" rx="1.5"/><path d="M18.2 18h.01M20.5 18h.01M22.8 18h.01"/>'),
  sms: sv('<path d="M5 7h22a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H13l-6 5v-5H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><path d="M10 15h.01M16 15h.01M22 15h.01"/>'),
};
function numForm({ logo = '/img/cp/true.png', title, plan, sub = '', fields, cta = 'ยืนยัน', note = '', done: onDone, step, recap = [], quick, back: onBack }) {
  const vals = fields.map(f => f.value || ''), keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  let at = Math.max(0, vals.findIndex((v, i) => v.length < fields[i].len)), busy = false;
  const ov = overlay(`<div class="nf"><div class="nf-left">${step ? `<span class="nf-step">ขั้นตอน ${step[0]} จาก ${step[1]}<i>${Array.from({ length: step[1] }, (_, j) => `<b class="${j < step[0] ? 'on' : ''}"></b>`).join('')}</i></span>` : ''}
      <div class="nf-head"><img src="${logo}" alt=""><h2>${title}</h2></div>
      ${plan ? planChip(plan) : ''}${sub ? `<p class="nf-sub">${sub}</p>` : ''}
      ${recap.map(([l, v]) => `<p class="nf-recap">${check}<span>${l}</span><b>${v}</b></p>`).join('')}
      <div class="nf-fields">${fields.map((f, i) => `<div class="nf-field${f.ic ? ' has-ic' : ''}${f.len > 13 ? ' long' : ''}" data-n="${i}">${f.ic ? `<i class="nf-ic">${FIELD_IC[f.ic]}</i>` : ''}<span class="nf-label">${f.label}<em class="nf-tag"></em></span><div class="nf-val"></div>
        <span class="nf-err">${f.hint || ''}</span></div>`).join('')}</div>${note ? `<p class="nf-note">${note}</p>` : ''}</div>
    <div class="nf-right"><div class="pad">${keys.map(k => `<div class="pk-key${k === 'ok' ? ' go' : ''}" data-f data-k="${k}">${k === 'del' ? '⌫' : k === 'ok' ? '' : k}</div>`).join('')}</div>
      ${onBack ? `<div class="nf-prev" data-f>‹ ย้อนกลับไปขั้นตอนที่ ${step[0] - 1}</div>` : ''}
      ${fields.length > 1 ? '<span class="nf-hint">กด ← เพื่อเลือกช่องอื่น</span>' : ''}</div></div>`, 'confirm nfov', {
    ok() { if (inFields) return toKeys(); if (this.i === keys.length) return onBack(vals.slice(), ov); press(keys[this.i]); },
    back() { if (inFields) return toKeys(); if (onBack) return onBack(vals.slice(), ov); this.close(); },
  });
  // ← from the keypad's left column steps into the fields: ↑/↓ picks one, → or OK goes back to the keypad to type in it.
  // A click on a field picks it too
  let inFields = false, lastKey = 4;
  const toFields = () => { inFields = true; lastKey = ov.i; ov.i = -1; ov.paint(); draw(); };
  const toKeys = () => { inFields = false; ov.i = lastKey; ov.paint(); draw(); };
  ov.move = (dx, dy) => {
    if (inFields) { if (dx > 0) return toKeys(); if (dy) { at = Math.max(0, Math.min(fields.length - 1, at + dy)); draw(); } return; }
    // the step-back button sits under the keypad: ↓ from the bottom row reaches it, ↑ returns to 0
    if (ov.i === keys.length) { if (dy < 0) { ov.i = 10; ov.paint(); } return; }
    if (dx < 0 && ov.i % 3 === 0 && fields.length > 1) return toFields();
    const n = ov.i + dx + dy * 3;
    if (n >= keys.length && dy > 0 && onBack) { ov.i = keys.length; return ov.paint(); }
    if (n >= 0 && n < keys.length) { ov.i = n; ov.paint(); }
  };
  ov.el.addEventListener('click', e => { const f = e.target.closest('.nf-field'); if (!f || busy) return; at = +f.dataset.n; if (inFields) toKeys(); else draw(); });
  ov.digit = d => press(d);
  const complete = () => fields.every((f, i) => vals[i].length === f.len);
  const draw = () => {
    fields.forEach((f, i) => {
      const el = ov.el.querySelector(`.nf-field[data-n="${i}"]`), v = vals[i];
      let k = 0;
      el.querySelector('.nf-val').innerHTML = f.groups.map((g, gi) => `${gi && f.sep ? `<b class="nf-sep">${f.sep}</b>` : ''}<span class="nf-g">${
        Array.from({ length: g }, () => { const c = v[k], cls = k === v.length && i === at ? ' cur' : ''; k++; return `<i class="${c ? 'on' : ''}${cls}">${c ? (f.mask ? '•' : c) : ''}</i>`; }).join('')}</span>`).join('');
      el.classList.toggle('at', i === at);
      el.classList.toggle('pick', inFields && i === at);
      el.classList.toggle('ok', v.length === f.len && !(f.check && f.check(v)));
      el.querySelector('.nf-tag').textContent = f.tag ? f.tag(v) : '';
    });
    ov.el.querySelector('[data-k="ok"]').textContent = complete() ? cta : 'ถัดไป';
  };
  const err = (i, m) => { const e = ov.el.querySelector(`.nf-field[data-n="${i}"]`); e.classList.add('bad'); e.querySelector('.nf-err').textContent = m;
    setTimeout(() => { e.classList.remove('bad'); e.querySelector('.nf-err').textContent = fields[i].hint || ''; }, 2200); };
  const press = k => {
    if (busy) return;
    const f = fields[at];
    if (k === 'del') { if (!vals[at] && at) at--; vals[at] = vals[at].slice(0, -1); }
    else if (k === 'ok') {
      if (vals[at].length < f.len) return err(at, `กรอกให้ครบ ${f.len} หลัก`);
      const bad = fields.map((g, i) => g.check && vals[i].length === g.len && g.check(vals[i])).findIndex(Boolean);
      if (bad >= 0) { at = bad; draw(); return err(bad, fields[bad].check(vals[bad])); }
      if (!complete()) { at = vals.findIndex((v, i) => v.length < fields[i].len); return draw(); }
      if (quick) return onDone(vals, ov, () => {});
      busy = true; ov.el.classList.add('busy'); ov.el.querySelector('[data-k="ok"]').innerHTML = '<i class="spin"></i>';
      return onDone(vals, ov, () => { busy = false; ov.el.classList.remove('busy'); draw(); });
    } else if (vals[at].length < f.len) {
      vals[at] += k;
      if (vals[at].length === f.len) { const m = f.check && f.check(vals[at]); if (m) err(at, m); else if (at < fields.length - 1) at++; }
      // the last digit typed: the focus goes to the form's CTA, so the next OK submits
      if (complete()) { ov.i = keys.length - 1; ov.paint(); }
    }
    draw();
  };
  ov.i = complete() ? keys.length - 1 : 4; draw(); ov.paint();
  return ov;
}
// a form split one field (or one tight pair) per screen, the TV pattern: a step marker, what's done so far as recap lines,
// ถัดไป on all but the last, and the remote's Back steps to the previous screen with its digits kept (Back on the
// first closes). `finish(all values, last screen's overlay)` runs on the last screen's CTA
const shown = (f, v) => f.short ? f.short(v) : f.mask ? '•'.repeat(v.length) : f.groups.reduce((o, g) => [o[0] + (o[0] ? f.sep || ' ' : '') + v.slice(o[1], o[1] + g), o[1] + g], ['', 0])[0];
function stepForm(base, steps, finish) {
  const vals = steps.map(st => st.fields.map(() => ''));
  const show = n => numForm({ ...base, ...steps[n], step: [n + 1, steps.length],
    fields: steps[n].fields.map((f, i) => ({ ...f, value: vals[n][i] })),
    recap: steps.slice(0, n).flatMap((st, j) => st.fields.map((f, i) => [f.label, shown(f, vals[j][i])])),
    cta: n < steps.length - 1 ? 'ถัดไป' : steps[n].cta || base.cta, quick: n < steps.length - 1,
    back: n ? (v, ov) => { vals[n] = v; ov.close(); show(n - 1); } : null,
    done(v, ov) { vals[n] = v; if (n < steps.length - 1) { ov.close(); return show(n + 1); } finish(vals.flat(), ov); } });
  return show(0);
}
const OTP_FIELD = { ic: 'sms', label: 'รหัส OTP 6 หลัก', len: 6, groups: [6] };
const ref = () => Math.random().toString(36).slice(2, 6).toUpperCase();
// every typed purchase ends here: close the forms and checkout, celebrate
const paidBy = (plan, how) => { while (OV && /checkout|confirm/.test(OV.el.className)) OV.close(); done(plan, how); };
const later = (ms, fn) => setTimeout(fn, ms);   // the test's network round trips

// TrueOnline not linked yet: circuit number + Thai ID (the details True's own apps ask for), checked, then linked
function bindForm(plan, linked) {
  stepForm({ logo: 'img/pay-trueonline.svg', title: 'เชื่อมบัญชีทรูออนไลน์', sub: 'ใช้ครั้งเดียว ครั้งต่อไปชำระผ่านบิลได้ทันที',
    note: 'ข้อมูลใช้ยืนยันว่าคุณเป็นเจ้าของบัญชีเท่านั้น (ทดสอบ: เลขใดก็ได้ที่ครบหลัก)' }, [
    { fields: [{ ic: 'router', label: 'หมายเลขวงจร', len: 10, groups: [3, 3, 4], hint: 'ดูได้ที่หน้าบิล หรือแอป True iService' }] },
    { fields: [{ ic: 'idcard', label: 'เลขบัตรประชาชนผู้จดทะเบียน', len: 13, groups: [1, 4, 5, 2, 1], hint: 'ของผู้ที่ชื่ออยู่บนบิล' }], cta: 'เชื่อมบัญชี' },
  ], ([circuit], ov) => later(1200, () => {
    BOUND = true; TRUEONLINE.account = `${circuit.slice(0, 3)}-•••-${circuit.slice(-4)}`;
    ov.close(); linked && linked(); toast('เชื่อมบัญชีทรูออนไลน์แล้ว · กด OK เพื่อยืนยันการชำระ');
  }));
}

// TrueMove H: the number, then the SMS OTP, which confirms the charge too
let TM_NUMBER = '';
function truemoveForm(plan) {
  numForm({ logo: 'img/pay-truemoveh.svg', title: 'ชำระผ่านบิลทรูมูฟ เอช', plan, sub: 'รายเดือน: รวมในบิลรอบถัดไป · เติมเงิน: หักจากยอดเงินคงเหลือ',
    fields: [{ ic: 'phone', label: 'เบอร์มือถือทรูมูฟ เอช', len: 10, groups: [3, 3, 4], sep: '-', hint: 'เราจะส่งรหัส OTP ไปที่เบอร์นี้',
      check: v => /^0[689]/.test(v) ? '' : 'เบอร์มือถือขึ้นต้นด้วย 06, 08 หรือ 09' }],
    cta: 'ส่งรหัส OTP',
    done([num], ov) {
      later(900, () => {
        TM_NUMBER = `${num.slice(0, 3)}-•••-${num.slice(-4)}`;
        ov.close();
        otpForm({ title: 'ใส่รหัส OTP', plan, logo: 'img/pay-truemoveh.svg', to: TM_NUMBER, sub: `ยืนยันชำระด้วยเบอร์ ${TM_NUMBER}`,
          paid: () => paidBy(plan, 'truemove') });
      });
    } });
}
// a 6-digit SMS code with a reference and a resend countdown; any 6 digits pass in the test. The test's "SMS" arrives
// as a phone notification after `OTP_SMS_MS` and types itself in (as a phone's OTP autofill would), focus on ยืนยัน
const OTP_SMS_MS = 2200;
function otpForm({ title, plan, to, sub, paid, logo }) {
  const r = ref(), code = String(Math.floor(100000 + Math.random() * 900000));
  later(OTP_SMS_MS, () => {
    if (!ov.el.isConnected || ov.el.querySelector('.nf-val i.on')) return;   // gone, or the tester already typing
    ov.el.insertAdjacentHTML('beforeend', `<div class="sms"><i class="sms-ic">${FIELD_IC.sms}</i><div><b>SMS · ${to}</b>
      <p>รหัส OTP สำหรับชำระ NOW ${plan.name} คือ <strong>${code}</strong> (รหัสอ้างอิง ${r}) ห้ามบอกรหัสนี้แก่ผู้อื่น</p></div></div>`);
    [...code].forEach((d, i) => later(900 + i * 110, () => ov.el.isConnected && ov.digit(d)));
  });
  const ov = numForm({ title, plan, logo, sub, fields: [OTP_FIELD], cta: 'ยืนยัน',
    note: `ส่ง SMS ไปที่ ${to} แล้ว · รหัสอ้างอิง ${r} · <span class="nf-resend">ขอรหัสใหม่ได้ใน 60 วินาที</span>`,
    done(_, f) { later(1000, () => { clearInterval(t); paid(); }); } });
  let left = 60;
  const t = setInterval(() => { const e = ov.el.querySelector('.nf-resend'); if (!e || !ov.el.isConnected) return clearInterval(t);
    e.textContent = --left > 0 ? `ขอรหัสใหม่ได้ใน ${left} วินาที` : 'ไม่ได้รับรหัส? กด ⌫ แล้วขอใหม่'; }, 1000);
}

// card typed with the remote: number (brand from its first digits), expiry, CVV; then the bank's 3-D Secure OTP
let CARD_LAST4 = '';
const cardBrand = v => /^4/.test(v) ? 'VISA' : /^(5[1-5]|2[2-7])/.test(v) ? 'Mastercard' : /^35/.test(v) ? 'JCB' : /^3[47]/.test(v) ? 'AMEX' : '';
function cardForm(plan) {
  stepForm({ logo: 'img/pay-card.svg', title: 'กรอกบัตรเครดิต / เดบิต', plan, sub: 'บัตรนี้จะใช้ต่ออายุทุกเดือน · ยกเลิกได้ทุกเมื่อ',
    note: 'ข้อมูลบัตรเข้ารหัสและส่งตรงถึงผู้ให้บริการชำระเงิน · NOW ไม่เก็บเลขบัตร' }, [
    { fields: [{ ic: 'card', label: 'หมายเลขบัตร', len: 16, groups: [4, 4, 4, 4], tag: cardBrand, short: v => `${cardBrand(v)} •••• ${v.slice(-4)}` }] },
    { cta: `ชำระ ${thb(plan.price)}`, fields: [
      { ic: 'expiry', label: 'วันหมดอายุ (เดือน/ปี)', len: 4, groups: [2, 2], sep: '/',
        check: v => { const m = +v.slice(0, 2), y = 2000 + +v.slice(2); const now = new Date();
          return m < 1 || m > 12 ? 'เดือนต้องอยู่ระหว่าง 01–12' : y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth() + 1) ? 'บัตรหมดอายุแล้ว' : ''; } },
      { ic: 'cvv', label: 'CVV (3 หลักหลังบัตร)', len: 3, groups: [3], mask: true },
    ] },
  ], ([num], ov) => {
      later(1000, () => {
        CARD_LAST4 = num.slice(-4);
        ov.close();
        otpForm({ title: 'ยืนยัน OTP จากธนาคาร', plan, logo: 'img/pay-card.svg', to: 'เบอร์ที่ลงทะเบียนกับบัตร', sub: `บัตร ${cardBrand(num)} •••• ${CARD_LAST4}`,
          paid: () => paidBy(plan, 'cardtv') });
      });
  });
}

// a QR-looking pattern (not a real code), as in now-appCP: three finder squares and seeded noise
function qrSvg(seed = 7) {
  let x = seed, cells = '';
  const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const finder = (r, c) => r < 7 && c < 7 || r < 7 && c > 13 || r > 13 && c < 7;
  for (let r = 0; r < 21; r++) for (let c = 0; c < 21; c++) if (!finder(r, c) && rnd() > .52) cells += `M${c} ${r}h1v1h-1z`;
  const box = (x, y) => `<path d="M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z" fill-rule="evenodd"/>`;
  return `<svg viewBox="-1 -1 23 23" aria-hidden="true"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#111"><path d="${cells}"/>${box(0, 0)}${box(14, 0)}${box(0, 14)}</g></svg>`;
}

// success: the check draws itself, rings ripple out, confetti bursts from the badge (then a smaller second shower), the copy rises in, and the
// plan's own icon and colour join the brand ones. Plain CSS animations (each piece gets its own --vars), cheap on TV chips.
const CONFETTI = 70;
const WATCH_IN = 8;      // seconds before a title bought from its page starts by itself
const CONFETTI_COLORS = ['#fb008d', '#ff0000', '#f5c518', '#ffffff', '#c23bb8'];
function confetti(tier, delay = 0, n = CONFETTI) {
  const colors = [...CONFETTI_COLORS, tier, tier];
  return Array.from({ length: n }, (_, i) => {
    const a = Math.random() * Math.PI * 2, d = 260 + Math.random() * 520;
    return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * .7 - 160)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;`
      + `--c:${colors[i % colors.length]};--w:${8 + Math.round(Math.random() * 10)}px;--h:${i % 3 ? 18 : 10}px;--t:${(delay + Math.random() * .25).toFixed(2)}s;--f:${(2.2 + Math.random() * 1.4).toFixed(2)}s"></i>`;
  }).join('');
}
// after a purchase, one page: checkout's left side stays (`coSide`); at right two timed stages, each a spinner that
// turns into a result: the payment (กำลังดำเนินการชำระเงิน → ชำระเงินสำเร็จ), then the package under it (กำลังเปิดใช้งาน
// แพ็กเกจ → คุณได้รับ <plan> with the confetti and watch button). Activation can fail (test switch ?activate=ok|retry|fail,
// demo bar เปิดแพ็กเกจ): a retry button instead of watch; after PACK_TRIES failed tries, chat with customer service (a QR). Only the
// stage's own button is focusable, so the focus never moves on its own
const PAY_VERIFY_MS = 1400, PACK_VERIFY_MS = 1800, PACK_TRIES = 3;   // first try + 2 retries
const ACTIVATES = { ok: 'สำเร็จ', retry: 'ไม่สำเร็จครั้งแรก', fail: 'ไม่สำเร็จ' };
let ACTIVATE = ACTIVATES[new URLSearchParams(location.search).get('activate')] ? new URLSearchParams(location.search).get('activate') : 'ok';
function setActivate(v) {
  ACTIVATE = v;
  const u = new URL(location.href); u.searchParams.set('activate', v); history.replaceState(null, '', u);
  document.querySelectorAll('[data-activate]').forEach(b => b.classList.toggle('on', b.dataset.activate === v));
  toast(`เคสทดสอบ: เปิดใช้งานแพ็กเกจ${ACTIVATES[v]}`);
}
document.querySelectorAll('[data-activate]').forEach(b => b.classList.toggle('on', b.dataset.activate === ACTIVATE));
const TICK_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path class="tick" d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
function done(plan, pay) {
  const tier = tierOf(plan), ref = `NOW${Date.now().toString().slice(-9)}`, ssoid = String(Date.now() * 7).slice(-8);
  const apps = plan.apps.length ? `<div class="pr-apps"><span>แอปในแพ็กเกจ</span><div class="pk-apps">${plan.apps.map(([a, t]) => `<span><img src="/img/packages/${a}.${a === 'netflix' ? 'svg' : 'png'}" alt="${a}">${t ? `<em>${t}</em>` : ''}</span>`).join('')}</div>
      <p>เปิดใช้งานได้ที่เมนู แพ็กเกจของฉัน</p></div>` : '';
  // the list only beside the title: the pass at left already lists what the plan opens
  const gets = titleMode() ? `<ul class="pr-get">${['ดูได้ไม่มีโฆษณา', ...featsOf(plan)].map(f => `<li>${check}<span>${keep(f)}</span></li>`).join('')}</ul>` : '';
  const watch = BUY_FOR ? `<span>เริ่มดู ${esc(BUY_FOR.t)}</span><em class="cd">${WATCH_IN}</em>` : 'เริ่มดูเลย';
  // bought for a title: its art, blurred and dark, stays behind so the flow ends where it started
  const ov = overlay(`${BUY_FOR ? `<i class="done-bg" style="--art:url('${titleArt(BUY_FOR).art}')"></i>` : ''}<div class="done pr" style="--tier:${tier}">
    ${coSide(plan, 'กำลังเปิดให้ดู')}
    <div class="pr-text">
      <div class="rc-head"><i class="rc-badge wait"><i class="spin"></i><i class="done-ic">${TICK_SVG}</i></i><h2>กำลังดำเนินการชำระเงิน</h2></div>
      <div class="pr-after"></div></div></div>`, 'success', {
    ok() { if (mode === 'ready') go(true); else if (mode === 'retry') activate(); else if (mode === 'cs') go(false); },
    back() { if (mode !== 'wait') go(false); },
  });
  const it = BUY_FOR, after = ov.el.querySelector('.pr-after');
  let left = WATCH_IN, tick = 0, tries = 0, mode = 'wait';
  const go = play => { clearInterval(tick); finished(); if (play && it) player(it); };
  // the line over the title on the left follows the package: getting it ready, ready, or waiting on a fix
  const lead = t => { const l = ov.el.querySelector('.pk-side > span'); if (l) l.textContent = t; };
  const show = (m, html) => { mode = m; after.innerHTML = html; ov.i = 0; ov.paint(); lead(m === 'ready' ? 'พร้อมดูแล้ว' : m === 'wait' ? 'กำลังเปิดให้ดู' : 'รอเปิดใช้งาน'); };
  const stage = (cls, text) => `<div class="pr-stage ${cls}"><i class="rc-badge sm${cls === 'wait' ? ' wait' : ''}"><i class="spin"></i><i class="done-ic">${cls === 'bad' ? '!' : TICK_SVG}</i></i><h3>${text}</h3></div>`;
  function activate() {
    tries++;
    show('wait', stage('wait', `กำลังเปิดใช้งานแพ็กเกจ ${plan.name}`));
    later(PACK_VERIFY_MS, () => {
      if (OV !== ov) return;
      if (ACTIVATE === 'ok' || (ACTIVATE === 'retry' && tries > 1)) return ready();
      if (tries < PACK_TRIES) return show('retry', `${stage('bad', 'เปิดใช้งานแพ็กเกจไม่สำเร็จ')}
        <p class="pr-note">ชำระเงินเรียบร้อยแล้ว ไม่มีการเรียกเก็บเงินซ้ำ · ลองเปิดใช้งานอีกครั้ง</p>
        <div class="obtn watch pr-btn" data-f>ลองอีกครั้ง</div>`);
      // out of retries: customer service finishes it (the payment is safe, the reference finds it)
      show('cs', `${stage('bad', 'ยังเปิดใช้งานแพ็กเกจไม่ได้')}
        <p class="pr-note">ไม่ต้องกังวล ชำระเงินเรียบร้อยแล้ว เจ้าหน้าที่จะช่วยเปิดใช้งานให้</p>
        <div class="pr-cs"><div class="qrp-code">${qrSvg(9)}</div><div>
          <b>สแกนเพื่อแชทกับเจ้าหน้าที่</b><span>แจ้งเลขที่รายการ <em>${ref}</em></span><span>SSOID <em>${ssoid}</em></span></div></div>
        <div class="obtn watch pr-btn" data-f>กลับหน้าหลัก</div>`);
    });
  }
  function ready() {
    SUB = plan;
    show('ready', `<div class="pr-pack">
        <p class="pr-on"><i></i>เปิดใช้งานแล้ว · ดูได้ทันที</p>
        <h3>คุณได้รับ <b>${plan.name}</b></h3>${gets}${apps}
        <div class="obtn watch pr-btn${it ? ' count' : ''}" style="--s:${WATCH_IN}s" data-f>${watch}</div></div>`);
    ov.el.querySelector('.rc-head .rc-badge').insertAdjacentHTML('afterbegin', `<div class="burst">${confetti(tier, .1)}${confetti(tier, 1.4, 40)}</div>`);
    // bought for a title: the button counts down and the title starts on OK or at 0; Back just closes
    if (it) tick = setInterval(() => {
      const cd = ov.el.querySelector('.cd');
      if (--left <= 0) return go(true);
      if (cd) cd.textContent = left;
    }, 1000);
  }
  later(PAY_VERIFY_MS, () => {
    if (OV !== ov) return;
    ov.el.querySelector('.rc-head .rc-badge').classList.remove('wait');
    ov.el.querySelector('.rc-head h2').textContent = 'ชำระเงินสำเร็จ';
    activate();
  });
}
// back to where the flow started; a detail page underneath redraws so its watch button no longer asks to subscribe
function finished() {
  closeAll();
  if (DT.open) drawDetail();
}

// ---- a mock player: the title's art as the picture (slow zoom), title bar, seek bar with real-time clock. OK pauses,
// left/right seek 10 s, Back closes; the controls fade after a few seconds and come back on any key. Live titles show LIVE
// and their place in the broadcast instead of a seek bar.
const PLAYER_HIDE_MS = 4000;
const PLAY_IC = '<svg viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>';
const SKIP_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5.5v13l9-6.5zM16 5h2.5v14H16z"/></svg>';
const PAUSE_IC = '<svg viewBox="0 0 24 24" fill="#fff"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const clock = s => `${Math.floor(s / 3600) ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(Math.floor(s / 3600) ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`;
const AD_SECONDS = 30;
const AD_SKIP_AFTER = 5;   // the skip button unlocks after this many seconds (the focus stays where the viewer left it)
// a made-up commercial (fictional brand ZAA lychee soda): a 6 s spot in three CSS beats, played 5 times over AD_SECONDS:
// the can drops in through bubbles, the tagline lands, then the end card
const FAKE_AD = `<div class="cm">
  <div class="cm-bubbles">${Array.from({ length: 24 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--s:${10 + (i * 7) % 26}px;--d:${(i * 0.23 % 3).toFixed(2)}s;--t:${(2.4 + (i * 13 % 10) / 10).toFixed(1)}s"></i>`).join('')}</div>
  <div class="cm-can"><i class="cm-lid"></i><b>ZAA</b><span>LYCHEE SODA</span><i class="cm-fruit"></i></div>
  <i class="cm-splash"></i>
  <div class="cm-line"><b>ซ่าสุดใจ</b><b>ทุกจิบ!</b></div>
  <div class="cm-end"><b>ZAA</b><span>โซดาลิ้นจี่ ซ่าสดชื่น · มีจำหน่ายแล้ววันนี้</span></div>
</div>`;
function player(it) {
  if (SUB === FREE_PLAN && !player.adFor && covers(it)) {   // free pack: one ad break before what it can play
    player.adFor = it;
    let n = AD_SECONDS;
    // top left: the ad's time left and what plays after it; bottom right: subscribe, and one skip button that counts
    // down until it unlocks
    const ov = overlay(`<div class="ad">${FAKE_AD}<div class="ad-top"><i class="ad-tag">โฆษณา · <b>${clock(n)}</b></i><span class="ad-left">ต่อไป <em>${esc(it.t)}</em></span></div>
      <div class="ad-bar"><div class="obtn buy" data-f>ดูแบบไม่มีโฆษณา · สมัครเลย</div><div class="ad-skip">ข้ามได้ใน <b>${AD_SKIP_AFTER}</b></div></div>
      <div class="ad-prog"><i></i></div></div>`, 'player', {
      // OK on the subscribe button: the plans for this title; the ad waits underneath, and a purchase plays the
      // title straight after its celebration, with no ad. OK on ข้ามโฆษณา: the title now
      ok() { if (ov.items()[ov.i].classList.contains('ad-skip')) return end(); packages(it); },
      back() { clearInterval(t); player.adFor = null; this.close(); },
    });
    const skip = ov.el.querySelector('.ad-skip');
    const end = () => { clearInterval(t); ov.close(); player(it); player.adFor = null; };
    const t = setInterval(() => {
      if (!ov.el.isConnected || ov.el.classList.contains('out')) { player.adFor = null; return clearInterval(t); }
      ov.el.classList.toggle('held', OV !== ov);
      if (OV !== ov) return;   // paused (with the commercial) while the purchase flow is on top
      if (--n <= 0) return end();
      const gone = AD_SECONDS - n;
      ov.el.querySelector('.ad-tag b').textContent = clock(n);
      ov.el.querySelector('.ad-prog i').style.width = `${gone / AD_SECONDS * 100}%`;
      if (gone < AD_SKIP_AFTER) skip.querySelector('b').textContent = AD_SKIP_AFTER - gone;
      else if (!skip.hasAttribute('data-f')) { skip.setAttribute('data-f', ''); skip.innerHTML = `ข้ามโฆษณา ${SKIP_IC}`; }
    }, 1000);
    return;
  }
  // a channel from the Live TV shelf surfs: ↑/↓ change channel; a channel the viewer's pack doesn't cover blurs and
  // offers สมัครเพื่อรับชม (OK opens the plans for it)
  const surfing = it.type === 'tvs-live' && isChannel(it);
  let ci = surfing ? CHANNELS.findIndex(c => c.id === it.id) : 0;
  let cur = it, d, live, len, at, sub, paused = false, hideT = 0;
  const ov = overlay(`<div class="pl${surfing ? ' surf' : ''}">
    <div class="pl-pic"><img alt=""></div><img class="pl-bug" alt="">
    <div class="pl-ui">
      <div class="pl-top"><b></b><span></span></div>
      <i class="pl-mid"></i>
      <div class="pl-bot"><i class="pl-live">LIVE</i><span class="pl-at"></span>
        <div class="pl-bar"><i class="pl-fill"></i><i class="pl-knob"></i></div><span class="pl-len"></span>${surfing ? '<span class="pl-hint">↑ ↓ เปลี่ยนช่อง</span>' : ''}</div>
    </div>
    <div class="pl-lock"><i class="pl-lock-ic">${LOCK_IC}</i><b></b><span class="pl-lock-for"></span>
      <div class="obtn buy" data-f>สมัครเพื่อรับชม</div></div>
    <b class="pl-num"></b></div>`, 'player', {
    ok() { if (!covers(cur)) return packages(cur); paused = !paused; show(true); },
    back() { clearInterval(tick); clearTimeout(hideT); this.close(); },
  });
  const el = ov.el.querySelector('.pl');
  const picFor = (c, k) => surfing ? artFor(c, k) : c.land || c.poster;
  const load = (c, k, zap) => {
    cur = c; d = DETAILS[c.id] || {}; live = c.type === 'tvs-live';
    len = live ? Math.max(60, ((c.end || 0) - (c.start || 0)) / 1000) || 7200 : (d.dur || 45) * 60;
    at = live && c.start ? Math.max(0, Math.min(len - 1, (Date.now() - c.start) / 1000)) : 0;
    sub = live ? (c.ch ? `ช่อง ${c.ch}` : 'ถ่ายทอดสด') : d.series || c.type === 'tvs-series' ? 'ตอนที่ 1' : (d.year || '');
    el.querySelector('.pl-pic img').src = picFor(c, k) || '';
    el.querySelector('.pl-pic').classList.toggle('moving', !live);
    el.querySelector('.pl-top b').textContent = c.t;
    el.querySelector('.pl-top span').textContent = sub;
    const bug = el.querySelector('.pl-bug');
    bug.hidden = !(surfing && c.logo); if (surfing) bug.src = c.logo || '';
    el.querySelector('.pl-len').textContent = live ? '' : clock(len);
    el.classList.toggle('live', live);
    el.classList.toggle('chan', live && isChannel(c));
    const locked = !covers(c);
    el.classList.toggle('locked', locked);
    if (locked) el.querySelector('.pl-lock b').textContent = isChannel(c) ? 'ช่องนี้สำหรับสมาชิก' : 'รายการนี้สำหรับสมาชิก';
    if (locked) el.querySelector('.pl-lock-for').textContent = `ดูได้กับแพ็กเกจ${isSport(c) ? 'กีฬา' : 'บันเทิง'} เริ่มต้น ${cost(plansFor(c).sort((p, q) => p.price - q.price)[0])}`;
    if (surfing && zap) {   // changing channel: the number flashes top-right, like a TV
      const num = el.querySelector('.pl-num');
      num.textContent = c.ch || '';
      num.classList.remove('on'); void num.offsetWidth; num.classList.add('on');
      el.classList.remove('zap'); void el.offsetWidth; el.classList.add('zap');
    }
    ov.paint();
  };
  ov.move = (dx, dy) => {
    if (dy && surfing) { ci = (ci + dy + CHANNELS.length) % CHANNELS.length; paused = false; load(CHANNELS[ci], ci, true); }
    else if (dx && !live) at = Math.max(0, Math.min(len - 1, at + dx * 10));
    show();
  };
  const draw = () => {
    el.querySelector('.pl-at').textContent = live ? new Date().toLocaleTimeString('th-TH', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : clock(Math.floor(at));
    const pct = at / len * 100;
    el.querySelector('.pl-fill').style.width = `${pct}%`;
    el.querySelector('.pl-knob').style.left = `${pct}%`;
    el.querySelector('.pl-mid').innerHTML = paused ? PAUSE_IC : PLAY_IC;
    el.classList.toggle('paused', paused);
    el.querySelector('.pl-pic').style.animationPlayState = paused ? 'paused' : 'running';
  };
  // controls show on any key, flash the play/pause mark on OK, and fade after PLAYER_HIDE_MS while playing (not on a lock)
  const show = flash => {
    el.classList.remove('idle');
    if (flash) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    clearTimeout(hideT);
    hideT = setTimeout(() => { if (!paused && covers(cur)) el.classList.add('idle'); }, PLAYER_HIDE_MS);
    draw();
  };
  const tick = setInterval(() => { if (!paused && at < len - 1) at++; draw(); }, 1000);
  load(it, ci);
  show();
}
const LOCK_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
let CHANNELS = [], LIVE_EVENTS = [], TRENDING = [];   // app.js fills these from the feed: the Live TV shelf, and paid live events' art
endSplash(STARTED);
