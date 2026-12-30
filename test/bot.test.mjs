import { test } from "node:test";
import assert from "node:assert/strict";
import worker, {
  handleUpdate,
  handleMikrotikPush,
  checkMikrotikOffline,
  normalizeMikrotikPayload,
  mikrotikStatusText,
} from "../src/index.js";

const env = { WEBHOOK_SECRET: "s3cret" };
const msg = (text, extra = {}) => ({
  update_id: 1,
  message: {
    message_id: 10,
    text,
    chat: { id: 555 },
    from: { id: 999, first_name: "Dwi", username: "wortifu" },
    ...extra,
  },
});
const cb = (data) => ({
  update_id: 2,
  callback_query: {
    id: "cb1",
    data,
    from: { id: 999, first_name: "Dwi", username: "wortifu" },
    message: { message_id: 20, chat: { id: 555 } },
  },
});

test("/start banner + user info + tombol web_app, prefix . ! $", async () => {
  for (const input of ["/start", ".start", "!start", "$start"]) {
    const out = await handleUpdate(msg(input), env);
    assert.equal(out.method, "sendPhoto");
    assert.match(out.caption, /W E L C O M E/);
    assert.match(out.caption, /blockquote expandable/);
    assert.doesNotMatch(out.caption, /Username/);
    assert.equal(out.reply_markup.inline_keyboard[0][0].callback_data, "help:start:u999");
    assert.equal(out.reply_markup.inline_keyboard[0][1].callback_data, "about:u999");
    assert.equal(out.reply_markup.inline_keyboard[0][2].callback_data, "status:u999");
    assert.equal(out.reply_markup.inline_keyboard[1][0].callback_data, "donate:u999");
    assert.equal(out.reply_markup.inline_keyboard[1][1].callback_data, "admin:u999");
    assert.equal(out.reply_markup.inline_keyboard.length, 3);
    assert.match(out.reply_markup.inline_keyboard[2][0].callback_data, /^start:expand/);
  }
});

test("/help tabel, /privacy", async () => {
  const help = await handleUpdate(msg(".help"), env);
  assert.match(help.text, /berikut beberapa fitur bot/);
  assert.equal(help.reply_markup.inline_keyboard[0].length, 3);
  assert.ok(help.reply_markup.inline_keyboard.flat().some((b) => b.callback_data === "help:page:1:u999"));
  assert.match((await handleUpdate(msg("/privacy"), env)).text, /Kebijakan Privasi/);
});

test("/qr 512 margin 10 caption persis asli", async () => {
  const qr = await handleUpdate(msg(".qr halo dunia"), env);
  assert.equal(qr.method, "sendPhoto");
  assert.match(qr.photo, /size=512x512&margin=10&data=halo%20dunia/);
  assert.match(qr.caption, /QR untuk:/);
  assert.match((await handleUpdate(msg("/qr"), env)).text, /Kirim teks setelah perintah/);
});

test("/scc ticketid nd -> Instant SCC", async () => {
  const out = await handleUpdate(msg(".scc INC56481248 152610238777"), env);
  assert.match(out.text, /Instant SCC Generated/);
  assert.match(out.text, /Ticket ID: <code>INC56481248<\/code>/);
  assert.match(out.text, /ND: <code>152610238777<\/code>/);
  assert.match(out.reply_markup.inline_keyboard[0][0].url, /scc\.telkom\.co\.id\/CloseTicket\.Internet\/Check_embededev\/\?ticketId=INC56481248&nd=152610238777/);
  assert.equal(out.reply_markup.inline_keyboard[1][0].url, "https://tsc.infomedia.co.id/pages/check");
  assert.match((await handleUpdate(msg("/scc INC1"), env)).text, /Format:/);
});

test("eval .run khusus admin 95344878 saja (mock Paiza)", async () => {
  const denied = await handleUpdate(msg(".run console.log(1+1)"), env);
  assert.doesNotMatch(denied.text, /Execution Logger/);
  const fakeFetch = async (url) => {
    if (String(url).includes("runners/create"))
      return { json: async () => ({ id: "run1", status: "running" }) };
    return {
      json: async () => ({
        status: "completed",
        result: "success",
        stdout: "2\n",
        stderr: "",
      }),
    };
  };
  const adminMsg = msg(".run console.log(1+1)");
  adminMsg.message.from.id = 95344878;
  const out = await handleUpdate(adminMsg, env, fakeFetch);
  assert.match(out.text, /Execution Logger/);
  assert.match(out.text, />> 2/);
});

test("hears nomor telepon -> tombol wa.me + template IndiHome persis GAS", async () => {
  const out = await handleUpdate(msg("081234567890"), env);
  assert.match(out.text, /081234567890/);
  const rows = out.reply_markup.inline_keyboard;
  assert.equal(rows[0][0].url, "https://wa.me/6281234567890");
  assert.equal(rows[1][0].text, "SQM/REGULER");
  assert.match(decodeURIComponent(rows[1][0].url.split("?text=")[1]), /\*Indihome Kediri\*/);
  assert.equal(rows[3][1].text, "PSB");
  assert.match(decodeURIComponent(rows[3][1].url.split("?text=")[1]), /teknisi dari \*IndiHome\*/);
  const out2 = await handleUpdate(msg("hubungi +6281234567890 ya"), env);
  assert.equal(out2.reply_markup.inline_keyboard[0][0].url, "https://wa.me/6281234567890");
});

test("inline query -> QR photo seperti .qr", async () => {
  const out = await handleUpdate(
    { update_id: 3, inline_query: { id: "iq1", query: "halo dunia", from: { id: 999 } } },
    env,
  );
  assert.equal(out.method, "answerInlineQuery");
  assert.equal(out.results[0].type, "photo");
  assert.match(out.results[0].photo_url, /wortifubot\.wortifu\.workers\.dev\/qr\.png\?data=halo%20dunia/);
  const empty = await handleUpdate(
    { update_id: 3, inline_query: { id: "iq2", query: "", from: { id: 999 } } },
    env,
  );
  assert.match(empty.switch_pm_text, /QR/);
});

test("/readqr reply foto (mock Telegram + qrserver)", async () => {
  const noReply = await handleUpdate(msg(".readqr"), env);
  assert.match(noReply.text, /Reply foto/);
  const calls = [];
  const fakeFetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("/getFile"))
      return { json: async () => ({ ok: true, result: { file_path: "photos/file_1.jpg" } }) };
    if (String(url).includes("/file/bot"))
      return { blob: async () => new Blob(["jpegbytes"], { type: "image/jpeg" }) };
    if (String(url).includes("read-qr-code"))
      return { json: async () => [{ type: "qrcode", symbol: [{ data: "https://wortifu.com", error: null }] }] };
    return { json: async () => ({ ok: true, result: {} }) };
  };
  const update = msg(".readqr");
  update.message.reply_to_message = { photo: [{ file_id: "f1" }] };
  const out = await handleUpdate(update, { ...env, BOT_TOKEN: "tok" }, fakeFetch);
  assert.equal(out, null); // terkirim via API karena BOT_TOKEN ada
  const sendCall = calls.find((c) => c.includes("/sendMessage"));
  assert.ok(sendCall);
});

test("webhook secret + health + setup unauthorized", async () => {
  assert.equal((await worker.fetch(new Request("https://x.workers.dev/"), env)).status, 200);
  const bad = await worker.fetch(
    new Request("https://x.workers.dev/webhook", { method: "POST", body: "{}" }),
    env,
  );
  assert.equal(bad.status, 401);
  assert.equal((await worker.fetch(new Request("https://x.workers.dev/setup?key=salah"), env)).status, 401);
});

test("callback help/about/back di start", async () => {
  const photoCb = (data) => {
    const c = cb(data);
    c.callback_query.message.photo = [{ file_id: "banner" }];
    return c;
  };
  const help = await handleUpdate(photoCb("help:start"), env);
  assert.equal(help.method, "editMessageCaption");
  assert.match(help.caption, /berikut beberapa fitur bot/);
  assert.equal(help.reply_markup.inline_keyboard[0][0].callback_data, "help:feat:start:start");
  assert.ok(help.reply_markup.inline_keyboard.flat().some((b) => b.callback_data === "back_to_start"));
  const about = await handleUpdate(photoCb("about"), env);
  assert.match(about.caption, /About Wortifubot/);
  const back = await handleUpdate(photoCb("back_to_start:u999"), env);
  assert.match(back.caption || back.text, /W E L C O M E/);
  assert.equal(back.reply_markup.inline_keyboard[0][0].callback_data, "help:start:u999");
});

test("/status + callback status", async () => {
  const out = await handleUpdate(msg(".status"), env);
  assert.match(out.text, /Status Wortifubot/);
  assert.match(out.text, /Online/);
  assert.match(out.text, /Cloudflare Workers/);
  const c = cb("status");
  c.callback_query.message.photo = [{ file_id: "banner" }];
  const edited = await handleUpdate(c, env);
  assert.equal(edited.method, "editMessageCaption");
  assert.match(edited.caption, /Uptime/);
});

test("/donate + callback donate", async () => {
  const out = await handleUpdate(msg(".donate"), env);
  assert.equal(out.method, "sendPhoto");
  assert.match(out.caption, /Donasi untuk developer/);
  const edited = await handleUpdate(cb("donate"), env);
  assert.match(edited.caption, /Donasi untuk developer/);
});

test(".json reply pesan -> struktur JSON", async () => {
  assert.match((await handleUpdate(msg(".json"), env)).text, /Reply pesan/);
  const update = msg(".json");
  update.message.reply_to_message = {
    message_id: 7,
    text: "halo",
    chat: { id: 555 },
    from: { id: 999, first_name: "Dwi" },
  };
  const out = await handleUpdate(update, env);
  assert.match(out.text, /<pre>/);
  assert.match(out.text, /"message_id": 7/);
  assert.match(out.text, /"text": "halo"/);
});

test(".run tanpa kode -> bantuan, admin lama ditolak", async () => {
  const adminMsg = msg(".run");
  adminMsg.message.from.id = 95344878;
  assert.match((await handleUpdate(adminMsg, env)).text, /Eval JavaScript/);
  const oldAdmin = msg(".run console.log(1)");
  oldAdmin.message.from.id = 130588410;
  assert.doesNotMatch((await handleUpdate(oldAdmin, env)).text, /Execution Logger/);
});

test("dashboard /admin butuh password + api statistik", async () => {
  const store = new Map();
  const kv = {
    put: async (k, v) => store.set(k, JSON.parse(v)),
    list: async () => ({ keys: [...store.keys()].map((name) => ({ name })), list_complete: true }),
    get: async (k) => store.get(k),
  };
  const envAdmin = { ...env, ADMIN_PASSWORD: "rahasia", LOGS: kv };
  const loginPage = await worker.fetch(new Request("https://x.workers.dev/admin"), envAdmin);
  assert.equal(loginPage.status, 200);
  assert.match(await loginPage.text(), /Password admin/);
  const badLogin = await worker.fetch(new Request("https://x.workers.dev/admin/login", {
    method: "POST", body: new URLSearchParams({ password: "salah" }),
  }), envAdmin);
  assert.equal(badLogin.status, 401);
  const goodLogin = await worker.fetch(new Request("https://x.workers.dev/admin/login", {
    method: "POST", body: new URLSearchParams({ password: "rahasia" }),
  }), envAdmin);
  assert.equal(goodLogin.status, 303);
  const cookie = goodLogin.headers.get("set-cookie").split(";")[0];
  const viaCookie = await worker.fetch(new Request("https://x.workers.dev/admin", { headers: { cookie } }), envAdmin);
  assert.equal(viaCookie.status, 200);
  assert.match(await viaCookie.text(), /Wortifubot Monitor/);
  const auth = { authorization: "Basic " + Buffer.from("admin:rahasia").toString("base64") };
  const page = await worker.fetch(new Request("https://x.workers.dev/admin", { headers: auth }), envAdmin);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Wortifubot Monitor/);
  // webhook mencatat log
  const wh = await worker.fetch(
    new Request("https://x.workers.dev/webhook", {
      method: "POST",
      headers: { "x-telegram-bot-api-secret-token": "s3cret", "content-type": "application/json" },
      body: JSON.stringify(msg(".scc INC1 123")),
    }),
    envAdmin,
    { waitUntil: (p) => p },
  );
  assert.equal(wh.status, 200);
  await new Promise((r) => setTimeout(r, 10));
  const api = await worker.fetch(new Request("https://x.workers.dev/admin/api", { headers: auth }), envAdmin);
  const stats = await api.json();
  assert.equal(stats.total_24h, 1);
  assert.equal(stats.top_commands[0].key, "/scc");
  assert.equal(stats.recent[0].username, "wortifu");
});

test("dashboard daftar grup dari my_chat_member", async () => {
  const store = new Map();
  const kv = {
    put: async (k, v) => store.set(k, JSON.parse(v)),
    list: async ({ prefix }) => ({
      keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
      list_complete: true,
    }),
    get: async (k) => store.get(k),
  };
  const envAdmin = { ...env, ADMIN_PASSWORD: "kosongkan", LOGS: kv };
  await worker.fetch(new Request("https://x.workers.dev/webhook", {
    method: "POST",
    headers: { "x-telegram-bot-api-secret-token": "s3cret", "content-type": "application/json" },
    body: JSON.stringify({
      update_id: 9,
      my_chat_member: {
        chat: { id: -100123, type: "supergroup", title: "Teknisi Kediri" },
        from: { id: 95344878 },
        new_chat_member: { status: "member" },
      },
    }),
  }), envAdmin, { waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 10));
  const auth = { authorization: "Basic " + Buffer.from("admin:kosongkan").toString("base64") };
  const api = await worker.fetch(new Request("https://x.workers.dev/admin/api", { headers: auth }), envAdmin);
  const stats = await api.json();
  assert.equal(stats.groups.length, 1);
  assert.equal(stats.groups[0].title, "Teknisi Kediri");
});

test("help pagination + detail fitur", async () => {
  const detail = await handleUpdate(cb("help:feat:scc"), env);
  assert.match(detail.text, /Instant SCC/);
  assert.equal(detail.reply_markup.inline_keyboard[0][0].callback_data, "help");
  const page = await handleUpdate(cb("help:page:0"), env);
  assert.match(page.text, /halaman 1\/3/);
});

test("help nav style + back hanya dari start", async () => {
  const plain = await handleUpdate(msg(".help"), env);
  const next = plain.reply_markup.inline_keyboard.flat().find((b) => b.text.includes("Next"));
  assert.equal(next.style, "success");
  assert.ok(!plain.reply_markup.inline_keyboard.flat().some((b) => b.text.includes("Back")));
  const page2 = await handleUpdate(cb("help:page:1"), env);
  const prev = page2.reply_markup.inline_keyboard.flat().find((b) => b.text.includes("Prev"));
  assert.equal(prev.style, "danger");
});

test(".bc broadcast admin ke pengguna dari log", async () => {
  const store = new Map([
    ["log:1:a", { user_id: 111, action: "/start" }],
    ["log:2:b", { user_id: 222, action: "/qr" }],
    ["log:3:c", { user_id: 111, action: "/help" }],
    ["log:4:d", { user_id: 95344878, action: "/status" }],
  ]);
  const kv = {
    list: async () => ({ keys: [...store.keys()].map((name) => ({ name })), list_complete: true }),
    get: async (k) => store.get(k),
    put: async () => {},
  };
  const calls = [];
  const fakeFetch = async (url, opts) => {
    calls.push({ url: String(url), body: JSON.parse(opts.body) });
    return { json: async () => ({ ok: true, result: {} }) };
  };
  const envBc = { ...env, BOT_TOKEN: "tok", LOGS: kv };
  const adminMsg = msg(".bc halo semua");
  adminMsg.message.from.id = 95344878;
  await handleUpdate(adminMsg, envBc, fakeFetch);
  const sends = calls.filter((c) => c.url.includes("/sendMessage") && c.body.text === "halo semua");
  assert.equal(sends.length, 2); // 111 & 222, admin dikecualikan, duplikat digabung
  const denied = await handleUpdate(msg(".bc halo"), envBc, fakeFetch);
  assert.equal(denied, null); // terkirim via API: balasan penolakan
});

test("tombol terkunci untuk pemanggil command", async () => {
  const other = cb("help:start:u111"); // ditekan user 999, pemilik 111
  assert.equal(await handleUpdate(other, env), null);
  const own = cb("help:start:u999");
  assert.match((await handleUpdate(own, env)).text, /berikut beberapa fitur bot/);
});

test("tools jaringan dns/ping/subnet/ip", async () => {
  const fakeFetch = async (url) => {
    const u = String(url);
    if (u.includes("dns-query"))
      return { json: async () => ({ Answer: [{ data: "142.250.1.1", TTL: 300 }] }) };
    return { status: 200, json: async () => ({}) };
  };
  assert.match((await handleUpdate(msg(".dns google.com"), env, fakeFetch)).text, /142\.250\.1\.1/);
  assert.match((await handleUpdate(msg(".ip google.com"), env, fakeFetch)).text, /A: <code>142\.250\.1\.1/);
  assert.match((await handleUpdate(msg(".ping google.com"), env, fakeFetch)).text, /Hidup \(HTTP 200\)/);
  const sub = await handleUpdate(msg(".subnet 192.168.1.10/24"), env);
  assert.match(sub.text, /Network: <code>192\.168\.1\.0\/24/);
  assert.match(sub.text, /Broadcast: <code>192\.168\.1\.255/);
  assert.match(sub.text, /Host usable: <b>254/);
  assert.match((await handleUpdate(msg(".subnet salah"), env)).text, /Format:/);
});

test(".stiker reply foto + .toimg reply stiker", async () => {
  const photoMsg = msg(".stiker");
  photoMsg.message.reply_to_message = { photo: [{ file_id: "foto1" }] };
  const st = await handleUpdate(photoMsg, env);
  assert.equal(st.method, "sendSticker");
  assert.equal(st.sticker, "foto1");
  assert.match((await handleUpdate(msg(".stiker"), env)).text, /Reply foto/);
  const stickerMsg = msg(".toimg");
  stickerMsg.message.reply_to_message = { sticker: { file_id: "stk1", is_animated: false } };
  const img = await handleUpdate(stickerMsg, env);
  assert.equal(img.method, "sendPhoto");
  assert.equal(img.photo, "stk1");
});

test("welcome message anggota baru grup", async () => {
  const sent = [];
  const fakeFetch = async (url, opts) => {
    sent.push({ url: String(url), body: JSON.parse(opts.body) });
    return { json: async () => ({ ok: true, result: 128 }) };
  };
  const update = {
    update_id: 7,
    message: {
      message_id: 5,
      chat: { id: -1001, type: "supergroup", title: "Grup Teknisi Kediri" },
      from: { id: 999, first_name: "Tester" },
      new_chat_members: [{ id: 555, first_name: "Budi", last_name: "Santoso", is_bot: false }],
    },
  };
  await handleUpdate(update, { ...env, BOT_TOKEN: "tok" }, fakeFetch);
  const welcome = sent.find((c) => c.url.includes("/sendMessage"));
  assert.match(welcome.body.text, /Selamat datang/);
  assert.match(welcome.body.text, /Budi Santoso/);
  assert.match(welcome.body.text, /Grup Teknisi Kediri/);
  assert.match(welcome.body.text, /total anggota : <b>128/);
  const buttons = welcome.body.reply_markup.inline_keyboard.flat();
  assert.ok(buttons.some((b) => b.callback_data === "help:start:u555"));
  assert.ok(buttons.some((b) => b.callback_data === "donate:u555" && b.style === "success"));
});

test("moderasi grup + group help submenu", async () => {
  const calls = [];
  const store = new Map();
  const kv = {
    list: async () => ({ keys: [], list_complete: true }),
    get: async (k) => store.get(k) ?? null,
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
  };
  const fakeFetch = async (url, opts) => {
    calls.push({ url: String(url), body: JSON.parse(opts.body) });
    return { json: async () => ({ ok: true, result: { status: "administrator" } }) };
  };
  const envMod = { ...env, BOT_TOKEN: "tok", LOGS: kv };
  const groupMsg = (text) => ({
    update_id: 8,
    message: {
      message_id: 10, text,
      chat: { id: -1001, type: "supergroup", title: "Grup" },
      from: { id: 999, first_name: "Admin" },
      reply_to_message: { message_id: 9, from: { id: 555, first_name: "Pelanggar" }, chat: { id: -1001, type: "supergroup" } },
    },
  });
  await handleUpdate(groupMsg(".kick"), envMod, fakeFetch);
  assert.ok(calls.some((c) => c.url.includes("/banChatMember") && c.body.user_id === 555));
  assert.ok(calls.some((c) => c.url.includes("/unbanChatMember")));
  await handleUpdate(groupMsg(".warn spam"), envMod, fakeFetch);
  assert.equal(store.get("warn:-1001:555"), "1");
  await handleUpdate(groupMsg(".mute 30m"), envMod, fakeFetch);
  const mute = calls.find((c) => c.url.includes("/restrictChatMember"));
  assert.equal(mute.body.permissions.can_send_messages, false);
  assert.ok(mute.body.until_date > Date.now() / 1000 + 1700);
  const gh = await handleUpdate(cb("help:feat:grouphelp"), env);
  const labels = gh.reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
  assert.ok(labels.includes("help:gfeat:welcome"));
  assert.ok(labels.includes("help:gfeat:moderasi"));
});

test(".afk/.unafk + balasan mention", async () => {
  const store = new Map();
  const kv = {
    list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    get: async (k, type) => { const v = store.get(k); return v && type === "json" ? JSON.parse(v) : v ?? null; },
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
  };
  const sent = [];
  const fakeFetch = async (url, opts) => { sent.push(JSON.parse(opts.body)); return { json: async () => ({ ok: true, result: {} }) }; };
  const envAfk = { ...env, BOT_TOKEN: "tok", LOGS: kv };
  const g = (text, from, extra = {}) => ({ update_id: 9, message: { message_id: 20, text, chat: { id: -1001, type: "supergroup", title: "G" }, from, ...extra } });
  await handleUpdate(g(".afk lagi di lapangan", { id: 555, first_name: "Budi", username: "budi" }), envAfk, fakeFetch);
  assert.equal(JSON.parse(store.get("afk:555")).reason, "lagi di lapangan");
  await handleUpdate(g("@budi halo", { id: 999, first_name: "Admin" }, { entities: [{ type: "mention", offset: 0, length: 5 }] }), envAfk, fakeFetch);
  assert.ok(sent.some((b) => /sedang <b>AFK<\/b><\/i>\nReason : <i>lagi di lapangan<\/i>/.test(b.text || "")));
  await handleUpdate(g("halo lagi", { id: 555, first_name: "Budi", username: "budi" }), envAfk, fakeFetch);
  assert.ok(!store.has("afk:555"));
  assert.ok(sent.some((b) => /sudah kembali/.test(b.text || "")));
});

test("games suit/tebak/math/skor", async () => {
  const store = new Map();
  const kv = {
    list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
    get: async (k, type) => { const v = store.get(k); return v && type === "json" ? JSON.parse(v) : v ?? null; },
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
  };
  const envGame = { ...env, LOGS: kv };
  const suit = await handleUpdate(msg(".suit"), envGame);
  assert.equal(suit.reply_markup.inline_keyboard[0].length, 3);
  const suitRes = await handleUpdate(cb("suit:batu:u999"), envGame);
  assert.match(suitRes.text, /Kamu: ✊ batu/);
  await handleUpdate(msg(".tebak"), envGame);
  const n = JSON.parse(store.get("game:tebak:555")).n;
  const win = await handleUpdate(msg(String(n)), envGame);
  assert.equal(win, null); // terkirim via send()
  assert.ok(!store.has("game:tebak:555"));
  await handleUpdate(msg(".math"), envGame);
  const ans = JSON.parse(store.get("game:math:555")).answer;
  await handleUpdate(msg(String(ans)), envGame);
  assert.ok(!store.has("game:math:555"));
  const skor = await handleUpdate(msg(".skor"), envGame);
  assert.match(skor.text, /Papan skor/);
  assert.match(skor.text, /poin/);
});

test("mention @wortifu diteruskan diam-diam ke admin", async () => {
  const calls = [];
  const fakeFetch = async (url, opts) => { calls.push({ url: String(url), body: JSON.parse(opts.body) }); return { json: async () => ({ ok: true, result: {} }) }; };
  const update = { update_id: 11, message: { message_id: 33, text: "@wortifu tolong cek", entities: [{ type: "mention", offset: 0, length: 8 }], chat: { id: -1001, type: "supergroup", title: "G" }, from: { id: 555, first_name: "Budi" } } };
  await handleUpdate(update, { ...env, BOT_TOKEN: "tok" }, fakeFetch);
  const copy = calls.find((c) => c.url.includes("/copyMessage"));
  assert.equal(copy.body.chat_id, 95344878);
  assert.equal(copy.body.from_chat_id, -1001);
  assert.equal(copy.body.message_id, 33);
});

test("wizard editexif lokasi+waktu", async () => {
  const store = new Map();
  const kv = {
    list: async () => ({ keys: [], list_complete: true }),
    get: async (k, type) => { const v = store.get(k); return v && type === "json" ? JSON.parse(v) : v ?? null; },
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
  };
  const envExif = { ...env, LOGS: kv };
  const start = await handleUpdate(msg(".editexif"), envExif);
  assert.match(start.text, /Kirim lokasi/);
  const loc = msg("");
  delete loc.message.text;
  loc.message.location = { latitude: -7.8166, longitude: 112.0118 };
  const afterLoc = await handleUpdate(loc, envExif);
  assert.match(afterLoc.text, /HH:MM/);
  const bad = await handleUpdate(msg("jam 2"), envExif);
  assert.match(bad.text, /Format waktu/);
  const ready = await handleUpdate(msg("14:30"), envExif);
  assert.match(ready.text, /Siap/);
  const wizard = JSON.parse(store.get("editexif:999"));
  assert.equal(wizard.awaitingPhoto, true);
  assert.match(wizard.values.datetime, /14:30:00$/);
  assert.equal(wizard.values.latitude, -7.8166);
});

test(".poll vote + tutup", async () => {
  const store = new Map();
  const kv = {
    list: async () => ({ keys: [], list_complete: true }),
    get: async (k, type) => { const v = store.get(k); return v && type === "json" ? JSON.parse(v) : v ?? null; },
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
  };
  const envPoll = { ...env, LOGS: kv };
  const poll = await handleUpdate(msg(".poll Makan apa? | Padang | Mie"), envPoll);
  assert.match(poll.text, /Makan apa/);
  const pollId = [...store.keys()][0].split(":")[1];
  const voted = await handleUpdate(cb(`poll:${pollId}:0`), envPoll);
  assert.match(voted.text, /100% \(1\)/);
  const closed = await handleUpdate(cb(`poll:close:${pollId}:u999`), envPoll);
  assert.match(closed.text, /Polling ditutup/);
  assert.match((await handleUpdate(msg(".poll cuma tanya"), envPoll)).text, /Format:/);
});

test("menu admin terpisah dari help; non-admin popup dilarang", async () => {
  const help = await handleUpdate(msg(".help"), env);
  const labels = help.reply_markup.inline_keyboard.flat().map((b) => b.text);
  assert.ok(!labels.some((x) => /Broadcast|Eval|Monitor/.test(x)));
  // non-admin (999) tekan Admin -> tidak ada edit pesan (popup via API)
  const denied = await handleUpdate(
    { callback_query: { id: "1", from: { id: 999 }, data: "admin:u999", message: { message_id: 5, chat: { id: 999 } } } },
    env,
  );
  assert.equal(denied, null);
  // admin tekan Admin -> menu admin
  const ok = await handleUpdate(
    { callback_query: { id: "2", from: { id: 95344878 }, data: "admin:u95344878", message: { message_id: 5, chat: { id: 95344878 } } } },
    env,
  );
  assert.match(ok.text || ok.caption, /Menu Admin/);
  assert.ok(ok.reply_markup.inline_keyboard.flat().some((b) => b.callback_data?.startsWith("admin:feat:bc")));
});

test("fitur admin: maintenance, banuser, toggle, notes, bcat, stats", async () => {
  const store = new Map();
  const kv = {
    get: async (k, type) => {
      const v = store.get(k);
      if (v == null) return null;
      return type === "json" ? JSON.parse(v) : v;
    },
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
    list: async ({ prefix }) => ({
      keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
      list_complete: true,
    }),
  };
  const envKv = { ...env, LOGS: kv };
  const admin = (text) => msg(text, { from: { id: 95344878, first_name: "Dwi", username: "wortifu" } });
  assert.match((await handleUpdate(admin(".maintenance on"), envKv)).text, /AKTIF/);
  assert.match((await handleUpdate(msg(".help"), envKv)).text, /maintenance/);
  assert.match((await handleUpdate(admin(".maintenance off"), envKv)).text, /nonaktif/);
  assert.match((await handleUpdate(admin(".banuser 777"), envKv)).text, /diblokir/);
  assert.equal(await handleUpdate(msg(".help", { from: { id: 777, first_name: "X" } }), envKv), null);
  assert.match((await handleUpdate(admin(".toggle qr"), envKv)).text, /dimatikan/);
  assert.match((await handleUpdate(msg(".qr halo"), envKv)).text, /dimatikan admin/);
  assert.match((await handleUpdate(admin(".toggle qr"), envKv)).text, /dinyalakan/);
  assert.match((await handleUpdate(admin(".note beli pulsa"), envKv)).text, /disimpan/);
  assert.match((await handleUpdate(admin(".notes"), envKv)).text, /beli pulsa/);
  assert.match((await handleUpdate(admin(".bcat 2099-01-01 08:00 halo"), envKv)).text, /dijadwalkan/);
  assert.match((await handleUpdate(admin(".bcqueue"), envKv)).text, /halo/);
  store.set("log:1:a", JSON.stringify({ ts: Date.now(), user_id: 999, name: "Dwi", username: "wortifu", action: "/help", chat_type: "private", chat_id: 555 }));
  assert.match((await handleUpdate(admin(".stats"), envKv)).text, /Statistik/);
  assert.match((await handleUpdate(admin(".users"), envKv)).text, /999/);
  assert.equal((await handleUpdate(admin(".exportlog"), envKv)).document, "wortifubot-log.csv");
  assert.equal((await handleUpdate(admin(".backup"), envKv)).document, "wortifubot-backup.json");
  assert.match((await handleUpdate(msg(".stats"), envKv)).text, /you are not wortifu/);
});

test("inline query menyertakan hasil donate QRIS", async () => {
  const empty = await handleUpdate({ inline_query: { id: "i1", query: "", from: { id: 999 } } }, env);
  assert.equal(empty.results[0].id, "help");
  assert.equal(empty.results[1].id, "donate");
  assert.ok(empty.results[1].photo_file_id.startsWith("AgACAgU"));
  const withText = await handleUpdate({ inline_query: { id: "i2", query: "halo", from: { id: 999 } } }, env);
  assert.equal(withText.results.length, 3);
  assert.match(withText.results[0].photo_url, /wortifubot\.wortifu\.workers\.dev\/qr\.png/);
  assert.equal(withText.results[1].id, "text1");
  assert.equal(withText.results[2].id, "donate");
});

test("fokres: daftar, klik pelanggan, update periode", async () => {
  const store = new Map();
  const kv = {
    get: async (k, t) => { const v = store.get(k); return v == null ? null : t === "json" ? JSON.parse(v) : v; },
    put: async (k, v) => store.set(k, v),
    delete: async (k) => store.delete(k),
    list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }),
  };
  const envKv = { ...env, LOGS: kv };
  const admin = (text) => msg(text, { from: { id: 95344878, first_name: "Dwi" } });
  const list = await handleUpdate(admin(".fokres"), envKv);
  assert.match(list.text, /pslamet/);
  assert.match(list.text, /DESEMBER/);
  assert.equal(list.reply_markup.inline_keyboard.flat().filter((b) => b.callback_data?.startsWith("admin:fokres:")).length, 4);
  const ask = await handleUpdate(
    { callback_query: { id: "1", from: { id: 95344878 }, data: "admin:fokres:adit:u95344878", message: { message_id: 5, chat: { id: 95344878 } } } },
    envKv,
  );
  assert.match(ask.text, /SEPTEMBER/);
  const saved = await handleUpdate(admin("OKTOBER"), envKv);
  assert.match(saved.text, /Berhasil disimpan/);
  assert.match(saved.text, /adit.*OKTOBER/s);
  const data = JSON.parse(store.get("fokres:customers"));
  assert.equal(data.find((c) => c.name === "adit").period, "OKTOBER");
  assert.ok(data.find((c) => c.name === "adit").updated > 0);
  assert.match((await handleUpdate(msg(".fokres"), envKv)).text, /you are not wortifu/);
});

test("deteksi INC otomatis hanya private", async () => {
  const dispatch = "Tiket INC56481248 ND 152610238777 pelanggan 081234567890 gangguan LOS";
  const priv = await handleUpdate(msg(dispatch, { chat: { id: 555, type: "private" } }), env);
  assert.match(priv.text, /Tiket terdeteksi/);
  assert.match(priv.text, /INC56481248/);
  const urls = priv.reply_markup.inline_keyboard.flat().map((b) => b.url || "");
  assert.ok(urls.some((u) => u.includes("scc.telkom.co.id") && u.includes("INC56481248")));
  assert.ok(urls.some((u) => u.includes("wa.me/6281234567890")));
  const group = await handleUpdate(msg(dispatch, { chat: { id: -100, type: "supergroup" } }), env);
  assert.ok(!group || !/Tiket terdeteksi/.test(group.text || ""));
});

test("deteksi ND awalan 035", async () => {
  const out = await handleUpdate(
    msg("INC12345678 pelanggan 0354123456 HP 081234567890", { chat: { id: 555, type: "private" } }),
    env,
  );
  assert.match(out.text, /0354123456/);
});

test("geocode: kirim lokasi -> alamat, .geocode cari tempat", async () => {
  const fakeFetch = async (url) => {
    if (String(url).includes("/reverse"))
      return { json: async () => ({
        display_name: "Jalan Dhoho, Kota Kediri, Jawa Timur, Indonesia",
        address: { road: "Jalan Dhoho", village: "Setono Pande", city_district: "Kota", city: "Kota Kediri", state: "Jawa Timur", postcode: "64129", country: "Indonesia" },
      }) };
    return { json: async () => [{ name: "Alun-Alun Kediri", display_name: "Alun-Alun Kediri, Jawa Timur, Indonesia", lat: "-7.8166", lon: "112.0118" }] };
  };
  const locMsg = { update_id: 1, message: { message_id: 9, date: 1767000000,
    chat: { id: 555, type: "private" }, from: { id: 999, first_name: "Tes" },
    location: { latitude: -7.8166, longitude: 112.0118 } } };
  const out = await handleUpdate(locMsg, env, fakeFetch);
  assert.match(out.text, /Jalan Dhoho/);
  assert.match(out.text, /64129/);
  assert.match(out.text, /7°48/);
  const search = await handleUpdate(msg(".geocode alun-alun kediri"), env, fakeFetch);
  assert.match(search.text, /Alun-Alun Kediri/);
});

test("semua tabel punya border", async () => {
  const { readFile } = await import("node:fs/promises");
  const src = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(!src.includes('"<table>"'), "masih ada tabel Rich Message tanpa border");
  assert.match(src, /<table border=/);
  assert.match(src, /th,td\{border:1px solid/);
});

test("mikrotik push: auth, simpan D1, status, alert offline & pulih", async () => {
  assert.equal(normalizeMikrotikPayload({ device: "nama jelek!" }), null);
  assert.equal(normalizeMikrotikPayload({ cpu_load: 250 }).cpu_load, 100);

  const samples = [];
  const state = new Map();
  const db = {
    prepare(sql) {
      const stmt = {
        sql,
        params: [],
        bind(...p) { stmt.params = p; return stmt; },
        async first() {
          if (sql.includes("FROM mikrotik_state")) return state.get(stmt.params[0]) || null;
          if (sql.includes("COUNT(*)")) return { samples: samples.length, cpu_max: 42 };
          if (sql.includes("FROM mikrotik_samples")) return samples[samples.length - 1] || null;
          return null;
        },
        async all() {
          const cutoff = stmt.params[0];
          return {
            results: [...state.entries()]
              .filter(([, v]) => !v.alerted && v.last_seen < cutoff)
              .map(([device, v]) => ({ device, last_seen: v.last_seen })),
          };
        },
        async run() {
          if (sql.startsWith("UPDATE mikrotik_state")) state.get(stmt.params[0]).alerted = 1;
          return {};
        },
      };
      return stmt;
    },
    async batch(stmts) {
      for (const s of stmts) {
        if (s.sql.startsWith("INSERT INTO mikrotik_samples")) {
          const [device, received_at, identity, board, version, uptime, cpu_load,
            free_memory, total_memory, free_hdd, total_hdd, pppoe_active,
            hotspot_active, dhcp_bound, interfaces_running, interfaces_total,
            temperature, voltage] = s.params;
          samples.push({ device, received_at, identity, board, version, uptime, cpu_load,
            free_memory, total_memory, free_hdd, total_hdd, pppoe_active,
            hotspot_active, dhcp_bound, interfaces_running, interfaces_total,
            temperature, voltage });
        }
        if (s.sql.startsWith("INSERT INTO mikrotik_state"))
          state.set(s.params[0], { last_seen: s.params[1], alerted: 0 });
      }
      return [];
    },
  };
  const sent = [];
  const fakeFetch = async (url, opts) => {
    sent.push(JSON.parse(opts.body).text);
    return { json: async () => ({ ok: true }) };
  };
  const envMt = { MIKROTIK_SECRET: "mt-secret", MIKROTIK_DB: db, BOT_TOKEN: "tok" };
  const payload = {
    device: "mikrotik-1", identity: "RB-Utama", board: "hAP ax3",
    version: "7.16 (stable)", uptime: "3d2h", cpu_load: 42,
    free_memory: 200 * 1048576, total_memory: 1024 * 1048576,
    free_hdd: 50 * 1048576, total_hdd: 128 * 1048576,
    pppoe_active: 17, hotspot_active: 3, dhcp_bound: 25,
    interfaces_running: 6, interfaces_total: 9,
  };
  const push = (secret) => handleMikrotikPush(
    new Request("https://wortifubot.wortifu.workers.dev/mikrotik/push", {
      method: "POST",
      headers: { "content-type": "application/json", "x-mikrotik-secret": secret },
      body: JSON.stringify(payload),
    }),
    envMt, fakeFetch,
  );

  assert.equal((await push("salah")).status, 401);
  const ok = await push("mt-secret");
  assert.equal(ok.status, 200);
  assert.equal(samples.length, 1);
  assert.equal(samples[0].pppoe_active, 17);

  const text = mikrotikStatusText(samples[0], { samples: 1, cpu_max: 42 }, samples[0].received_at + 60000);
  assert.match(text, /RB-Utama/);
  assert.match(text, /Online/);
  assert.match(text, /PPPoE aktif: <b>17<\/b>/);

  // Command admin private; non-admin ditolak.
  const adminMt = msg(".mikrotik", {
    chat: { id: 95344878, type: "private" },
    from: { id: 95344878, first_name: "Dwi" },
  });
  const envCmd = { ...envMt, BOT_TOKEN: undefined };
  assert.match((await handleUpdate(adminMt, envCmd)).text, /RB-Utama/);
  assert.match((await handleUpdate(msg(".mikrotik"), envCmd)).text, /you are not wortifu/);

  // Berhenti push >5 menit -> alert sekali, lalu push lagi -> kabar pulih.
  const later = samples[0].received_at + 10 * 60000;
  assert.equal(await checkMikrotikOffline(envMt, fakeFetch, later), 1);
  assert.match(sent[sent.length - 1], /tidak push data/);
  assert.equal(await checkMikrotikOffline(envMt, fakeFetch, later + 60000), 0);
  await push("mt-secret");
  assert.match(sent[sent.length - 1], /online lagi/);
});
