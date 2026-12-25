// 喝水啦 推播伺服器（Cloudflare Worker，單檔、無外部套件）
// 需要的設定：
//   D1 資料庫綁定        DB
//   變數 VAPID_PUBLIC_KEY   （keygen.html 產生的「公鑰」）
//   密鑰 VAPID_PRIVATE_KEY  （keygen.html 產生的「私鑰」，請設成 Secret）
//   變數 VAPID_SUBJECT      例如 mailto:you@example.com
//   變數 ALLOWED_ORIGIN     例如 https://sen66star.github.io
//   Cron 觸發器            * * * * *（每分鐘）
//   Workers AI 綁定        AI（自訂習慣的台詞用 AI 寫）

/* ================== 文案 ==================
   嗆人台詞放在 GitHub 的 claude/lines.json（網頁和推播共用），每兩週換一半。
   改台詞只要改 GitHub 上的 lines.json，不用重新部署這裡；
   下面是讀不到 lines.json 時的備用台詞。 */
const LINES_URL = "https://sen66star.github.io/Drink-Water/claude/lines.json";
const LINES = {
  remind: [
    "喂～水杯在哭了，你聽到沒？",
    "我都快變仙人掌了，你還不喝？",
    "喝水時間到！不要假裝沒看到 👀",
    "你的腎臟傳訊息給我，說它很想你。",
    "再不喝水，我就自己去倒了（可惜我沒有手）",
    "叮咚！你的喝水外送到了，請簽收。",
    "人類 70% 是水，你現在大概剩 69%。",
    "放下手機…啊不對，先按「我喝了」再放下。",
    "今天的你，乾得像一塊蘇打餅乾。",
    "喝一口就好，我不貪心。好啦，兩口。",
    "{name} 舉牌抗議：我要喝水！你也要！",
    "水杯：我等你等到都退冰了。",
    "嘴唇乾乾的那個人，對，就是你。",
    "現在喝水，等一下會變好看（大概）。",
    "提醒你喝水的我，是不是很貼心？快誇我。",
    "再忙也不差這 10 秒吧？",
    "咕嚕咕嚕的聲音，我想聽。",
    "你再滑一下，我就再枯一點。"
  ],
  overdue: [
    "欠我 {owe} 杯喔，我都有記帳。",
    "你是不是忘記我了…葉子都垂下來了。",
    "已讀不喝，太過分了吧。",
    "我渴到開始寫遺書了（誇張）",
    "催第二次了喔，第三次我要叫你全名。",
    "你的水杯是不是已經長灰塵了？",
    "我不是在生氣，我只是很乾。",
    "還欠 {owe} 次，現在補喝還來得及。"
  ],
  sit: [
    "你的屁股已經跟椅子結婚了，快起來離婚。",
    "坐太久囉！站起來伸個懶腰吧 🙆",
    "起來走兩步，{name} 幫你顧位子。",
    "站起來動一動，腰會感謝你的。"
  ],
  sitTail: [
    "順便起來走兩步 🚶",
    "倒水的路上，順便伸個懶腰吧。"
  ],
  habit: {
    remind: [
      "{item}的時間到了，別裝沒看到 👀",
      "叮！該{item}了，{name} 在旁邊盯著你。",
      "說好要{item}的，現在就是那個「等一下」。",
      "{item}只要幾分鐘，拖延才花時間。",
      "我都準時叫你了，{item}就交給你了。",
      "今天的{item}還沒打勾喔。"
    ],
    overdue: [
      "{item}還沒做喔，我都有記著。",
      "已讀不{item}，太過分了吧。",
      "催第二次了，{item}到底做了沒？",
      "再不{item}，{name} 要開始碎碎念了。"
    ]
  },
  test: [
    "測試成功！以後時間到我就會這樣叫你 💧",
    "叮！推播通了，App 關著我也找得到你。"
  ]
};

let poolCache = { at: 0, data: null };
async function getPool() {
  if (poolCache.data && Date.now() - poolCache.at < 60 * 60 * 1000) return poolCache.data;
  try {
    const r = await fetch(LINES_URL, { cf: { cacheTtl: 600 } });
    if (r.ok) {
      const j = await r.json();
      if (Array.isArray(j.remind) && Array.isArray(j.overdue)) poolCache = { at: Date.now(), data: j };
    }
  } catch (e) { console.log("lines.json 讀取失敗，用備用台詞", e && e.message); }
  return poolCache.data;
}
function activeLines(pool, cat, day) {
  const list = pool && pool[cat], half = pool && pool.half && pool.half[cat];
  if (!list || !list.length) return LINES[cat];
  if (!half || list.length < half * 2) return list;
  const [y1, m1, d1] = String(pool.anchor || "2026-11-16").split("-").map(Number), [y2, m2, d2] = day.split("-").map(Number);
  const diff = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
  const p = Math.floor(diff / (Number(pool.days) || 14)), k = Math.floor(list.length / half);
  const i = ((p % k) + k) % k, j = (i + 1) % k;
  return list.slice(i * half, i * half + half).concat(list.slice(j * half, j * half + half));
}

/* ================== 排程（和網頁的算法一致） ================== */
const toMin = t => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
const pad = n => String(n).padStart(2, "0");
const fmt = m => pad(Math.floor(m / 60)) + ":" + pad(m % 60);
const pick = a => a[Math.floor(Math.random() * a.length)];

function isQuiet(m, s) {
  if (!s.quietOn) return false;
  const a = toMin(s.quietStart), b = toMin(s.quietEnd);
  if (a === b) return false;
  return a < b ? (m >= a && m < b) : (m >= a || m < b);
}
function slots(s) {
  let list = [];
  if (s.mode === "interval") {
    const step = Math.max(15, Number(s.interval) || 60);
    for (let m = toMin(s.startAt || "08:00"); m < 1440; m += step) list.push(m);
  } else {
    list = (s.times || []).filter(Boolean).map(toMin);
  }
  return [...new Set(list)].filter(m => Number.isFinite(m) && !isQuiet(m, s)).sort((a, b) => a - b);
}
/* ---------- 久坐提醒（和網頁的算法一致） ---------- */
const MERGE = 10;   // 跟喝水提醒差 10 分鐘以內就合併成一則
function sitSlots(s, now) {
  if (!s.sitOn) return [];
  if (!(s.sitDays || []).includes(now.wd)) return [];
  let list = [];
  if (s.sitMode === "custom") {
    list = (s.sitTimes || []).filter(Boolean).map(toMin);
  } else {
    const a = toMin(s.sitStart || "09:00"), b = toMin(s.sitEnd || "18:00"), step = Math.max(15, Number(s.sitInterval) || 60);
    for (let m = a + step; m <= b; m += step) list.push(m);
  }
  return [...new Set(list)].filter(m => Number.isFinite(m) && !isQuiet(m, s)).sort((x, y) => x - y);
}
/* ---------- 自訂習慣（和網頁的算法一致） ---------- */
const NAG = 30;   // 時間到 30 分鐘後還沒做，再催一次
function habitSlots(h, s, now) {
  if (!h.on || !(h.days || []).includes(now.wd)) return [];
  // 家人設的提醒（有 from）是特別挑的時間，不受勿擾時段影響
  return [...new Set((h.times || []).filter(Boolean).map(toMin))].filter(m => Number.isFinite(m) && (h.from || !isQuiet(m, s))).sort((a, b) => a - b);
}
const habitAt = (s, now, m) => (s.habits || []).some(h => habitSlots(h, s, now).some(x => Math.abs(x - m) <= MERGE));
function localNow(tz) {
  let f;
  try {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" });
  } catch (e) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" });
  }
  const p = Object.fromEntries(f.formatToParts(new Date()).map(x => [x.type, x.value]));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute), wd };
}

/* ================== Web Push（RFC 8291 + VAPID，純 WebCrypto） ================== */
const enc = new TextEncoder();
function b64u(buf) {
  const b = new Uint8Array(buf); let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64u(str) {
  const s = atob(String(str).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4));
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
function concat(...arrs) {
  const out = new Uint8Array(arrs.reduce((n, a) => n + a.length, 0)); let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
}
async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

const jwtCache = new Map();
async function vapidHeader(endpoint, env) {
  const aud = new URL(endpoint).origin;
  const now = Math.floor(Date.now() / 1000);
  const hit = jwtCache.get(aud);
  if (hit && hit.exp - now > 3600) return hit.header;
  const pub = unb64u(env.VAPID_PUBLIC_KEY);
  const key = await crypto.subtle.importKey("jwk", {
    kty: "EC", crv: "P-256", d: env.VAPID_PRIVATE_KEY,
    x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true
  }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const exp = now + 12 * 3600;
  const unsigned = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." +
    b64u(enc.encode(JSON.stringify({ aud, exp, sub: env.VAPID_SUBJECT || "mailto:admin@example.com" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(unsigned));
  const header = `vapid t=${unsigned}.${b64u(sig)}, k=${env.VAPID_PUBLIC_KEY}`;
  jwtCache.set(aud, { exp, header });
  return header;
}

export async function encryptPayload(sub, text) {
  const uaPublic = unb64u(sub.keys.p256dh);
  const authSecret = unb64u(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, local.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const prkKey = await hmac(authSecret, shared);
  const ikm = (await hmac(prkKey, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])))).slice(0, 32);
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, enc.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16);
  const nonce = (await hmac(prk, enc.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);

  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, concat(enc.encode(text), new Uint8Array([2]))));
  const header = concat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPublic.length]), asPublic);
  return concat(header, cipher);
}

async function sendPush(sub, payload, env) {
  if (!sub || !sub.endpoint) return new Response(null, { status: 410 });   // 推播已關閉或失效
  const body = await encryptPayload(sub, JSON.stringify(payload));
  return fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Authorization": await vapidHeader(sub.endpoint, env),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      "TTL": "900",          // 15 分鐘內送不到就算了，不要半夜補發
      "Urgency": "high"
    },
    body
  });
}

/* ================== 資料庫 ================== */
let tableReady = false;
async function ensureTable(env) {
  if (tableReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS subs (
    id TEXT PRIMARY KEY, sub TEXT NOT NULL, settings TEXT NOT NULL, state TEXT NOT NULL,
    tz TEXT NOT NULL, last_sent TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL,
    last_sit TEXT NOT NULL DEFAULT '')`).run();
  try { await env.DB.prepare("ALTER TABLE subs ADD COLUMN last_sit TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}   // 舊資料表補欄位
  try { await env.DB.prepare("ALTER TABLE subs ADD COLUMN last_habit TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS gen_quota (id TEXT PRIMARY KEY, day TEXT NOT NULL, n INTEGER NOT NULL)").run();
  // 家園
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS fam_users (id TEXT PRIMARY KEY, name TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '21:30', last_summary TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS invites (code TEXT PRIMARY KEY, from_id TEXT NOT NULL, type TEXT NOT NULL, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT NOT NULL, type TEXT NOT NULL, nick_a TEXT NOT NULL DEFAULT '', nick_b TEXT NOT NULL DEFAULT '', poke_a INTEGER NOT NULL DEFAULT 0, poke_b INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS assigned (id TEXT PRIMARY KEY, link TEXT NOT NULL, from_id TEXT NOT NULL, to_id TEXT NOT NULL, habit TEXT NOT NULL, paused INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS donelog (hid TEXT NOT NULL, day TEXT NOT NULL, done TEXT NOT NULL, PRIMARY KEY (hid, day))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS stickers (id INTEGER PRIMARY KEY AUTOINCREMENT, link TEXT NOT NULL, from_id TEXT NOT NULL, to_id TEXT NOT NULL, sticker TEXT NOT NULL, at INTEGER NOT NULL)")
  ]);
  try { await env.DB.prepare("ALTER TABLE assigned ADD COLUMN snooze TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}   // 「等等我」延後提醒
  // 數據概覽：指派任務實際完成的時間、每天喝水次數和時間
  try { await env.DB.prepare("ALTER TABLE donelog ADD COLUMN at TEXT NOT NULL DEFAULT '{}'").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE stickers ADD COLUMN text TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}   // 舉牌子貼圖的字
  // 聊天已讀：各自讀到哪一則（訊息時間）
  try { await env.DB.prepare("ALTER TABLE links ADD COLUMN read_a INTEGER NOT NULL DEFAULT 0").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE links ADD COLUMN read_b INTEGER NOT NULL DEFAULT 0").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE stickers ADD COLUMN reply INTEGER NOT NULL DEFAULT 0").run(); } catch (e) {}   // 回覆哪一則
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS voice (sid INTEGER PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, at INTEGER NOT NULL)").run();   // 語音訊息的音檔
  // 照片：對方第一次點開（opened）後 10 分鐘、或傳出 24 小時沒人看，連同訊息一起刪掉
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS photo (sid INTEGER PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, at INTEGER NOT NULL, opened INTEGER NOT NULL DEFAULT 0)").run();
  // 🆘 求救碼（只能拿來發求救，不能做別的）和等待中的求救（20 秒內可取消）
  try { await env.DB.prepare("ALTER TABLE fam_users ADD COLUMN sos TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS sos_pending (id INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL, lat REAL, lng REAL, at INTEGER NOT NULL, state TEXT NOT NULL)").run();
  // 📍 位置加密：lockey＝這個人手機的公鑰（只能上鎖），lockid＝公鑰代號，sos_to＝位置只給哪位家人（link id，空白＝所有家人）
  try { await env.DB.prepare("ALTER TABLE fam_users ADD COLUMN lockey TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE fam_users ADD COLUMN lockid TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE fam_users ADD COLUMN sos_to TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  try { await env.DB.prepare("ALTER TABLE sos_pending ADD COLUMN locs TEXT NOT NULL DEFAULT ''").run(); } catch (e) {}
  // 以前沒加密的位置一律清掉
  await env.DB.batch([
    env.DB.prepare("UPDATE stickers SET text = 'gone' WHERE sticker = 'sos' AND text LIKE '{%'"),
    env.DB.prepare("UPDATE sos_pending SET lat = NULL, lng = NULL WHERE lat IS NOT NULL OR lng IS NOT NULL")
  ]);
  // 手機裡才有的資料（圖鑑、種子袋、盆栽進度、開花次數、首頁夥伴）的備份，用還原碼可以拿回來
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS backup (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS daylog (uid TEXT NOT NULL, day TEXT NOT NULL, water INTEGER NOT NULL, goal INTEGER NOT NULL, times TEXT NOT NULL, PRIMARY KEY (uid, day))").run();
  tableReady = true;
}

/* ================== 每分鐘檢查 ================== */
function buildMessage(row, s, st, now, kind, pool, withSit) {
  const list = slots(s);
  const past = list.filter(m => m <= now.min);
  const count = st.day === now.day ? (Number(st.count) || 0) : 0;
  const owe = Math.max(0, past.length - count);
  const next = list.find(m => m > now.min);
  const fill = t => t.replace("{name}", s.plantName || "小芽").replace("{owe}", owe).replace("{next}", next !== undefined ? fmt(next) : "明天");
  // iPhone 會自動在標題下面加一行「from 喝水啦」，所以台詞直接當標題，不再重複寫「喝水啦」
  if (kind === "sit") return { title: fill(pick(activeLines(pool, "sit", now.day))), body: "", badge: owe, tag: "sit" };
  if (kind === "habit" || kind === "habit-nag") {
    const h = withSit.h, cat = kind === "habit" ? "remind" : "overdue";
    const own = h.lines && Array.isArray(h.lines[cat]) ? h.lines[cat].filter(Boolean) : [];
    const title = fill(pick(own.length ? own : LINES.habit[cat]).replace(/\{item\}/g, h.name));
    return { title, body: withSit.tail || "", badge: owe, tag: "habit-" + h.id };   // tail：第二行（合併、誰設的、等等我）
  }
  const lines = kind === "test" ? LINES.test : activeLines(pool, owe > 1 ? "overdue" : "remind", now.day);
  const body = withSit ? fill(pick(activeLines(pool, "sitTail", now.day))) : "";
  return { title: fill(pick(lines)), body, badge: owe, tag: "drink" };
}

async function runSchedule(env) {
  await ensureTable(env);
  await sosSweep(env).catch(() => {});
  await photoSweep(env).catch(() => {});
  const { results } = await env.DB.prepare("SELECT * FROM subs").all();
  const updates = [];
  const pool = results.length ? await getPool() : null;
  const fam = results.length ? await loadFamily(env) : null;
  const rowsById = Object.fromEntries(results.map(r => [r.id, r]));
  await Promise.all(results.map(async row => {
    try {
      const s = JSON.parse(row.settings), st = JSON.parse(row.state), sub = JSON.parse(row.sub);
      if (!sub || !sub.endpoint) return;   // 推播已關閉或失效的，資料保留但不推
      const now = localNow(row.tz);
      // 家人幫我設的提醒，跟自己的習慣一起排
      const mine = (fam.byTo[row.id] || []).filter(a => !a.paused);
      if (mine.length) s.habits = [...(s.habits || []), ...mine.map(a => ({ ...a.habit, id: a.id, on: true, from: fam.nickFor(a.link, row.id), snooze: a.snooze }))];
      const water = slots(s), sits = sitSlots(s, now);
      const fill = t => String(t).replace(/\{name\}/g, s.plantName || "小芽");
      const recent = Date.now() - (Number(st.lastDrink) || 0) < 15 * 60 * 1000;   // 剛喝過就不吵
      const send = async msg => {
        const res = await sendPush(sub, msg, env);
        if (res.status === 404 || res.status === 410) {
          // 訂閱失效：只停推播，資料留著（重新加入主畫面後可以用「還原舊資料」拿回來）
          updates.push(env.DB.prepare(`UPDATE subs SET sub = '{"dead":true}' WHERE id = ?`).bind(row.id));
        } else if (!res.ok) {
          console.log("push failed", row.id, res.status, await res.text());
        }
      };

      // 自訂習慣：時間到提醒一次，30 分鐘後還沒做再催一次；同時間的喝水、久坐併進這一則
      let fired = {};
      try { fired = JSON.parse(row.last_habit || "{}") || {}; } catch (e) { fired = {}; }
      const done = (st.habitDone && typeof st.habitDone === "object") ? st.habitDone : {};
      let firedChanged = false;
      for (const h of s.habits || []) {
        for (const m of habitSlots(h, s, now)) {
          const k = `${h.id} ${now.day} ${fmt(m)}`, nk = k + " nag";
          const isDone = ((done[h.id] || []).includes(`${now.day} ${m}`));
          if (m <= now.min && !fired[k]) {
            fired[k] = 1; firedChanged = true;
            if (now.min - m <= 5) {
              const others = (s.habits || []).filter(o => o.id !== h.id && habitSlots(o, s, now).some(x => Math.abs(x - m) <= MERGE));
              let tail = others.length ? "還有：" + others.map(o => o.name).join("、") : "";
              if (!tail && water.some(x => Math.abs(x - m) <= MERGE)) tail = "順便喝口水 💧";
              else if (!tail && sits.some(x => Math.abs(x - m) <= MERGE)) tail = fill(pick(activeLines(pool, "sitTail", now.day)));
              else if (!tail && h.from) tail = `${h.from}幫你設的提醒`;
              await send(buildMessage(row, s, st, now, "habit", pool, { h, tail }));
            }
          }
          // 按了「等等我」：時間到再提醒一次，原本 30 分鐘後的催促就不送
          const sz = h.snooze && h.snooze.day === now.day && h.snooze.slot === m ? h.snooze : null;
          if (sz && now.min >= sz.until && !fired[k + " snz"]) {
            fired[k + " snz"] = 1; fired[nk] = 1; firedChanged = true;
            if (now.min - sz.until <= 5 && !isDone) await send(buildMessage(row, s, st, now, "habit-nag", pool, { h, tail: "說好的待會兒，就是現在喔" }));
          }
          if (m + NAG <= now.min && !fired[nk]) {
            fired[nk] = 1; firedChanged = true;
            if (now.min - (m + NAG) <= 5 && !isDone && !sz) await send(buildMessage(row, s, st, now, "habit-nag", pool, { h }));
          }
        }
      }
      if (firedChanged) {
        // 只留今天的紀錄，避免越存越大
        const keep = Object.fromEntries(Object.entries(fired).filter(([k]) => k.includes(" " + now.day + " ")));
        updates.push(env.DB.prepare("UPDATE subs SET last_habit = ? WHERE id = ?").bind(JSON.stringify(keep), row.id));
      }

      // 喝水提醒（附近有久坐提醒就合併成一則；有習慣同時提醒就併進習慣那一則）
      const past = water.filter(m => m <= now.min);
      if (past.length) {
        const last = past[past.length - 1];
        const key = `${now.day} ${fmt(last)}`;
        if (row.last_sent !== key && now.min - last <= 5) {   // 沒送過，而且沒錯過太久
          updates.push(env.DB.prepare("UPDATE subs SET last_sent = ? WHERE id = ?").bind(key, row.id));
          if (!recent && !habitAt(s, now, last)) {
            const withSit = sits.some(m => Math.abs(m - last) <= MERGE);
            await send(buildMessage(row, s, st, now, "remind", pool, withSit));
          }
        }
      }

      // 久坐提醒（跟喝水撞在一起的，已經合併在上面那則）
      const sitPast = sits.filter(m => m <= now.min);
      if (sitPast.length) {
        const last = sitPast[sitPast.length - 1];
        const key = `${now.day} ${fmt(last)}`;
        if (row.last_sit !== key && now.min - last <= 5) {
          updates.push(env.DB.prepare("UPDATE subs SET last_sit = ? WHERE id = ?").bind(key, row.id));
          if (!water.some(m => Math.abs(m - last) <= MERGE) && !habitAt(s, now, last)) await send(buildMessage(row, s, st, now, "sit", pool));
        }
      }
      // 家園：晚上摘要（只有家人還沒做完才送）
      const me = fam.users[row.id];
      if (me && me.last_summary !== now.day) {
        const at = toMin(me.summary || "21:30");
        if (now.min >= at && now.min - at <= 5) {
          updates.push(env.DB.prepare("UPDATE fam_users SET last_summary = ? WHERE id = ?").bind(now.day, row.id));
          const lines = familySummary(fam, rowsById, row.id);
          if (lines.length) await send({ title: "家人今天還沒做完 🌱", body: lines.join("\n"), tag: "fam-summary" });
        }
      }
    } catch (e) {
      console.log("row error", row.id, e && e.message);
    }
  }));
  if (updates.length) await env.DB.batch(updates);
}

/* ================== AI 寫台詞（Cloudflare Workers AI） ================== */
const AI_MODELS = ["@cf/qwen/qwen3-30b-a3b-fp8", "@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/mistralai/mistral-small-3.1-24b-instruct"];
// 提示詞放在 GitHub 的 claude/ai-prompt.txt，改那個檔案就能調整台詞風格，不用重新部署；讀不到才用下面這份備用
const PROMPT_URL = "https://raw.githubusercontent.com/sen66star/Drink-Water/main/claude/ai-prompt.txt";
let promptCache = { at: 0, text: "" };
async function aiPrompt(name, plant) {
  if (!promptCache.text || Date.now() - promptCache.at > 2 * 60 * 1000) {
    try {
      const r = await fetch(PROMPT_URL + "?v=" + Math.floor(Date.now() / 60000));
      if (r.ok) {
        const t = (await r.text()).split("\n").filter(l => !l.startsWith("#")).join("\n").trim();
        if (t.includes("{habit}") && t.length > 100) promptCache = { at: Date.now(), text: t };
      }
    } catch (e) { console.log("ai-prompt.txt 讀取失敗，用備用提示詞", e && e.message); }
  }
  if (promptCache.text) return promptCache.text.replace(/\{habit\}/g, name).replace(/\{plant\}/g, plant);
  return builtinPrompt(name, plant);
}
function builtinPrompt(name, plant) {
  return `你是一盆會說話的小植物，名字叫「${plant}」，住在一個養成習慣的手機 App 裡，個性俏皮、愛鬧、會嗆人但不刻薄，像好朋友一樣催主人。
主人想養成的習慣是：「${name}」。

請寫三組台詞，全部用繁體中文、台灣口語（不要簡體字、不要中國用語）：
1. remind：時間到了提醒主人去做「${name}」，12 句。
2. overdue：提醒過了主人還沒做，再催一次，語氣更急、像在催債，6 句。
3. done：主人做完了，誇獎或鬧他一下，6 句。

規則：
- 每句 8～22 個字，一句一行，不要編號。
- 台詞要跟「${name}」這件事有關，有畫面、有梗，不要只是「記得${name}」。
- 可以偶爾放一個 emoji，不要每句都放。
- 可以在少數幾句用 {name} 代表植物自己的名字。
- 不要提到生病、死亡、身材、宗教、政治，不要給任何醫療或專業建議。
- 只輸出 JSON，格式：{"remind":[...],"overdue":[...],"done":[...]}，不要其他文字。`;
}
function cleanLines(arr, min, max) {
  const seen = new Set(), opens = {};
  let tilde = 0;
  const out = [];
  for (let x of (Array.isArray(arr) ? arr : [])) {
    x = String(x).replace(/^\s*[-*•]?\s*[\d一二三四五六七八九十]+[\.、\)）]\s*/, "").replace(/^["「『]|["」』]$/g, "").trim();
    if (/[～~]$/.test(x)) { tilde++; if (tilde > 2) x = x.replace(/[～~]+$/, "").replace(/[啦啊]$/, "") + (/[？！。]$/.test(x) ? "" : "。"); }
    const op = x.slice(0, 3);
    if (x.length < 4 || x.length > 40 || seen.has(x) || (opens[op] || 0) >= 2) continue;   // 同樣開頭最多 2 句
    seen.add(x); opens[op] = (opens[op] || 0) + 1;
    out.push(x);
    if (out.length >= max) break;
  }
  return out;
}
function extractJSON(text) {
  if (text && typeof text === "object") return text;   // 有些模型會直接回傳已解析的物件
  const t = String(text).replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/g, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("沒有 JSON：" + t.slice(0, 80));
  return JSON.parse(t.slice(a, b + 1));
}
function aiText(r) {
  if (r == null) return "";
  if (typeof r === "string") return r;
  if (r.response != null) return r.response;
  const c = r.choices && r.choices[0];
  if (c) return (c.message && (c.message.content || c.message.reasoning_content)) || c.text || "";
  if (r.result) return aiText(r.result);
  return r;
}
async function generateLines(env, name, plant) {
  const errs = [];
  for (const model of AI_MODELS) {
    try {
      const messages = [
        { role: "system", content: "你只會輸出 JSON。/no_think" },
        { role: "user", content: await aiPrompt(name, plant) }
      ];
      const r = await env.AI.run(model, { messages, max_tokens: 3000, temperature: 0.95 });
      const j = extractJSON(aiText(r));
      const out = { remind: cleanLines(j.remind, 6, 12), overdue: cleanLines(j.overdue, 3, 6), done: cleanLines(j.done, 3, 6), model };
      if (out.remind.length < 6 || out.overdue.length < 3 || out.done.length < 3)
        throw new Error(`句子太少（${out.remind.length}/${out.overdue.length}/${out.done.length}）`);
      return out;
    } catch (e) {
      const msg = `${model.split("/").pop()}：${String(e && e.message || e).slice(0, 160)}`;
      errs.push(msg); console.log("AI model failed", msg);
    }
  }
  const err = new Error("AI failed"); err.detail = errs; throw err;
}

/* ================== 家園（家人提醒） ================== */
const FAM_MAX = 5, ASSIGN_MAX = 6;
// 貼圖代號 → 通知裡顯示的文字（要跟網頁的 STICKERS 一致）
const ACTS = { a_pat:"拍了你一下 🫳", a_hit:"打了你一下 🫲", a_pound:"捶了你一下 👊", a_poke:"戳了你一下 👉", a_pinch:"捏了你一下 🤏" };   // 聊天室拍打動作（不發推播，對方打開 App 時播動畫）
const SIGNS = ["c01", "c02", "c03", "c04"];   // 舉牌子貼圖（字由使用者自己打）
const STICKERS = { s01:"早安 🌅", s02:"晚安 🌙", s03:"想你 🥺", s04:"愛你 ❤️", s05:"抱抱 🤗", s06:"加油 💪", s07:"辛苦了 🍵", s08:"謝謝 🙏", s09:"哈哈哈 😂", s10:"讚 👍",
  s11:"吃飯沒 🍚", s12:"多喝水 💧", s13:"早點睡 😴", s14:"收到 🫡", s15:"OK 👌", s16:"哭哭 😭", s17:"生氣氣 😤", s18:"在嗎？ 👀", s19:"出門小心 ☂️", s20:"到家了 🏠",
  s21:"哇噻 🤩", s22:"歐耶 🥳", s23:"啊啊啊 🤯", s24:"嗚嗚嗚 🥹", s25:"嘿嘿 😎",
  s26:"耶～～ 🎉", s27:"哼 😠", s28:"驚呆 😳", s29:"思考 🤔", s30:"崩潰 😭", s31:"拉粑粑 💩", s32:"心虛 😅", s33:"你好棒！ 🌟" };
const CODE_CHARS = "0123456789";   // 邀請碼只用數字，長輩比較好輸入
const rid = (n, chars = "abcdefghijkmnpqrstuvwxyz23456789") => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => chars[x % chars.length]).join("");
function cleanHabit(h) {
  const t = v => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
  return {
    name: String(h.name || "").trim().slice(0, 10),
    emoji: String(h.emoji || "").slice(0, 4),
    days: (Array.isArray(h.days) ? h.days : []).map(Number).filter(d => d >= 0 && d <= 6),
    times: [...new Set((Array.isArray(h.times) ? h.times : []).map(t).filter(Boolean))].sort().slice(0, 96)   /* 設幾個就留幾個（只去掉重複；96 個＝每 15 分鐘一次，防灌爆） */,
    lines: Object.fromEntries(["remind", "overdue", "done"].map(c => [c, (h.lines && Array.isArray(h.lines[c]) ? h.lines[c] : []).map(x => String(x).slice(0, 60)).slice(0, 20)]))
  };
}
// 誰能看、能管：互相照顧兩邊都可以；我照顧你只有 a（邀請的人）可以
const canManage = (l, me) => l.type === "mutual" || l.a === me;
const otherOf = (l, me) => (l.a === me ? l.b : l.a);
const myNickFor = (l, me) => (l.a === me ? l.nick_a : l.nick_b);   // 我怎麼稱呼對方

async function loadFamily(env) {
  const [u, l, a] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM fam_users"),
    env.DB.prepare("SELECT * FROM links"),
    env.DB.prepare("SELECT * FROM assigned")
  ]);
  const users = Object.fromEntries((u.results || []).map(x => [x.id, x]));
  const links = Object.fromEntries((l.results || []).map(x => [x.id, x]));
  const byTo = {}, byFrom = {};
  for (const x of a.results || []) {
    let habit = {}; try { habit = JSON.parse(x.habit); } catch (e) {}
    let snooze = null; try { snooze = x.snooze ? JSON.parse(x.snooze) : null; } catch (e) {}
    const item = { id: x.id, link: x.link, from: x.from_id, to: x.to_id, paused: !!x.paused, created: x.created, snooze, habit };
    (byTo[x.to_id] = byTo[x.to_id] || []).push(item);
    (byFrom[x.from_id] = byFrom[x.from_id] || []).push(item);
  }
  // 收到提醒的人怎麼稱呼設提醒的人：先用他取的暱稱，沒有就用對方自己的名字
  const nickFor = (linkId, me) => {
    const lk = links[linkId]; if (!lk) return "家人";
    const other = otherOf(lk, me);
    return myNickFor(lk, me) || (users[other] && users[other].name) || "家人";
  };
  return { users, links, byTo, byFrom, nickFor };
}
function habitDueToday(habit, row, now) {
  if (!(habit.days || []).includes(now.wd)) return [];
  return [...new Set((habit.times || []).map(toMin))].filter(m => m <= now.min).sort((x, y) => x - y);
}
function doneToday(row, hid, day) {
  let st = {}; try { st = JSON.parse(row.state); } catch (e) {}
  return ((st.habitDone || {})[hid] || []).filter(k => k.startsWith(day)).map(k => Number(k.slice(11)));
}
function atToday(row, hid, day) {   // 今天每個提醒實際完成的分鐘
  let st = {}; try { st = JSON.parse(row.state); } catch (e) {}
  const out = {};
  for (const [k, v] of Object.entries(st.habitAt || {})) { const [d, m, h] = k.split(" "); if (d === day && h === hid) out[m] = v; }
  return out;
}
function waterOf(row, hist = {}) {   // { "2026-12-01": { n, goal, times } }，今天用即時資料
  const out = { ...hist };
  if (row) {
    let s = {}, st = {}; try { s = JSON.parse(row.settings); st = JSON.parse(row.state); } catch (e) {}
    const d = localNow(row.tz).day;
    out[d] = st.day === d ? { n: Number(st.count) || 0, goal: slots(s).length, times: st.drinkAt || [] } : { n: 0, goal: slots(s).length, times: [] };
  }
  return out;
}
function familySummary(fam, rowsById, me) {
  const out = {};
  for (const a of fam.byFrom[me] || []) {
    const lk = fam.links[a.link]; if (!lk || a.paused || !canManage(lk, me)) continue;
    const row = rowsById[a.to]; if (!row) continue;
    const now = localNow(row.tz);
    const due = habitDueToday(a.habit, row, now), done = doneToday(row, a.id, now.day);
    if (due.some(m => !done.includes(m))) {
      const who = myNickFor(lk, me) || (fam.users[a.to] && fam.users[a.to].name) || "家人";
      (out[who] = out[who] || []).push(a.habit.name);
    }
  }
  return Object.entries(out).map(([who, list]) => `${who}：${list.join("、")}`);
}
function dayShift(day, n) {   // "2026-12-01" 往前後挪 n 天
  const [y, m, d] = day.split("-").map(Number), x = new Date(Date.UTC(y, m - 1, d + n));
  return x.toISOString().slice(0, 10);
}
async function logAssignedDone(env, id, hd, ha = {}) {
  const ids = Object.keys(hd).filter(k => k.startsWith("f"));
  if (!ids.length) return;
  const { results } = await env.DB.prepare(`SELECT id FROM assigned WHERE to_id = ? AND id IN (${ids.map(() => "?").join(",")})`).bind(id, ...ids).all();
  const ops = [];
  for (const { id: hid } of results || []) {
    const byDay = {};
    for (const k of hd[hid] || []) { const day = k.slice(0, 10), m = Number(k.slice(11)); if (/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(m)) (byDay[day] = byDay[day] || []).push(m); }
    for (const [day, list] of Object.entries(byDay)) {
      const at = {};   // 提醒分鐘 → 實際完成分鐘
      for (const [k, v] of Object.entries(ha)) { const [d, m, h] = k.split(" "); if (d === day && h === hid && list.includes(Number(m))) at[m] = v; }
      ops.push(env.DB.prepare(`INSERT INTO donelog (hid, day, done, at) VALUES (?1, ?2, ?3, ?4)
        ON CONFLICT(hid, day) DO UPDATE SET done = ?3, at = CASE WHEN ?4 = '{}' THEN donelog.at ELSE ?4 END`).bind(hid, day, JSON.stringify([...new Set(list)]), JSON.stringify(at)));
    }
  }
  if (ops.length) await env.DB.batch(ops);
}
function plantOf(row) {
  if (!row) return null;
  let s = {}, st = {};
  try { s = JSON.parse(row.settings); st = JSON.parse(row.state); } catch (e) {}
  const now = localNow(row.tz);
  const past = slots(s).filter(m => m <= now.min).length;
  const count = st.day === now.day ? (Number(st.count) || 0) : 0;
  return { total: Number(st.total) || 0, owe: Math.max(0, past - count), plantName: s.plantName || "小芽",
    lastDrink: Number(st.lastDrink) || 0, lastHabit: st.lastHabit || null, pimg: st.pimg || null };
}

async function familyApi(action, b, env, h) {
  const me = b.id;
  const now = Date.now();
  const user = me ? await env.DB.prepare("SELECT * FROM fam_users WHERE id = ?").bind(me).first() : null;
  const linkOf = async lid => {
    const l = await env.DB.prepare("SELECT * FROM links WHERE id = ?").bind(String(lid || "")).first();
    return l && (l.a === me || l.b === me) ? l : null;
  };

  if (action === "peek") {   // 落地頁：顯示誰邀請你
    const inv = await env.DB.prepare("SELECT * FROM invites WHERE code = ?").bind(String(b.code || "").toUpperCase()).first();
    if (!inv || now - inv.created > 7 * 86400000) return json({ error: "邀請碼不存在或已過期" }, 404, h);
    const from = await env.DB.prepare("SELECT name FROM fam_users WHERE id = ?").bind(inv.from_id).first();
    return json({ fromName: from ? from.name : "家人", type: inv.type }, 200, h);
  }

  if (action === "profile") {
    const name = String(b.name || "").trim().slice(0, 10);
    if (!name && !user) return json({ error: "請先填你的名字" }, 400, h);
    const summary = /^\d{2}:\d{2}$/.test(b.summary || "") ? b.summary : (user ? user.summary : "21:30");
    await env.DB.prepare(`INSERT INTO fam_users (id, name, summary, created) VALUES (?1, ?2, ?3, ?4)
      ON CONFLICT(id) DO UPDATE SET name = CASE WHEN ?2 = '' THEN name ELSE ?2 END, summary = ?3`).bind(me, name, summary, now).run();
    return json({ ok: true }, 200, h);
  }

  if (!user) return json({ error: "請先填你的名字", needName: true }, 400, h);

  if (action === "state") {
    const fam = await loadFamily(env);
    const mineLinks = Object.values(fam.links).filter(l => l.a === me || l.b === me);
    const otherIds = mineLinks.map(l => otherOf(l, me));
    const rows = otherIds.length ? (await env.DB.prepare(`SELECT * FROM subs WHERE id IN (${otherIds.map(() => "?").join(",")})`).bind(...otherIds).all()).results || [] : [];
    const rowsById = Object.fromEntries(rows.map(r => [r.id, r]));
    // 近 7 天的完成紀錄
    const ids = (fam.byFrom[me] || []).map(a => a.id);
    const logs = ids.length ? (await env.DB.prepare(`SELECT * FROM donelog WHERE hid IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results || [] : [];
    const logBy = {}, atBy = {};
    for (const x of logs) {
      try { (logBy[x.hid] = logBy[x.hid] || {})[x.day] = JSON.parse(x.done); } catch (e) {}
      try { (atBy[x.hid] = atBy[x.hid] || {})[x.day] = JSON.parse(x.at || "{}"); } catch (e) {}
    }
    // 家人近 7 天的喝水紀錄（只給能照顧他的人看）
    const manageIds = mineLinks.filter(l => canManage(l, me)).map(l => otherOf(l, me));
    const dl = manageIds.length ? (await env.DB.prepare(`SELECT * FROM daylog WHERE uid IN (${manageIds.map(() => "?").join(",")}) AND day >= ?`).bind(...manageIds, dayShift(localNow("Asia/Taipei").day, -8)).all()).results || [] : [];
    const waterBy = {};
    for (const x of dl) { let t = []; try { t = JSON.parse(x.times); } catch (e) {} (waterBy[x.uid] = waterBy[x.uid] || {})[x.day] = { n: x.water, goal: x.goal, times: t }; }
    const family = mineLinks.map(l => {
      const other = otherOf(l, me), manage = canManage(l, me), row = rowsById[other];
      const role = l.type === "mutual" ? "mutual" : (l.a === me ? "carer" : "cared");
      const lastPoke = l.a === me ? l.poke_a : l.poke_b;
      return {
        link: l.id, role, nick: myNickFor(l, me), name: (fam.users[other] && fam.users[other].name) || "家人",
        push: !!row && !String(row.sub).includes('"dead"'),
        plant: manage ? plantOf(row) : null,
        water: manage ? waterOf(row, waterBy[other]) : null,
        today: row ? localNow(row.tz).day : null,
        pokeWait: Math.max(0, Math.ceil((lastPoke + 3600000 - now) / 1000)),
        readAt: (l.a === me ? l.read_b : l.read_a) || 0,   // 對方讀到我哪一則

        assigned: manage ? (fam.byFrom[me] || []).filter(a => a.link === l.id).map(a => {
          const log = { ...(logBy[a.id] || {}) }, at = { ...(atBy[a.id] || {}) };
          if (row) { const d = localNow(row.tz).day; log[d] = doneToday(row, a.id, d); at[d] = { ...(at[d] || {}), ...atToday(row, a.id, d) }; }
          const snz = a.snooze && row && a.snooze.day === localNow(row.tz).day ? a.snooze : null;
          return { id: a.id, paused: a.paused, created: a.created, snooze: snz, ...a.habit, log, at };
        }) : []
      };
    });
    const forMe = (fam.byTo[me] || []).map(a => ({ id: a.id, paused: a.paused, from: fam.nickFor(a.link, me), link: a.link, snooze: a.snooze, ...a.habit }));
    // 最近 30 天、每位家人最多 20 則貼圖
    const linkIds = mineLinks.map(l => l.id);
    await photoSweep(env).catch(() => {});
    const stk = linkIds.length ? (await env.DB.prepare(`SELECT * FROM stickers WHERE link IN (${linkIds.map(() => "?").join(",")}) AND at > ? ORDER BY at DESC LIMIT 300`).bind(...linkIds, now - 30 * 86400000).all()).results || [] : [];
    const stickers = stk.map(x => ({ id: x.id, link: x.link, mine: x.from_id === me, sticker: x.sticker, text: x.sticker === "sos" && x.from_id === me ? "" : x.text || "", at: x.at, reply: x.reply || 0 }));   // 位置只給收的人
    return json({ me: { name: user.name, summary: user.summary, lockid: user.lockid || "" }, family, forMe, stickers, now }, 200, h);
  }

  if (action === "invite") {
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM links WHERE a = ?1 OR b = ?1").bind(me).first()).n;
    if (n >= FAM_MAX) return json({ error: `最多只能連結 ${FAM_MAX} 位家人` }, 400, h);
    await env.DB.prepare("DELETE FROM invites WHERE created < ?").bind(now - 7 * 86400000).run();
    let code = rid(6, CODE_CHARS);
    for (let i = 0; i < 5 && await env.DB.prepare("SELECT code FROM invites WHERE code = ?").bind(code).first(); i++) code = rid(6, CODE_CHARS);   // 避免撞號
    await env.DB.prepare("INSERT INTO invites (code, from_id, type, created) VALUES (?, ?, ?, ?)").bind(code, me, b.type === "care" ? "care" : "mutual", now).run();
    return json({ code }, 200, h);
  }

  if (action === "accept") {
    const code = String(b.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const inv = await env.DB.prepare("SELECT * FROM invites WHERE code = ?").bind(code).first();
    if (!inv || now - inv.created > 7 * 86400000) return json({ error: "邀請碼不存在或已過期" }, 404, h);
    if (inv.from_id === me) return json({ error: "這是你自己發出的邀請喔" }, 400, h);
    const dup = await env.DB.prepare("SELECT id FROM links WHERE (a = ?1 AND b = ?2) OR (a = ?2 AND b = ?1)").bind(inv.from_id, me).first();
    if (dup) { await env.DB.prepare("DELETE FROM invites WHERE code = ?").bind(code).run(); return json({ error: "你們已經是家人了" }, 400, h); }
    for (const who of [me, inv.from_id]) {
      const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM links WHERE a = ?1 OR b = ?1").bind(who).first()).n;
      if (n >= FAM_MAX) return json({ error: who === me ? `你已經有 ${FAM_MAX} 位家人了` : `對方已經有 ${FAM_MAX} 位家人了` }, 400, h);
    }
    const lid = "l" + rid(12);
    await env.DB.batch([
      env.DB.prepare("INSERT INTO links (id, a, b, type, nick_a, nick_b, created) VALUES (?, ?, ?, ?, '', ?, ?)").bind(lid, inv.from_id, me, inv.type, String(b.nick || "").trim().slice(0, 10), now),
      env.DB.prepare("DELETE FROM invites WHERE code = ?").bind(code)
    ]);
    // 通知邀請的人
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(inv.from_id).first();
    if (row) await sendPush(JSON.parse(row.sub), { title: `${user.name} 接受了你的邀請 🌱`, body: "到家園幫他取個暱稱吧", tag: "fam" }, env).catch(() => {});
    return json({ ok: true, link: lid }, 200, h);
  }

  const l = await linkOf(b.link);

  if (action === "nick") {
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    const col = l.a === me ? "nick_a" : "nick_b";
    await env.DB.prepare(`UPDATE links SET ${col} = ? WHERE id = ?`).bind(String(b.nick || "").trim().slice(0, 10), l.id).run();
    return json({ ok: true }, 200, h);
  }

  if (action === "unlink") {
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM donelog WHERE hid IN (SELECT id FROM assigned WHERE link = ?)").bind(l.id),
      env.DB.prepare("DELETE FROM assigned WHERE link = ?").bind(l.id),
      env.DB.prepare("DELETE FROM stickers WHERE link = ?").bind(l.id),
      env.DB.prepare("DELETE FROM links WHERE id = ?").bind(l.id)
    ]);
    return json({ ok: true }, 200, h);
  }

  if (action === "assign") {
    if (!l || !canManage(l, me)) return json({ error: "你不能幫這位家人設提醒" }, 403, h);
    const to = otherOf(l, me);
    const habit = cleanHabit(b.habit || {});
    if (!habit.name || !habit.days.length || !habit.times.length) return json({ error: "名稱、哪幾天、時間都要填" }, 400, h);
    // 編輯已經設好的提醒：只有設的人可以改
    if (b.habitId) {
      const old = await env.DB.prepare("SELECT * FROM assigned WHERE id = ?").bind(String(b.habitId)).first();
      if (!old || old.link !== l.id) return json({ error: "找不到這個提醒" }, 404, h);
      if (old.from_id !== me) return json({ error: "只有設這個提醒的人可以修改" }, 403, h);
      await env.DB.prepare("UPDATE assigned SET habit = ?, snooze = '' WHERE id = ?").bind(JSON.stringify(habit), old.id).run();
      const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(old.to_id).first();
      if (row) {
        const fam = await loadFamily(env);
        await sendPush(JSON.parse(row.sub), { title: `${fam.nickFor(l.id, old.to_id)}改了你的提醒：${habit.emoji ? habit.emoji + " " : ""}${habit.name}`, body: `${habit.times.join("、")}`, tag: "fam" }, env).catch(() => {});
      }
      return json({ ok: true, id: old.id }, 200, h);
    }
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM assigned WHERE to_id = ?").bind(to).first()).n;
    if (n >= ASSIGN_MAX) return json({ error: `一個人最多被設 ${ASSIGN_MAX} 個提醒` }, 400, h);
    const id = "f" + rid(10);
    await env.DB.prepare("INSERT INTO assigned (id, link, from_id, to_id, habit, created) VALUES (?, ?, ?, ?, ?, ?)").bind(id, l.id, me, to, JSON.stringify(habit), now).run();
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(to).first();
    if (row) {
      const fam = await loadFamily(env);
      await sendPush(JSON.parse(row.sub), { title: `${fam.nickFor(l.id, to)}幫你設了提醒：${habit.emoji ? habit.emoji + " " : ""}${habit.name}`, body: "打開喝水啦就看得到", tag: "fam" }, env).catch(() => {});
    }
    return json({ ok: true, id }, 200, h);
  }

  if (action === "unassign" || action === "pause") {
    const a = await env.DB.prepare("SELECT * FROM assigned WHERE id = ?").bind(String(b.habitId || "")).first();
    if (!a) return json({ error: "找不到這個提醒" }, 404, h);
    if (action === "unassign") {
      if (a.from_id !== me) return json({ error: "只有設這個提醒的人可以刪除" }, 403, h);
      await env.DB.batch([env.DB.prepare("DELETE FROM assigned WHERE id = ?").bind(a.id), env.DB.prepare("DELETE FROM donelog WHERE hid = ?").bind(a.id)]);
    } else {
      if (a.to_id !== me) return json({ error: "只有收到提醒的人可以暫停" }, 403, h);
      await env.DB.prepare("UPDATE assigned SET paused = ? WHERE id = ?").bind(b.paused ? 1 : 0, a.id).run();
    }
    return json({ ok: true }, 200, h);
  }

  // 家人按「我完成啦／喝水啦」或「等等我呀」：通知設提醒的人
  if (action === "report") {
    const a = await env.DB.prepare("SELECT * FROM assigned WHERE id = ?").bind(String(b.habitId || "")).first();
    if (!a || a.to_id !== me) return json({ error: "找不到這個提醒" }, 404, h);
    const lk = await env.DB.prepare("SELECT * FROM links WHERE id = ?").bind(a.link).first();
    if (!lk) return json({ error: "找不到這位家人" }, 404, h);
    let habit = {}; try { habit = JSON.parse(a.habit); } catch (e) {}
    const who = myNickFor(lk, a.from_id) || user.name;   // 設提醒的人怎麼稱呼我
    const label = `${habit.emoji ? habit.emoji + " " : ""}${habit.name || "提醒"}`;
    let msg;
    if (b.kind === "later") {
      const row = await env.DB.prepare("SELECT tz FROM subs WHERE id = ?").bind(me).first();
      const t = localNow(row ? row.tz : "Asia/Taipei");
      const slot = Number.isFinite(Number(b.slot)) ? Number(b.slot) : t.min;
      const until = Math.min(t.min + 30, 1439);
      await env.DB.prepare("UPDATE assigned SET snooze = ? WHERE id = ?").bind(JSON.stringify({ day: t.day, slot, until }), a.id).run();
      msg = { title: `${who}：等等我呀！待會兒馬上做`, body: `${label}・${fmt(until)} 會再提醒一次`, tag: "fam-report" };
    } else {
      const water = /水/.test(habit.name || "");
      msg = { title: `${who}：${water ? "喝水啦！" : "我完成啦！"} ✓`, body: label, tag: "fam-report" };
    }
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(a.from_id).first();
    if (row) await sendPush(JSON.parse(row.sub), msg, env).catch(() => {});
    return json({ ok: true }, 200, h);
  }

  // 傳貼圖或文字訊息：只要是家人都可以，每人每小時最多 200 則
  if (action === "sticker") {
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    const sid = String(b.sticker || ""), isSign = SIGNS.includes(sid), isTxt = sid === "txt", isAct = !!ACTS[sid];
    const text = isSign ? Array.from(String(b.text || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim()).slice(0, 8).join("")
      : isTxt ? Array.from(String(b.text || "").replace(/\r/g, "").trim()).slice(0, 2000).join("") : "";   // 純文字訊息：上限 2000 字只是防灌爆
    const st = isSign ? (text ? `「${text}」` : "") : isTxt ? text : isAct ? ACTS[sid] : STICKERS[sid];
    if (!st) return json({ error: isSign ? "牌子上要寫字喔" : isTxt ? "訊息是空的" : "沒有這個貼圖" }, 400, h);
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM stickers WHERE from_id = ? AND at > ?").bind(me, now - 3600000).first()).n;
    if (n >= 200) return json({ error: "傳太多了，休息一下再傳" }, 429, h);
    if (isAct){   // 防連按：同一個動作 10 秒內只算一次
      const dup = await env.DB.prepare("SELECT 1 FROM stickers WHERE from_id = ? AND link = ? AND sticker = ? AND at > ? LIMIT 1").bind(me, l.id, sid, now - 10000).first();
      if (dup) return json({ ok: true, dup: true }, 200, h);
    }
    const to = otherOf(l, me);
    // 回覆：只能回覆同一個聊天室裡的訊息
    let reply = Number(b.reply) || 0;
    if (reply && !(await env.DB.prepare("SELECT 1 FROM stickers WHERE id = ? AND link = ?").bind(reply, l.id).first())) reply = 0;
    await env.DB.batch([
      env.DB.prepare("INSERT INTO stickers (link, from_id, to_id, sticker, at, text, reply) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(l.id, me, to, sid, now, text, reply),
      env.DB.prepare("DELETE FROM stickers WHERE at < ?").bind(now - 30 * 86400000)
    ]);
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(to).first();
    const who = myNickFor(l, to) || user.name;
    const short = Array.from(st.replace(/\s+/g, " ")).slice(0, 80).join("") + (Array.from(st).length > 80 ? "…" : "");
    if (row && !isAct) await sendPush(JSON.parse(row.sub), { title: isTxt ? `${who}：${short}` : `${who}傳了貼圖：${st}`, body: "", tag: "sticker" }, env).catch(() => {});
    return json({ ok: true }, 200, h);
  }

  // 🆘 求救碼：設定頁拿來做捷徑；reset 換一組新的（舊的立刻失效）
  if (action === "sostoken" || action === "sosreset") {
    let tok = user.sos || "";
    if (!tok || action === "sosreset") {
      tok = [...crypto.getRandomValues(new Uint8Array(12))].map(x => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
      await env.DB.prepare("UPDATE fam_users SET sos = ? WHERE id = ?").bind(tok, me).run();
    }
    const ls = (await env.DB.prepare("SELECT * FROM links WHERE a = ? OR b = ?").bind(me, me).all()).results || [];
    const people = [];
    for (const x of ls) {
      const u = await env.DB.prepare("SELECT name, lockid FROM fam_users WHERE id = ?").bind(otherOf(x, me)).first();
      people.push({ link: x.id, name: myNickFor(x, me) || (u && u.name) || "家人", ready: !!(u && u.lockid) });
    }
    return json({ token: tok, families: ls.length, people, to: user.sos_to || "" }, 200, h);
  }
  // 📍 位置只給哪位家人看（空白＝所有家人）
  if (action === "sosto") {
    if (b.link && !l) return json({ error: "找不到這位家人" }, 404, h);
    await env.DB.prepare("UPDATE fam_users SET sos_to = ? WHERE id = ?").bind(l ? l.id : "", me).run();
    return json({ ok: true }, 200, h);
  }
  // 📍 登記我手機的公鑰（私鑰只在手機裡，不會傳上來）
  if (action === "lockey") {
    const pub = String(b.pub || "");
    try { if (pub.length > 600) throw 0; await locKey(pub); } catch (e) { return json({ error: "鑰匙格式不對" }, 400, h); }
    const lockid = await locKid(pub);
    await env.DB.prepare("UPDATE fam_users SET lockey = ?, lockid = ? WHERE id = ?").bind(pub, lockid, me).run();
    return json({ ok: true, lockid }, 200, h);
  }
  // 🆘 取消：誤觸時點自己手機上的通知
  if (action === "soscancel") {
    const r = await env.DB.prepare("UPDATE sos_pending SET state = 'cancel', locs = '' WHERE id = ? AND uid = ? AND state = 'wait'").bind(Number(b.pid) || 0, me).run();
    const row = await env.DB.prepare("SELECT state FROM sos_pending WHERE id = ? AND uid = ?").bind(Number(b.pid) || 0, me).first();
    return json({ ok: true, cancelled: !!(r.meta && r.meta.changes), state: row ? row.state : "" }, 200, h);
  }

  // 已讀：記下我讀到這位家人的哪一則
  if (action === "read") {
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    const col = l.a === me ? "read_a" : "read_b", at = Math.min(Number(b.at) || 0, now);
    await env.DB.prepare(`UPDATE links SET ${col} = MAX(${col}, ?) WHERE id = ?`).bind(at, l.id).run();
    return json({ ok: true }, 200, h);
  }

  // 收回：只能收回自己傳的，整則刪掉（對方那邊也跟著消失）
  if (action === "unsend") {
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    await env.DB.prepare("DELETE FROM voice WHERE sid = (SELECT id FROM stickers WHERE id = ? AND link = ? AND from_id = ?)").bind(Number(b.sid) || 0, l.id, me).run();
    await env.DB.prepare("DELETE FROM photo WHERE sid = (SELECT id FROM stickers WHERE id = ? AND link = ? AND from_id = ?)").bind(Number(b.sid) || 0, l.id, me).run();
    await env.DB.prepare("DELETE FROM stickers WHERE id = ? AND link = ? AND from_id = ?").bind(Number(b.sid) || 0, l.id, me).run();
    return json({ ok: true }, 200, h);
  }

  if (action === "poke") {
    if (!l || !canManage(l, me)) return json({ error: "你不能戳這位家人" }, 403, h);
    const col = l.a === me ? "poke_a" : "poke_b";
    const wait = l[col] + 3600000 - now;
    if (wait > 0) return json({ error: `剛戳過了，${Math.ceil(wait / 60000)} 分鐘後再戳`, wait: Math.ceil(wait / 1000) }, 429, h);
    const to = otherOf(l, me);
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(to).first();
    if (!row) return json({ error: "對方還沒開啟推播，戳不到" }, 400, h);
    // 台詞：優先用我幫他設、今天還沒做的提醒；沒有就用喝水台詞
    const tnow = localNow(row.tz), fam = await loadFamily(env);
    const pending = (fam.byFrom[me] || []).filter(a => a.link === l.id && !a.paused && habitDueToday(a.habit, row, tnow).some(m => !doneToday(row, a.id, tnow.day).includes(m)));
    const plant = plantOf(row);
    let line;
    if (pending.length) {
      const a = pick(pending), own = (a.habit.lines && a.habit.lines.remind) || [];
      line = pick(own.length ? own : LINES.habit.remind).replace(/\{item\}/g, a.habit.name);
    } else {
      line = pick(activeLines(await getPool(), "remind", tnow.day));
    }
    line = line.replace(/\{name\}/g, plant.plantName).replace("{owe}", plant.owe).replace("{next}", "等一下");
    await env.DB.prepare(`UPDATE links SET ${col} = ? WHERE id = ?`).bind(now, l.id).run();
    const res = await sendPush(JSON.parse(row.sub), { title: `${user.name}叫我來催你：${line}`, body: "", tag: "poke" }, env);
    return json({ ok: res.ok }, res.ok ? 200 : 502, h);
  }

  return json({ error: "not found" }, 404, h);
}

/* ================== API ================== */
const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const okId = id => typeof id === "string" && /^[A-Za-z0-9-]{16,64}$/.test(id);

function cors(env, req) {
  const allow = env.ALLOWED_ORIGIN || "*";
  const origin = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": allow === "*" ? "*" : (origin === allow ? origin : allow),
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, "Content-Type": "application/json" } });

function cleanSettings(s = {}) {
  const t = v => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
  return {
    mode: s.mode === "custom" ? "custom" : "interval",
    interval: Math.min(720, Math.max(15, Number(s.interval) || 90)),
    startAt: t(s.startAt) || "08:00",
    times: (Array.isArray(s.times) ? s.times : []).map(t).filter(Boolean).slice(0, 48),
    quietOn: !!s.quietOn,
    quietStart: t(s.quietStart) || "22:30",
    quietEnd: t(s.quietEnd) || "07:30",
    plantName: String(s.plantName || "小芽").slice(0, 8),
    sitOn: !!s.sitOn,
    sitInterval: Math.min(240, Math.max(15, Number(s.sitInterval) || 60)),
    sitStart: t(s.sitStart) || "09:00",
    sitEnd: t(s.sitEnd) || "18:00",
    sitMode: s.sitMode === "custom" ? "custom" : "interval",
    sitTimes: (Array.isArray(s.sitTimes) ? s.sitTimes : []).map(t).filter(Boolean).slice(0, 48),
    sitDays: (Array.isArray(s.sitDays) ? s.sitDays : [0, 1, 2, 3, 4, 5, 6]).map(Number).filter(d => d >= 0 && d <= 6),
    habits: (Array.isArray(s.habits) ? s.habits : []).slice(0, 4).map(h => ({
      id: String(h.id || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 24),
      name: String(h.name || "").slice(0, 10),
      emoji: String(h.emoji || "📌").slice(0, 4),
      on: h.on !== false,
      days: (Array.isArray(h.days) ? h.days : []).map(Number).filter(d => d >= 0 && d <= 6),
      times: [...new Set((Array.isArray(h.times) ? h.times : []).map(t).filter(Boolean))].sort().slice(0, 96)   /* 設幾個就留幾個（只去掉重複；96 個＝每 15 分鐘一次，防灌爆） */,
      lines: Object.fromEntries(["remind", "overdue"].map(c => [c, (h.lines && Array.isArray(h.lines[c]) ? h.lines[c] : []).map(x => String(x).slice(0, 60)).slice(0, 20)]))
    })).filter(h => h.id && h.name)
  };
}

async function handle(req, env, ctx) {
  const h = cors(env, req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  const url = new URL(req.url), path = url.pathname;

  // 🆘 緊急求救：手機捷徑（敲背面兩下）呼叫，用求救碼辨認身分，GET、POST 都可以
  if (path === "/sos") { await ensureTable(env); return sosStart(url.searchParams, env, ctx, h); }

  if (req.method === "GET" && path === "/vapid") return json({ key: env.VAPID_PUBLIC_KEY }, 200, h);
  if (req.method === "GET" && path === "/") return new Response("喝水啦推播伺服器運作中 💧", { headers: { ...h, "Content-Type": "text/plain; charset=utf-8" } });
  if (req.method !== "POST") return json({ error: "not found" }, 404, h);

  const raw = await req.text();
  if (raw.length > (path.startsWith("/voice/") || path.startsWith("/photo/") ? 6000000 : 8000)) return json({ error: "too large" }, 413, h);   // 語音、照片比較大
  let b; try { b = JSON.parse(raw); } catch (e) { return json({ error: "bad json" }, 400, h); }
  if (path === "/family/peek") { await ensureTable(env); return familyApi("peek", b, env, h); }   // 邀請連結落地頁，還沒有身分
  if (!okId(b.id)) return json({ error: "bad id" }, 400, h);
  await ensureTable(env);
  if (path.startsWith("/voice/")) return voiceApi(path.slice(7), b, env, h);
  if (path.startsWith("/photo/")) return photoApi(path.slice(7), b, env, h);

  if (path === "/sync") {
    const sub = b.sub;
    let host = "";
    try { host = new URL(sub.endpoint).hostname; } catch (e) {}
    if (!sub || !sub.keys || !sub.keys.p256dh || !sub.keys.auth || !String(sub.endpoint).startsWith("https://") || !PUSH_HOSTS.some(r => r.test(host)))
      return json({ error: "bad subscription" }, 400, h);
    const st = b.state || {};
    const hd = {};
    if (st.habitDone && typeof st.habitDone === "object") {
      for (const [k, v] of Object.entries(st.habitDone).slice(0, 14)) {
        if (Array.isArray(v)) hd[String(k).slice(0, 24)] = v.map(x => String(x).slice(0, 20)).slice(0, 12);
      }
    }
    const lh = st.lastHabit && typeof st.lastHabit === "object" ? { id: String(st.lastHabit.id || "").slice(0, 24), at: Number(st.lastHabit.at) || 0 } : null;
    const mins = v => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n < 1440 ? n : null; };
    const drinkAt = Array.isArray(st.drinkAt) ? st.drinkAt.map(mins).filter(x => x !== null).slice(-40) : [];
    const habitAt = {};
    if (st.habitAt && typeof st.habitAt === "object")
      for (const [k, v] of Object.entries(st.habitAt).slice(0, 60)) { const m = mins(v); if (m !== null) habitAt[String(k).slice(0, 48)] = m; }
    const pimg = typeof st.pimg === "string" && /^[a-z]{2,12}_[a-z_]{3,24}$/.test(st.pimg) ? st.pimg : null;   // 目前盆栽的圖（植物精靈），家園顯示用
    const state = { day: String(st.day || "").slice(0, 10), count: Number(st.count) || 0, lastDrink: Number(st.lastDrink) || 0, habitDone: hd, total: Number(st.total) || 0, lastHabit: lh, drinkAt, habitAt, pimg };
    let tz = String(b.tz || "Asia/Taipei").slice(0, 64);
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch (e) { tz = "Asia/Taipei"; }
    await env.DB.prepare(`INSERT INTO subs (id, sub, settings, state, tz, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
      ON CONFLICT(id) DO UPDATE SET sub = ?2, settings = ?3, state = ?4, tz = ?5, updated = ?6`)
      .bind(b.id, JSON.stringify({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }),
        JSON.stringify(cleanSettings(b.settings)), JSON.stringify(state), tz, Date.now()).run();
    await logAssignedDone(env, b.id, hd, habitAt);
    if (/^\d{4}-\d{2}-\d{2}$/.test(state.day)) {
      const g = slots(cleanSettings(b.settings)).length;
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO daylog (uid, day, water, goal, times) VALUES (?1, ?2, ?3, ?4, ?5)
          ON CONFLICT(uid, day) DO UPDATE SET water = ?3, goal = ?4, times = ?5`).bind(b.id, state.day, Math.min(state.count, 99), g, JSON.stringify(drinkAt)),
        env.DB.prepare("DELETE FROM daylog WHERE uid = ? AND day < ?").bind(b.id, dayShift(state.day, -40))
      ]);
    }
    return json({ ok: true }, 200, h);
  }

  if (path.startsWith("/family/")) return familyApi(path.slice(8), b, env, h);

  if (path === "/lines") {
    if (!env.AI) return json({ error: "伺服器還沒綁定 Workers AI" }, 503, h);
    const name = String(b.name || "").trim().slice(0, 10);
    if (!name) return json({ error: "缺少習慣名稱" }, 400, h);
    const plant = String(b.plant || "小芽").slice(0, 8);
    // 每台裝置每天最多 10 次
    const today = localNow("Asia/Taipei").day;
    const q = await env.DB.prepare("SELECT day, n FROM gen_quota WHERE id = ?").bind(b.id).first();
    const n = (q && q.day === today) ? Number(q.n) : 0;
    if (n >= 10) return json({ error: "今天的 AI 額度用完了，明天再試" }, 429, h);
    await env.DB.prepare("INSERT INTO gen_quota (id, day, n) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET day = ?2, n = ?3").bind(b.id, today, n + 1).run();
    try {
      const lines = await generateLines(env, name, plant);
      return json(lines, 200, h);
    } catch (e) {
      console.log("AI failed", e && e.message, e && e.detail);
      return json({ error: "AI 暫時沒回應", detail: e && e.detail }, 502, h);
    }
  }

  if (path === "/unsubscribe") {
    // 關掉推播只停止推送，資料留著
    await env.DB.prepare(`UPDATE subs SET sub = '{"dead":true}' WHERE id = ?`).bind(b.id).run();
    return json({ ok: true }, 200, h);
  }

  // 還原舊資料：iPhone 刪掉主畫面 App 再加回來會換成新的裝置 ID，用舊 ID 把設定、紀錄拿回來
  // 舊 ID 是一長串亂碼，只有本人能從 Cloudflare 查到，所以拿 ID 本身當鑰匙
  if (path === "/backup") {
    const d = String(b.data || "");
    if (d.length > 150000) return json({ error: "備份太大" }, 413, h);
    try { JSON.parse(d); } catch (e) { return json({ error: "備份格式不對" }, 400, h); }
    await env.DB.prepare("INSERT INTO backup (id, data, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET data = ?2, updated = ?3")
      .bind(b.id, d, Date.now()).run();
    return json({ ok: true }, 200, h);
  }

  if (path === "/restore") {
    const old = String(b.old || "").trim();
    if (!/^[0-9a-z-]{16,64}$/i.test(old)) return json({ error: "還原碼格式不對" }, 400, h);
    const row = await env.DB.prepare("SELECT settings, state FROM subs WHERE id = ?").bind(old).first();
    const fu = await env.DB.prepare("SELECT name FROM fam_users WHERE id = ?").bind(old).first();
    const bk = await env.DB.prepare("SELECT data FROM backup WHERE id = ?").bind(old).first();
    if (!row && !fu && !bk) return json({ error: "找不到這個還原碼的資料" }, 404, h);
    let settings = null, state = null, backup = null;
    try { if (row) { settings = JSON.parse(row.settings); state = JSON.parse(row.state); } } catch (e) {}
    try { if (bk) backup = JSON.parse(bk.data); } catch (e) {}
    return json({ ok: true, settings, state, backup, name: fu ? fu.name : "" }, 200, h);
  }

  if (path === "/test") {
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(b.id).first();
    if (!row) return json({ error: "not subscribed" }, 404, h);
    const msg = buildMessage(row, JSON.parse(row.settings), JSON.parse(row.state), localNow(row.tz), "test");
    const res = await sendPush(JSON.parse(row.sub), msg, env);
    if (res.status === 404 || res.status === 410) await env.DB.prepare("DELETE FROM subs WHERE id = ?").bind(b.id).run();
    return json({ ok: res.ok, status: res.status }, res.ok ? 200 : 502, h);
  }

  return json({ error: "not found" }, 404, h);
}

// 簡體轉繁體（台灣用字）：單字對照取自 OpenCC（opencc-js，MIT／Apache-2.0），再補常見詞修正
const S2T_S = "㐷㐹㐽㑇㑈㑔㑩㓥㓰㔉㖊㖞㘎㚯㛀㛣㛤㟆㟥㡎㤘㤽㥪㧏㧐㧑㧟㧰㨫㭎㭏㭤㭴㱩㱮㲿㳔㳕㳠㳡㳽㴋㶉㶶㶽㺍㻅䀥䁖䂵䃅䅉䅟䇲䉤䌶䌷䌸䌹䌺䌻䌼䌽䌾䌿䍀䍁䍠䎬䏝䓓䓕䓖䓨䗖䙌䙓䜣䜤䜧䜩䝙䞍䞐䟢䥺䥽䥾䦂䦃䦅䦆䦶䦷䩄䯄䯅䲝䲟䲠䲡䲢䲣䴓䴔䴕䴖䴗䴘䴙䶮万与丑专业丛东丝丢两严丧个丰临为丽举么义乌乐乔习乡书买乱争于亏云亘亚产亩亲亵亸亿仅仆从仑仓仪们价众优伙会伛伞伟传伡伣伤伥伦伧伪伫体余佣佥侠侣侥侦侧侨侩侪侬侭俣俦俨俩俪俫俭债倾偬偻偾偿傤傥傧储傩儿兑兖党兰关兴兹养兽冁内冈册写军农冯冲决况冻净凄准凉减凑凛几凤凫凭凯凶击凿刍划刘则刚创删别刬刭刹刽刾刿剀剂剐剑剥剧劝办务劢动励劲劳势勋勚匀匦匮区医华协单卖占卢卤卧卫却卺厂厅历厉压厌厍厐厕厘厢厣厦厨厩厮县叁参叆叇双发变叙叠叶号叹叽吁后吓吕吗吨听启吴呐呒呓呕呖呗员呙呛呜咏咙咛咝咤咨咸响哑哒哓哔哕哗哙哜哝哟唛唝唠唡唢唤啧啬啭啮啯啰啴啸喷喽喾嗫嗳嘘嘤嘱噜嚣团园囱围囵国图圆圣圹场坏块坚坛坜坝坞坟坠垄垅垆垒垦垩垫垭垯垱垲垴埘埙埚堑堕塆墙壮声壳壶壸处备复够头夸夹夺奁奂奋奖奥妆妇妈妩妪妫姗姹娄娅娆娇娈娱娲娴婳婴婵婶媪媭嫒嫔嫱嬷孙学孪宁宝实宠审宪宫宽宾寝对寻导寿将尔尘尝尧尴尸尽层屃屉届属屡屦屿岁岂岖岗岘岚岛岩岭岳岽岿峃峄峡峣峤峥峦崂崃崄崭嵘嵚嵝巅巩巯币帅师帏帐帘帜带帧帮帱帻帼幂干并广庄庆庐庑库应庙庞废庼廪开异弃弑张弥弪弯弹强归当录彟彦彨彻征径徕忆忏忧忾怀态怂怃怄怅怆怜总怼怿恋恒恳恶恸恹恺恻恼恽悦悫悬悭悮悯惊惧惨惩惫惬惭惮惯愠愤愦愿慑慭懑懒懔戆戋戏戗战戬戯户扑执扩扪扫扬扰抚抛抟抠抡抢护报担拟拢拣拥拦拧拨择挂挚挛挜挝挞挟挠挡挢挣挤挥挦捝捞损捡换捣据掳掴掷掸掺掼揽揾揿搀搁搂搄搅携摄摅摆摇摈摊撄撑撵撷撸撺擜擞攒敌敚敛敩数斋斓斗斩断无旧时旷旸昙昵昼昽显晋晒晓晔晕晖暂暧术朴机杀杂权杠条来杨杩杰极构枞枢枣枥枧枨枪枫枭柜柠柽栀栅标栈栉栊栋栌栎栏树栖样栾桠桡桢档桤桥桦桧桨桩桪梦梼梾梿检棁棂椁椝椟椠椢椤椫椭椮楼榄榅榇榈榉榝槚槛槟槠横樯樱橥橱橹橼檩欢欤欧歼殁殇残殒殓殚殡殴毁毂毕毙毡毵氇气氢氩氲汇汉汤汹沄沟没沣沤沥沦沧沨沩沪泞泪泶泷泸泺泻泼泽泾洁洒洼浃浅浆浇浈浉浊测浍济浏浐浑浒浓浔浕涂涌涚涛涝涞涟涠涡涢涣涤润涧涨涩淀渊渌渍渎渐渑渔渖渗温游湾湿溁溃溅溆溇滗滚滞滟滠满滢滤滥滦滨滩滪潆潇潋潍潜潴澛澜濑濒灏灭灯灵灾灿炀炉炖炜炝点炼炽烁烂烃烛烟烦烧烨烩烫烬热焕焖焘煴熏爱爷牍牦牵牺犊状犷犸犹狈狝狞独狭狮狯狰狱狲猃猎猕猡猪猫猬献獭玑玙玚玛玮环现玱玺珐珑珰珲琎琏琐琼瑶瑷瑸璎瓒瓮瓯电画畅畴疖疗疟疠疡疬疭疮疯疱疴痈痉痒痖痨痪痫瘅瘆瘗瘘瘪瘫瘾瘿癞癣癫皑皱皲盏盐监盖盗盘眍眦眬睁睐睑瞆瞒瞩矫矶矾矿砀码砖砗砚砜砺砻砾础硁硕硖硗硙硚确硵碍碛碜碱礼祃祎祢祯祷祸禀禄禅离秃秆种积称秽秾稆税稣稳穑穞穷窃窍窎窑窜窝窥窦窭竖竞笃笋笔笕笺笼笾筑筚筛筜筝筹筼签筿简箓箦箧箨箩箪箫篑篓篮篯篱簖籁籴类籼粜粝粤粪粮糁糇糍紧絷緼縆纟纠纡红纣纤纥约级纨纩纪纫纬纭纮纯纰纱纲纳纴纵纶纷纸纹纺纻纼纽纾线绀绁绂练组绅细织终绉绊绋绌绍绎经绐绑绒结绔绕绖绗绘给绚绛络绝绞统绠绡绢绣绤绥绦继绨绩绪绫绬续绮绯绰绱绲绳维绵绶绷绸绹绺绻综绽绾绿缀缁缂缃缄缅缆缇缈缉缊缋缌缍缎缏缐缑缒缓缔缕编缗缘缙缚缛缜缝缞缟缠缡缢缣缤缥缦缧缨缩缪缫缬缭缮缯缰缱缲缳缴缵罂网罗罚罢罴羁羟羡翘翙翚耢耧耸耻聂聋职聍联聩聪肃肠肤肮肴肾肿胀胁胆胜胧胨胪胫胶脉脍脏脐脑脓脔脚脱脶脸腊腌腘腭腻腼腽腾膑膻臜舆舣舰舱舻艰艳艺节芈芗芜芦苁苇苈苋苌苍苎苏苧苹范茎茏茑茔茕茧荆荐荙荚荛荜荝荞荟荠荡荣荤荥荦荧荨荩荪荫荬荭荮药莅莱莲莳莴莶获莸莹莺莼萚萝萤营萦萧萨葱蒀蒇蒉蒋蒌蒏蓝蓟蓠蓣蓥蓦蔂蔷蔹蔺蔼蕰蕲蕴薮藓藴蘖虏虑虚虫虬虮虱虽虾虿蚀蚁蚂蚃蚕蚝蚬蛊蛎蛏蛮蛰蛱蛲蛳蛴蜕蜗蜡蝇蝈蝉蝎蝼蝾螀螨蟏衅衔补衬衮袄袅袆袜袭袯装裆裈裢裣裤裥褛褴襕见观觃规觅视觇览觉觊觋觌觍觎觏觐觑觞触觯訚詟誉誊讠计订讣认讥讦讧讨让讪讫讬训议讯记讱讲讳讴讵讶讷许讹论讻讼讽设访诀证诂诃评诅识诇诈诉诊诋诌词诎诏诐译诒诓诔试诖诗诘诙诚诛诜话诞诟诠诡询诣诤该详诧诨诩诪诫诬语诮误诰诱诲诳说诵诶请诸诹诺读诼诽课诿谀谁谂调谄谅谆谇谈谉谊谋谌谍谎谏谐谑谒谓谔谕谖谗谘谙谚谛谜谝谞谟谠谡谢谣谤谥谦谧谨谩谪谫谬谭谮谯谰谱谲谳谴谵谶豮贝贞负贠贡财责贤败账货质贩贪贫贬购贮贯贰贱贲贳贴贵贶贷贸费贺贻贼贽贾贿赀赁赂赃资赅赆赇赈赉赊赋赌赍赎赏赐赑赒赓赔赕赖赗赘赙赚赛赜赝赞赟赠赡赢赣赪赵赶趋趱趸跃跄跖跞践跶跷跸跹跻踌踪踬踯蹑蹒蹰蹿躏躜躯輼车轧轨轩轪轫转轭轮软轰轱轲轳轴轵轶轷轸轹轺轻轼载轾轿辀辁辂较辄辅辆辇辈辉辊辋辌辍辎辏辐辑辒输辔辕辖辗辘辙辚辞辟辩辫边辽达迁过迈运还这进远违连迟迩迳迹适选逊递逦逻遗遥邓邝邬邮邹邺邻郁郏郐郑郓郦郧郸酂酝酦酱酽酾酿醖采释里鉴銮錾钅钆钇针钉钊钋钌钍钎钏钐钑钒钓钔钕钖钗钘钙钚钛钜钝钞钟钠钡钢钣钤钥钦钧钨钩钪钫钬钭钮钯钰钱钲钳钴钵钶钷钸钹钺钻钼钽钾钿铀铁铂铃铄铅铆铇铈铉铊铋铌铍铎铏铐铑铒铓铔铕铖铗铘铙铚铛铜铝铞铟铠铡铢铣铤铥铦铧铨铩铪铫铬铭铮铯铰铱铲铳铴铵银铷铸铹铺铻铼铽链铿销锁锂锃锄锅锆锇锈锉锊锋锌锍锎锏锐锑锒锓锔锕锖锗锘错锚锛锜锝锞锟锠锡锢锣锤锥锦锧锨锩锪锫锬锭键锯锰锱锲锳锴锵锶锷锸锹锺锻锼锽锾锿镀镁镂镃镄镅镆镇镈镉镊镋镌镍镎镏镐镑镒镓镔镕镖镗镘镙镚镛镜镝镞镟镠镡镢镣镤镥镦镧镨镩镪镫镬镭镮镯镰镱镲镳镴镵镶长门闩闪闫闬闭问闯闰闱闲闳间闵闶闷闸闹闺闻闼闽闾闿阀阁阂阃阄阅阆阇阈阉阊阋阌阍阎阏阐阑阒阓阔阕阖阗阘阙阚阛队阳阴阵阶际陆陇陈陉陕陦陧陨险随隐隶隽难雇雏雠雳雾霁霉霡霭靓靔静靥鞑鞒鞯鞲韦韧韨韩韪韫韬韵页顶顷顸项顺须顼顽顾顿颀颁颂颃预颅领颇颈颉颊颋颌颍颎颏颐频颒颓颔颕颖颗题颙颚颛颜额颞颟颠颡颢颣颤颥颦颧风飏飐飑飒飓飔飕飖飗飘飙飚飞飨餍饣饤饥饦饧饨饩饪饫饬饭饮饯饰饱饲饳饴饵饶饷饸饹饺饻饼饽饾饿馀馁馂馃馄馅馆馇馈馉馊馋馌馍馎馏馐馑馒馓馔馕马驭驮驯驰驱驲驳驴驵驶驷驸驹驺驻驼驽驾驿骀骁骂骃骄骅骆骇骈骉骊骋验骍骎骏骐骑骒骓骔骕骖骗骘骙骚骛骜骝骞骟骠骡骢骣骤骥骦骧髅髋髌鬓鬶魇魉鱼鱽鱾鱿鲀鲁鲂鲃鲄鲅鲆鲇鲈鲉鲊鲋鲌鲍鲎鲏鲐鲑鲒鲓鲔鲕鲖鲗鲘鲙鲚鲛鲜鲝鲞鲟鲠鲡鲢鲣鲤鲥鲦鲧鲨鲩鲪鲫鲬鲭鲮鲯鲰鲱鲲鲳鲴鲵鲶鲷鲸鲹鲺鲻鲼鲽鲾鲿鳀鳁鳂鳃鳄鳅鳆鳇鳈鳉鳊鳋鳌鳍鳎鳏鳐鳑鳒鳓鳔鳕鳖鳗鳘鳙鳚鳛鳜鳝鳞鳟鳠鳡鳢鳣鳤鸟鸠鸡鸢鸣鸤鸥鸦鸧鸨鸩鸪鸫鸬鸭鸮鸯鸰鸱鸲鸳鸴鸵鸶鸷鸸鸹鸺鸻鸼鸽鸾鸿鹀鹁鹂鹃鹄鹅鹆鹇鹈鹉鹊鹋鹌鹍鹎鹏鹐鹑鹒鹓鹔鹕鹖鹗鹘鹙鹚鹛鹜鹝鹞鹟鹠鹡鹢鹣鹤鹥鹦鹧鹨鹩鹪鹫鹬鹭鹮鹯鹰鹱鹲鹳鹴鹾麦麸麹麺麽黄黉黡黩黪黾鼋鼌鼍鼹齐齑齿龀龁龂龃龄龅龆龇龈龉龊龋龌龙龚龛龟鿎鿏鿒鿔僞啓喫嫺嬀峯幺棱樑檐污泄潙潨爲牀痹癡皁着睾祕竈糉繮纔羣脣蔘蔿衆裏覈踊鉢鍼鮎麪齶";
const S2T_T = "傌㑶偑㑳倲㑯儸劏劃劚噚喎㘚㜄媰㜏孋㠏嵾幓㥮懤慺掆㩳撝擓擽㩜棡椲樢樫殰殨瀇濧灡澾濄瀰潚鸂燶煱獱璯䁻瞜碽磾稏穇筴籔䊷紬縳絅䋙䋚綐綵䋻䋹繿繸䍦䎱膞薵薳藭罃螮䙡襬訢鿁䜀讌貙䝼賰躎釾鏺䥱䥇鐯鐥钁䦛䦟靦騧䯀䱽鮣鰆鰌鰧䱷鳾鵁鴷鶄鶪鷉鸊龑萬與醜專業叢東絲丟兩嚴喪個豐臨為麗舉麼義烏樂喬習鄉書買亂爭於虧雲亙亞產畝親褻嚲億僅僕從侖倉儀們價眾優夥會傴傘偉傳俥俔傷倀倫傖偽佇體餘傭僉俠侶僥偵側僑儈儕儂儘俁儔儼倆儷倈儉債傾傯僂僨償儎儻儐儲儺兒兌兗黨蘭關興茲養獸囅內岡冊寫軍農馮衝決況凍淨悽準涼減湊凜幾鳳鳧憑凱兇擊鑿芻劃劉則剛創刪別剗剄剎劊㓨劌剴劑剮劍剝劇勸辦務勱動勵勁勞勢勳勩勻匭匱區醫華協單賣佔盧滷臥衛卻巹廠廳歷厲壓厭厙龎廁釐廂厴廈廚廄廝縣叄參靉靆雙發變敘疊葉號嘆嘰籲後嚇呂嗎噸聽啟吳吶嘸囈嘔嚦唄員咼嗆嗚詠嚨嚀噝吒諮鹹響啞噠嘵嗶噦譁噲嚌噥喲嘜嗊嘮啢嗩喚嘖嗇囀齧嘓囉嘽嘯噴嘍嚳囁噯噓嚶囑嚕囂團園囪圍圇國圖圓聖壙場壞塊堅壇壢壩塢墳墜壟壠壚壘墾堊墊埡墶壋塏堖塒壎堝塹墮壪牆壯聲殼壺壼處備復夠頭誇夾奪奩奐奮獎奧妝婦媽嫵嫗媯姍奼婁婭嬈嬌孌娛媧嫻嫿嬰嬋嬸媼嬃嬡嬪嬙嬤孫學孿寧寶實寵審憲宮寬賓寢對尋導壽將爾塵嘗堯尷屍盡層屓屜屆屬屢屨嶼歲豈嶇崗峴嵐島巖嶺嶽崬巋嶨嶧峽嶢嶠崢巒嶗崍嶮嶄嶸嶔嶁巔鞏巰幣帥師幃帳簾幟帶幀幫幬幘幗冪幹並廣莊慶廬廡庫應廟龐廢廎廩開異棄弒張彌弳彎彈強歸當錄彠彥彲徹徵徑徠憶懺憂愾懷態慫憮慪悵愴憐總懟懌戀恆懇惡慟懨愷惻惱惲悅愨懸慳悞憫驚懼慘懲憊愜慚憚慣慍憤憒願懾憖懣懶懍戇戔戲戧戰戩戱戶撲執擴捫掃揚擾撫拋摶摳掄搶護報擔擬攏揀擁攔擰撥擇掛摯攣掗撾撻挾撓擋撟掙擠揮撏挩撈損撿換搗據擄摑擲撣摻摜攬搵撳攙擱摟揯攪攜攝攄擺搖擯攤攖撐攆擷擼攛㩵擻攢敵敓斂斆數齋斕鬥斬斷無舊時曠暘曇暱晝曨顯晉曬曉曄暈暉暫曖術樸機殺雜權槓條來楊榪傑極構樅樞棗櫪梘棖槍楓梟櫃檸檉梔柵標棧櫛櫳棟櫨櫟欄樹棲樣欒椏橈楨檔榿橋樺檜槳樁樳夢檮棶槤檢梲欞槨槼櫝槧槶欏樿橢槮樓欖榲櫬櫚櫸樧檟檻檳櫧橫檣櫻櫫櫥櫓櫞檁歡歟歐殲歿殤殘殞殮殫殯毆毀轂畢斃氈毿氌氣氫氬氳匯漢湯洶澐溝沒灃漚瀝淪滄渢溈滬濘淚澩瀧瀘濼瀉潑澤涇潔灑窪浹淺漿澆湞溮濁測澮濟瀏滻渾滸濃潯濜塗湧涗濤澇淶漣潿渦溳渙滌潤澗漲澀澱淵淥漬瀆漸澠漁瀋滲溫遊灣溼濚潰濺漵漊潷滾滯灩灄滿瀅濾濫灤濱灘澦瀠瀟瀲濰潛瀦瀂瀾瀨瀕灝滅燈靈災燦煬爐燉煒熗點煉熾爍爛烴燭煙煩燒燁燴燙燼熱煥燜燾熅燻愛爺牘犛牽犧犢狀獷獁猶狽獮獰獨狹獅獪猙獄猻獫獵獼玀豬貓蝟獻獺璣璵瑒瑪瑋環現瑲璽琺瓏璫琿璡璉瑣瓊瑤璦璸瓔瓚甕甌電畫暢疇癤療瘧癘瘍癧瘲瘡瘋皰痾癰痙癢瘂癆瘓癇癉瘮瘞瘻癟癱癮癭癩癬癲皚皺皸盞鹽監蓋盜盤瞘眥矓睜睞瞼瞶瞞矚矯磯礬礦碭碼磚硨硯碸礪礱礫礎硜碩硤磽磑礄確磠礙磧磣鹼禮禡禕禰禎禱禍稟祿禪離禿稈種積稱穢穠穭稅穌穩穡穭窮竊竅窵窯竄窩窺竇窶豎競篤筍筆筧箋籠籩築篳篩簹箏籌篔籤篠簡籙簀篋籜籮簞簫簣簍籃籛籬籪籟糴類秈糶糲粵糞糧糝餱餈緊縶縕緪糹糾紆紅紂纖紇約級紈纊紀紉緯紜紘純紕紗綱納紝縱綸紛紙紋紡紵紖紐紓線紺紲紱練組紳細織終縐絆紼絀紹繹經紿綁絨結絝繞絰絎繪給絢絳絡絕絞統綆綃絹繡綌綏絛繼綈績緒綾緓續綺緋綽鞝緄繩維綿綬繃綢綯綹綣綜綻綰綠綴緇緙緗緘緬纜緹緲緝縕繢緦綞緞緶線緱縋緩締縷編緡緣縉縛縟縝縫縗縞纏縭縊縑繽縹縵縲纓縮繆繅纈繚繕繒韁繾繰繯繳纘罌網羅罰罷羆羈羥羨翹翽翬耮耬聳恥聶聾職聹聯聵聰肅腸膚骯餚腎腫脹脅膽勝朧腖臚脛膠脈膾髒臍腦膿臠腳脫腡臉臘醃膕顎膩靦膃騰臏羶臢輿艤艦艙艫艱豔藝節羋薌蕪蘆蓯葦藶莧萇蒼苧蘇薴蘋範莖蘢蔦塋煢繭荊薦薘莢蕘蓽萴蕎薈薺蕩榮葷滎犖熒蕁藎蓀蔭蕒葒葤藥蒞萊蓮蒔萵薟獲蕕瑩鶯蓴蘀蘿螢營縈蕭薩蔥蒕蕆蕢蔣蔞醟藍薊蘺蕷鎣驀虆薔蘞藺藹薀蘄蘊藪蘚蘊櫱虜慮虛蟲虯蟣蝨雖蝦蠆蝕蟻螞蠁蠶蠔蜆蠱蠣蟶蠻蟄蛺蟯螄蠐蛻蝸蠟蠅蟈蟬蠍螻蠑螿蟎蠨釁銜補襯袞襖嫋褘襪襲襏裝襠褌褳襝褲襉褸襤襴見觀覎規覓視覘覽覺覬覡覿覥覦覯覲覷觴觸觶誾讋譽謄訁計訂訃認譏訐訌討讓訕訖託訓議訊記訒講諱謳詎訝訥許訛論訩訟諷設訪訣證詁訶評詛識詗詐訴診詆謅詞詘詔詖譯詒誆誄試詿詩詰詼誠誅詵話誕詬詮詭詢詣諍該詳詫諢詡譸誡誣語誚誤誥誘誨誑說誦誒請諸諏諾讀諑誹課諉諛誰諗調諂諒諄誶談讅誼謀諶諜謊諫諧謔謁謂諤諭諼讒諮諳諺諦謎諞諝謨讜謖謝謠謗諡謙謐謹謾謫譾謬譚譖譙讕譜譎讞譴譫讖豶貝貞負貟貢財責賢敗賬貨質販貪貧貶購貯貫貳賤賁貰貼貴貺貸貿費賀貽賊贄賈賄貲賃賂贓資賅贐賕賑賚賒賦賭齎贖賞賜贔賙賡賠賧賴賵贅賻賺賽賾贗贊贇贈贍贏贛赬趙趕趨趲躉躍蹌蹠躒踐躂蹺蹕躚躋躊蹤躓躑躡蹣躕躥躪躦軀轀車軋軌軒軑軔轉軛輪軟轟軲軻轤軸軹軼軤軫轢軺輕軾載輊轎輈輇輅較輒輔輛輦輩輝輥輞輬輟輜輳輻輯轀輸轡轅轄輾轆轍轔辭闢辯辮邊遼達遷過邁運還這進遠違連遲邇逕跡適選遜遞邐邏遺遙鄧鄺鄔郵鄒鄴鄰鬱郟鄶鄭鄆酈鄖鄲酇醞醱醬釅釃釀醞採釋裡鑑鑾鏨釒釓釔針釘釗釙釕釷釺釧釤鈒釩釣鍆釹鍚釵鈃鈣鈈鈦鉅鈍鈔鍾鈉鋇鋼鈑鈐鑰欽鈞鎢鉤鈧鈁鈥鈄鈕鈀鈺錢鉦鉗鈷缽鈳鉕鈽鈸鉞鑽鉬鉭鉀鈿鈾鐵鉑鈴鑠鉛鉚鉋鈰鉉鉈鉍鈮鈹鐸鉶銬銠鉺鋩錏銪鋮鋏鋣鐃銍鐺銅鋁銱銦鎧鍘銖銑鋌銩銛鏵銓鎩鉿銚鉻銘錚銫鉸銥鏟銃鐋銨銀銣鑄鐒鋪鋙錸鋱鏈鏗銷鎖鋰鋥鋤鍋鋯鋨鏽銼鋝鋒鋅鋶鐦鐧銳銻鋃鋟鋦錒錆鍺鍩錯錨錛錡鍀錁錕錩錫錮鑼錘錐錦鑕鍁錈鍃錇錟錠鍵鋸錳錙鍥鍈鍇鏘鍶鍔鍤鍬鍾鍛鎪鍠鍰鎄鍍鎂鏤鎡鐨鎇鏌鎮鎛鎘鑷钂鐫鎳鎿鎦鎬鎊鎰鎵鑌鎔鏢鏜鏝鏍鏰鏞鏡鏑鏃鏇鏐鐔钁鐐鏷鑥鐓鑭鐠鑹鏹鐙鑊鐳鐶鐲鐮鐿鑔鑣鑞鑱鑲長門閂閃閆閈閉問闖閏闈閒閎間閔閌悶閘鬧閨聞闥閩閭闓閥閣閡閫鬮閱閬闍閾閹閶鬩閿閽閻閼闡闌闃闠闊闋闔闐闒闕闞闤隊陽陰陣階際陸隴陳陘陝隯隉隕險隨隱隸雋難僱雛讎靂霧霽黴霢靄靚靝靜靨韃鞽韉韝韋韌韍韓韙韞韜韻頁頂頃頇項順須頊頑顧頓頎頒頌頏預顱領頗頸頡頰頲頜潁熲頦頤頻頮頹頷頴穎顆題顒顎顓顏額顳顢顛顙顥纇顫顬顰顴風颺颭颮颯颶颸颼颻飀飄飆飈飛饗饜飠飣飢飥餳飩餼飪飫飭飯飲餞飾飽飼飿飴餌饒餉餄餎餃餏餅餑餖餓餘餒餕餜餛餡館餷饋餶餿饞饁饃餺餾饈饉饅饊饌饢馬馭馱馴馳驅馹駁驢駔駛駟駙駒騶駐駝駑駕驛駘驍罵駰驕驊駱駭駢驫驪騁驗騂駸駿騏騎騍騅騌驌驂騙騭騤騷騖驁騮騫騸驃騾驄驏驟驥驦驤髏髖髕鬢鬹魘魎魚魛魢魷魨魯魴䰾魺鮁鮃鯰鱸鮋鮓鮒鮊鮑鱟鮍鮐鮭鮚鮳鮪鮞鮦鰂鮜鱠鱭鮫鮮鮺鯗鱘鯁鱺鰱鰹鯉鰣鰷鯀鯊鯇鮶鯽鯒鯖鯪鯕鯫鯡鯤鯧鯝鯢鯰鯛鯨鰺鯴鯔鱝鰈鰏鱨鯷鰮鰃鰓鱷鰍鰒鰉鰁鱂鯿鰠鰲鰭鰨鰥鰩鰟鰜鰳鰾鱈鱉鰻鰵鱅䲁鰼鱖鱔鱗鱒鱯鱤鱧鱣䲘鳥鳩雞鳶鳴鳲鷗鴉鶬鴇鴆鴣鶇鸕鴨鴞鴦鴒鴟鴝鴛鷽鴕鷥鷙鴯鴰鵂鴴鵃鴿鸞鴻鵐鵓鸝鵑鵠鵝鵒鷳鵜鵡鵲鶓鵪鵾鵯鵬鵮鶉鶊鵷鷫鶘鶡鶚鶻鶖鷀鶥鶩鷊鷂鶲鶹鶺鷁鶼鶴鷖鸚鷓鷚鷯鷦鷲鷸鷺䴉鸇鷹鸌鸏鸛鸘鹺麥麩麴麵麼黃黌黶黷黲黽黿鼂鼉鼴齊齏齒齔齕齗齟齡齙齠齜齦齬齪齲齷龍龔龕龜䃮䥑鿓鎶偽啟吃嫻媯峰么稜梁簷汙洩溈潀為床痺痴皂著睪秘灶粽韁才群唇參蒍眾裡核踴缽針鯰麵顎";
const S2T_P = {"头发": "頭髮", "理发": "理髮", "白发": "白髮", "发型": "髮型", "洗发": "洗髮", "干扰": "干擾", "干涉": "干涉", "若干": "若干", "相干": "相干", "干预": "干預", "公里": "公里", "千里": "千里", "里程": "里程", "邻里": "鄰里", "里长": "里長", "关系": "關係", "没关系": "沒關係", "联系": "聯繫", "系统": "系統", "面条": "麵條", "吃面": "吃麵", "拉面": "拉麵", "泡面": "泡麵", "皇后": "皇后", "台湾": "台灣", "放松": "放鬆", "轻松": "輕鬆", "松开": "鬆開", "准备": "準備", "标准": "標準", "一只": "一隻", "两只": "兩隻", "只有": "只有", "干净": "乾淨", "干燥": "乾燥", "饼干": "餅乾", "晒干": "曬乾", "吃药": "吃藥", "几点": "幾點", "出租车": "計程車", "这里": "這裡", "那里": "那裡", "哪里": "哪裡", "里面": "裡面", "钟表": "鐘錶", "手表": "手錶", "表示": "表示", "制作": "製作", "制度": "制度", "复杂": "複雜", "重复": "重複", "回复": "回覆", "答复": "答覆", "了解": "了解", "尽管": "儘管", "尽量": "儘量", "周末": "週末", "一周": "一週", "每周": "每週", "丑": "醜"};
let S2T_M = null;
function toTrad(str) {
  if (!S2T_M) { S2T_M = new Map(); for (let i = 0; i < S2T_S.length; i++) S2T_M.set(S2T_S[i], S2T_T[i]); }
  const keys = Object.keys(S2T_P).sort((a, b) => b.length - a.length);
  let out = "";
  for (let i = 0; i < str.length;) {
    const k = keys.find(k => str.startsWith(k, i));
    if (k) { out += S2T_P[k]; i += k.length; continue; }
    out += S2T_M.get(str[i]) || str[i]; i++;
  }
  return out;
}

/* ---------- 🎤 語音訊息 ---------- */
const VOICE_MAX_BYTES = 1600000;   // 2 分鐘的 m4a 大約 0.5MB，留點餘裕
const VOICE_MIME = ["audio/mp4", "audio/aac", "audio/x-m4a", "audio/mpeg", "audio/webm", "audio/ogg"];
const b64ToBytes = s => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
const bytesToB64 = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const blobBytes = d => d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d || []);
const voiceMeta = t => { try { return JSON.parse(t || "{}"); } catch (e) { return {}; } };
// 我聽得到這則語音嗎（要是這個聊天室的其中一人）
const voiceRow = (env, sid, me) => env.DB.prepare(
  "SELECT s.id, s.text, s.link, v.mime, v.data FROM stickers s JOIN links l ON l.id = s.link LEFT JOIN voice v ON v.sid = s.id WHERE s.id = ? AND s.sticker = 'voice' AND (l.a = ? OR l.b = ?)"
).bind(sid, me, me).first();
async function whisper(env, b64) {
  const r = await env.AI.run("@cf/openai/whisper-large-v3-turbo", { audio: b64, task: "transcribe", language: "zh", vad_filter: true, initial_prompt: "以下是台灣家人之間用繁體中文的日常對話。" });
  return String((r && r.text) || "").trim();
}

async function voiceApi(action, b, env, h) {
  const me = b.id, now = Date.now();
  const user = await env.DB.prepare("SELECT * FROM fam_users WHERE id = ?").bind(me).first();
  if (!user) return json({ error: "請先填你的名字", needName: true }, 400, h);

  // 傳語音：{ link, dur, mime, audio(base64), reply }
  if (action === "send") {
    const l = await env.DB.prepare("SELECT * FROM links WHERE id = ? AND (a = ? OR b = ?)").bind(String(b.link || ""), me, me).first();
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    const mime = String(b.mime || "").split(";")[0].trim().toLowerCase();
    if (!VOICE_MIME.includes(mime)) return json({ error: "不支援這種錄音格式" }, 400, h);
    let bytes; try { bytes = b64ToBytes(String(b.audio || "")); } catch (e) { return json({ error: "錄音壞掉了" }, 400, h); }
    if (bytes.length < 500) return json({ error: "錄音太短了" }, 400, h);
    if (bytes.length > VOICE_MAX_BYTES) return json({ error: "錄音太長了" }, 413, h);
    const dur = Math.max(1, Math.min(120, Math.round(Number(b.dur) || 0)));
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM stickers WHERE from_id = ? AND at > ?").bind(me, now - 3600000).first()).n;
    if (n >= 200) return json({ error: "傳太多了，休息一下再傳" }, 429, h);
    const to = l.a === me ? l.b : l.a;
    let reply = Number(b.reply) || 0;
    if (reply && !(await env.DB.prepare("SELECT 1 FROM stickers WHERE id = ? AND link = ?").bind(reply, l.id).first())) reply = 0;
    const r = await env.DB.prepare("INSERT INTO stickers (link, from_id, to_id, sticker, at, text, reply) VALUES (?, ?, ?, 'voice', ?, ?, ?)").bind(l.id, me, to, now, JSON.stringify({ d: dur }), reply).run();
    const sid = r.meta.last_row_id;
    await env.DB.prepare("INSERT INTO voice (sid, mime, data, at) VALUES (?, ?, ?, ?)").bind(sid, mime, bytes, now).run();
    // 順便清掉 30 天前的、和已經收回或解除連結留下的錄音
    await env.DB.prepare("DELETE FROM voice WHERE at < ? OR sid NOT IN (SELECT id FROM stickers)").bind(now - 30 * 86400000).run().catch(() => {});
    const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(to).first();
    const who = myNickFor(l, to) || user.name;
    if (row) await sendPush(JSON.parse(row.sub), { title: `${who}傳了一段語音 🎤`, body: `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, "0")}`, tag: "sticker" }, env).catch(() => {});
    return json({ ok: true, sid }, 200, h);
  }

  // 聽語音：回傳音檔本身
  if (action === "get") {
    const v = await voiceRow(env, Number(b.sid) || 0, me);
    if (!v || !v.data) return json({ error: "這段語音不見了" }, 404, h);
    return new Response(blobBytes(v.data), { status: 200, headers: { ...h, "Content-Type": v.mime || "audio/mp4", "Cache-Control": "private, max-age=86400" } });
  }

  // 轉文字：轉過就直接給；沒轉過先試原檔，不行再請手機送切好的 WAV（chunks）
  if (action === "text") {
    const v = await voiceRow(env, Number(b.sid) || 0, me);
    if (!v) return json({ error: "這段語音不見了" }, 404, h);
    const meta = voiceMeta(v.text);
    if (typeof meta.t === "string") return json({ text: meta.t }, 200, h);
    let text = "";
    try {
      if (Array.isArray(b.chunks) && b.chunks.length) {
        const parts = [];
        for (const c of b.chunks.slice(0, 8)) parts.push(await whisper(env, String(c)));
        text = parts.filter(Boolean).join("");
      } else {
        if (!v.data) return json({ error: "這段語音不見了" }, 404, h);
        text = await whisper(env, bytesToB64(blobBytes(v.data)));
      }
    } catch (e) {
      if (!b.chunks) return json({ need: "wav" }, 200, h);   // 原檔格式辨識不了，請手機轉好再送
      return json({ error: "轉文字失敗，等一下再試" }, 502, h);
    }
    text = toTrad(text) || "（聽不出說了什麼）";
    meta.t = text;
    await env.DB.prepare("UPDATE stickers SET text = ? WHERE id = ?").bind(JSON.stringify(meta), v.id).run();
    return json({ text }, 200, h);
  }
  return json({ error: "not found" }, 404, h);
}

/* ---------- 📷 照片（看過 10 分鐘後消失） ---------- */
const PHOTO_VIEW = 10 * 60000, PHOTO_UNSEEN = 24 * 3600000, PHOTO_MAX = 2500000;
const PHOTO_MIME = ["image/jpeg", "image/webp", "image/png"];
// 過期的照片連訊息一起刪掉：對方看過超過 10 分鐘、或 24 小時都沒人看
async function photoSweep(env) {
  const now = Date.now();
  const old = (await env.DB.prepare("SELECT sid FROM photo WHERE (opened > 0 AND opened < ?) OR (opened = 0 AND at < ?)").bind(now - PHOTO_VIEW, now - PHOTO_UNSEEN).all()).results || [];
  for (const r of old) {
    await env.DB.prepare("DELETE FROM stickers WHERE id = ? AND sticker = 'photo'").bind(r.sid).run();
    await env.DB.prepare("DELETE FROM photo WHERE sid = ?").bind(r.sid).run();
  }
  // 收回或解除連結後留下的照片
  await env.DB.prepare("DELETE FROM photo WHERE sid NOT IN (SELECT id FROM stickers)").run();
}
async function photoApi(action, b, env, h) {
  const me = b.id, now = Date.now();
  const user = await env.DB.prepare("SELECT * FROM fam_users WHERE id = ?").bind(me).first();
  if (!user) return json({ error: "請先填你的名字", needName: true }, 400, h);

  // 傳照片：{ link, mime, img(base64), w, h, reply }（手機先縮好、壓成 JPEG）
  if (action === "send") {
    const l = await env.DB.prepare("SELECT * FROM links WHERE id = ? AND (a = ? OR b = ?)").bind(String(b.link || ""), me, me).first();
    if (!l) return json({ error: "找不到這位家人" }, 404, h);
    const mime = String(b.mime || "").toLowerCase();
    if (!PHOTO_MIME.includes(mime)) return json({ error: "不支援這種圖片格式" }, 400, h);
    let bytes; try { bytes = b64ToBytes(String(b.img || "")); } catch (e) { return json({ error: "照片壞掉了" }, 400, h); }
    if (bytes.length < 200) return json({ error: "照片壞掉了" }, 400, h);
    if (bytes.length > PHOTO_MAX) return json({ error: "照片太大了" }, 413, h);
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM stickers WHERE from_id = ? AND at > ?").bind(me, now - 3600000).first()).n;
    if (n >= 200) return json({ error: "傳太多了，休息一下再傳" }, 429, h);
    const to = l.a === me ? l.b : l.a;
    let reply = Number(b.reply) || 0;
    if (reply && !(await env.DB.prepare("SELECT 1 FROM stickers WHERE id = ? AND link = ?").bind(reply, l.id).first())) reply = 0;
    const w = Math.max(1, Math.min(4000, Math.round(Number(b.w) || 1))), hh = Math.max(1, Math.min(4000, Math.round(Number(b.h) || 1)));
    const r = await env.DB.prepare("INSERT INTO stickers (link, from_id, to_id, sticker, at, text, reply) VALUES (?, ?, ?, 'photo', ?, ?, ?)").bind(l.id, me, to, now, JSON.stringify({ w, h: hh }), reply).run();
    const sid = r.meta.last_row_id;
    await env.DB.prepare("INSERT INTO photo (sid, mime, data, at) VALUES (?, ?, ?, ?)").bind(sid, mime, bytes, now).run();
    if (!b.quiet) {   // 一次傳多張時只推播第一張
      const row = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(to).first();
      const who = myNickFor(l, to) || user.name, cnt = Math.max(1, Math.min(9, Number(b.count) || 1));
      if (row) await sendPush(JSON.parse(row.sub), { title: `${who}傳了${cnt > 1 ? ` ${cnt} 張` : "一張"}照片 📷`, body: "點開後 10 分鐘就會消失", tag: "sticker" }, env).catch(() => {});
    }
    return json({ ok: true, sid }, 200, h);
  }

  // 看照片：收件人第一次看就開始 10 分鐘倒數；寄件人自己看不算
  if (action === "get") {
    const sid = Number(b.sid) || 0;
    const v = await env.DB.prepare("SELECT s.id, s.from_id, s.text, p.mime, p.data, p.at, p.opened FROM stickers s JOIN links l ON l.id = s.link JOIN photo p ON p.sid = s.id WHERE s.id = ? AND s.sticker = 'photo' AND (l.a = ? OR l.b = ?)").bind(sid, me, me).first();
    if (!v || (v.opened && now - v.opened > PHOTO_VIEW) || (!v.opened && now - v.at > PHOTO_UNSEEN)) return json({ error: "照片已經消失了", gone: true }, 404, h);
    let opened = v.opened;
    if (!opened && v.from_id !== me) {
      opened = now;
      await env.DB.prepare("UPDATE photo SET opened = ? WHERE sid = ? AND opened = 0").bind(now, sid).run();
      const meta = voiceMeta(v.text); meta.o = now;   // 存進訊息，雙方都看得到倒數
      await env.DB.prepare("UPDATE stickers SET text = ? WHERE id = ?").bind(JSON.stringify(meta), sid).run();
    }
    return new Response(blobBytes(v.data), { status: 200, headers: { ...h, "Content-Type": v.mime, "Cache-Control": "no-store", "X-Opened": String(opened || 0), "Access-Control-Expose-Headers": "X-Opened" } });
  }
  return json({ error: "not found" }, 404, h);
}

/* ---------- 🆘 緊急求救 ---------- */
const SOS_WAIT = 20000;   // 敲下去之後等 20 秒才真的送出，這段時間可以取消
const LOC_KEEP = 24 * 3600000;   // 位置留 24 小時就刪
/* 📍 位置加密：用收件人手機的公鑰（RSA-OAEP）上鎖，伺服器自己也解不開；原始座標不寫進資料庫 */
const locKey = pub => crypto.subtle.importKey("spki", Uint8Array.from(atob(pub), c => c.charCodeAt(0)), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
async function locKid(pub) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pub)));
  return [...d.slice(0, 6)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function locLock(user, lat, lng) {
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, await locKey(user.lockey), new TextEncoder().encode(JSON.stringify({ lat, lng }))));
  return `e1.${user.lockid}.${btoa(String.fromCharCode(...c))}`;
}
// 每位收得到位置的家人各鎖一份：{ link id: 密文 }
async function locSeal(env, user, lat, lng) {
  const links = (await env.DB.prepare("SELECT * FROM links WHERE a = ? OR b = ?").bind(user.id, user.id).all()).results || [], out = {};
  for (const l of links) {
    if (user.sos_to && user.sos_to !== l.id) continue;   // 只給指定的那位
    try {
      const u = await env.DB.prepare("SELECT lockey, lockid FROM fam_users WHERE id = ?").bind(l.a === user.id ? l.b : l.a).first();
      if (u && u.lockey) out[l.id] = await locLock(u, lat, lng);
    } catch (e) {}   // 鎖不起來就不附位置，通知照送
  }
  return Object.keys(out).length ? JSON.stringify(out) : "";
}
async function sosStart(q, env, ctx, h) {
  const tok = String(q.get("t") || "").trim();
  if (!/^[a-z0-9]{8,32}$/.test(tok)) return json({ error: "呼叫碼不對" }, 400, h);
  const user = await env.DB.prepare("SELECT * FROM fam_users WHERE sos = ?").bind(tok).first();
  if (!user) return json({ error: "呼叫碼不對，請到 App 設定重新複製網址" }, 404, h);
  const now = Date.now();
  // 2 分鐘內重複敲，只算一次
  const dup = await env.DB.prepare("SELECT id FROM sos_pending WHERE uid = ? AND at > ? AND state != 'cancel' ORDER BY at DESC LIMIT 1").bind(user.id, now - 120000).first();
  if (dup) return json({ ok: true, dup: true }, 200, h);
  const num = v => { const n = parseFloat(String(v || "").replace(",", ".")); return Number.isFinite(n) ? n : null; };
  let lat = num(q.get("lat")), lng = num(q.get("lng"));
  if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) { lat = null; lng = null; }
  const locs = lat === null ? "" : await locSeal(env, user, lat, lng).catch(() => "");
  const r = await env.DB.prepare("INSERT INTO sos_pending (uid, locs, at, state) VALUES (?, ?, ?, 'wait')").bind(user.id, locs, now).run();
  const pid = r.meta.last_row_id;
  const self = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(user.id).first();
  if (self) await sendPush(JSON.parse(self.sub), { title: "📢 20 秒後會通知家人", body: "不是要找家人？點這則通知就會取消", tag: "sos-self", url: `./?from=push&sos_cancel=${pid}` }, env).catch(() => {});
  if (ctx) ctx.waitUntil(new Promise(r => setTimeout(r, SOS_WAIT)).then(() => sosDeliver(env, pid)).catch(() => {}));
  return json({ ok: true, wait: SOS_WAIT / 1000 }, 200, h);
}
async function sosDeliver(env, pid) {
  const row = await env.DB.prepare("SELECT * FROM sos_pending WHERE id = ?").bind(pid).first();
  if (!row || row.state !== "wait") return;
  const lock = await env.DB.prepare("UPDATE sos_pending SET state = 'sent', locs = '' WHERE id = ? AND state = 'wait'").bind(pid).run();
  if (!lock.meta || !lock.meta.changes) return;   // 已經取消或送過了
  const user = await env.DB.prepare("SELECT * FROM fam_users WHERE id = ?").bind(row.uid).first();
  const links = (await env.DB.prepare("SELECT * FROM links WHERE a = ? OR b = ?").bind(row.uid, row.uid).all()).results || [];
  const now = Date.now();
  let locs = {}; try { locs = JSON.parse(row.locs || "{}"); } catch (e) {}
  const name = (user && user.name) || "家人";
  let n = 0;
  for (const l of links) {
    const other = l.a === row.uid ? l.b : l.a, loc = locs[l.id] || "";
    await env.DB.prepare("INSERT INTO stickers (link, from_id, to_id, sticker, at, text) VALUES (?, ?, ?, 'sos', ?, ?)").bind(l.id, row.uid, other, now, loc).run();
    const sub = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(other).first();
    const nick = (l.a === other ? l.nick_a : l.nick_b) || name;   // 用對方幫他取的暱稱
    if (sub) { await sendPush(JSON.parse(sub.sub), { title: `📢 ${nick}需要你，快來！`, body: loc ? "請馬上聯絡，點開可以看位置" : "請馬上聯絡", tag: "sos", url: "./?from=push&chat=sos" }, env).catch(() => {}); n++; }
  }
  const self = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(row.uid).first();
  if (self) await sendPush(JSON.parse(self.sub), { title: "📢 已通知家人", body: links.length ? `已通知 ${links.length} 位家人` : "你還沒有連結家人，沒有人收到", tag: "sos-self" }, env).catch(() => {});
}
// 每分鐘的定時工作順便補送：等超過 25 秒還沒送出的求救
async function sosSweep(env) {
  await env.DB.prepare("UPDATE stickers SET text = 'gone' WHERE sticker = 'sos' AND at < ? AND text NOT IN ('', 'gone')").bind(Date.now() - LOC_KEEP).run().catch(() => {});   // 位置過期
  const rows = (await env.DB.prepare("SELECT id FROM sos_pending WHERE state = 'wait' AND at < ?").bind(Date.now() - SOS_WAIT - 5000).all()).results || [];
  for (const r of rows) await sosDeliver(env, r.id);
}

export default {
  async fetch(req, env, ctx) {
    try { return await handle(req, env, ctx); }
    catch (e) { return json({ error: String(e && e.message || e) }, 500, cors(env, req)); }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runSchedule(env));
  }
};
