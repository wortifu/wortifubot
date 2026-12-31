// Wortifubot — migrasi dari Google Apps Script (Dualgram) ke Cloudflare Workers.
// Diselaraskan dengan kode asli project "[ CODE ] Wortifubot":
// bot.start (banner + user info), /help (tabel Rich Message),
// /qr, /scc (Instant SCC),
// /privacy, eval via .run/!run//run khusus admin, hears nomor HP -> template
// WhatsApp IndiHome Kediri, inline query.
// Prefix command seperti aslinya: . / ! $ (prefix_command './!$').
//
// Secret di Cloudflare: BOT_TOKEN, WEBHOOK_SECRET.
// (OCR_API_KEY & GROQ_API_KEY tidak dipakai lagi.)

const VERSION = "2.0.0-cloudflare";
const ADMIN_IDS = [95344878];
const ADMIN_URL = "https://t.me/wortifu";
let configCache = { at: 0, maintenance: false, disabled: [], welcome: null };
const START_TIME = Date.now();
const FSUB_CHANNEL = -1001925796099;
const FSUB_URL = "https://t.me/wortifux";
const START_BANNER =
  "AgACAgUAAxkBAAEGs6NrHgSRaDOwByUBBr7Bxh9m1OadiQACBRdrG_pk8FQjCR0p54G55gEAAwIAA3MAAz0E";

// QRIS donasi (Semampir Indah tbk) — file_id Telegram (HD)
const DONATE_QRIS_FILE_ID =
  "AgACAgUAAxkBAAEGxMlrMl9rPzosX9gLtq5ERac4lRgYvQACDhlrG2rdkFUyeKrEg0SLxAEAAwIAA3kAAz0E";

const COMMANDS = [
  { command: "start", description: "Mulai bot" },
  { command: "help", description: "Daftar command" },
  { command: "qr", description: "Buat QR code: /qr teks" },
  { command: "readqr", description: "Baca QR dari foto: reply foto + /readqr" },
  { command: "ocr", description: "Baca teks dari foto: reply foto + /ocr" },
  { command: "scc", description: "Instant SCC: /scc ticketid nd" },
  { command: "status", description: "Status bot" },
  { command: "geocode", description: "Alamat dari lokasi / cari tempat: /geocode nama tempat" },
  { command: "dns", description: "DNS lookup: /dns domain [tipe]" },
  { command: "ping", description: "Ping host: /ping host" },
  { command: "subnet", description: "Subnet calculator: /subnet 192.168.1.0/24" },
  { command: "ip", description: "Resolve IP host: /ip host" },
  { command: "stiker", description: "Foto jadi stiker: reply foto + /stiker" },
  { command: "toimg", description: "Stiker jadi gambar: reply stiker + /toimg" },
  { command: "kick", description: "Kick anggota (reply pesan, admin)" },
  { command: "ban", description: "Ban anggota (reply pesan, admin)" },
  { command: "mute", description: "Mute anggota: /mute 1h (reply, admin)" },
  { command: "warn", description: "Warn anggota (reply, admin)" },
  { command: "afk", description: "Set status AFK: /afk alasan" },
  { command: "unafk", description: "Hapus status AFK" },
  { command: "suit", description: "Suit lawan bot" },
  { command: "tebak", description: "Tebak angka 1-100" },
  { command: "math", description: "Kuis matematika cepat" },
  { command: "skor", description: "Papan skor game grup" },
  { command: "hangman", description: "Tebak kata hangman" },
  { command: "feedback", description: "Kirim saran/kritik ke admin" },
  { command: "q", description: "Quote sticker: reply pesan + /q" },
  { command: "exif", description: "Baca EXIF foto (reply file foto)" },
  { command: "editexif", description: "Edit EXIF foto langkah demi langkah" },
  { command: "poll", description: "Polling: /poll tanya | opsi1 | opsi2" },
  { command: "json", description: "Struktur JSON pesan: reply + /json" },
  { command: "donate", description: "Donasi untuk developer" },
  { command: "privacy", description: "Kebijakan privasi" },
  { command: "unban", description: "Cabut ban anggota (reply, admin)" },
  { command: "unmute", description: "Cabut mute anggota (reply, admin)" },
  { command: "warns", description: "Lihat jumlah warn (reply, admin)" },
  { command: "unwarn", description: "Hapus semua warn (reply, admin)" },
  { command: "purge", description: "Hapus pesan terakhir maks 10: /purge 5 (admin)" },
];

const ADMIN_COMMANDS = [
  { command: "dbsize", description: "Ukuran KV & D1 (admin)" },
  ...COMMANDS,
  { command: "mikrotik", description: "Status Mikrotik terakhir (admin)" },
  { command: "fokres", description: "Data pelanggan WiFi (admin)" },
  { command: "qris", description: "QRIS dinamis: /qris nominal (admin)" },
  { command: "bc", description: "Broadcast ke pengguna (admin)" },
  { command: "bcat", description: "Broadcast terjadwal (admin)" },
  { command: "bcqueue", description: "Antrean broadcast (admin)" },
  { command: "bcdel", description: "Hapus broadcast terjadwal (admin)" },
  { command: "maintenance", description: "Mode maintenance on/off (admin)" },
  { command: "banuser", description: "Blokir pengguna bot (admin)" },
  { command: "unbanuser", description: "Buka blokir pengguna (admin)" },
  { command: "toggle", description: "Nyalakan/matikan command (admin)" },
  { command: "setwelcome", description: "Teks welcome grup custom (admin)" },
  { command: "stats", description: "Statistik bot (admin)" },
  { command: "users", description: "Pengguna terakhir (admin)" },
  { command: "userinfo", description: "Info satu pengguna (admin)" },
  { command: "groups", description: "Grup yang diikuti bot (admin)" },
  { command: "exportlog", description: "Export log CSV (admin)" },
  { command: "clearlogs", description: "Hapus log (admin)" },
  { command: "backup", description: "Backup data KV (admin)" },
  { command: "webhook", description: "Cek/perbaiki webhook (admin)" },
  { command: "note", description: "Catatan admin (admin)" },
  { command: "notes", description: "Daftar catatan admin (admin)" },
  { command: "delnote", description: "Hapus catatan admin (admin)" },
  { command: "run", description: "Eval kode JS (admin)" },
];

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function greetWib() {
  const hourWib = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()));
  return hourWib < 11 ? "Selamat pagi" : hourWib < 15 ? "Selamat siang" : hourWib < 19 ? "Selamat sore" : "Selamat malam";
}

function startCaption(from) {
  return (
    "✦ <b>W E L C O M E</b> ✦\n" +
    "<b>" + greetWib() + ", " + esc(from?.first_name || "kawan") + "!</b> 👋\n" +
    "Selamat datang di <b>wortifubot</b>\nby : Semampir Indah tbk.\n\n" +
    "<blockquote expandable>" +
    "<b>Tentang bot ini</b>\n" +
    "• ⚡ Instant SCC & template WA teknisi IndiHome\n" +
    "• 🔳 QR generator, pembaca QR, EXIF & edit EXIF\n" +
    "• 📍 Geolocation: kirim lokasi, bot balas alamatnya\n" +
    "• 🌐 Tools jaringan: DNS, ping, subnet, IP\n" +
    "• 👥 Grup: welcome, moderasi, AFK, games, polling\n" +
    "• 🎨 Stiker dari foto dan sebaliknya\n\n" +
    "Prefix command: <code>.</code> <code>/</code> <code>!</code> <code>$</code> — contoh <code>.help</code>\n" +
    "Ketik <code>.help</code> untuk daftar fitur lengkap." +
    "</blockquote>"
  );
}

function startKeyboard(owner, expanded = false) {
  const u = owner ? ":u" + owner : "";
  const rows = [
    [
      { text: "📖 Help", style: "primary", callback_data: "help:start" + u },
      { text: "🤖 About Bot", style: "primary", callback_data: "about" + u },
      { text: "📊 Status", style: "primary", callback_data: "status" + u },
    ],
  ];
  if (expanded) {
    rows.push(
      [
        { text: "🔒 Privacy", style: "primary", callback_data: "privacy" + u },
        { text: "💝 Donate", callback_data: "donate" + u, style: "success" },
        { text: "🛡️ Admin", callback_data: "admin" + u, style: "danger" },
      ],
      [
        { text: "src", url: "https://github.com/wortifu/wortifubot" },
        { text: "QR Gen", web_app: { url: "https://wortifuapp-qrgen.netlify.app" } },
        { text: "Form Helper", web_app: { url: "https://gleeful-kulfi-ae2585.netlify.app/" } },
      ],
      [
        { text: "📝 Feedback", callback_data: "feedback" + u, style: "primary" },
        { text: "📊 Monitor Bot", web_app: { url: "https://wortifubot.wortifu.workers.dev/admin" } },
      ],
      [{ text: "⬆️ Ringkas", callback_data: "start:collapse" + u }],
    );
  } else {
    rows.push(
      [
        { text: "💝 Donate", callback_data: "donate" + u, style: "success" },
        { text: "🛡️ Admin", callback_data: "admin" + u, style: "danger" },
      ],
      [{ text: "⬇️ Lainnya", callback_data: "start:expand" + u }],
    );
  }
  return { inline_keyboard: rows };
}

function helpHtml() {
  return (
    "<p><b>Daftar Command Wortifubot</b></p>" +
    "<table border=\"1\">" +
    "<tr><th>Command</th><th>Deskripsi</th></tr>" +
    "<tr><td>/start</td><td>Mulai bot</td></tr>" +
    "<tr><td>/help</td><td>Daftar command</td></tr>" +
    "<tr><td>/qr teks</td><td>Buat QR code</td></tr>" +
    "<tr><td>/readqr (reply foto)</td><td>Baca QR code</td></tr>" +
    "<tr><td>/scc ticketid nd</td><td>Instant SCC</td></tr>" +
    "<tr><td>/status</td><td>Status bot</td></tr>" +
    "<tr><td>/json (reply pesan)</td><td>Struktur JSON Telegram</td></tr>" +
    "<tr><td>.run kode</td><td>Eval JavaScript (admin)</td></tr>" +
    "<tr><td>/donate</td><td>Donasi untuk developer</td></tr>" +
    "<tr><td>/privacy</td><td>Kebijakan privasi</td></tr>" +
    "<tr><td>nomor HP</td><td>Template WhatsApp</td></tr>" +
    "</table>"
  );
}



// QRIS dinamis dari payload statis (secret QRIS_PAYLOAD, tidak di repo).
function crc16ccitt(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function qrisDynamic(payload, amount) {
  let p = payload.trim().replace(/6304[0-9A-Fa-f]{4}$/, "");
  p = p.replace("010211", "010212");
  const amt = String(amount);
  const tag54 = "54" + String(amt.length).padStart(2, "0") + amt;
  const idx = p.indexOf("5802ID");
  if (idx < 0) throw new Error("payload QRIS tidak dikenal (tag 58 tidak ditemukan)");
  p = p.slice(0, idx) + tag54 + p.slice(idx) + "6304";
  return p + crc16ccitt(p);
}

// OCR via Google Lens (endpoint tidak resmi, adaptasi gist ayashiiiyo).
async function lensOcr(fetchFn, blob, filename) {
  const UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36";
  const form = new FormData();
  form.append("encoded_image", blob, filename);
  const params = new URLSearchParams({
    hl: "id", re: "av", vpw: "1903", vph: "953", ep: "gsbubb", st: String(Date.now()),
  });
  const up = await fetchFn(`https://lens.google.com/v3/upload?${params}`, {
    method: "POST",
    body: form,
    redirect: "manual",
    headers: { "user-agent": UA, "accept-language": "id-ID,id;q=0.9,en;q=0.8" },
  });
  if (up.status === 403 || up.status === 429)
    throw new Error(`Lens menolak (HTTP ${up.status}), kemungkinan captcha/rate-limit Google. Coba lagi nanti.`);
  const location = up.headers.get("location");
  if (!location) throw new Error(`Lens tidak mengembalikan hasil (HTTP ${up.status}).`);
  const url = new URL(location);
  const cookies = (up.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const p2 = new URLSearchParams({
    vsrid: url.searchParams.get("vsrid") || "",
    lsessionid: url.searchParams.get("lsessionid") || "",
    hl: "id", qf: "CAI%3D", st: String(Date.now()), vpw: "1903", vph: "953", source: "lens",
  });
  const qf = await fetchFn(`https://lens.google.com/qfmetadata?${p2}`, {
    headers: {
      "user-agent": UA, accept: "*/*", referer: location,
      ...(cookies ? { cookie: cookies } : {}),
    },
  });
  if (qf.status === 403 || qf.status === 429)
    throw new Error(`Lens menolak (HTTP ${qf.status}), kemungkinan captcha/rate-limit Google. Coba lagi nanti.`);
  if (!qf.ok) throw new Error(`Lens error HTTP ${qf.status}.`);
  const raw = (await qf.text()).replace(/^\s*\)\]\}'\s*/, "");
  const json = JSON.parse(raw);
  const container =
    json.find((item) => Array.isArray(item) && item[0] === "fetch_query_formulation_metadata_response") || [];
  const language = container[2]?.[1] || null;
  const rawBlocks = container[2]?.[0]?.[0] || [];
  const wordsIn = (node, out = []) => {
    if (!Array.isArray(node)) return out;
    if (Array.isArray(node[0]) && typeof node[1] === "string" && typeof node[2] === "string" && Array.isArray(node[3]?.[0]))
      out.push(node[1] + node[2]);
    else node.forEach((child) => wordsIn(child, out));
    return out;
  };
  const text = rawBlocks
    .map((block) => wordsIn(block).join("").trim())
    .filter(Boolean)
    .join("\n");
  return { text, language };
}

// ---------- /help: daftar fitur + pagination 4x4 ----------
const FEATURES = [
  { id: "start", label: "🚀 Start", title: "🚀 /start", desc: "Menampilkan banner, info akunmu, dan menu utama bot (Help, About, Status, Privacy, Donate, Monitor Bot).\n\nContoh: <code>.start</code>" },
  { id: "help", label: "📖 Help", title: "📖 /help", desc: "Menampilkan daftar fitur bot ini. Tekan tombol fitur untuk melihat penjelasannya.\n\nContoh: <code>.help</code>" },
  { id: "qr", label: "🔳 QR Gen", title: "🔳 /qr teks", desc: "Membuat QR code dari teks atau link.\n\nContoh: <code>.qr https://wortifu.com</code>" },
  { id: "exif", label: "📷 EXIF", title: "📷 /exif", desc: "Membaca metadata EXIF foto. Kirim foto sebagai <b>file/dokumen</b> lalu reply dengan <code>.exif</code> (foto biasa EXIF-nya dibuang Telegram)." },
  { id: "editexif", label: "✏️ Edit EXIF", title: "✏️ /editexif", desc: "Menulis ulang EXIF foto: template otomatis, kamu cukup kirim lokasi + waktu HH:MM, lalu foto sebagai file. Ketik <code>batal</code> untuk membatalkan." },
  { id: "readqr", label: "🔍 Read QR", title: "🔍 /readqr", desc: "Membaca isi QR code dari foto. Reply foto yang berisi QR dengan perintah ini.\n\nContoh: reply foto + <code>.readqr</code>" },
  { id: "ocr", label: "🔤 OCR", title: "🔤 /ocr", desc: "Membaca teks dari foto pakai Google Lens. Reply foto dengan perintah ini, atau kirim foto dengan caption <code>.ocr</code>.\n\nContoh: reply foto + <code>.ocr</code>" },
  { id: "scc", label: "⚡ SCC", title: "⚡ /scc ticketid nd", desc: "Membuat link Instant SCC Telkom dari ticket ID dan nomor ND, lengkap dengan tombol Buka SCC dan Cek TSC Infomedia.\n\nContoh: <code>.scc INC56481248 152610238777</code>" },
  { id: "wa", label: "💬 Template WA", title: "💬 Template WhatsApp", desc: "Kirim nomor HP (08…, +628…, 628…) dan bot membalas tombol WhatsApp instan plus template teknisi IndiHome Kediri: SQM/REGULER, UNSPEK, EDU GARANSI, EDU GAMAS, REPLACE ONT, PSB." },
  { id: "json", label: "🧾 JSON", title: "🧾 /json", desc: "Melihat struktur JSON pesan Telegram. Reply pesan apa pun dengan perintah ini.\n\nContoh: reply pesan + <code>.json</code>" },
  { id: "donate", label: "💝 Donate", title: "💝 /donate", desc: "Menampilkan QRIS donasi untuk developer.\n\nContoh: <code>.donate</code>" },
  { id: "status", label: "📊 Status", title: "📊 /status", desc: "Menampilkan status bot: online, versi, platform, uptime, dan waktu server.\n\nContoh: <code>.status</code>" },
  { id: "privacy", label: "🔒 Privacy", title: "🔒 /privacy", desc: "Menampilkan kebijakan privasi bot.\n\nContoh: <code>.privacy</code>" },
  { id: "inline", label: "⌨️ Inline QR", title: "⌨️ Inline Query QR", desc: "Buat QR langsung dari chat mana pun tanpa membuka bot.\n\nContoh: ketik <code>@wortifubot halo dunia</code> lalu pilih hasil QR-nya." },
  { id: "geocode", label: "📍 Geocode", title: "📍 Geocode", desc: "Kirim lokasi (tombol 📎 → Location), bot membalas alamat lengkapnya: jalan, kelurahan, kecamatan, kota, provinsi, kode pos, dan koordinat.\n\nBisa juga cari tempat: <code>.geocode alun-alun kediri</code>" },
  { id: "dns", label: "🌐 DNS", title: "🌐 /dns domain [tipe]", desc: "DNS lookup lewat Cloudflare DoH. Tipe: A, AAAA, MX, TXT, NS, CNAME (default A).\n\nContoh: <code>.dns google.com</code> · <code>.dns google.com MX</code>" },
  { id: "ping", label: "🏓 Ping", title: "🏓 /ping host", desc: "Cek host hidup/tidak + waktu respons HTTP dari edge Cloudflare.\n\nContoh: <code>.ping google.com</code>" },
  { id: "subnet", label: "🧮 Subnet", title: "🧮 /subnet CIDR", desc: "Kalkulator subnet IPv4: network, broadcast, range host, jumlah host.\n\nContoh: <code>.subnet 192.168.1.0/24</code>" },
  { id: "ip", label: "📍 IP", title: "📍 /ip host", desc: "Resolve hostname ke alamat IP (A + AAAA).\n\nContoh: <code>.ip google.com</code>" },
  { id: "stiker", label: "🎨 Stiker", title: "🎨 /stiker", desc: "Mengubah foto jadi stiker. Reply foto dengan perintah ini, atau kirim foto dengan caption <code>.stiker</code>." },
  { id: "toimg", label: "🖼️ ToImg", title: "🖼️ /toimg", desc: "Mengubah stiker jadi gambar. Reply stiker dengan perintah ini.\n\nContoh: reply stiker + <code>.toimg</code>" },
  { id: "grouphelp", label: "👥 Group Help", title: "👥 Group Help", desc: "Fitur khusus grup. Pilih di bawah:" },
  { id: "prefix", label: "🔣 Prefix", title: "🔣 Prefix Command", desc: "Semua command bisa memakai prefix <code>.</code> <code>/</code> <code>!</code> <code>$</code>.\n\nContoh: <code>.qr halo</code> · <code>/qr halo</code> · <code>!qr halo</code> · <code>$qr halo</code>" },
];

const ADMIN_FEATURES = [
  { id: "run", label: "🛠️ Eval", title: "🛠️ .run kode", desc: "Eval JavaScript khusus admin. Ketik <code>.run</code> saja untuk bantuan lengkap.\n\nContoh: <code>.run console.log(1 + 1)</code>" },
  { id: "monitor", label: "🖥️ Monitor", title: "🖥️ Monitor Bot", desc: "Dashboard web statistik, log pengguna, dan daftar grup yang diikuti bot. Buka lewat tombol 📊 Monitor Bot di menu .start (perlu password admin)." },
  { id: "bc", label: "📢 Broadcast", title: "📢 .bc (admin)", desc: "Broadcast ke semua pengguna bot. Tiga cara:\n• Reply pesan + <code>.bc</code>\n• Foto dengan caption <code>.bc teks</code>\n• <code>.bc teks</code>" },
  { id: "maintenance", label: "🛠️ Maintenance", title: "🛠️ .maintenance on/off", desc: "Mode perawatan: bot membalas sedang maintenance ke semua orang kecuali admin.\n\nContoh: <code>.maintenance on</code>" },
  { id: "banuser", label: "🚫 Ban User", title: "🚫 .banuser ID", desc: "Blokir pengguna dari memakai bot. <code>.unbanuser ID</code> untuk membuka.\n\nContoh: <code>.banuser 123456789</code>" },
  { id: "toggle", label: "🔀 Toggle Fitur", title: "🔀 .toggle command", desc: "Nyala/matikan command tanpa deploy ulang.\n\nContoh: <code>.toggle qr</code> · <code>.toggle list</code>" },
  { id: "setwelcome", label: "👋 Set Welcome", title: "👋 .setwelcome teks", desc: "Ganti teks sambutan grup. Placeholder: <code>{fullname}</code> <code>{groupname}</code> <code>{total}</code>. <code>.setwelcome reset</code> untuk bawaan." },
  { id: "stats", label: "📈 Stats", title: "📈 .stats", desc: "Statistik ringkas bot langsung di chat." },
  { id: "users", label: "👤 Users", title: "👤 .users", desc: "Pengguna terakhir yang memakai bot. <code>.userinfo ID</code> untuk detail satu pengguna." },
  { id: "groups", label: "👥 Groups", title: "👥 .groups", desc: "Daftar grup yang diikuti bot + tombol keluar grup." },
  { id: "exportlog", label: "📥 Export Log", title: "📥 .exportlog", desc: "Unduh log 30 hari sebagai file CSV. <code>.clearlogs</code> menghapus semua log." },
  { id: "backup", label: "💾 Backup", title: "💾 .backup", desc: "Ekspor data KV (warn, skor, AFK, poll, grup, config, catatan) sebagai file JSON." },
  { id: "webhook", label: "🔗 Webhook", title: "🔗 .webhook", desc: "Cek status webhook Telegram. <code>.webhook fix</code> memasang ulang." },
  { id: "notes", label: "📝 Catatan", title: "📝 .note teks", desc: "Catatan pribadi admin di KV. <code>.notes</code> membaca, <code>.delnote nomor</code> menghapus." },
  { id: "mikrotik", label: "📡 Mikrotik", title: "📡 .mikrotik", desc: "Status Mikrotik terakhir yang push data ke Cloudflare: CPU, RAM, uptime, PPPoE/Hotspot aktif, dan kapan terakhir online. Alert otomatis kalau tidak ada push lebih dari 5 menit.\n\nContoh: <code>.mikrotik</code>" },
  { id: "fokres", label: "🧾 Fokres", title: "🧾 .fokres", desc: "Pelanggan WiFi yang belum terbayar per periode. Tekan nama pelanggan lalu kirim periode barunya; tersimpan otomatis dengan waktu update." },
  { id: "botsettings", label: "⚙️ Bot Settings", title: "⚙️ Bot Settings", desc: "Setting bot via Bot API 10.5 setMySettings." },
  { id: "bcat", label: "⏰ BC Terjadwal", title: "⏰ .bcat YYYY-MM-DD HH:MM teks", desc: "Broadcast terjadwal (WIB), terkirim saat ada aktivitas bot setelah waktunya. <code>.bcqueue</code> melihat antrean.\n\nContoh: <code>.bcat 2026-12-29 08:00 Halo semua!</code>" },
];
const GROUP_FEATURES = [
  { id: "welcome", label: "👋 Welcome", title: "👋 Welcome Message", desc: "Sambutan otomatis untuk anggota baru di grup, lengkap dengan tombol Help, Status, dan Donate. Tambahkan bot ke grup untuk mengaktifkannya." },
  { id: "moderasi", label: "🛡️ Moderasi", title: "🛡️ Moderasi Grup", desc: "Khusus admin grup, bot harus jadi admin. Reply pesan target lalu:\n• <code>.kick</code> keluarkan (bisa masuk lagi)\n• <code>.ban</code> blokir permanen\n• <code>.unban</code> cabut blokir\n• <code>.mute 1h</code> bisukan (10m/1h/1d, default 1h)\n• <code>.unmute</code> cabut bisu\n• <code>.warn alasan</code> peringatan, 3x = kick\n• <code>.warns</code> lihat jumlah warn\n• <code>.unwarn</code> hapus semua warn\n• <code>.purge 5</code> hapus 5 pesan terakhir (maks 10)" },
  { id: "afk", label: "💤 AFK", title: "💤 /afk alasan", desc: "Set status AFK di grup. Kalau ada yang mention, bot membalas alasan + sejak kapan. Kirim pesan apa pun atau <code>.unafk</code> untuk kembali.\n\nContoh: <code>.afk lagi di lapangan</code>" },
  { id: "games", label: "🎮 Games", title: "🎮 Mini Games", desc: "• <code>.suit</code> suit lawan bot ✊✋✌️\n• <code>.tebak</code> tebak angka 1–100, jawab dengan angka\n• <code>.math</code> kuis matematika, jawab benar duluan dapat poin\n• <code>.hangman</code> tebak kata, kirim huruf atau kata lengkap\n• <code>.skor</code> papan skor grup" },
  { id: "poll", label: "📊 Poll", title: "📊 /poll", desc: "Polling dengan tombol vote dan hasil langsung.\n\nContoh: <code>.poll Makan siang apa? | Nasi padang | Mie ayam | Soto</code>" },
  { id: "grouplog", label: "🧾 Log Grup", title: "🧾 Log & Monitor", desc: "Aktivitas grup tercatat di dashboard monitor: pengguna, aksi, chat ID, message ID, dan link lihat pesan. Buka lewat tombol Monitor Bot di /start." },
];
const HELP_PAGE_SIZE = 9; // 3x3 fitur + tombol Next = 10 tombol

function helpListText(page) {
  const pages = Math.ceil(FEATURES.length / HELP_PAGE_SIZE);
  return (
    "berikut beberapa fitur bot" +
    (pages > 1 ? `\n\n<i>halaman ${page + 1}/${pages}</i>` : "")
  );
}

function helpKeyboard(page, fromStart = false, owner) {
  const u = owner ? ":u" + owner : "";
  const pages = Math.ceil(FEATURES.length / HELP_PAGE_SIZE);
  const slice = FEATURES.slice(page * HELP_PAGE_SIZE, (page + 1) * HELP_PAGE_SIZE);
  const suffix = fromStart ? ":start" : "";
  const rows = [];
  for (let i = 0; i < slice.length; i += 3) {
    rows.push(
      slice.slice(i, i + 3).map((f) => ({
        text: f.label,
        callback_data: "help:feat:" + f.id + suffix + u,
      })),
    );
  }
  const nav = [];
  if (page > 0)
    nav.push({ text: "⬅️ Prev", style: "danger", callback_data: "help:page:" + (page - 1) + suffix + u });
  if (page < pages - 1)
    nav.push({ text: "Next ➡️", style: "success", callback_data: "help:page:" + (page + 1) + suffix + u });
  if (nav.length) rows.push(nav);
  if (fromStart) rows.push([{ text: "⬅️ Back", callback_data: "back_to_start" + u }]);
  return { inline_keyboard: rows };
}

function featureText(id) {
  const f =
    FEATURES.find((x) => x.id === id) || GROUP_FEATURES.find((x) => x.id === id) || ADMIN_FEATURES.find((x) => x.id === id);
  return f ? `<b>${f.title}</b>\n\n${f.desc}` : helpListText(0);
}

function groupHelpKeyboard(fromStart = false, owner) {
  const u = owner ? ":u" + owner : "";
  const suffix = fromStart ? ":start" : "";
  const rows = [];
  for (let i = 0; i < GROUP_FEATURES.length; i += 2) {
    rows.push(
      GROUP_FEATURES.slice(i, i + 2).map((f) => ({
        text: f.label,
        callback_data: "help:gfeat:" + f.id + suffix + u,
      })),
    );
  }
  rows.push([
    { text: "⬅️ Kembali ke Help", callback_data: (fromStart ? "help:start" : "help") + u },
  ]);
  return { inline_keyboard: rows };
}

function adminKeyboard(owner) {
  const u = owner ? ":u" + owner : "";
  const rows = [];
  for (let i = 0; i < ADMIN_FEATURES.length; i += 2) {
    rows.push(
      ADMIN_FEATURES.slice(i, i + 2).map((f) => ({
        text: f.label,
        callback_data: "admin:feat:" + f.id + u,
      })),
    );
  }
  rows.push([{ text: "⬅️ Back", callback_data: "back_to_start" + u }]);
  return { inline_keyboard: rows };
}

function helpBackKeyboard(fromStart = false, owner) {
  const u = owner ? ":u" + owner : "";
  return {
    inline_keyboard: [
      [{ text: "⬅️ Kembali ke Help", callback_data: (fromStart ? "help:start" : "help") + u }],
    ],
  };
}

function helpText() {
  return (
    "<b>📖 Daftar Command Wortifubot</b>\n\n" +
    "/start — Mulai bot\n" +
    "/help — Daftar command\n" +
    "/qr teks — Buat QR code\n" +
    "/readqr (reply foto) — Baca QR code\n" +
    "/scc ticketid nd — Instant SCC\n" +
    "/status — Status bot\n" +
    "/json (reply pesan) — Struktur JSON Telegram\n" +
    ".run kode — Eval JavaScript (admin)\n" +
    "/donate — Donasi untuk developer\n" +
    "/privacy — Kebijakan privasi\n" +
    "nomor HP — Template WhatsApp\n\n" +
    "<i>Prefix bisa . / ! $ — contoh .scc, !qr, $help</i>"
  );
}

function aboutText() {
  return (
    "<b>🤖 About Wortifubot</b>\n\n" +
    "Bot asisten teknisi IndiHome Kediri: template WhatsApp instan, " +
    "generator link Instant SCC, dan QR code.\n\n" +
    `⚙️ Versi: <code>${VERSION}</code>\n` +
    "☁️ Platform: Cloudflare Workers\n" +
    "👨‍💻 Developer: @wortifu\n\n" +
    "<i>wortifu 2026</i>"
  );
}


function statusText() {
  const up = Math.floor((Date.now() - START_TIME) / 1000);
  const d = Math.floor(up / 86400);
  const h = Math.floor((up % 86400) / 3600);
  const m = Math.floor((up % 3600) / 60);
  const sec = up % 60;
  const uptime = [d && d + " hari", h && h + " jam", m && m + " menit", sec + " detik"]
    .filter(Boolean)
    .join(" ");
  const now = new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    dateStyle: "full",
    timeStyle: "medium",
  });
  return (
    "<b>📊 Status Wortifubot</b>\n\n" +
    "🟢 Status: <b>Online</b>\n" +
    `⚙️ Versi: <code>${VERSION}</code>\n` +
    "☁️ Platform: Cloudflare Workers\n" +
    `⏱️ Uptime: ${uptime}\n` +
    `🕐 Waktu server: ${now} WIB\n\n` +
    "<i>wortifu 2026</i>"
  );
}

function backKeyboard(owner) {
  const u = owner ? ":u" + owner : "";
  return { inline_keyboard: [[{ text: "⬅️ Kembali", callback_data: "back_to_start" + u }]] };
}

function privacyText() {
  return (
    `🔒 <b>Kebijakan Privasi Wortifubot</b>\n\n` +
    `Bot ini hanya memproses pesan yang Anda kirim untuk menjalankan perintah.\n\n` +
    `<b>Data yang diproses:</b>\n` +
    `• ID dan nama akun Telegram (untuk profil)\n` +
    `• Teks perintah\n` +
    `• Nomor telepon yang Anda kirim (untuk template WhatsApp)\n\n` +
    `<b>Layanan pihak ketiga:</b>\n` +
    `api.qrserver.com untuk QR code.\n\n` +
    `Data tidak dijual ke pihak lain. ` +
    `Dengan menggunakan bot ini, Anda menyetujui kebijakan ini.`
  );
}

// ---------- WhatsApp templates (persis dari 003 HEARS.gs) ----------
function normalizePhone(input) {
  if (!input) return null;
  let num = String(input).replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (/^08\d{8,11}$/.test(num)) num = "62" + num.slice(1);
  else if (/^8\d{8,11}$/.test(num)) num = "62" + num;
  else if (/^62\d{8,12}$/.test(num)) { /* sudah benar */ }
  else return null;
  return num;
}

const waLink = (phone, text) =>
  `https://wa.me/${phone}` + (text ? `?text=${encodeURIComponent(text)}` : "");

const TPL = {
  sqm:
    '*Indihome Kediri*\n\n' +
    'Yth. Pelanggan IndiHome, mohon konfirmasinya apakah layanan indihome di rumah sedang terkendala?\n\n' +
    'Segera respon chat ini agar kami bisa *menindaklanjuti*\n' +
    'Terimakasih.',
  unspek:
    '*IndiHome Kediri*\n\n' +
    'Yth. Pelanggan IndiHome, kami informasikan bahwa layanan Bapak/Ibu sedang *Gangguan* / *Unspeck* sehingga layanan tidak stabil, *bisa kami lakukan pengecekan di lokasi?*\n\n' +
    'Segera respon chat ini agar kami bisa *menindaklanjuti*\n' +
    'Terimakasih.',
  eduGaransi:
    '*IndiHome Kediri*\n\n' +
    'Yth Pelanggan IndiHome, kami informasikan bahwa nomor Bapak/Ibu termasuk *PELANGGAN PRIORITAS*, Jika terjadi kendala kembali selama *60 Hari* ke depan bisa hubungi nomor ini saja.\n\n' +
    'Terimakasih.',
  eduGamas:
    '*IndiHome Kediri*\n\n' +
    'Yth. Bapak/Ibu Pelanggan IndiHome\n' +
    'Kami beritahukan bahwa layanan indiHome di lokasi sedang terimbas *gangguan massal*.\n\n' +
    'Tim kami sedang melakukan perbaikan secepatnya, mohon menunggu update selanjutnya.\n' +
    'Terimakasih',
  replaceOnt:
    'Selamat pagi, kami dari teknisi indihome menginformasikan akan ada pergantian perangkat modem di rumah dengan perangkat terbaru (tidak ada biaya tambahan)\n\n' +
    'Dengan data pelanggan\n' +
    'ID :\n' +
    'NAMA :\n\n' +
    'Mhn kesediaannya untuk share lokasi / ancer2 rumah, lebih baik dengan foto rumah agar teknisi dapat mudah mencari alamat bapak/ibu. Terimakasih',
  psb:
    'Selamat pagi/siang/sore Bapak/Ibu.\n\n' +
    'Perkenalkan, saya teknisi dari *IndiHome* yang bertugas melakukan pemasangan layanan di lokasi Bapak/Ibu hari ini.\n' +
    'Mohon konfirmasi apakah Bapak/Ibu sedang berada di rumah ?\n\n' +
    'Jika berkenan, mohon dapat *share lokasi rumah* serta *mengirimkan foto tampak depan rumah* agar kami lebih mudah menemukan alamat pemasangan.\n' +
    'Terima kasih atas bantuan dan kerjasamanya.',
};

function btn(label, url, style = "primary") {
  return `<tg-button type="url" url="${url}" style="${style}">${label}</tg-button>`;
}
function btnRow(...buttons) {
  return `<tg-button-row>${buttons.join("")}</tg-button-row>`;
}

function waRichHtml(phone, display) {
  return `
<p>
Kirim WhatsApp instan, tanpa ribet dengan klik tombol berikut
${btnRow(btn('<tg-emoji emoji-id="5176994746412827295">✉️</tg-emoji> ' + display, waLink(phone), "success"))}</p>

<details close><summary>atau pilih template berikut</summary>
${btnRow(
    btn('<tg-emoji emoji-id="5974506040828366250"></tg-emoji> SQM/REGULER', waLink(phone, TPL.sqm), "secondary"),
    btn('<tg-emoji emoji-id="5974506040828366250"></tg-emoji> UNSPEK', waLink(phone, TPL.unspek), "secondary"),
)}
${btnRow(
    btn('<tg-emoji emoji-id="5974506040828366250"></tg-emoji> EDU GARANSI', waLink(phone, TPL.eduGaransi), "secondary"),
    btn('<tg-emoji emoji-id="5974506040828366250"></tg-emoji> EDU GAMAS', waLink(phone, TPL.eduGamas), "secondary"),
)}
${btnRow(
    btn('<tg-emoji emoji-id="5974506040828366250"></tg-emoji> REPLACE ONT', waLink(phone, TPL.replaceOnt), "secondary"),
    btn('<tg-emoji emoji-id="5974506040828366250"></tg-emoji> PSB', waLink(phone, TPL.psb), "secondary"),
)}
</details>
`;
}

function waFallbackPayload(chatId, phone, display) {
  return {
    method: "sendMessage",
    chat_id: chatId,
    text: `<tg-emoji emoji-id="5176994746412827295">⭐</tg-emoji> Nomor terdeteksi:\n└ <b>${display}</b>\n\nPilih template pesan WhatsApp di bawah:`,
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [{ text: `✳️ ${display}`, style: "success", url: waLink(phone) }],
        [
          { text: "SQM/REGULER", style: "primary", url: waLink(phone, TPL.sqm) },
          { text: "UNSPEK", style: "primary", url: waLink(phone, TPL.unspek) },
        ],
        [
          { text: "EDU GARANSI", style: "primary", url: waLink(phone, TPL.eduGaransi) },
          { text: "EDU GAMAS", style: "primary", url: waLink(phone, TPL.eduGamas) },
        ],
        [
          { text: "REPLACE ONT", style: "primary", url: waLink(phone, TPL.replaceOnt) },
          { text: "PSB", style: "primary", url: waLink(phone, TPL.psb) },
        ],
      ],
    },
  };
}

// ---------- Monitor Mikrotik (model push) ----------
// Mikrotik push JSON tiap 1 menit ke POST /mikrotik/push (header
// x-mikrotik-secret). Data masuk D1 (MIKROTIK_DB) — bukan KV, karena
// kuota tulis KV free cuma 1.000/hari sedangkan D1 100.000 baris/hari.
// Cron tiap 5 menit mengecek perangkat yang berhenti push -> alert Telegram.
const MIKROTIK_OFFLINE_MS = 5 * 60 * 1000;
let mikrotikSchemaReady = false;

async function mikrotikSchema(env) {
  if (mikrotikSchemaReady || !env.MIKROTIK_DB) return;
  await env.MIKROTIK_DB.batch([
    env.MIKROTIK_DB.prepare(
      "CREATE TABLE IF NOT EXISTS mikrotik_samples (" +
        "id INTEGER PRIMARY KEY AUTOINCREMENT, device TEXT NOT NULL, received_at INTEGER NOT NULL," +
        "identity TEXT, board TEXT, version TEXT, uptime TEXT," +
        "cpu_load INTEGER, free_memory INTEGER, total_memory INTEGER," +
        "free_hdd INTEGER, total_hdd INTEGER," +
        "pppoe_active INTEGER, hotspot_active INTEGER, dhcp_bound INTEGER," +
        "interfaces_running INTEGER, interfaces_total INTEGER," +
        "temperature REAL, voltage REAL, payload TEXT)",
    ),
    env.MIKROTIK_DB.prepare(
      "CREATE INDEX IF NOT EXISTS idx_mikrotik_device_time ON mikrotik_samples(device, received_at DESC)",
    ),
    env.MIKROTIK_DB.prepare(
      "CREATE TABLE IF NOT EXISTS mikrotik_state (" +
        "device TEXT PRIMARY KEY, last_seen INTEGER NOT NULL, alerted INTEGER NOT NULL DEFAULT 0)",
    ),
  ]);
  mikrotikSchemaReady = true;
}

function mikrotikNum(v, max = 1e15) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.min(Math.round(n), max);
}
function mikrotikFloat(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n < 1000 ? n : null;
}
function mikrotikStr(v, max = 80) {
  const s = String(v ?? "").trim().slice(0, max);
  return s || null;
}

export function normalizeMikrotikPayload(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const device = String(input.device || "mikrotik-1").trim().slice(0, 64);
  if (!/^[A-Za-z0-9_-]+$/.test(device)) return null;
  return {
    device,
    identity: mikrotikStr(input.identity),
    board: mikrotikStr(input.board),
    version: mikrotikStr(input.version, 40),
    uptime: mikrotikStr(input.uptime, 40),
    cpu_load: mikrotikNum(input.cpu_load, 100),
    free_memory: mikrotikNum(input.free_memory),
    total_memory: mikrotikNum(input.total_memory),
    free_hdd: mikrotikNum(input.free_hdd),
    total_hdd: mikrotikNum(input.total_hdd),
    pppoe_active: mikrotikNum(input.pppoe_active, 100000),
    hotspot_active: mikrotikNum(input.hotspot_active, 100000),
    dhcp_bound: mikrotikNum(input.dhcp_bound, 100000),
    interfaces_running: mikrotikNum(input.interfaces_running, 10000),
    interfaces_total: mikrotikNum(input.interfaces_total, 10000),
    temperature: mikrotikFloat(input.temperature),
    voltage: mikrotikFloat(input.voltage),
  };
}

async function mikrotikNotify(env, fetchFn, text) {
  if (!env.BOT_TOKEN) return;
  await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: ADMIN_IDS[0], text, parse_mode: "HTML" }),
  }).catch(() => null);
}

export async function handleMikrotikPush(request, env, fetchFn = fetch) {
  if (!env.MIKROTIK_SECRET || request.headers.get("x-mikrotik-secret") !== env.MIKROTIK_SECRET)
    return jsonResponse({ ok: false, error: "unauthorized" }, 401);
  if (!env.MIKROTIK_DB) return jsonResponse({ ok: false, error: "MIKROTIK_DB belum terpasang" }, 503);
  if (Number(request.headers.get("content-length") || 0) > 16384)
    return jsonResponse({ ok: false, error: "payload terlalu besar" }, 413);
  const input = await request.json().catch(() => null);
  const data = normalizeMikrotikPayload(input);
  if (!data) return jsonResponse({ ok: false, error: "payload tidak valid" }, 400);

  await mikrotikSchema(env);
  const now = Date.now();
  const prev = await env.MIKROTIK_DB.prepare(
    "SELECT last_seen, alerted FROM mikrotik_state WHERE device = ?",
  ).bind(data.device).first().catch(() => null);

  await env.MIKROTIK_DB.batch([
    env.MIKROTIK_DB.prepare(
      "INSERT INTO mikrotik_samples (device, received_at, identity, board, version, uptime," +
        " cpu_load, free_memory, total_memory, free_hdd, total_hdd, pppoe_active, hotspot_active," +
        " dhcp_bound, interfaces_running, interfaces_total, temperature, voltage, payload)" +
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      data.device, now, data.identity, data.board, data.version, data.uptime,
      data.cpu_load, data.free_memory, data.total_memory, data.free_hdd, data.total_hdd,
      data.pppoe_active, data.hotspot_active, data.dhcp_bound,
      data.interfaces_running, data.interfaces_total, data.temperature, data.voltage,
      JSON.stringify(data),
    ),
    env.MIKROTIK_DB.prepare(
      "INSERT INTO mikrotik_state (device, last_seen, alerted) VALUES (?, ?, 0)" +
        " ON CONFLICT(device) DO UPDATE SET last_seen = excluded.last_seen, alerted = 0",
    ).bind(data.device, now),
    // Simpan riwayat 30 hari saja biar D1 tetap ramping.
    env.MIKROTIK_DB.prepare("DELETE FROM mikrotik_samples WHERE received_at < ?")
      .bind(now - 30 * 24 * 3600 * 1000),
  ]);

  if (prev?.alerted) {
    const downMin = Math.max(1, Math.round((now - prev.last_seen) / 60000));
    await mikrotikNotify(
      env, fetchFn,
      `✅ <b>Mikrotik online lagi</b>\nPerangkat: <code>${esc(data.device)}</code>` +
        (data.identity ? ` (${esc(data.identity)})` : "") +
        `\nSempat tidak push ±${downMin} menit.`,
    );
  }
  return jsonResponse({ ok: true, device: data.device, received_at: now });
}

export async function checkMikrotikOffline(env, fetchFn = fetch, now = Date.now()) {
  if (!env.MIKROTIK_DB) return 0;
  await mikrotikSchema(env);
  const { results } = await env.MIKROTIK_DB.prepare(
    "SELECT device, last_seen FROM mikrotik_state WHERE alerted = 0 AND last_seen < ?",
  ).bind(now - MIKROTIK_OFFLINE_MS).all();
  for (const row of results || []) {
    const mins = Math.max(1, Math.round((now - row.last_seen) / 60000));
    const lastWib = new Date(row.last_seen).toLocaleString("id-ID", {
      timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    });
    await mikrotikNotify(
      env, fetchFn,
      `🔴 <b>Mikrotik tidak push data</b>\nPerangkat: <code>${esc(row.device)}</code>\n` +
        `Terakhir online: ${lastWib} WIB (±${mins} menit lalu).`,
    );
    await env.MIKROTIK_DB.prepare("UPDATE mikrotik_state SET alerted = 1 WHERE device = ?")
      .bind(row.device).run();
  }
  return (results || []).length;
}

function mikrotikAge(ms) {
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "baru saja";
  if (mins < 60) return mins + " menit lalu";
  const hours = Math.floor(mins / 60);
  if (hours < 24) return hours + " jam " + (mins % 60) + " menit lalu";
  return Math.floor(hours / 24) + " hari lalu";
}
function mikrotikMb(bytes) {
  return bytes == null ? "-" : (bytes / 1048576).toFixed(1) + " MB";
}

export function mikrotikStatusText(row, stats, now = Date.now()) {
  if (!row)
    return (
      "📡 <b>Mikrotik</b>\n\nBelum ada data push yang masuk.\n" +
      "Import script <code>wortifu-mikrotik-push.rsc</code> di Mikrotik, lalu cek lagi dengan <code>.mikrotik</code>."
    );
  const age = now - row.received_at;
  const online = age <= MIKROTIK_OFFLINE_MS;
  const ramPct =
    row.free_memory != null && row.total_memory
      ? Math.round((1 - row.free_memory / row.total_memory) * 100)
      : null;
  const lines = [
    `📡 <b>Mikrotik — ${esc(row.identity || row.device)}</b>`,
    `${online ? "🟢 Online" : "🔴 Offline"} · push terakhir ${mikrotikAge(age)}`,
    "",
    `• Perangkat: <code>${esc(row.device)}</code>${row.board ? " · " + esc(row.board) : ""}`,
    `• RouterOS: ${esc(row.version || "-")} · uptime ${esc(row.uptime || "-")}`,
    `• CPU: <b>${row.cpu_load ?? "-"}%</b>` +
      (stats?.cpu_max != null ? ` (maks 24 jam: ${stats.cpu_max}%)` : ""),
    `• RAM bebas: ${mikrotikMb(row.free_memory)} / ${mikrotikMb(row.total_memory)}` +
      (ramPct != null ? ` (terpakai ${ramPct}%)` : ""),
    `• Storage bebas: ${mikrotikMb(row.free_hdd)} / ${mikrotikMb(row.total_hdd)}`,
    `• PPPoE aktif: <b>${row.pppoe_active ?? "-"}</b> · Hotspot: <b>${row.hotspot_active ?? "-"}</b> · DHCP bound: <b>${row.dhcp_bound ?? "-"}</b>`,
    `• Interface running: ${row.interfaces_running ?? "-"}/${row.interfaces_total ?? "-"}`,
  ];
  if (row.temperature != null || row.voltage != null)
    lines.push(
      `• Suhu: ${row.temperature ?? "-"}°C · Tegangan: ${row.voltage ?? "-"}V`,
    );
  if (stats?.samples != null) lines.push(`• Sampel 24 jam: ${stats.samples}`);
  return lines.join("\n");
}

// ---------- Layanan eksternal ----------

// ---------- Handler utama ----------
export async function handleUpdate(update, env, fetchFn = fetch) {
  const tg = async (method, payload) => {
    if (
      update.message &&
      payload &&
      payload.chat_id === update.message.chat.id &&
      /^send/.test(method) &&
      !payload.reply_parameters &&
      !payload.reply_to_message_id
    ) {
      payload = { ...payload, reply_parameters: { message_id: update.message.message_id, allow_sending_without_reply: true } };
    }
    const res = await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    return res.json().catch(() => ({}));
  };

  const replyTarget = update.message
    ? { chat_id: update.message.chat.id, message_id: update.message.message_id }
    : null;
  async function send(payload) {
    const { method, ...rest } = payload;
    if (
      replyTarget &&
      rest.chat_id === replyTarget.chat_id &&
      /^send/.test(method) &&
      !rest.reply_parameters &&
      !rest.reply_to_message_id
    ) {
      rest.reply_parameters = { message_id: replyTarget.message_id, allow_sending_without_reply: true };
    }
    if (env.BOT_TOKEN) {
      await tg(method, rest);
      return null;
    }
    return payload;
  }
  const reply = (chatId, text, extra = {}) =>
    send({ method: "sendMessage", chat_id: chatId, text, parse_mode: "HTML", ...extra });

  // sendRich seperti helper di GAS: Rich Message, fallback pesan biasa.

  function donateCaption() {
    return "💝 <b>Donasi untuk developer</b>\n\nScan QRIS di atas untuk berdonasi. Terima kasih atas dukungannya! 🙏";
  }

  async function sendDonate(chatId, messageId, owner) {
    if (messageId && env.BOT_TOKEN) {
      const edited = await tg("editMessageMedia", {
        chat_id: chatId,
        message_id: messageId,
        media: {
          type: "photo",
          media: DONATE_QRIS_FILE_ID,
          caption: donateCaption(),
          parse_mode: "HTML",
        },
        reply_markup: backKeyboard(owner),
      }).catch(() => null);
      if (edited && edited.ok) return null;
      // fallback kirim foto baru bila edit gagal
    }
    return send({
      method: "sendPhoto",
      chat_id: chatId,
      photo: DONATE_QRIS_FILE_ID,
      caption: donateCaption(),
      parse_mode: "HTML",
      reply_markup: backKeyboard(owner),
    });
  }

  async function sendRich(chatId, replyTo, html, fallbackText) {
    if (env.BOT_TOKEN) {
      const rich = await tg("sendRichMessage", {
        chat_id: chatId,
        reply_to_message_id: replyTo,
        rich_message: { html },
      }).catch(() => null);
      if (rich && rich.ok) return null;
    }
    return reply(chatId, fallbackText, {
      ...(replyTo ? { reply_parameters: { message_id: replyTo } } : {}),
    });
  }



  async function doh(name, type) {
    const res = await fetchFn(
      "https://cloudflare-dns.com/dns-query?name=" +
        encodeURIComponent(name) +
        "&type=" +
        encodeURIComponent(type),
      { headers: { accept: "application/dns-json" } },
    );
    return res.json().catch(() => ({}));
  }

  function subnetCalc(input) {
    const m = String(input).match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
    if (!m) return null;
    const octets = m.slice(1, 5).map(Number);
    const prefix = Number(m[5]);
    if (octets.some((o) => o > 255) || prefix > 32) return null;
    const ip = ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const network = (ip & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const fmt = (n) => [24, 16, 8, 0].map((sh) => (n >>> sh) & 255).join(".");
    const total = Math.pow(2, 32 - prefix);
    const usable = prefix >= 31 ? total : total - 2;
    return {
      network: fmt(network),
      broadcast: fmt(broadcast),
      netmask: fmt(mask),
      first: fmt(prefix >= 31 ? network : network + 1),
      last: fmt(prefix >= 31 ? broadcast : broadcast - 1),
      total,
      usable,
      prefix,
    };
  }


  async function makeSticker(msg) {
    const photo = msg.reply_to_message?.photo || msg.photo;
    if (!photo) {
      return reply(
        msg.chat.id,
        "🎨 Reply foto dengan <code>.stiker</code>, atau kirim foto dengan caption <code>.stiker</code>.",
      );
    }
    const fileId = photo[photo.length - 1].file_id;
    if (!env.BOT_TOKEN) {
      return send({ method: "sendSticker", chat_id: msg.chat.id, sticker: fileId });
    }
    const res = await tg("sendSticker", { chat_id: msg.chat.id, sticker: fileId }).catch(() => null);
    if (res && res.ok) return null;
    // Telegram menolak file_id foto untuk stiker: unduh lalu unggah ulang sebagai file.
    const fileRes = await tg("getFile", { file_id: fileId });
    const filePath = fileRes?.result?.file_path;
    if (!filePath) return reply(msg.chat.id, "❌ Foto tidak bisa diambil dari Telegram.");
    const imgRes = await fetchFn(
      "https://api.telegram.org/file/bot" + env.BOT_TOKEN + "/" + filePath,
    );
    const blob = await imgRes.blob();
    const form = new FormData();
    form.append("chat_id", String(msg.chat.id));
    form.append("sticker", blob, "sticker.jpg");
    const upRes = await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendSticker`, {
      method: "POST",
      body: form,
    });
    const upData = await upRes.json().catch(() => ({}));
    if (upData.ok) return null;
    return reply(
      msg.chat.id,
      "❌ Gagal membuat stiker: " + esc(upData.description || res?.description || "tidak diketahui"),
    );
  }



  function afkDuration(ts) {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return "baru saja";
    if (mins < 60) return mins + " menit";
    const hours = Math.floor(mins / 60);
    if (hours < 24) return hours + " jam " + (mins % 60) + " menit";
    return Math.floor(hours / 24) + " hari " + (hours % 24) + " jam";
  }


  async function mentionNotify(msg) {
    if (!env.BOT_TOKEN || !msg) return;
    if (msg.chat.type !== "group" && msg.chat.type !== "supergroup") return;
    if (msg.from?.id === 95344878) return;
    const text = msg.text || msg.caption || "";
    const entities = msg.entities || msg.caption_entities || [];
    const tagged = entities.some(
      (e) =>
        (e.type === "mention" &&
          text.slice(e.offset, e.offset + e.length).toLowerCase() === "@wortifu") ||
        (e.type === "text_mention" && e.user?.id === 95344878),
    );
    if (!tagged) return;
    await tg("copyMessage", {
      chat_id: 95344878,
      from_chat_id: msg.chat.id,
      message_id: msg.message_id,
    }).catch(() => null);
  }

  async function afkCheck(msg) {
    if (!env.LOGS || !msg.text) return;
    const isGroup = msg.chat.type === "group" || msg.chat.type === "supergroup";
    if (!isGroup) return;
    const own = await env.LOGS.get("afk:" + msg.from.id, "json").catch(() => null);
    if (own && !/^[./!$](un)?afk\b/i.test(msg.text.trim())) {
      await env.LOGS.delete("afk:" + msg.from.id);
      await send({
        method: "sendMessage",
        chat_id: msg.chat.id,
        text: `👋 <a href="tg://user?id=${msg.from.id}">${esc(msg.from.first_name)}</a> sudah kembali! AFK selama ${afkDuration(own.ts)}${own.reason ? " (" + esc(own.reason) + ")" : ""}.`,
        parse_mode: "HTML",
      });
    }
    const mentioned = new Set();
    for (const e of msg.entities || []) {
      if (e.type === "text_mention" && e.user) mentioned.add(e.user.id);
      if (e.type === "mention") {
        const uname = msg.text.slice(e.offset + 1, e.offset + e.length).toLowerCase();
        const listed = await env.LOGS.list({ prefix: "afk:" }).catch(() => ({ keys: [] }));
        for (const k of listed.keys) {
          const data = await env.LOGS.get(k.name, "json").catch(() => null);
          if (data?.username?.toLowerCase() === uname) mentioned.add(Number(k.name.slice(4)));
        }
      }
    }
    if (msg.reply_to_message?.from?.id) mentioned.add(msg.reply_to_message.from.id);
    for (const userId of mentioned) {
      if (userId === msg.from.id) continue;
      const data = await env.LOGS.get("afk:" + userId, "json").catch(() => null);
      if (data) {
        await send({
          method: "sendMessage",
          chat_id: msg.chat.id,
          text: `<i><b>${esc(data.name)}</b> sedang <b>AFK</b></i>\nReason : <i>${esc(data.reason || "-")}</i>\n\n<i>Sejak ${afkDuration(data.ts)} lalu</i>`,
          parse_mode: "HTML",
          reply_to_message_id: msg.message_id,
        });
      }
    }
  }


  const HANGMAN_WORDS = [
    ["KEDIRI", "Kota", "Kota tahu di Jawa Timur"],
    ["INDIHOME", "Layanan", "Internet rumah Telkom"],
    ["ROUTER", "Perangkat", "Pembagi koneksi WiFi"],
    ["FIBER", "Teknologi", "Kabel optik internet"],
    ["SEPEDA", "Kendaraan", "Fixie termasuk ini"],
    ["KOPI", "Minuman", "Teman begadang teknisi"],
    ["GUNUNG", "Alam", "Kelud salah satunya"],
    ["SUNGAI", "Alam", "Brantas mengalir di Kediri"],
    ["TEKNISI", "Profesi", "Yang benerin gangguan"],
    ["MODEM", "Perangkat", "ONT juga disebut ini"],
    ["ANTENA", "Perangkat", "Penangkap sinyal"],
    ["SERVER", "Teknologi", "Tempat bot tinggal"],
    ["JARINGAN", "Teknologi", "Network dalam Bahasa Indonesia"],
    ["PELANGGAN", "Orang", "Yang lapor gangguan"],
    ["GANGGUAN", "Kejadian", "Musuh teknisi"],
    ["TAHU", "Makanan", "Oleh-oleh khas Kediri"],
    ["KUCING", "Hewan", "Di banner bot ada dua"],
    ["BULAN", "Alam", "Terang di malam hari"],
    ["HUJAN", "Cuaca", "Bikin sinyal lemah"],
    ["WIFI", "Teknologi", "Tanpa kabel"],
    ["SURABAYA", "Kota", "Ibu kota Jawa Timur"],
    ["MALANG", "Kota", "Kota apel, dingin"],
    ["BLITAR", "Kota", "Kota proklamator"],
    ["JOMBANG", "Kota", "Kota santri dekat Kediri"],
    ["NGANJUK", "Kota", "Kota angin"],
    ["MADIUN", "Kota", "Kota pecel"],
    ["SEMARANG", "Kota", "Ibu kota Jawa Tengah"],
    ["JAKARTA", "Kota", "Ibu kota Indonesia"],
    ["BANDUNG", "Kota", "Kota kembang"],
    ["YOGYAKARTA", "Kota", "Kota pelajar"],
    ["DENPASAR", "Kota", "Ibu kota Bali"],
    ["MAKASSAR", "Kota", "Kota daeng"],
    ["SATE", "Makanan", "Ditusuk, dibakar, bumbu kacang"],
    ["BAKSO", "Makanan", "Bulat, kuah, mie"],
    ["RENDANG", "Makanan", "Masakan Padang terkenal dunia"],
    ["GADO", "Makanan", "Sayur siram bumbu kacang"],
    ["PECEL", "Makanan", "Sayur bumbu kacang khas Jatim"],
    ["SOTO", "Makanan", "Kuah kuning, ayam suwir"],
    ["NASI", "Makanan", "Makanan pokok Indonesia"],
    ["TEMPE", "Makanan", "Kedelai fermentasi"],
    ["DURIAN", "Buah", "Raja buah, bau menyengat"],
    ["MANGGA", "Buah", "Manis, musim kemarau"],
    ["PISANG", "Buah", "Kuning, melengkung"],
    ["SEMANGKA", "Buah", "Merah, banyak air"],
    ["APEL", "Buah", "Khas Malang"],
    ["JERUK", "Buah", "Asam manis, vitamin C"],
    ["ANJING", "Hewan", "Sahabat manusia"],
    ["KUDA", "Hewan", "Ditunggangi, berlari kencang"],
    ["SAPI", "Hewan", "Penghasil susu"],
    ["AYAM", "Hewan", "Berkokok pagi hari"],
    ["BEBEK", "Hewan", "Suka berenang, bunyi kwek"],
    ["IKAN", "Hewan", "Hidup di air"],
    ["BURUNG", "Hewan", "Bisa terbang"],
    ["GAJAH", "Hewan", "Belalai panjang"],
    ["HARIMAU", "Hewan", "Raja hutan bergaris"],
    ["KELINCI", "Hewan", "Telinga panjang, suka wortel"],
    ["MATAHARI", "Alam", "Terbit di timur"],
    ["BINTANG", "Alam", "Berkelip di malam hari"],
    ["AWAN", "Alam", "Putih melayang di langit"],
    ["PELANGI", "Alam", "Tujuh warna setelah hujan"],
    ["LAUT", "Alam", "Air asin luas"],
    ["PANTAI", "Alam", "Pasir di tepi laut"],
    ["HUTAN", "Alam", "Pohon rimbun"],
    ["DANAU", "Alam", "Air tawar dikelilingi daratan"],
    ["PETIR", "Cuaca", "Kilatan saat hujan deras"],
    ["ANGIN", "Cuaca", "Tidak terlihat tapi terasa"],
    ["KABUT", "Cuaca", "Pagi berkabut di gunung"],
    ["SEPATU", "Benda", "Dipakai di kaki"],
    ["TOPI", "Benda", "Dipakai di kepala"],
    ["KACAMATA", "Benda", "Membantu melihat"],
    ["JAM", "Benda", "Penunjuk waktu"],
    ["KUNCI", "Benda", "Pembuka pintu"],
    ["MEJA", "Benda", "Tempat menaruh barang"],
    ["KURSI", "Benda", "Tempat duduk"],
    ["LAMPU", "Benda", "Penerang ruangan"],
    ["PINTU", "Benda", "Jalan masuk rumah"],
    ["JENDELA", "Benda", "Lubang cahaya di dinding"],
    ["MOTOR", "Kendaraan", "Roda dua bermesin"],
    ["MOBIL", "Kendaraan", "Roda empat"],
    ["KERETA", "Kendaraan", "Berjalan di rel"],
    ["PESAWAT", "Kendaraan", "Terbang di langit"],
    ["KAPAL", "Kendaraan", "Berlayar di laut"],
    ["BUS", "Kendaraan", "Angkutan umum besar"],
    ["DOKTER", "Profesi", "Mengobati orang sakit"],
    ["GURU", "Profesi", "Mengajar di sekolah"],
    ["POLISI", "Profesi", "Menjaga keamanan"],
    ["PETANI", "Profesi", "Bercocok tanam di sawah"],
    ["NELAYAN", "Profesi", "Menangkap ikan"],
    ["PILOT", "Profesi", "Menerbangkan pesawat"],
    ["KOMPUTER", "Teknologi", "PC di meja kerja"],
    ["LAPTOP", "Teknologi", "Komputer jinjing"],
    ["PONSEL", "Teknologi", "HP dalam Bahasa Indonesia"],
    ["KAMERA", "Teknologi", "Alat memotret"],
    ["TELEVISI", "Teknologi", "Layar tontonan keluarga"],
    ["INTERNET", "Teknologi", "Jaringan dunia"],
    ["APLIKASI", "Teknologi", "Program di HP"],
    ["DATABASE", "Teknologi", "Penyimpanan data"],
    ["PASSWORD", "Teknologi", "Kata sandi rahasia"],
    ["BATERAI", "Teknologi", "Sumber daya HP"],
    ["SINYAL", "Teknologi", "Kekuatan jaringan"],
    ["TOWER", "Teknologi", "Menara BTS"],
    ["KABEL", "Teknologi", "Penghubung perangkat"],
    ["LISTRIK", "Teknologi", "PLN penyedianya"],
    ["SAWAH", "Alam", "Tempat menanam padi"],
    ["KEBUN", "Alam", "Tempat tanaman buah"],
    ["TAMAN", "Tempat", "Ruang hijau kota"],
    ["PASAR", "Tempat", "Tempat jual beli tradisional"],
    ["SEKOLAH", "Tempat", "Tempat belajar"],
    ["RUMAH", "Tempat", "Tempat tinggal"],
    ["KANTOR", "Tempat", "Tempat bekerja"],
    ["MASJID", "Tempat", "Tempat ibadah umat Islam"],
    ["STASIUN", "Tempat", "Perhentian kereta"],
    ["BANDARA", "Tempat", "Perhentian pesawat"],
    ["MERAH", "Warna", "Warna berani, bendera atas"],
    ["BIRU", "Warna", "Warna langit cerah"],
    ["HIJAU", "Warna", "Warna daun"],
    ["KUNING", "Warna", "Warna kunyit"],
    ["UNGU", "Warna", "Campuran merah dan biru"],
    ["ORANYE", "Warna", "Warna wortel"],
    ["HITAM", "Warna", "Paling gelap"],
    ["PUTIH", "Warna", "Paling terang"],
  ];

  function hangmanText(g) {
    const shown = g.word.split("").map((c) => (g.guessed.includes(c) ? c : "＿")).join(" ");
    const hearts = "❤️".repeat(g.lives) + "🖤".repeat(6 - g.lives);
    return (
      "🪢 <b>Tebak Kata (Hangman)</b>\n" +
      "Kategori: <b>" + g.category + "</b>\n" +
      "Petunjuk: <i>" + g.hint + "</i>\n\n" +
      "<code>" + shown + "</code> (" + g.word.length + " huruf)\n" +
      hearts + " nyawa: " + g.lives + "\n" +
      (g.wrong.length ? "Salah: " + g.wrong.join(", ") + "\n" : "") +
      "<i>Kirim satu huruf, atau tebak kata lengkapnya.</i>"
    );
  }

  async function addScore(chatId, user, points) {
    if (!env.LOGS) return;
    const key = `score:${chatId}:${user.id}`;
    const current = (await env.LOGS.get(key, "json").catch(() => null)) || { points: 0 };
    await env.LOGS.put(
      key,
      JSON.stringify({
        name: [user.first_name, user.last_name].filter(Boolean).join(" "),
        points: current.points + points,
      }),
    );
  }

  async function gameAnswerCheck(msg) {
    if (!env.LOGS) return false;
    const rawText = (msg.text || "").trim().toUpperCase();
    if (/^[A-Z]+$/.test(rawText)) {
      const g = await env.LOGS.get("game:hangman:" + msg.chat.id, "json").catch(() => null);
      if (g && (rawText.length === 1 || rawText.length === g.word.length)) {
        if (rawText.length === g.word.length && rawText !== g.word) {
          g.lives--;
          g.wrong.push(rawText);
        } else if (rawText === g.word) {
          g.guessed = [...new Set(g.word.split(""))];
        } else if (g.guessed.includes(rawText) || g.wrong.includes(rawText)) {
          await send({ method: "sendMessage", chat_id: msg.chat.id, text: "Huruf <b>" + rawText + "</b> sudah ditebak.", parse_mode: "HTML", reply_to_message_id: msg.message_id });
          return true;
        } else if (g.word.includes(rawText)) {
          g.guessed.push(rawText);
        } else {
          g.lives--;
          g.wrong.push(rawText);
        }
        const won = g.word.split("").every((c) => g.guessed.includes(c));
        if (won) {
          await env.LOGS.delete("game:hangman:" + msg.chat.id);
          const points = 10 + g.lives * 5;
          await addScore(msg.chat.id, msg.from, points);
          await send({ method: "sendMessage", chat_id: msg.chat.id, text: "🎉 <a href=\"tg://user?id=" + msg.from.id + "\">" + esc(msg.from.first_name) + "</a> menang! Katanya <b>" + g.word + "</b> (+" + points + " poin)\nMain lagi: <code>.hangman</code>", parse_mode: "HTML", reply_to_message_id: msg.message_id });
        } else if (g.lives <= 0) {
          await env.LOGS.delete("game:hangman:" + msg.chat.id);
          await send({ method: "sendMessage", chat_id: msg.chat.id, text: "💀 <b>Kalah!</b> Katanya adalah <b>" + g.word + "</b>.\nMain lagi: <code>.hangman</code>", parse_mode: "HTML", reply_to_message_id: msg.message_id });
        } else {
          await env.LOGS.put("game:hangman:" + msg.chat.id, JSON.stringify(g));
          await send({ method: "sendMessage", chat_id: msg.chat.id, text: hangmanText(g), parse_mode: "HTML", reply_to_message_id: msg.message_id });
        }
        return true;
      }
    }
    if (!/^\d+$/.test((msg.text || "").trim())) return false;
    const guess = Number(msg.text.trim());
    const math = await env.LOGS.get("game:math:" + msg.chat.id, "json").catch(() => null);
    if (math && guess === math.answer) {
      await env.LOGS.delete("game:math:" + msg.chat.id);
      await addScore(msg.chat.id, msg.from, 10);
      await send({
        method: "sendMessage",
        chat_id: msg.chat.id,
        text: `🎉 <a href="tg://user?id=${msg.from.id}">${esc(msg.from.first_name)}</a> benar! <code>${esc(math.expr)} = ${math.answer}</code> (+10 poin)`,
        parse_mode: "HTML",
        reply_to_message_id: msg.message_id,
      });
      return true;
    }
    const tebak = await env.LOGS.get("game:tebak:" + msg.chat.id, "json").catch(() => null);
    if (tebak) {
      tebak.attempts++;
      if (guess === tebak.n) {
        await env.LOGS.delete("game:tebak:" + msg.chat.id);
        const points = Math.max(10, 60 - tebak.attempts * 5);
        await addScore(msg.chat.id, msg.from, points);
        await send({
          method: "sendMessage",
          chat_id: msg.chat.id,
          text: `🎉 <a href="tg://user?id=${msg.from.id}">${esc(msg.from.first_name)}</a> tepat! Angkanya <b>${tebak.n}</b> dalam ${tebak.attempts} tebakan (+${points} poin)`,
          parse_mode: "HTML",
          reply_to_message_id: msg.message_id,
        });
      } else {
        await env.LOGS.put("game:tebak:" + msg.chat.id, JSON.stringify(tebak));
        await send({
          method: "sendMessage",
          chat_id: msg.chat.id,
          text: guess < tebak.n ? "⬆️ Lebih besar dari itu…" : "⬇️ Lebih kecil dari itu…",
          reply_to_message_id: msg.message_id,
        });
      }
      return true;
    }
    return false;
  }

  function suitKeyboard(owner) {
    const u = owner ? ":u" + owner : "";
    return {
      inline_keyboard: [
        [
          { text: "✊ Batu", callback_data: "suit:batu" + u },
          { text: "✋ Kertas", callback_data: "suit:kertas" + u },
          { text: "✌️ Gunting", callback_data: "suit:gunting" + u },
        ],
      ],
    };
  }


  function pollText(poll) {
    const total = Object.keys(poll.votes).length;
    const counts = poll.options.map((_, i) => Object.values(poll.votes).filter((v) => v === i).length);
    const lines = poll.options.map((opt, i) => {
      const pct = total ? Math.round((counts[i] / total) * 100) : 0;
      const bar = "█".repeat(Math.round(pct / 10)) + "░".repeat(10 - Math.round(pct / 10));
      return `${i + 1}. ${esc(opt)}\n${bar} ${pct}% (${counts[i]})`;
    });
    return (
      `📊 <b>${esc(poll.question)}</b>\n\n` +
      lines.join("\n") +
      `\n\n👥 ${total} suara${poll.closed ? "\n🔒 <b>Polling ditutup</b>" : ""}`
    );
  }

  function pollKeyboard(pollId, poll) {
    if (poll.closed) return { inline_keyboard: [] };
    const rows = [];
    for (let i = 0; i < poll.options.length; i += 2) {
      rows.push(
        poll.options.slice(i, i + 2).map((opt, j) => ({
          text: `${i + j + 1}. ${opt}`.slice(0, 40),
          callback_data: `poll:${pollId}:${i + j}`,
        })),
      );
    }
    rows.push([{ text: "🔒 Tutup polling", callback_data: `poll:close:${pollId}:u${poll.creator}`, style: "danger" }]);
    return { inline_keyboard: rows };
  }

  async function moderation(msg, action, argText) {
    const chatId = msg.chat.id;
    if (msg.chat.type !== "group" && msg.chat.type !== "supergroup")
      return reply(chatId, "🛡️ Perintah moderasi hanya untuk grup.");
    if (action === "purge") {
      const n = Math.min(10, Math.max(0, parseInt(argText, 10) || 0));
      if (!n) return reply(chatId, "🧹 Format: <code>.purge 5</code> — hapus 5 pesan terakhir (maks 10).");
      if (!env.BOT_TOKEN) return reply(chatId, "⚠️ Moderasi butuh BOT_TOKEN di Worker.");
      if (!ADMIN_IDS.includes(msg.from?.id)) {
        const member = await tg("getChatMember", { chat_id: chatId, user_id: msg.from.id }).catch(() => null);
        const status = member?.result?.status;
        if (status !== "administrator" && status !== "creator")
          return reply(chatId, "⛔ Hanya admin grup yang bisa memakai moderasi.");
      }
      const ids = [];
      for (let i = 1; i <= n; i++) ids.push(msg.message_id - i);
      ids.push(msg.message_id);
      const bulk = await tg("deleteMessages", { chat_id: chatId, message_ids: ids }).catch(() => null);
      if (!bulk?.ok) {
        for (const id of ids) await tg("deleteMessage", { chat_id: chatId, message_id: id }).catch(() => null);
      }
      return reply(chatId, "🧹 " + n + " pesan terakhir dihapus.");
    }
    const target = msg.reply_to_message?.from;
    const targetId = target?.id || (/^\d+$/.test(argText.split(/\s+/)[0] || "") ? Number(argText.split(/\s+/)[0]) : null);
    if (!targetId)
      return reply(chatId, "🛡️ Reply pesan anggota yang ditarget, lalu ketik perintahnya.");
    if (!env.BOT_TOKEN) return reply(chatId, "⚠️ Moderasi butuh BOT_TOKEN di Worker.");
    if (!ADMIN_IDS.includes(msg.from?.id)) {
      const member = await tg("getChatMember", { chat_id: chatId, user_id: msg.from.id }).catch(() => null);
      const status = member?.result?.status;
      if (status !== "administrator" && status !== "creator")
        return reply(chatId, "⛔ Hanya admin grup yang bisa memakai moderasi.");
    }
    const targetName = target
      ? `<a href="tg://user?id=${target.id}">${esc([target.first_name, target.last_name].filter(Boolean).join(" "))}</a>`
      : `<code>${targetId}</code>`;
    const fail = (res) =>
      reply(chatId, "❌ Gagal: " + esc(res?.description || "tidak diketahui") + "\nPastikan bot adalah admin grup dengan izin yang sesuai.");
    if (action === "kick" || action === "ban") {
      const res = await tg("banChatMember", { chat_id: chatId, user_id: targetId }).catch(() => null);
      if (!res?.ok) return fail(res);
      if (action === "kick") await tg("unbanChatMember", { chat_id: chatId, user_id: targetId, only_if_banned: true }).catch(() => null);
      return reply(chatId, action === "kick" ? `👢 ${targetName} dikeluarkan dari grup.` : `🚫 ${targetName} di-ban dari grup.`);
    }
    if (action === "unban") {
      const res = await tg("unbanChatMember", { chat_id: chatId, user_id: targetId, only_if_banned: true }).catch(() => null);
      return res?.ok ? reply(chatId, `✅ Ban ${targetName} dicabut.`) : fail(res);
    }
    if (action === "mute" || action === "unmute") {
      const durMatch = argText.match(/(\d+)\s*(m|h|d)/i);
      const seconds = durMatch
        ? Number(durMatch[1]) * ({ m: 60, h: 3600, d: 86400 }[durMatch[2].toLowerCase()])
        : 3600;
      const canSend = action === "unmute";
      const res = await tg("restrictChatMember", {
        chat_id: chatId,
        user_id: targetId,
        permissions: {
          can_send_messages: canSend,
          can_send_audios: canSend,
          can_send_documents: canSend,
          can_send_photos: canSend,
          can_send_videos: canSend,
          can_send_video_notes: canSend,
          can_send_voice_notes: canSend,
          can_send_polls: canSend,
          can_send_other_messages: canSend,
          can_add_web_page_previews: canSend,
        },
        ...(action === "mute" ? { until_date: Math.floor(Date.now() / 1000) + seconds } : {}),
      }).catch(() => null);
      if (!res?.ok) return fail(res);
      const label = durMatch ? durMatch[0] : "1h";
      return reply(chatId, action === "mute" ? `🔇 ${targetName} di-mute selama ${label}.` : `🔊 ${targetName} sudah bisa chat lagi.`);
    }
    if (action === "warn" || action === "warns" || action === "unwarn") {
      if (!env.LOGS) return reply(chatId, "⚠️ Warn butuh KV LOGS.");
      const key = `warn:${chatId}:${targetId}`;
      if (action === "unwarn") {
        await env.LOGS.delete(key);
        return reply(chatId, `✅ Semua warn ${targetName} dihapus.`);
      }
      const current = Number((await env.LOGS.get(key).catch(() => null)) || 0);
      if (action === "warns")
        return reply(chatId, `⚠️ ${targetName} punya <b>${current}/3</b> warn.`);
      const next = current + 1;
      const reason = argText.replace(/^\d+\s*/, "").trim();
      if (next >= 3) {
        await env.LOGS.delete(key);
        const res = await tg("banChatMember", { chat_id: chatId, user_id: targetId }).catch(() => null);
        if (res?.ok) await tg("unbanChatMember", { chat_id: chatId, user_id: targetId, only_if_banned: true }).catch(() => null);
        return reply(chatId, `⚠️ ${targetName} mencapai <b>3/3</b> warn${reason ? " (" + esc(reason) + ")" : ""} dan dikeluarkan dari grup.`);
      }
      await env.LOGS.put(key, String(next));
      return reply(chatId, `⚠️ ${targetName} kena warn <b>${next}/3</b>${reason ? ": " + esc(reason) : ""}.`);
    }
    return null;
  }


  const EXIF_FIELDS = [
    { key: "make", tag: 0x010f, label: "Merek kamera/HP", example: "samsung" },
    { key: "model", tag: 0x0110, label: "Model", example: "SM-S928B" },
    { key: "software", tag: 0x0131, label: "Software", example: "wortifubot" },
    { key: "artist", tag: 0x013b, label: "Fotografer/Artist", example: "wortifu" },
    { key: "copyright", tag: 0x8298, label: "Copyright", example: "© wortifu 2026" },
    { key: "description", tag: 0x010e, label: "Deskripsi foto", example: "Foto lapangan" },
    { key: "iso", tag: 0x8827, label: "ISO", example: "100", exif: true, numeric: true },
    { key: "fnumber", tag: 0x829d, label: "Aperture (f/)", example: "1.8", exif: true, rational: true },
    { key: "exposure", tag: 0x829a, label: "Shutter speed (detik, mis. 1/125)", example: "1/125", exif: true, fraction: true },
    { key: "focal", tag: 0x920a, label: "Focal length (mm)", example: "24", exif: true, rational: true },
  ];

  function parseExif(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let offset = 2;
    while (offset < bytes.length - 4) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      const size = view.getUint16(offset + 2);
      if (marker === 0xe1 && String.fromCharCode(...bytes.slice(offset + 4, offset + 10)) === "Exif\0\0") {
        const tiff = offset + 10;
        const little = String.fromCharCode(bytes[tiff], bytes[tiff + 1]) === "II";
        const u16 = (o) => view.getUint16(tiff + o, little);
        const u32 = (o) => view.getUint32(tiff + o, little);
        const typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
        const readValue = (entry) => {
          const type = u16(entry + 2);
          const count = u32(entry + 4);
          const total = (typeSize[type] || 1) * count;
          const dataOff = total <= 4 ? tiff + entry + 8 : tiff + u32(entry + 8);
          if (type === 2) {
            return String.fromCharCode(...bytes.slice(dataOff, dataOff + count)).replace(/\0.*$/, "");
          }
          if (type === 3) return view.getUint16(dataOff, little);
          if (type === 4) return view.getUint32(dataOff, little);
          if (type === 5 || type === 10) {
            const num = view.getUint32(dataOff, little);
            const den = view.getUint32(dataOff + 4, little);
            return den ? num / den : 0;
          }
          return null;
        };
        const tags = {};
        const readIfd = (ifdOff, prefix) => {
          const count = u16(ifdOff);
          for (let i = 0; i < count; i++) {
            const entry = ifdOff + 2 + i * 12;
            tags[prefix + u16(entry)] = readValue(entry);
          }
          return u32(ifdOff + 2 + count * 12);
        };
        readIfd(u32(4), "");
        if (tags["34665"]) readIfd(tags["34665"], "exif:");
        if (tags["34853"]) readIfd(tags["34853"], "gps:");
        return tags;
      }
      offset += 2 + size;
    }
    return {};
  }

  function exifRows(tags) {
    if (!tags || !Object.keys(tags).length) return null;
    const rows = [];
    const add = (label, value) => { if (value !== undefined && value !== null && value !== "") rows.push([label, String(value)]); };
    add("📱 Merek", tags["271"]);
    add("📱 Model", tags["272"]);
    add("💾 Software", tags["305"]);
    add("👤 Artist", tags["315"]);
    add("©️ Copyright", tags["33432"]);
    add("📝 Deskripsi", tags["270"]);
    add("🕐 Waktu", tags["exif:36867"] || tags["306"]);
    add("🎚️ ISO", tags["exif:34855"]);
    if (tags["exif:33437"]) add("🔆 Aperture", "f/" + Number(tags["exif:33437"]).toFixed(1));
    if (tags["exif:33434"]) {
      const v = Number(tags["exif:33434"]);
      add("⏱️ Shutter", v >= 1 ? v + "s" : "1/" + Math.round(1 / v) + "s");
    }
    if (tags["exif:37386"]) add("🔭 Focal", Number(tags["exif:37386"]).toFixed(0) + "mm");
    if (tags["gps:2"] !== undefined) add("📍 GPS", (tags["gps:1"] || "") + " " + (tags["gps:3"] || "") + " (koordinat tersimpan)");
    return rows.length ? rows : null;
  }

  const EXIF_TEMPLATE = {
    make: "wortifu",
    model: "wortifubot",
    software: "wortifubot",
    artist: "wortifu",
    copyright: "© wortifu",
    description: "Foto wortifu",
    iso: "100",
    fnumber: "1.8",
    exposure: "1/125",
    focal: "24",
  };

  function buildExifSegment(values) {
    const asciiEntries = [];
    const exifEntries = [];
    for (const field of EXIF_FIELDS) {
      const raw = values[field.key];
      if (!raw) continue;
      if (field.exif) exifEntries.push({ field, raw });
      else asciiEntries.push({ field, raw });
    }
    // Layout: header 8, IFD0, data ascii, ExifIFD, data rational
    if (values.datetime) asciiEntries.push({ field: { tag: 0x0132 }, raw: values.datetime });
    if (values.datetime) exifEntries.push({ field: { tag: 0x9003, ascii: true }, raw: values.datetime });
    const hasGps = typeof values.latitude === "number" && typeof values.longitude === "number";
    const ifd0Count = asciiEntries.length + (exifEntries.length ? 1 : 0) + (hasGps ? 1 : 0);
    const ifd0Size = 2 + ifd0Count * 12 + 4;
    let dataOff = 8 + ifd0Size;
    const chunks = [];
    const pushAscii = (text) => {
      const encoded = new TextEncoder().encode(text + "\0");
      const off = dataOff;
      chunks.push({ off, bytes: encoded });
      dataOff += encoded.length + (encoded.length % 2);
      return { off, count: encoded.length };
    };
    const asciiData = asciiEntries.map((e) => pushAscii(e.raw));
    const exifIfdOff = dataOff;
    const exifSize = 2 + exifEntries.length * 12 + 4;
    dataOff += exifSize;
    const rationalData = exifEntries.map((e) => {
      if (e.field.ascii) return pushAscii(e.raw);
      if (e.field.numeric) return null;
      let num, den;
      if (e.field.fraction && String(e.raw).includes("/")) {
        [num, den] = String(e.raw).split("/").map(Number);
      } else {
        const v = parseFloat(e.raw);
        num = Math.round(v * 100); den = 100;
      }
      const off = dataOff;
      const buf = new Uint8Array(8);
      const dv = new DataView(buf.buffer);
      dv.setUint32(0, num || 0, true);
      dv.setUint32(4, den || 1, true);
      chunks.push({ off, bytes: buf });
      dataOff += 8;
      return off;
    });
    const gpsIfdOff = dataOff;
    let gpsData = null;
    if (hasGps) {
      dataOff += 2 + 4 * 12 + 4;
      const toDms = (value) => {
        const abs = Math.abs(value);
        const deg = Math.floor(abs);
        const minFloat = (abs - deg) * 60;
        const min = Math.floor(minFloat);
        const sec = Math.round((minFloat - min) * 60 * 100);
        return [deg, min, sec];
      };
      const writeDms = (dms) => {
        const off = dataOff;
        const buf = new Uint8Array(24);
        const dv2 = new DataView(buf.buffer);
        dv2.setUint32(0, dms[0], true); dv2.setUint32(4, 1, true);
        dv2.setUint32(8, dms[1], true); dv2.setUint32(12, 1, true);
        dv2.setUint32(16, dms[2], true); dv2.setUint32(20, 100, true);
        chunks.push({ off, bytes: buf });
        dataOff += 24;
        return off;
      };
      gpsData = {
        latRef: values.latitude >= 0 ? "N" : "S",
        latOff: writeDms(toDms(values.latitude)),
        lonRef: values.longitude >= 0 ? "E" : "W",
        lonOff: writeDms(toDms(values.longitude)),
      };
    }
    const tiff = new Uint8Array(dataOff);
    const dv = new DataView(tiff.buffer);
    tiff.set([0x49, 0x49, 42, 0], 0);
    dv.setUint32(4, 8, true);
    dv.setUint16(8, ifd0Count, true);
    let pos = 10;
    asciiEntries.forEach((e, i) => {
      dv.setUint16(pos, e.field.tag, true);
      dv.setUint16(pos + 2, 2, true);
      dv.setUint32(pos + 4, asciiData[i].count, true);
      if (asciiData[i].count <= 4) {
        tiff.set(new TextEncoder().encode(e.raw + "\0"), pos + 8);
      } else dv.setUint32(pos + 8, asciiData[i].off, true);
      pos += 12;
    });
    if (exifEntries.length) {
      dv.setUint16(pos, 0x8769, true);
      dv.setUint16(pos + 2, 4, true);
      dv.setUint32(pos + 4, 1, true);
      dv.setUint32(pos + 8, exifIfdOff, true);
      pos += 12;
    }
    if (hasGps) {
      dv.setUint16(pos, 0x8825, true);
      dv.setUint16(pos + 2, 4, true);
      dv.setUint32(pos + 4, 1, true);
      dv.setUint32(pos + 8, gpsIfdOff, true);
      pos += 12;
    }
    dv.setUint32(pos, 0, true);
    if (hasGps) {
      dv.setUint16(gpsIfdOff, 4, true);
      let gpos = gpsIfdOff + 2;
      const gpsEntry = (tag, type, count, write) => {
        dv.setUint16(gpos, tag, true);
        dv.setUint16(gpos + 2, type, true);
        dv.setUint32(gpos + 4, count, true);
        write(gpos + 8);
        gpos += 12;
      };
      gpsEntry(1, 2, 2, (o) => tiff.set(new TextEncoder().encode(gpsData.latRef + "\0"), o));
      gpsEntry(2, 5, 3, (o) => dv.setUint32(o, gpsData.latOff, true));
      gpsEntry(3, 2, 2, (o) => tiff.set(new TextEncoder().encode(gpsData.lonRef + "\0"), o));
      gpsEntry(4, 5, 3, (o) => dv.setUint32(o, gpsData.lonOff, true));
      dv.setUint32(gpos, 0, true);
    }
    if (exifEntries.length) {
      dv.setUint16(exifIfdOff, exifEntries.length, true);
      let epos = exifIfdOff + 2;
      exifEntries.forEach((e, i) => {
        dv.setUint16(epos, e.field.tag, true);
        if (e.field.ascii) {
          dv.setUint16(epos + 2, 2, true);
          dv.setUint32(epos + 4, rationalData[i].count, true);
          dv.setUint32(epos + 8, rationalData[i].off, true);
        } else if (e.field.numeric) {
          dv.setUint16(epos + 2, 3, true);
          dv.setUint32(epos + 4, 1, true);
          dv.setUint16(epos + 8, parseInt(e.raw, 10) || 0, true);
        } else {
          dv.setUint16(epos + 2, 5, true);
          dv.setUint32(epos + 4, 1, true);
          dv.setUint32(epos + 8, rationalData[i], true);
        }
        epos += 12;
      });
      dv.setUint32(epos, 0, true);
    }
    for (const chunk of chunks) tiff.set(chunk.bytes, chunk.off);
    const segment = new Uint8Array(4 + 6 + tiff.length);
    const sdv = new DataView(segment.buffer);
    segment.set([0xff, 0xe1], 0);
    sdv.setUint16(2, 2 + 6 + tiff.length);
    segment.set(new TextEncoder().encode("Exif\0\0"), 4);
    segment.set(tiff, 10);
    return segment;
  }

  function writeExif(jpegBytes, values) {
    if (jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) return null;
    const segment = buildExifSegment(values);
    // Buang APP1 Exif lama bila ada
    let offset = 2;
    const view = new DataView(jpegBytes.buffer, jpegBytes.byteOffset, jpegBytes.byteLength);
    while (offset < jpegBytes.length - 4 && jpegBytes[offset] === 0xff) {
      const marker = jpegBytes[offset + 1];
      if (marker === 0xda) break;
      const size = view.getUint16(offset + 2);
      if (marker === 0xe1 && String.fromCharCode(...jpegBytes.slice(offset + 4, offset + 10)) === "Exif\0\0") {
        const out = new Uint8Array(jpegBytes.length - (2 + size) + segment.length);
        out.set(jpegBytes.slice(0, 2), 0);
        out.set(segment, 2);
        out.set(jpegBytes.slice(offset + 2 + size), 2 + segment.length);
        return out;
      }
      offset += 2 + size;
    }
    const out = new Uint8Array(jpegBytes.length + segment.length);
    out.set(jpegBytes.slice(0, 2), 0);
    out.set(segment, 2);
    out.set(jpegBytes.slice(2), 2 + segment.length);
    return out;
  }

  async function downloadTelegramFile(fileId) {
    const fileRes = await tg("getFile", { file_id: fileId });
    const filePath = fileRes?.result?.file_path;
    if (!filePath) return null;
    const res = await fetchFn("https://api.telegram.org/file/bot" + env.BOT_TOKEN + "/" + filePath);
    return new Uint8Array(await res.arrayBuffer());
  }


  async function isChannelMember(userId) {
    if (!env.BOT_TOKEN) return true;
    if (env.LOGS) {
      const cached = await env.LOGS.get("fsub:" + userId).catch(() => null);
      if (cached === "1") return true;
    }
    const res = await tg("getChatMember", { chat_id: FSUB_CHANNEL, user_id: userId }).catch(() => null);
    if (!res?.ok) return true; // fail-open bila bot belum admin channel
    const status = res.result?.status;
    const member = ["creator", "administrator", "member", "restricted"].includes(status);
    if (member && env.LOGS)
      await env.LOGS.put("fsub:" + userId, "1", { expirationTtl: 3600 }).catch(() => {});
    return member;
  }

  function fsubKeyboard() {
    return {
      inline_keyboard: [
        [{ text: "📢 Join Channel", style: "primary", url: FSUB_URL }],
        [{ text: "✅ Sudah Join, Cek Lagi", style: "success", callback_data: "fsub:check" }],
      ],
    };
  }

  async function loadConfig() {
    if (!env.LOGS) return configCache;
    if (Date.now() - configCache.at < 30000) return configCache;
    const [maintenance, disabled, welcome] = await Promise.all([
      env.LOGS.get("config:maintenance").catch(() => null),
      env.LOGS.get("config:disabled", "json").catch(() => null),
      env.LOGS.get("config:welcome").catch(() => null),
    ]);
    configCache = {
      at: Date.now(),
      maintenance: maintenance === "1",
      disabled: Array.isArray(disabled) ? disabled : [],
      welcome: welcome || null,
    };
    return configCache;
  }

  async function getLogEntries(limit = 1000) {
    if (!env.LOGS) return [];
    const listed = await env.LOGS.list({ prefix: "log:", limit });
    const entries = (
      await Promise.all(listed.keys.map((k) => env.LOGS.get(k.name, "json").catch(() => null)))
    ).filter(Boolean);
    return entries.sort((a, b) => b.ts - a.ts);
  }

  async function sendFile(chatId, filename, content, caption) {
    if (!env.BOT_TOKEN)
      return send({ method: "sendDocument", chat_id: chatId, document: filename, content, caption });
    const form = new FormData();
    form.append("chat_id", String(chatId));
    if (caption) form.append("caption", caption);
    form.append("document", new Blob([content], { type: "text/plain" }), filename);
    await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, {
      method: "POST",
      body: form,
    });
    return null;
  }

  async function processDueBroadcasts() {
    if (!env.BOT_TOKEN || !env.LOGS) return;
    const listed = await env.LOGS.list({ prefix: "bcqueue:", limit: 20 }).catch(() => ({ keys: [] }));
    for (const k of listed.keys) {
      const item = await env.LOGS.get(k.name, "json").catch(() => null);
      if (!item || item.at > Date.now()) continue;
      await env.LOGS.delete(k.name);
      const entries = await getLogEntries();
      const recipients = [...new Set(entries.map((e) => e.user_id))].filter(
        (id) => id && !ADMIN_IDS.includes(id),
      );
      let sent = 0;
      for (const userId of recipients) {
        const res = await tg("sendMessage", { chat_id: userId, text: item.text, parse_mode: "HTML" }).catch(() => null);
        if (res && res.ok) sent++;
      }
      await tg("sendMessage", {
        chat_id: ADMIN_IDS[0],
        text: `⏰ Broadcast terjadwal terkirim ke ${sent}/${recipients.length} pengguna.`,
      }).catch(() => null);
    }
  }


  const FOKRES_SEED = [
    { name: "pslamet", period: "DESEMBER", updated: null },
    { name: "adit", period: "SEPTEMBER", updated: null },
    { name: "dani", period: "NOVEMBER", updated: null },
    { name: "buriska", period: "JANUARI", updated: null },
  ];

  async function fokresLoad() {
    let data = env.LOGS ? await env.LOGS.get("fokres:customers", "json").catch(() => null) : null;
    if (!Array.isArray(data) || !data.length) {
      data = FOKRES_SEED;
      if (env.LOGS) await env.LOGS.put("fokres:customers", JSON.stringify(data));
    }
    return data;
  }

  function fokresText(customers) {
    const lines = customers.map((c) => {
      const last = c.updated
        ? new Date(c.updated).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
        : "-";
      return `• <b>${esc(c.name)}</b> — belum terbayar: <b>${esc(c.period)}</b>\n  last submit: ${last}`;
    });
    return "🧾 <b>Fokres — Pelanggan WiFi</b>\n\n" + lines.join("\n") + "\n\nTekan nama pelanggan untuk update periode:";
  }

  function fokresKeyboard(customers, owner) {
    const u = owner ? ":u" + owner : "";
    const rows = [];
    for (let i = 0; i < customers.length; i += 2) {
      rows.push(customers.slice(i, i + 2).map((c) => ({
        text: "👤 " + c.name,
        callback_data: "admin:fokres:" + c.name + u,
      })));
    }
    rows.push([{ text: "⬅️ Kembali ke Admin", callback_data: "admin" + u }]);
    return { inline_keyboard: rows };
  }




  // ---------- Geocode (Nominatim/OpenStreetMap, gratis tanpa key) ----------
  function toDMS(value, pos, neg) {
    const dir = value >= 0 ? pos : neg;
    const abs = Math.abs(value);
    const d = Math.floor(abs);
    const mFloat = (abs - d) * 60;
    const m = Math.floor(mFloat);
    const sec = ((mFloat - m) * 60).toFixed(1);
    return d + "°" + m + "'" + sec + '"' + dir;
  }

  async function geocodeReply(msg) {
    const chatId = msg.chat.id;
    const { latitude, longitude } = msg.location;
    let data = null;
    try {
      const res = await fetchFn(
        "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=id&lat=" +
          latitude + "&lon=" + longitude,
        { headers: { "user-agent": "wortifubot/1.0 (telegram bot)" } },
      );
      data = await res.json().catch(() => null);
    } catch { data = null; }
    const a = data?.address || {};
    const rows = [
      ["🛣️ Jalan", [a.road, a.house_number].filter(Boolean).join(" ")],
      ["🏘️ Kelurahan/Desa", a.village || a.suburb || a.neighbourhood || a.hamlet],
      ["🏙️ Kecamatan", a.city_district || a.district || a.municipality],
      ["🌆 Kota/Kabupaten", a.city || a.town || a.county],
      ["🗺️ Provinsi", a.state],
      ["📮 Kode Pos", a.postcode],
      ["🇮🇩 Negara", a.country],
    ].filter(([, v]) => v);
    const coord = latitude.toFixed(6) + ", " + longitude.toFixed(6);
    const dms = toDMS(latitude, "N", "S") + " " + toDMS(longitude, "E", "W");
    const gmaps = "https://www.google.com/maps?q=" + latitude + "," + longitude;
    const osm = "https://www.openstreetmap.org/?mlat=" + latitude + "&mlon=" + longitude + "#map=18/" + latitude + "/" + longitude;
    if (!data || (!rows.length && !data.display_name))
      return reply(chatId,
        "📍 <b>Geocode</b>\n\nAlamat tidak ditemukan untuk titik ini (mungkin di laut/area kosong).\n" +
        "🧭 <code>" + coord + "</code>\n" + dms,
        { reply_markup: { inline_keyboard: [[{ text: "🗺️ Google Maps", url: gmaps }, { text: "🌍 OpenStreetMap", url: osm }]] } });
    const tableRows = rows.map(([k, v]) => "<tr><td>" + k + "</td><td>" + esc(v) + "</td></tr>").join("");
    const html =
      "<h3>📍 Geocode</h3>" +
      "<p>" + esc(data.display_name || "") + "</p>" +
      "<table border=\"1\">" + tableRows +
      "<tr><td>🧭 Koordinat</td><td>" + coord + "</td></tr>" +
      "<tr><td>📐 DMS</td><td>" + dms + "</td></tr></table>" +
      '<p><a href="' + gmaps + '">🗺️ Buka di Google Maps</a> · <a href="' + osm + '">🌍 OpenStreetMap</a></p>';
    const fallback =
      "📍 <b>Geocode</b>\n\n" + esc(data.display_name || "") + "\n\n" +
      rows.map(([k, v]) => k + ": <b>" + esc(v) + "</b>").join("\n") +
      "\n🧭 Koordinat: <code>" + coord + "</code>\n📐 DMS: " + dms;
    return sendRich(chatId, msg.message_id, html, fallback);
  }

  async function geocodeSearch(msg, query) {
    const chatId = msg.chat.id;
    let results = null;
    try {
      const res = await fetchFn(
        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&accept-language=id&q=" +
          encodeURIComponent(query),
        { headers: { "user-agent": "wortifubot/1.0 (telegram bot)" } },
      );
      results = await res.json().catch(() => null);
    } catch { results = null; }
    const hit = Array.isArray(results) ? results[0] : null;
    if (!hit) return reply(chatId, "📍 Tempat <b>" + esc(query) + "</b> tidak ditemukan.");
    await send({
      method: "sendLocation",
      chat_id: chatId,
      latitude: Number(hit.lat),
      longitude: Number(hit.lon),
      reply_to_message_id: msg.message_id,
    });
    return reply(chatId,
      "📍 <b>" + esc(hit.name || query) + "</b>\n" + esc(hit.display_name) +
      "\n🧭 <code>" + Number(hit.lat).toFixed(6) + ", " + Number(hit.lon).toFixed(6) + "</code>");
  }

  async function broadcast(msg, mode, payloadText) {
    if (!ADMIN_IDS.includes(msg.from?.id)) {
      return reply(msg.chat.id, "<code>you are not wortifu</code>");
    }
    if (!env.BOT_TOKEN) return reply(msg.chat.id, "⚠️ Broadcast butuh BOT_TOKEN di Worker.");
    if (!env.LOGS) return reply(msg.chat.id, "⚠️ Broadcast butuh KV LOGS.");
    const listed = await env.LOGS.list({ prefix: "log:", limit: 1000 });
    const entries = (
      await Promise.all(listed.keys.map((k) => env.LOGS.get(k.name, "json").catch(() => null)))
    ).filter(Boolean);
    const recipients = [...new Set(entries.map((e) => e.user_id))].filter(
      (id) => id && !ADMIN_IDS.includes(id),
    );
    if (!recipients.length)
      return reply(msg.chat.id, "📢 Belum ada pengguna tercatat untuk dibroadcast.");
    let sent = 0;
    let failed = 0;
    for (const userId of recipients) {
      let res;
      if (mode === "copy") {
        res = await tg("copyMessage", {
          chat_id: userId,
          from_chat_id: msg.chat.id,
          message_id: msg.reply_to_message.message_id,
        }).catch(() => null);
      } else if (mode === "photo") {
        res = await tg("sendPhoto", {
          chat_id: userId,
          photo: msg.photo[msg.photo.length - 1].file_id,
          caption: payloadText || undefined,
          parse_mode: "HTML",
        }).catch(() => null);
      } else {
        res = await tg("sendMessage", {
          chat_id: userId,
          text: payloadText,
          parse_mode: "HTML",
        }).catch(() => null);
      }
      if (res && res.ok) sent++;
      else failed++;
    }
    return reply(
      msg.chat.id,
      `📢 <b>Broadcast selesai</b>\n✅ Terkirim: ${sent}\n❌ Gagal: ${failed}\n👥 Total penerima: ${recipients.length}`,
    );
  }

  try {
    // ----- inline query: sama seperti .qr -----
    if (update.inline_query) {
      const iq = update.inline_query;
      const query = (iq.query || "").trim();
      const donateResult = {
        type: "photo",
        id: "donate",
        photo_file_id: DONATE_QRIS_FILE_ID,
        title: "💝 Donate",
        description: "Kirim QRIS donasi untuk developer",
        caption: donateCaption(),
        parse_mode: "HTML",
      };
      if (!query) {
        return send({
          method: "answerInlineQuery",
          inline_query_id: iq.id,
          cache_time: 0,
          results: [
            {
              type: "article",
              id: "help",
              title: "📝 Ketik teks untuk dibuatkan QR",
              description: "Contoh: @wortifubot halo dunia",
              input_message_content: {
                message_text: "📝 <b>Inline QR wortifubot</b>\n\nKetik <code>@wortifubot teks</code> di chat mana pun untuk membuat QR dari teks itu.",
                parse_mode: "HTML",
              },
            },
            donateResult,
          ],
          switch_pm_text: "Ketik teks untuk dibuatkan QR…",
          switch_pm_parameter: "inline",
        });
      }
      // Telegram gagal fetch api.qrserver.com langsung (kasus /qr 2026-12-30),
      // jadi inline QR lewat proxy Worker sendiri di /qr.png.
      const qrUrl =
        "https://wortifubot.wortifu.workers.dev/qr.png?data=" +
        encodeURIComponent(query.slice(0, 900));
      return send({
        method: "answerInlineQuery",
        inline_query_id: iq.id,
        cache_time: 0,
        results: [
          {
            type: "photo",
            id: "qr1",
            photo_url: qrUrl,
            thumbnail_url: qrUrl,
            title: "QR: " + query.slice(0, 60),
            description: "Kirim QR untuk: " + query.slice(0, 60),
            caption: "QR untuk:\n<code>" + esc(query.slice(0, 900)) + "</code>",
            parse_mode: "HTML",
          },
          {
            type: "article",
            id: "text1",
            title: "📝 Teks: " + query.slice(0, 60),
            description: "Kirim teksnya saja, tanpa QR",
            input_message_content: {
              message_text: esc(query.slice(0, 4000)),
              parse_mode: "HTML",
            },
          },
          donateResult,
        ],
      });
    }

    // ----- callback query -----
    const cb = update.callback_query;
    if (cb) {
      if ((cb.data || "").startsWith("admin") && !ADMIN_IDS.includes(cb.from?.id)) {
        if (env.BOT_TOKEN)
          await tg("answerCallbackQuery", {
            callback_query_id: cb.id,
            text: "🚫 anda dilarang",
            show_alert: true,
          });
        return null;
      }
      const ownerMatch = (cb.data || "").match(/:u(\d+)$/);
      const owner = ownerMatch ? Number(ownerMatch[1]) : null;
      if (owner && cb.from?.id !== owner) {
        if (env.BOT_TOKEN)
          await tg("answerCallbackQuery", {
            callback_query_id: cb.id,
            text: "⚠️ Tombol ini hanya untuk yang memanggil command.",
            show_alert: true,
          });
        return null;
      }
      cb.data = (cb.data || "").replace(/:u\d+$/, "");
      const chatId = cb.message?.chat?.id;
      const messageId = cb.message?.message_id;
      if (cb.data === "donate") {
        if (env.BOT_TOKEN) await tg("answerCallbackQuery", { callback_query_id: cb.id });
        return sendDonate(chatId, cb.message?.photo ? messageId : null, owner);
      }
      if (cb.data === "privacy") {
        if (env.BOT_TOKEN) await tg("answerCallbackQuery", { callback_query_id: cb.id });
        if (env.BOT_TOKEN && cb.message?.photo) {
          const edited = await tg("editMessageCaption", {
            chat_id: chatId,
            message_id: messageId,
            caption: privacyText(),
            parse_mode: "HTML",
            reply_markup: backKeyboard(owner),
          }).catch(() => null);
          if (edited && edited.ok) return null;
        }
        return send({
          method: cb.message?.photo ? "editMessageCaption" : "editMessageText",
          chat_id: chatId,
          message_id: messageId,
          ...(cb.message?.photo ? { caption: privacyText() } : { text: privacyText() }),
          parse_mode: "HTML",
          reply_markup: backKeyboard(owner),
        });
      }
      if (cb.data === "feedback") {
        if (env.BOT_TOKEN) await tg("answerCallbackQuery", { callback_query_id: cb.id });
        if (env.LOGS)
          await env.LOGS.put("feedback:state:" + cb.from.id, JSON.stringify({ chat_id: chatId }), { expirationTtl: 600 });
        return reply(chatId, "📝 Masukkan feedback kamu\n\nKetik saran/kritikmu di pesan berikutnya, atau ketik <code>batal</code>.");
      }
      if (cb.data === "help" || cb.data.startsWith("help:") || cb.data === "about" || cb.data === "status" || cb.data === "admin" || cb.data.startsWith("admin:") || cb.data.startsWith("start:")) {
        if (env.BOT_TOKEN) await tg("answerCallbackQuery", { callback_query_id: cb.id });
        let caption, keyboard;
        const fromStart = cb.data.endsWith(":start");
        if (cb.data === "help" || cb.data === "help:start") {
          caption = helpListText(0); keyboard = helpKeyboard(0, fromStart, owner);
        } else if (cb.data.startsWith("help:page:")) {
          const page = parseInt(cb.data.split(":")[2], 10) || 0;
          caption = helpListText(page); keyboard = helpKeyboard(page, fromStart, owner);
        } else if (cb.data.startsWith("help:gfeat:")) {
          caption = featureText(cb.data.split(":")[2]);
          keyboard = {
            inline_keyboard: [
              [{ text: "⬅️ Kembali ke Group Help", callback_data: "help:feat:grouphelp" + (fromStart ? ":start" : "") + (owner ? ":u" + owner : "") }],
            ],
          };
        } else if (cb.data === "help:feat:grouphelp" || cb.data === "help:feat:grouphelp:start") {
          caption = featureText("grouphelp"); keyboard = groupHelpKeyboard(fromStart, owner);
        } else if (cb.data.startsWith("help:feat:")) {
          caption = featureText(cb.data.split(":")[2]); keyboard = helpBackKeyboard(fromStart, owner);
        } else if (cb.data === "admin") {
          caption = "🛡️ <b>Menu Admin</b>\n\nFitur khusus admin bot. Pilih di bawah:";
          keyboard = adminKeyboard(owner);
        } else if (cb.data === "admin:fokres" || cb.data === "admin:feat:fokres") {
          const customers = await fokresLoad();
          caption = fokresText(customers);
          keyboard = fokresKeyboard(customers, owner);
        } else if (cb.data.startsWith("admin:fokres:")) {
          const name = cb.data.split(":")[2];
          const customers = await fokresLoad();
          const customer = customers.find((c) => c.name === name);
          if (env.LOGS)
            await env.LOGS.put("fokres:state:" + cb.from.id, JSON.stringify({ name }), { expirationTtl: 600 });
          caption =
            "🧾 <b>" + esc(name) + "</b>\nPeriode belum terbayar saat ini: <b>" +
            esc(customer?.period || "-") + "</b>\n\nKirim periode barunya (contoh: <code>JANUARI</code>), atau ketik <code>batal</code>.";
          keyboard = { inline_keyboard: [[{ text: "⬅️ Kembali ke Fokres", callback_data: "admin:fokres" + (owner ? ":u" + owner : "") }]] };
        } else if (cb.data === "admin:feat:botsettings" || cb.data.startsWith("admin:settings:")) {
          const parts = cb.data.split(":");
          if (parts[2] && parts[2] !== "apply" && env.BOT_TOKEN) {
            const payload = {};
            payload[parts[2]] = parts[3] === "1";
            await tg("setMySettings", payload).catch(() => null);
          } else if (parts[2] === "apply" && env.BOT_TOKEN) {
            await tg("setMySettings", { supports_inline_queries: true, can_join_groups: true, can_read_all_group_messages: true }).catch(() => null);
          }
          const me = env.BOT_TOKEN ? await tg("getMe", {}).catch(() => null) : null;
          const r = me?.result || {};
          const u = owner ? ":u" + owner : "";
          const toggleBtn = (label, field) => ({
            text: (r[field] ? "✅ " : "❌ ") + label,
            callback_data: "admin:settings:" + field + ":" + (r[field] ? "0" : "1") + u,
            style: r[field] ? "success" : "danger",
          });
          caption = "⚙️ <b>Bot Settings</b> (Bot API 10.5)\n\nTekan tombol untuk toggle ON/OFF:\n\n" +
            "<i>Grup lama: keluarkan & masukkan lagi bot, atau jadikan admin, agar perubahan privacy berlaku.</i>";
          keyboard = { inline_keyboard: [
            [toggleBtn("Inline Mode", "supports_inline_queries")],
            [toggleBtn("Boleh Masuk Grup", "can_join_groups")],
            [toggleBtn("Baca Semua Pesan Grup", "can_read_all_group_messages")],
            [{ text: "✅ Terapkan Semua ON", callback_data: "admin:settings:apply" + u, style: "primary" }],
            [{ text: "⬅️ Kembali ke Admin", callback_data: "admin" + u }],
          ] };
        } else if (cb.data.startsWith("admin:leave:")) {
          const target = cb.data.split(":")[2];
          if (env.BOT_TOKEN) await tg("leaveChat", { chat_id: target }).catch(() => null);
          if (env.LOGS) await env.LOGS.delete("group:" + target).catch(() => null);
          caption = "👋 Bot sudah keluar dari grup <code>" + esc(target) + "</code>.";
          keyboard = adminKeyboard(owner);
        } else if (cb.data.startsWith("admin:feat:")) {
          caption = featureText(cb.data.split(":")[2]);
          keyboard = { inline_keyboard: [[{ text: "⬅️ Kembali ke Admin", callback_data: "admin" + (owner ? ":u" + owner : "") }]] };
        } else if (cb.data === "start:expand" || cb.data === "start:collapse") {
          caption = startCaption(cb.from);
          keyboard = startKeyboard(owner, cb.data === "start:expand");
        } else if (cb.data === "about") { caption = aboutText(); keyboard = backKeyboard(owner); }
        else { caption = statusText(); keyboard = backKeyboard(owner); }
        if (env.BOT_TOKEN && cb.message?.photo) {
          const edited = await tg("editMessageCaption", {
            chat_id: chatId,
            message_id: messageId,
            caption,
            parse_mode: "HTML",
            reply_markup: keyboard,
          }).catch(() => null);
          if (edited && edited.ok) return null;
        }
        return send({
          method: cb.message?.photo ? "editMessageCaption" : "editMessageText",
          chat_id: chatId,
          message_id: messageId,
          ...(cb.message?.photo ? { caption } : { text: caption }),
          parse_mode: "HTML",
          reply_markup: keyboard,
        });
      }
      if (cb.data === "back_to_start") {
        if (env.BOT_TOKEN) await tg("answerCallbackQuery", { callback_query_id: cb.id });
        if (env.BOT_TOKEN && cb.message?.photo) {
          const edited = await tg("editMessageMedia", {
            chat_id: chatId,
            message_id: messageId,
            media: {
              type: "photo",
              media: START_BANNER,
              caption: startCaption(cb.from),
              parse_mode: "HTML",
            },
            reply_markup: startKeyboard(owner),
          }).catch(() => null);
          if (edited && edited.ok) return null;
        }
        return send({
          method: cb.message?.photo ? "editMessageCaption" : "editMessageText",
          chat_id: chatId,
          message_id: messageId,
          ...(cb.message?.photo
            ? { caption: startCaption(cb.from) }
            : { text: startCaption(cb.from) }),
          parse_mode: "HTML",
          reply_markup: startKeyboard(owner),
        });
      }


      if (cb.data === "fsub:check") {
        const member = await isChannelMember(cb.from.id).catch(() => true);
        if (!member) {
          if (env.BOT_TOKEN)
            await tg("answerCallbackQuery", {
              callback_query_id: cb.id,
              text: "🚫 Kamu belum join channel. Join dulu ya!",
              show_alert: true,
            }).catch(() => null);
          return null;
        }
        if (env.BOT_TOKEN) {
          await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "✅ Terima kasih sudah join!" }).catch(() => null);
          await tg("deleteMessage", { chat_id: chatId, message_id: messageId }).catch(() => null);
          await tg("sendPhoto", {
            chat_id: chatId,
            photo: START_BANNER,
            caption: startCaption(cb.from),
            parse_mode: "HTML",
            reply_markup: startKeyboard(cb.from.id),
          }).catch(() => null);
          return null;
        }
        return send({ method: "sendPhoto", chat_id: chatId, photo: START_BANNER, caption: startCaption(cb.from), parse_mode: "HTML", reply_markup: startKeyboard(cb.from.id) });
      }

      if (cb.data.startsWith("poll:")) {
        if (!env.LOGS) return null;
        const parts = cb.data.split(":");
        const isClose = parts[1] === "close";
        const pollId = isClose ? parts[2] : parts[1];
        const poll = await env.LOGS.get("poll:" + pollId, "json").catch(() => null);
        if (!poll) return null;
        if (isClose) {
          poll.closed = true;
        } else {
          if (poll.closed) return null;
          poll.votes[cb.from.id] = Number(parts[2]);
        }
        await env.LOGS.put("poll:" + pollId, JSON.stringify(poll));
        return send({
          method: "editMessageText",
          chat_id: chatId,
          message_id: messageId,
          text: pollText(poll),
          parse_mode: "HTML",
          reply_markup: pollKeyboard(pollId, poll),
        });
      }
      if (cb.data.startsWith("suit:")) {
        const choice = cb.data.split(":")[1];
        if (choice === "again") {
          return send({
            method: "editMessageText",
            chat_id: chatId,
            message_id: messageId,
            text: "✊✋✌️ <b>Suit!</b> Pilih jagoanmu:",
            parse_mode: "HTML",
            reply_markup: suitKeyboard(owner),
          });
        }
        const icons = { batu: "✊", kertas: "✋", gunting: "✌️" };
        const botChoice = ["batu", "kertas", "gunting"][Math.floor(Math.random() * 3)];
        const beats = { batu: "gunting", kertas: "batu", gunting: "kertas" };
        const result =
          choice === botChoice ? "🤝 Seri!" : beats[choice] === botChoice ? "🎉 Kamu menang! (+5 poin)" : "😎 Bot menang!";
        if (beats[choice] === botChoice) await addScore(chatId, cb.from, 5);
        return send({
          method: "editMessageText",
          chat_id: chatId,
          message_id: messageId,
          text:
            `✊✋✌️ <b>Suit!</b>\n\nKamu: ${icons[choice]} ${choice}\nBot: ${icons[botChoice]} ${botChoice}\n\n<b>${result}</b>`,
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: [[{ text: "🔁 Main lagi", callback_data: "suit:again" + (owner ? ":u" + owner : ""), style: "success" }]],
          },
        });
      }
      if (cb.data === "close") {
        if (!ADMIN_IDS.includes(cb.from?.id)) {
          if (env.BOT_TOKEN)
            await tg("answerCallbackQuery", {
              callback_query_id: cb.id,
              text: "⚠️ Access denied",
              show_alert: true,
            });
          return null;
        }
        return send({ method: "deleteMessage", chat_id: chatId, message_id: messageId });
      }
      return null;
    }

    const msg = update.message;
    if (!msg) return null;
    const chatId = msg.chat.id;
    await processDueBroadcasts().catch(() => {});
    if (env.LOGS && msg.from && !ADMIN_IDS.includes(msg.from.id) && !msg.new_chat_members?.length) {
      const banned = await env.LOGS.get("banuser:" + msg.from.id).catch(() => null);
      if (banned) return null;
      const cfg = await loadConfig();
      if (cfg.maintenance && (msg.chat.type === "private" || /^[./!$][a-z]/i.test((msg.text || "").trim()))) {
        return reply(chatId, "🛠️ Bot sedang maintenance, coba lagi nanti ya.");
      }
    }

    if (
      msg.chat.type === "private" &&
      msg.from &&
      !ADMIN_IDS.includes(msg.from.id) &&
      !(await isChannelMember(msg.from.id).catch(() => true))
    ) {
      return reply(
        chatId,
        "🔒 <b>Akses terkunci</b>\n\nUntuk memakai bot ini, join channel kami dulu ya:\n" + FSUB_URL + "\n\nSetelah join, tekan tombol <b>Sudah Join, Cek Lagi</b> di bawah.",
        { reply_markup: fsubKeyboard() },
      );
    }

    if (msg.photo && /^[.!$/]stiker\b/i.test((msg.caption || "").trim())) {
      return makeSticker(msg);
    }
    if (msg.photo && /^[.!$/]bc\b/i.test((msg.caption || "").trim())) {
      const captionText = msg.caption.trim().replace(/^[.!$/]bc\b\s*/i, "");
      return broadcast(msg, "photo", captionText);
    }
    if (msg.new_chat_members?.length) {
      const newcomers = msg.new_chat_members.filter((m) => !m.is_bot);
      if (!newcomers.length) return null;
      let total = "?";
      if (env.BOT_TOKEN) {
        const countRes = await tg("getChatMemberCount", { chat_id: msg.chat.id }).catch(() => null);
        if (countRes?.ok) total = countRes.result;
      }
      const groupName = msg.chat.title || "grup ini";
      for (const member of newcomers) {
        const fullname = [member.first_name, member.last_name].filter(Boolean).join(" ");
        const mention = `<a href="tg://user?id=${member.id}">${esc(fullname)}</a>`;
        const welcomeText = (await loadConfig()).welcome
          ? (await loadConfig()).welcome
              .replaceAll("{fullname}", mention)
              .replaceAll("{groupname}", esc(groupName))
              .replaceAll("{total}", String(total))
          : `Selamat datang ${mention} di group\n` +
            `<b>${esc(groupName)}</b>\n` +
            `total anggota : <b>${total}</b>`;
        const welcomeKeyboard = {
          inline_keyboard: [
            [
              { text: "📖 Help", callback_data: "help:start:u" + member.id },
              { text: "📊 Status", callback_data: "status:u" + member.id },
            ],
            [{ text: "💝 Donate", callback_data: "donate:u" + member.id, style: "success" }],
          ],
        };
        // Welcome ephemeral: hanya anggota baru yang lihat, grup tidak spam.
        // Bot admin bisa kapan saja; kalau gagal, fallback welcome publik.
        let welcomed = false;
        if (env.BOT_TOKEN) {
          const eph = await tg("sendMessage", {
            chat_id: msg.chat.id,
            text: welcomeText,
            parse_mode: "HTML",
            reply_markup: welcomeKeyboard,
            ephemeral_message_parameters: { receiver_user_id: member.id },
          }).catch(() => null);
          welcomed = !!eph?.ok;
        }
        if (!welcomed) {
          await send({
            method: "sendMessage",
            chat_id: msg.chat.id,
            text: welcomeText,
            parse_mode: "HTML",
            reply_markup: welcomeKeyboard,
          });
        }
      }
      return null;
    }


    if (msg.location) {
      const wizard = env.LOGS ? await env.LOGS.get("editexif:" + msg.from.id, "json").catch(() => null) : null;
      if (wizard?.step === "location") {
        wizard.values.latitude = msg.location.latitude;
        wizard.values.longitude = msg.location.longitude;
        wizard.step = "time";
        await env.LOGS.put("editexif:" + msg.from.id, JSON.stringify(wizard));
        return reply(msg.chat.id, "📍 Lokasi diterima.\n⏰ Sekarang kirim <b>waktu foto</b> format HH:MM, contoh <code>14:30</code>.");
      }
      return geocodeReply(msg);
    }
    if (msg.document && env.LOGS) {
      const wizard = await env.LOGS.get("editexif:" + msg.from.id, "json").catch(() => null);
      if (wizard?.awaitingPhoto) {
        if (!env.BOT_TOKEN) return reply(msg.chat.id, "⚠️ Edit EXIF butuh BOT_TOKEN.");
        const bytes = await downloadTelegramFile(msg.document.file_id);
        if (!bytes) return reply(msg.chat.id, "❌ File tidak bisa diambil.");
        const out = writeExif(bytes, { ...EXIF_TEMPLATE, ...wizard.values });
        if (!out) return reply(msg.chat.id, "❌ File bukan JPEG. Kirim foto JPEG sebagai dokumen.");
        await env.LOGS.delete("editexif:" + msg.from.id);
        const form = new FormData();
        form.append("chat_id", String(msg.chat.id));
        form.append("document", new Blob([out], { type: "image/jpeg" }), "exif-edited.jpg");
        form.append("caption", "✏️ EXIF sudah ditulis. Cek dengan reply file ini + .exif");
        await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, { method: "POST", body: form });
        return null;
      }
    }
    if (!msg.text) return null;
    const text = msg.text.trim();

    if (env.LOGS && ADMIN_IDS.includes(msg.from?.id) && !/^[./!$]/.test(text)) {
      const state = await env.LOGS.get("fokres:state:" + msg.from.id, "json").catch(() => null);
      if (state?.name) {
        await env.LOGS.delete("fokres:state:" + msg.from.id);
        if (/^batal$/i.test(text)) return reply(chatId, "❌ Update fokres dibatalkan.");
        const customers = await fokresLoad();
        const customer = customers.find((c) => c.name === state.name);
        if (!customer) return reply(chatId, "❌ Pelanggan tidak ditemukan.");
        customer.period = text.toUpperCase();
        customer.updated = Date.now();
        await env.LOGS.put("fokres:customers", JSON.stringify(customers));
        return reply(
          chatId,
          `✅ <b>Berhasil disimpan!</b>\n<b>${esc(customer.name)}</b> — belum terbayar: <b>${esc(customer.period)}</b>\nlast submit: ${new Date(customer.updated).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}\n\n` +
            fokresText(customers),
          { reply_markup: fokresKeyboard(customers, msg.from.id) },
        );
      }
    }

    // ----- eval: .run / !run / /run khusus admin -----
    const runMatch = text.match(/^[.!\/](run)[\s\n]([\s\S]*)/i);
    if (runMatch) {
      const denial = [
        "idunno what todo",
        "huh? 😏",
        "I thought you couldn't do it.",
        "oh snap!",
        "Do not bother me",
        "you are not wortifu",
        "pirates are not allowed!",
      ];
      if (!ADMIN_IDS.includes(msg.from?.id)) {
        return reply(chatId, `<code>${denial[Math.floor(Math.random() * denial.length)]}</code>`);
      }
      const code = runMatch[2];
      if (!code) return reply(chatId, "⛔ <code>No args...</code>");
      const now = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" });
      const closebtn = { inline_keyboard: [[{ text: "❌ Close", callback_data: "close" }]] };
      try {
        // Cloudflare Workers melarang eval/new Function, jadi kode dijalankan
        // di sandbox Paiza.io (Node.js) lalu outputnya ditampilkan.
        const wrapped =
          "const print = console.log;\n" +
          "(async () => {\n" + code + "\n})()" +
          ".then((r) => { if (r !== undefined) console.log(r); })" +
          ".catch((e) => { console.error(e && e.stack ? e.stack : String(e)); process.exitCode = 1; });";
        const createRes = await fetchFn("https://api.paiza.io/runners/create", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            source_code: wrapped,
            language: "javascript",
            api_key: "guest",
          }),
        });
        const created = await createRes.json().catch(() => ({}));
        if (!created.id) throw new Error("Sandbox eval tidak merespons.");
        let details = null;
        for (let i = 0; i < 25; i++) {
          await new Promise((r) => setTimeout(r, 1000));
          const detRes = await fetchFn(
            "https://api.paiza.io/runners/get_details?id=" +
              encodeURIComponent(created.id) +
              "&api_key=guest",
          );
          details = await detRes.json().catch(() => null);
          if (details && details.status === "completed") break;
        }
        if (!details || details.status !== "completed")
          throw new Error("Eval timeout, coba lagi.");
        const output = [details.stdout, details.stderr].filter(Boolean).join("").trimEnd();
        const isError = details.result !== "success";
        return reply(
          chatId,
          `<code>Welcome to Execution Logger :) ${now} - ${isError ? "ERROR" : "INFO"} :\n\n>> ${esc(output || "(tidak ada output)")}</code>`,
          { reply_markup: closebtn },
        );
      } catch (err) {
        return reply(
          chatId,
          `<code>Welcome to Execution Logger :) ${now} - ERROR :\n\n>> ${esc(String(err.stack || err.message))}</code>`,
          { reply_markup: closebtn },
        );
      }
    }


    if (/^[.!\/](run)$/i.test(text)) {
      if (!ADMIN_IDS.includes(msg.from?.id)) {
        return reply(chatId, "<code>you are not wortifu</code>");
      }
      return reply(
        chatId,
        "🛠️ <b>Eval JavaScript</b> (khusus admin)\n\n" +
          "Format:\n<code>.run {code}</code>\n\n" +
          "Contoh:\n" +
          "<code>.run console.log(1 + 1)</code>\n" +
          "<code>.run print('halo')</code>\n" +
          "<code>.run return 2 * 21</code>\n" +
          "<code>.run const r = await fetch('https://api.ipify.org?format=json'); console.log(await r.text())</code>\n\n" +
          "• Prefix bisa <code>.run</code> <code>!run</code> <code>/run</code>\n" +
          "• <code>console.log()</code> dan <code>print()</code> tampil di Execution Logger\n" +
          "• <code>return</code> nilai juga ditampilkan\n" +
          "• <code>await</code> didukung (mis. fetch API)",
      );
    }

    const [rawCmd, ...args] = text.split(/\s+/);
    // Prefix command seperti aslinya: . / ! $
    const cmd = rawCmd.toLowerCase().replace(/@\w+$/, "").replace(/^[.!$](?=[a-z])/, "/");
    const rest = text.slice(rawCmd.length).trim();
    if (env.LOGS && !ADMIN_IDS.includes(msg.from?.id)) {
      const cfg = await loadConfig();
      if (cfg.disabled.includes(cmd.slice(1)))
        return reply(chatId, "🔀 Fitur <code>" + esc(cmd) + "</code> sedang dimatikan admin.");
    }

    await mentionNotify(msg).catch(() => {});
    await afkCheck(msg).catch(() => {});
    if (env.LOGS && msg.chat.type === "private" && msg.text && !/^[./!$]/.test(msg.text.trim())) {
      const fb = await env.LOGS.get("feedback:state:" + msg.from.id, "json").catch(() => null);
      if (fb) {
        await env.LOGS.delete("feedback:state:" + msg.from.id);
        if (/^batal$/i.test(msg.text.trim())) return reply(chatId, "❌ Feedback dibatalkan.");
        const uname = msg.from.username ? "@" + msg.from.username : msg.from.first_name || "user";
        let threadId = 12233;
        if (env.BOT_TOKEN) {
          const topic = await tg("createForumTopic", {
            chat_id: -1001521169676,
            name: (uname + " " + chatId).slice(0, 128),
          }).catch(() => null);
          if (topic?.ok && topic.result?.message_thread_id) threadId = topic.result.message_thread_id;
          await tg("sendMessage", {
            chat_id: -1001521169676,
            message_thread_id: threadId,
            parse_mode: "HTML",
            text:
              "📝 <b>Feedback baru</b>\n\n" + esc(msg.text.trim().slice(0, 3000)) +
              "\n\nDari: " + esc(uname) + " (<code>" + chatId + "</code>)" +
              '\n\n<a href="tg://user?id=95344878">@wortifu</a> ada feedback baru nih!',
          }).catch(() => null);
        }
        return reply(chatId, "🙏 Terimakasih atas feedbacknya, segala saran diterima.");
      }
    }
    if (await gameAnswerCheck(msg).catch(() => false)) return null;

    if (env.LOGS && msg.text && !/^[./!$]editexif\b/i.test(msg.text.trim())) {
      const wizard = await env.LOGS.get("editexif:" + msg.from.id, "json").catch(() => null);
      if (wizard && /^batal$/i.test(msg.text.trim())) {
        await env.LOGS.delete("editexif:" + msg.from.id);
        return reply(chatId, "❌ Edit EXIF dibatalkan.");
      }
      if (wizard?.step === "time") {
        const match = msg.text.trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
        if (!match) return reply(chatId, "⏰ Format waktu HH:MM, contoh <code>14:30</code>. Atau ketik <code>batal</code>.");
        const now = new Date(Date.now() + 7 * 3600 * 1000);
        const date = now.toISOString().slice(0, 10).replace(/-/g, ":");
        wizard.values.datetime = `${date} ${match[1]}:${match[2]}:00`;
        wizard.step = "photo";
        wizard.awaitingPhoto = true;
        await env.LOGS.put("editexif:" + msg.from.id, JSON.stringify(wizard));
        return reply(
          chatId,
          `✏️ <b>Siap!</b>\n📍 Lokasi: <code>${wizard.values.latitude.toFixed(6)}, ${wizard.values.longitude.toFixed(6)}</code>\n⏰ Waktu: <code>${wizard.values.datetime}</code>\nTemplate lain (merek, model, ISO, dll.) diisi otomatis.\n\nSekarang kirim foto sebagai <b>file/dokumen</b> (JPEG). Ketik <code>batal</code> untuk membatalkan.`,
        );
      }
      if (wizard?.step === "location") {
        return reply(chatId, "📍 Kirim <b>lokasi</b> dulu (tombol 📎 → Location), atau ketik <code>batal</code>.");
      }
    }
    switch (cmd) {
      case "/start":
        return send({
          method: "sendPhoto",
          chat_id: chatId,
          photo: START_BANNER,
          caption: startCaption(msg.from),
          parse_mode: "HTML",
          reply_markup: startKeyboard(msg.from?.id),
          ...(msg.chat.type === "private" ? { message_effect_id: "5104841245755180586" } : {}),
        });
      case "/help":
        return reply(chatId, helpListText(0), { reply_markup: helpKeyboard(0, false, msg.from?.id) });
      case "/status":
        return reply(chatId, statusText());
      case "/geocode": {
        if (!rest)
          return reply(chatId, "📍 <b>Geocode</b>\n\nCara pakai:\n1. Kirim lokasi (tombol 📎 → Location) → bot membalas alamat lengkapnya\n2. Cari tempat: <code>.geocode alun-alun kediri</code> → bot mengirim titik lokasinya");
        return geocodeSearch(msg, rest);
      }
      case "/dns": {
        const domain = (args[0] || "").replace(/^https?:\/\//, "").split("/")[0];
        const type = (args[1] || "A").toUpperCase();
        if (!domain)
          return reply(chatId, "Format: <code>.dns google.com</code> atau <code>.dns google.com MX</code>");
        const data = await doh(domain, type);
        const answers = data.Answer || [];
        if (!answers.length)
          return reply(chatId, `🌐 <b>DNS ${esc(type)}</b> ${esc(domain)}\n\nTidak ada record ditemukan.`);
        const lines = answers.map((a) => `• <code>${esc(a.data)}</code> <i>(TTL ${a.TTL})</i>`);
        return reply(chatId, `🌐 <b>DNS ${esc(type)}</b> ${esc(domain)}\n\n` + lines.join("\n"));
      }
      case "/ip": {
        const host = (args[0] || "").replace(/^https?:\/\//, "").split("/")[0];
        if (!host) return reply(chatId, "Format: <code>.ip google.com</code>");
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
          const data = await doh(host.split(".").reverse().join(".") + ".in-addr.arpa", "PTR");
          const ptr = data.Answer?.[0]?.data;
          return reply(chatId, `📍 <b>${esc(host)}</b>\nPTR: ${ptr ? "<code>" + esc(ptr) + "</code>" : "tidak ada"}`);
        }
        const [a, aaaa] = await Promise.all([doh(host, "A"), doh(host, "AAAA")]);
        const lines = [
          ...(a.Answer || []).map((x) => "A: <code>" + esc(x.data) + "</code>"),
          ...(aaaa.Answer || []).map((x) => "AAAA: <code>" + esc(x.data) + "</code>"),
        ];
        return reply(
          chatId,
          `📍 <b>${esc(host)}</b>\n` + (lines.length ? lines.join("\n") : "Tidak ter-resolve."),
        );
      }
      case "/ping": {
        const host = (args[0] || "").replace(/^https?:\/\//, "").split("/")[0];
        if (!host) return reply(chatId, "Format: <code>.ping google.com</code>");
        const started = Date.now();
        let status = null;
        let error = null;
        try {
          const res = await fetchFn("https://" + host + "/", { method: "HEAD", redirect: "manual" });
          status = res.status;
        } catch (e) {
          error = e.message;
        }
        const ms = Date.now() - started;
        if (error)
          return reply(chatId, `🏓 <b>Ping ${esc(host)}</b>\n❌ Gagal: ${esc(error)}\n⏱️ ${ms} ms`);
        return reply(
          chatId,
          `🏓 <b>Ping ${esc(host)}</b>\n✅ Hidup (HTTP ${status})\n⏱️ Waktu respons: <b>${ms} ms</b>\n<i>Dari edge Cloudflare, bukan ICMP.</i>`,
        );
      }
      case "/subnet": {
        const result = subnetCalc(args[0] || "");
        if (!result)
          return reply(chatId, "Format: <code>.subnet 192.168.1.0/24</code>");
        return reply(
          chatId,
          `🧮 <b>Subnet ${esc(args[0])}</b>\n\n` +
            `Network: <code>${result.network}/${result.prefix}</code>\n` +
            `Netmask: <code>${result.netmask}</code>\n` +
            `Broadcast: <code>${result.broadcast}</code>\n` +
            `Range host: <code>${result.first}</code> – <code>${result.last}</code>\n` +
            `Total alamat: <b>${result.total.toLocaleString("id-ID")}</b>\n` +
            `Host usable: <b>${result.usable.toLocaleString("id-ID")}</b>`,
        );
      }
      case "/feedback": {
        if (env.LOGS)
          await env.LOGS.put("feedback:state:" + msg.from.id, JSON.stringify({ chat_id: chatId }), { expirationTtl: 600 });
        return reply(chatId, "📝 Masukkan feedback kamu\n\nKetik saran/kritikmu di pesan berikutnya, atau ketik <code>batal</code>.");
      }
      case "/q":
      case "/quotly": {
        const target = msg.reply_to_message;
        const text = (target?.text || target?.caption || rest || "").trim();
        if (!text)
          return reply(chatId, "💬 Reply pesan lalu ketik <code>.q</code>, atau <code>.q teksnya</code>.");
        const author = target?.from
          ? [target.from.first_name, target.from.last_name].filter(Boolean).join(" ")
          : [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(" ");
        const svgUrl = "https://wortifubot.wortifu.workers.dev/quote.svg?t=" + encodeURIComponent(text) + "&n=" + encodeURIComponent(author || "wortifubot");
        const pngUrl = "https://wsrv.nl/?url=" + encodeURIComponent(svgUrl) + "&output=webp&w=512";
        return send({
          method: "sendSticker",
          chat_id: chatId,
          sticker: pngUrl,
          reply_to_message_id: msg.message_id,
        });
      }
      case "/stiker":
        return makeSticker(msg);
      case "/toimg": {
        const sticker = msg.reply_to_message?.sticker;
        if (!sticker)
          return reply(chatId, "🖼️ Reply stiker dengan <code>.toimg</code> untuk mengubahnya jadi gambar.");
        if (sticker.is_animated || sticker.is_video)
          return reply(chatId, "❌ Stiker animasi/video belum didukung, hanya stiker statis.");
        return send({
          method: "sendPhoto",
          chat_id: chatId,
          photo: sticker.file_id,
          caption: "🖼️ Stiker jadi gambar",
        });
      }

      case "/exif": {
        const docFile = msg.reply_to_message?.document;
        const photo = msg.reply_to_message?.photo;
        if (!docFile && !photo)
          return reply(chatId, "📷 Kirim foto sebagai <b>file/dokumen</b>, lalu reply dengan <code>.exif</code>.");
        if (!env.BOT_TOKEN) return reply(chatId, "⚠️ Baca EXIF butuh BOT_TOKEN.");
        const fileId = docFile ? docFile.file_id : photo[photo.length - 1].file_id;
        const bytes = await downloadTelegramFile(fileId);
        if (!bytes) return reply(chatId, "❌ File tidak bisa diambil dari Telegram.");
        const rows = exifRows(parseExif(bytes));
        if (!rows)
          return reply(chatId, "📷 Tidak ada EXIF di file ini." + (photo ? "\n<i>Foto biasa EXIF-nya dibuang Telegram — kirim sebagai file/dokumen.</i>" : ""));
        const html =
          "<p><b>📷 Metadata EXIF</b></p>" +
          "<details close><summary>Lihat detail (" + rows.length + " data)</summary>" +
          '<table border="1"><tr><th>Data</th><th>Isi</th></tr>' +
          rows.map((r) => "<tr><td>" + esc(r[0]) + "</td><td><code>" + esc(r[1]) + "</code></td></tr>").join("") +
          "</table></details>";
        const fallback = "📷 <b>Metadata EXIF</b>\n\n" + rows.map((r) => r[0] + ": <code>" + esc(r[1]) + "</code>").join("\n");
        return sendRich(chatId, msg.message_id, html, fallback);
      }
      case "/editexif": {
        if (!env.LOGS) return reply(chatId, "⚠️ Edit EXIF butuh KV LOGS.");
        await env.LOGS.put(
          "editexif:" + msg.from.id,
          JSON.stringify({ step: "location", values: {}, awaitingPhoto: false }),
        );
        return reply(
          chatId,
          "✏️ <b>Edit EXIF</b>\nTemplate (merek, model, software, ISO, aperture, dll.) diisi otomatis.\nKamu cukup isi 2 hal:\n\n📍 <b>1. Kirim lokasi</b> (tombol 📎 → Location)\n⏰ 2. Waktu foto HH:MM\n🖼️ 3. Foto sebagai file\n\nKetik <code>batal</code> kapan pun untuk membatalkan.",
        );
      }


      case "/poll": {
        const parts = rest.split("|").map((x) => x.trim()).filter(Boolean);
        if (parts.length < 3)
          return reply(chatId, "📊 Format: <code>.poll Pertanyaan? | Opsi 1 | Opsi 2</code>\nMinimal 2 opsi, maksimal 10.");
        if (!env.LOGS) return reply(chatId, "⚠️ Poll butuh KV LOGS.");
        const poll = {
          question: parts[0],
          options: parts.slice(1, 11),
          votes: {},
          creator: msg.from.id,
          closed: false,
        };
        const pollId = Math.random().toString(36).slice(2, 8);
        await env.LOGS.put("poll:" + pollId, JSON.stringify(poll), { expirationTtl: 7 * 24 * 3600 });
        return reply(chatId, pollText(poll), { reply_markup: pollKeyboard(pollId, poll) });
      }
      case "/suit":
        return reply(chatId, "✊✋✌️ <b>Suit!</b> Pilih jagoanmu:", {
          reply_markup: suitKeyboard(msg.from?.id),
        });
      case "/tebak": {
        if (!env.LOGS) return reply(chatId, "⚠️ Game butuh KV LOGS.");
        const existing = await env.LOGS.get("game:tebak:" + chatId, "json").catch(() => null);
        if (existing && rest.trim().toLowerCase() !== "baru")
          return reply(chatId, `🎯 Tebak angka masih berjalan (${existing.attempts} tebakan). Kirim angka 1–100, atau <code>.tebak baru</code> untuk ulang.`);
        await env.LOGS.put(
          "game:tebak:" + chatId,
          JSON.stringify({ n: 1 + Math.floor(Math.random() * 100), attempts: 0 }),
        );
        return reply(chatId, "🎯 <b>Tebak angka 1–100!</b> Kirim tebakanmu sebagai angka.");
      }
      case "/math": {
        if (!env.LOGS) return reply(chatId, "⚠️ Game butuh KV LOGS.");
        const ops = ["+", "-", "×"];
        const op = ops[Math.floor(Math.random() * ops.length)];
        let a = 2 + Math.floor(Math.random() * 48);
        let b = 2 + Math.floor(Math.random() * 48);
        if (op === "×") { a = 2 + Math.floor(Math.random() * 11); b = 2 + Math.floor(Math.random() * 11); }
        if (op === "-" && b > a) [a, b] = [b, a];
        const answer = op === "+" ? a + b : op === "-" ? a - b : a * b;
        const expr = `${a} ${op} ${b}`;
        await env.LOGS.put("game:math:" + chatId, JSON.stringify({ answer, expr }));
        return reply(chatId, `🧮 <b>Kuis matematika!</b>\nBerapa <code>${expr}</code> ?\n<i>Jawab dengan angka, yang benar duluan +10 poin.</i>`);
      }
      case "/hangman": {
        if (!env.LOGS) return reply(chatId, "⚠️ Game butuh KV LOGS.");
        const existing = await env.LOGS.get("game:hangman:" + chatId, "json").catch(() => null);
        if (existing && rest.trim().toLowerCase() !== "baru")
          return reply(chatId, hangmanText(existing) + "\n\n<i><code>.hangman baru</code> untuk kata baru.</i>");
        const [word, category, hint] = HANGMAN_WORDS[Math.floor(Math.random() * HANGMAN_WORDS.length)];
        const g = { word, category, hint, guessed: [], wrong: [], lives: 6 };
        await env.LOGS.put("game:hangman:" + chatId, JSON.stringify(g));
        return reply(chatId, hangmanText(g));
      }
      case "/skor": {
        if (!env.LOGS) return reply(chatId, "⚠️ Skor butuh KV LOGS.");
        const listed = await env.LOGS.list({ prefix: `score:${chatId}:` });
        const rows = (
          await Promise.all(listed.keys.map((k) => env.LOGS.get(k.name, "json").catch(() => null)))
        ).filter(Boolean).sort((x, y) => y.points - x.points).slice(0, 10);
        if (!rows.length) return reply(chatId, "🏆 Belum ada skor. Main <code>.suit</code>, <code>.tebak</code>, atau <code>.math</code> dulu!");
        const medals = ["🥇", "🥈", "🥉"];
        return reply(
          chatId,
          "🏆 <b>Papan skor</b>\n\n" +
            rows.map((r, i) => `${medals[i] || "•"} ${esc(r.name)} — <b>${r.points}</b> poin`).join("\n"),
        );
      }
      case "/afk": {
        if (!env.LOGS) return reply(chatId, "⚠️ AFK butuh KV LOGS.");
        const reason = rest.trim();
        await env.LOGS.put(
          "afk:" + msg.from.id,
          JSON.stringify({
            reason: reason || null,
            ts: Date.now(),
            name: [msg.from.first_name, msg.from.last_name].filter(Boolean).join(" "),
            username: msg.from.username || null,
          }),
        );
        return reply(
          chatId,
          `💤 <a href="tg://user?id=${msg.from.id}">${esc(msg.from.first_name)}</a> sekarang AFK${reason ? ": " + esc(reason) : ""}.`,
        );
      }
      case "/unafk": {
        if (!env.LOGS) return reply(chatId, "⚠️ AFK butuh KV LOGS.");
        const existing = await env.LOGS.get("afk:" + msg.from.id, "json").catch(() => null);
        await env.LOGS.delete("afk:" + msg.from.id);
        return reply(
          chatId,
          existing
            ? `👋 <a href="tg://user?id=${msg.from.id}">${esc(msg.from.first_name)}</a> sudah kembali! AFK selama ${afkDuration(existing.ts)}.`
            : "Kamu tidak sedang AFK.",
        );
      }
      case "/kick":
      case "/ban":
      case "/unban":
      case "/mute":
      case "/unmute":
      case "/warn":
      case "/warns":
      case "/unwarn":
      case "/purge":
        return moderation(msg, cmd.slice(1), rest);

      case "/maintenance": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const on = /^(on|1|nyala)$/i.test(args[0] || "");
        const off = /^(off|0|mati)$/i.test(args[0] || "");
        if (!on && !off) return reply(chatId, "🛠️ Format: <code>.maintenance on</code> / <code>.maintenance off</code>");
        if (on) await env.LOGS.put("config:maintenance", "1");
        else await env.LOGS.delete("config:maintenance");
        configCache.at = 0;
        return reply(chatId, on ? "🛠️ Mode maintenance <b>AKTIF</b>. Pengguna lain akan dibalas pesan maintenance." : "✅ Mode maintenance <b>nonaktif</b>. Bot normal lagi.");
      }
      case "/banuser":
      case "/unbanuser": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const target = (args[0] || "").replace(/\D/g, "");
        if (!target) return reply(chatId, "🚫 Format: <code>.banuser ID</code>");
        if (ADMIN_IDS.includes(Number(target))) return reply(chatId, "😅 Admin tidak bisa diban.");
        if (cmd === "/banuser") await env.LOGS.put("banuser:" + target, "1");
        else await env.LOGS.delete("banuser:" + target);
        return reply(chatId, cmd === "/banuser" ? `🚫 Pengguna <code>${target}</code> diblokir dari bot.` : `✅ Blokir pengguna <code>${target}</code> dibuka.`);
      }
      case "/toggle": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const cfg = await loadConfig();
        const name = (args[0] || "").toLowerCase().replace(/^[./!$]/, "");
        if (!name || name === "list")
          return reply(chatId, "🔀 Fitur dimatikan: " + (cfg.disabled.length ? cfg.disabled.map((d) => "<code>." + esc(d) + "</code>").join(", ") : "(tidak ada)") + "\nFormat: <code>.toggle qr</code>");
        const disabled = cfg.disabled.includes(name)
          ? cfg.disabled.filter((d) => d !== name)
          : [...cfg.disabled, name];
        await env.LOGS.put("config:disabled", JSON.stringify(disabled));
        configCache.at = 0;
        return reply(chatId, disabled.includes(name) ? `🔀 <code>.${esc(name)}</code> dimatikan.` : `✅ <code>.${esc(name)}</code> dinyalakan lagi.`);
      }
      case "/setwelcome": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        if (!rest) return reply(chatId, "👋 Format: <code>.setwelcome Halo {fullname} di {groupname}, total {total}</code>\n<code>.setwelcome reset</code> untuk bawaan.");
        if (/^reset$/i.test(rest)) await env.LOGS.delete("config:welcome");
        else await env.LOGS.put("config:welcome", rest);
        configCache.at = 0;
        return reply(chatId, /^reset$/i.test(rest) ? "👋 Welcome kembali ke bawaan." : "👋 Teks welcome diperbarui.");
      }
      case "/testerror": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "🚫 anda dilarang");
        throw new Error("Contoh error untuk tes notifikasi");
      }
      case "/dbsize": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "🚫 anda dilarang");
        let kvKeys = 0, cursor;
        do {
          const listed = await env.LOGS.list({ limit: 1000, cursor }).catch(() => ({ keys: [], list_complete: true }));
          kvKeys += listed.keys.length;
          cursor = listed.list_complete ? null : listed.cursor;
        } while (cursor);
        let d1Rows = "-";
        if (env.MIKROTIK_DB) {
          const r = await env.MIKROTIK_DB.prepare("SELECT COUNT(*) AS c FROM mikrotik_samples").first().catch(() => null);
          if (r) d1Rows = r.c;
        }
        const html =
          "<p><b>🗄️ Database Bot</b></p><p>Tempat bot menyimpan data. Semua masih aman, jauh dari batas gratis Cloudflare.</p>" +
          '<table border="1">' +
          "<tr><th>Penyimpanan</th><th>Isinya</th><th>Batas Gratis</th></tr>" +
          "<tr><td>📝 Log & data bot</td><td><code>" + kvKeys + " data</code></td><td>Tulis maks 1.000/hari</td></tr>" +
          "<tr><td>📡 Data Mikrotik</td><td><code>" + d1Rows + " catatan</code></td><td>Tulis maks 100rb/hari</td></tr>" +
          "<tr><td>🤖 Bot-nya sendiri</td><td><code>Online</code></td><td>Maks 100rb pesan/hari</td></tr>" +
          "</table>" +
          "<p><i>Batas harian dihitung ulang tiap jam 07.00 pagi WIB. Kalau batas tulis log tercapai, bot tetap jalan, cuma log berhenti dicatat sampai besok.</i></p>";
        if (env.BOT_TOKEN) {
          const rich = await tg("sendRichMessage", { chat_id: chatId, rich_message: { html } }).catch(() => null);
          if (rich && rich.ok) return null;
        }
        return reply(chatId, "🗄️ <b>Ukuran Database</b>\n\nKV LOGS: <b>" + kvKeys + "</b> key\nD1 Mikrotik: <b>" + d1Rows + "</b> baris");
      }
      case "/stats": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const entries = await getLogEntries();
        const day = entries.filter((e) => Date.now() - e.ts < 86400000);
        const countBy = (arr, fn) => {
          const m = {};
          for (const e of arr) m[fn(e)] = (m[fn(e)] || 0) + 1;
          return Object.entries(m).sort((a, b) => b[1] - a[1]);
        };
        const top = countBy(entries, (e) => e.action).slice(0, 5)
          .map(([k, v]) => `• <code>${esc(k)}</code> ×${v}`).join("\n");
        return reply(chatId,
          `📈 <b>Statistik Wortifubot</b>\n\n` +
          `24 jam: ${day.length} aktivitas · ${new Set(day.map((e) => e.user_id)).size} pengguna\n` +
          `30 hari: ${entries.length} aktivitas · ${new Set(entries.map((e) => e.user_id)).size} pengguna\n\n` +
          `<b>Command terpopuler:</b>\n${top || "-"}`);
      }
      case "/users": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const entries = await getLogEntries();
        const seen = new Map();
        for (const e of entries) if (!seen.has(e.user_id)) seen.set(e.user_id, e);
        const lines = [...seen.values()].slice(0, 20).map((e) =>
          `• ${esc(e.name || "-")}${e.username ? " @" + esc(e.username) : ""} <code>${e.user_id}</code> · ${esc(e.action)}`);
        return reply(chatId, "👤 <b>Pengguna terakhir</b>\n\n" + (lines.join("\n") || "Belum ada data."));
      }
      case "/userinfo": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const target = Number((args[0] || "").replace(/\D/g, ""));
        if (!target) return reply(chatId, "👤 Format: <code>.userinfo ID</code>");
        const entries = (await getLogEntries()).filter((e) => e.user_id === target);
        if (!entries.length) return reply(chatId, "👤 Tidak ada riwayat untuk ID itu (30 hari).");
        const e = entries[0];
        const banned = env.LOGS ? await env.LOGS.get("banuser:" + target).catch(() => null) : null;
        return reply(chatId,
          `👤 <b>${esc(e.name || "-")}</b>${e.username ? " @" + esc(e.username) : ""}\n` +
          `ID: <code>${target}</code>${banned ? " · 🚫 diblokir" : ""}\n` +
          `Aktivitas 30 hari: ${entries.length}\n` +
          `Terakhir: ${esc(e.action)} · ${new Date(e.ts).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`);
      }
      case "/groups": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const listed = env.LOGS ? await env.LOGS.list({ prefix: "group:", limit: 100 }) : { keys: [] };
        const groups = (await Promise.all(listed.keys.map((k) => env.LOGS.get(k.name, "json").catch(() => null))))
          .filter((g) => g && g.status !== "left" && g.status !== "kicked");
        if (!groups.length) return reply(chatId, "👥 Belum ada grup tercatat.");
        const lines = groups.map((g) => `• <b>${esc(g.title || g.chat_id)}</b> <code>${g.chat_id}</code> · ${esc(g.type)}`);
        return reply(chatId, "👥 <b>Grup yang diikuti bot</b>\n\n" + lines.join("\n") + "\n\nTekan tombol untuk keluar:", {
          reply_markup: { inline_keyboard: groups.slice(0, 10).map((g) => [{
            text: "👋 Keluar: " + (g.title || g.chat_id),
            callback_data: "admin:leave:" + g.chat_id + ":u" + msg.from.id,
            style: "danger",
          }]) },
        });
      }
      case "/exportlog": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const entries = await getLogEntries();
        const csv = "waktu,user_id,nama,username,aksi,chat_type,chat_id,chat_title\n" + entries.map((e) =>
          [new Date(e.ts).toISOString(), e.user_id, e.name || "", e.username || "", e.action, e.chat_type, e.chat_id || "", e.chat_title || ""]
            .map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(",")).join("\n");
        return sendFile(chatId, "wortifubot-log.csv", csv, `📥 ${entries.length} baris log`);
      }
      case "/clearlogs": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        let deleted = 0;
        for (let page = 0; page < 5; page++) {
          const listed = await env.LOGS.list({ prefix: "log:", limit: 1000 });
          if (!listed.keys.length) break;
          await Promise.all(listed.keys.map((k) => env.LOGS.delete(k.name)));
          deleted += listed.keys.length;
          if (listed.list_complete) break;
        }
        return reply(chatId, `🧹 ${deleted} log dihapus.`);
      }
      case "/backup": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const data = {};
        for (const prefix of ["warn:", "score:", "afk:", "poll:", "group:", "config:", "notes", "banuser:"]) {
          const listed = await env.LOGS.list({ prefix, limit: 1000 });
          for (const k of listed.keys) data[k.name] = await env.LOGS.get(k.name).catch(() => null);
        }
        return sendFile(chatId, "wortifubot-backup.json", JSON.stringify(data, null, 2), `💾 Backup ${Object.keys(data).length} kunci KV`);
      }
      case "/webhook": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        if (/^fix$/i.test(args[0] || "")) {
          const res = await tg("setWebhook", {
            url: "https://wortifubot.wortifu.workers.dev/webhook",
            secret_token: env.WEBHOOK_SECRET,
            allowed_updates: ["message", "callback_query", "inline_query", "my_chat_member"],
          }).catch(() => null);
          return reply(chatId, res && res.ok ? "🔗 Webhook dipasang ulang ✅" : "❌ Gagal memasang webhook.");
        }
        const info = await tg("getWebhookInfo", {}).catch(() => null);
        const r = info?.result || {};
        return reply(chatId,
          `🔗 <b>Webhook</b>\nURL: <code>${esc(r.url || "-")}</code>\n` +
          `Pending: ${r.pending_update_count ?? "-"}\n` +
          (r.last_error_message ? `Error terakhir: ${esc(r.last_error_message)}\n` : "") +
          `\n<code>.webhook fix</code> untuk pasang ulang.`);
      }
      case "/note":
      case "/notes":
      case "/delnote": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const notes = (await env.LOGS.get("notes", "json").catch(() => null)) || [];
        if (cmd === "/note") {
          if (!rest) return reply(chatId, "📝 Format: <code>.note teks</code>");
          notes.push({ text: rest, at: Date.now() });
          await env.LOGS.put("notes", JSON.stringify(notes));
          return reply(chatId, `📝 Catatan #${notes.length} disimpan.`);
        }
        if (cmd === "/delnote") {
          const idx = parseInt(args[0], 10) - 1;
          if (!(idx >= 0 && idx < notes.length)) return reply(chatId, "📝 Format: <code>.delnote nomor</code>");
          notes.splice(idx, 1);
          await env.LOGS.put("notes", JSON.stringify(notes));
          return reply(chatId, "🗑️ Catatan dihapus.");
        }
        return reply(chatId, "📝 <b>Catatan admin</b>\n\n" + (notes.length
          ? notes.map((n, i) => `${i + 1}. ${esc(n.text)}`).join("\n")
          : "Belum ada catatan. <code>.note teks</code> untuk menambah."));
      }
      case "/bcat": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const m = rest.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}):(\d{2})\s+([\s\S]+)$/);
        if (!m) return reply(chatId, "⏰ Format: <code>.bcat 2026-12-29 08:00 teks broadcast</code> (WIB)");
        const at = Date.parse(m[1] + "T" + m[2] + ":" + m[3] + ":00+07:00");
        if (!(at > Date.now())) return reply(chatId, "⏰ Waktunya sudah lewat.");
        const id = Date.now().toString(36);
        await env.LOGS.put("bcqueue:" + id, JSON.stringify({ at, text: m[4] }));
        return reply(chatId, `⏰ Broadcast dijadwalkan ${m[1]} ${m[2]}:${m[3]} WIB (id <code>${id}</code>).\nTerkirim saat ada aktivitas bot setelah waktunya.`);
      }
      case "/bcqueue": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const listed = await env.LOGS.list({ prefix: "bcqueue:", limit: 20 });
        const items = await Promise.all(listed.keys.map(async (k) => ({
          id: k.name.slice(8),
          ...(await env.LOGS.get(k.name, "json").catch(() => ({}))),
        })));
        if (!items.length) return reply(chatId, "⏰ Antrean broadcast kosong.");
        return reply(chatId, "⏰ <b>Antrean broadcast</b>\n\n" + items.map((i) =>
          `• <code>${i.id}</code> · ${new Date(i.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}\n  ${esc((i.text || "").slice(0, 80))}`).join("\n") +
          "\n\n<code>.bcdel id</code> untuk membatalkan.");
      }
      case "/bcdel": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        if (!args[0]) return reply(chatId, "⏰ Format: <code>.bcdel id</code>");
        await env.LOGS.delete("bcqueue:" + args[0]);
        return reply(chatId, "🗑️ Broadcast terjadwal dibatalkan.");
      }
      case "/mikrotik":
      case "/mt": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        if (msg.chat.type !== "private")
          return reply(chatId, "📡 Status Mikrotik khusus private chat admin.");
        if (!env.MIKROTIK_DB) return reply(chatId, "⚠️ Monitor Mikrotik butuh D1 MIKROTIK_DB.");
        await mikrotikSchema(env);
        const device = (args[0] || "").trim();
        const row = device
          ? await env.MIKROTIK_DB.prepare(
              "SELECT * FROM mikrotik_samples WHERE device = ? ORDER BY received_at DESC LIMIT 1",
            ).bind(device).first().catch(() => null)
          : await env.MIKROTIK_DB.prepare(
              "SELECT * FROM mikrotik_samples ORDER BY received_at DESC LIMIT 1",
            ).first().catch(() => null);
        let stats = null;
        if (row) {
          stats = await env.MIKROTIK_DB.prepare(
            "SELECT COUNT(*) AS samples, MAX(cpu_load) AS cpu_max FROM mikrotik_samples" +
              " WHERE device = ? AND received_at >= ?",
          ).bind(row.device, Date.now() - 24 * 3600 * 1000).first().catch(() => null);
        }
        return reply(chatId, mikrotikStatusText(row, stats));
      }
      case "/fokres": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "<code>you are not wortifu</code>");
        const customers = await fokresLoad();
        return reply(chatId, fokresText(customers), {
          reply_markup: fokresKeyboard(customers, msg.from.id),
        });
      }
      case "/bc": {
        if (msg.reply_to_message) return broadcast(msg, "copy");
        if (!rest)
          return reply(
            chatId,
            "📢 <b>Broadcast</b> (admin)\n\n" +
              "• Reply pesan + <code>.bc</code>\n" +
              "• Foto dengan caption <code>.bc teks</code>\n" +
              "• <code>.bc teks</code>",
          );
        return broadcast(msg, "text", rest);
      }
      case "/json": {
        const replied = msg.reply_to_message;
        if (!replied) {
          return reply(
            chatId,
            "Reply pesan yang mau dilihat struktur JSON-nya dengan perintah <code>.json</code>.",
          );
        }
        const json = JSON.stringify(replied, null, 2);
        if (json.length <= 3800) {
          return reply(chatId, "<pre>" + esc(json) + "</pre>");
        }
        if (!env.BOT_TOKEN) return reply(chatId, "<pre>" + esc(json.slice(0, 3800)) + "\n…</pre>");
        const form = new FormData();
        form.append("chat_id", String(chatId));
        form.append("caption", "🧾 Struktur JSON pesan");
        form.append(
          "document",
          new Blob([json], { type: "application/json" }),
          "message.json",
        );
        await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`, {
          method: "POST",
          body: form,
        });
        return null;
      }
      case "/donate":
        return sendDonate(chatId, null, msg.from?.id);
      case "/privacy":
        return reply(chatId, privacyText(), {
          reply_markup: backKeyboard(msg.from?.id),
        });
      case "/qr": {
        if (!rest)
          return reply(chatId, "Kirim teks setelah perintah.\nContoh: <code>/qr halo dunia</code>");
        const url =
          "https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=10&data=" +
          encodeURIComponent(rest);
        if (env.BOT_TOKEN) {
          // Telegram tidak bisa fetch api.qrserver.com langsung; Worker ambil
          // gambarnya lalu upload sebagai file.
          const img = await fetchFn(url).catch(() => null);
          if (img?.ok) {
            const form = new FormData();
            form.append("chat_id", String(chatId));
            form.append("photo", new Blob([await img.arrayBuffer()], { type: "image/png" }), "qr.png");
            form.append("caption", "QR untuk:\n<code>" + esc(rest.slice(0, 900)) + "</code>");
            form.append("parse_mode", "HTML");
            form.append("reply_parameters", JSON.stringify({ message_id: msg.message_id, allow_sending_without_reply: true }));
            const sent = await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendPhoto`, {
              method: "POST",
              body: form,
            }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));
            if (sent?.ok) return null;
            return reply(chatId, "❌ QR gagal terkirim: <code>" + esc(sent?.description || "unknown") + "</code>");
          }
          return reply(chatId, "❌ Server QR tidak bisa dihubungi, coba lagi sebentar.");
        }
        return send({
          method: "sendPhoto",
          chat_id: chatId,
          photo: url,
          caption: "QR untuk:\n<code>" + esc(rest.slice(0, 900)) + "</code>",
          parse_mode: "HTML",
        });
      }
      case "/qris": {
        if (!ADMIN_IDS.includes(msg.from?.id)) return reply(chatId, "🚫 Command ini khusus admin.");
        if (!env.QRIS_PAYLOAD) return reply(chatId, "❌ QRIS belum dikonfigurasi (secret QRIS_PAYLOAD kosong).");
        const amount = Number(rest.replace(/[^0-9]/g, ""));
        if (!amount || amount < 1) {
          return reply(chatId, "Format:\n<code>.qris 150000</code>");
        }
        let payload;
        try { payload = qrisDynamic(env.QRIS_PAYLOAD, amount); }
        catch (e) { return reply(chatId, "❌ QRIS gagal dibuat: " + esc(e.message)); }
        const rp = "Rp" + amount.toLocaleString("id-ID");
        const caption =
          "🧾 QRIS Semampir Indah tbk\n" +
          "Nominal: " + rp;
        const url =
          "https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=10&data=" +
          encodeURIComponent(payload);
        if (!env.BOT_TOKEN) return reply(chatId, "⚠️ Fitur QRIS butuh BOT_TOKEN di Worker.");
        const frameUrl =
          "https://wsrv.nl/?url=" +
          encodeURIComponent("wortifubot.wortifu.workers.dev/qris-frame.svg?amt=" + amount + "&v=2") +
          "&output=png&w=800";
        let img = await fetchFn(frameUrl).catch(() => null);
        if (!img?.ok) img = await fetchFn(url).catch(() => null);
        if (!img?.ok) return reply(chatId, "❌ Server QR tidak bisa dihubungi, coba lagi sebentar.");
        const form = new FormData();
        form.append("chat_id", String(chatId));
        form.append("photo", new Blob([await img.arrayBuffer()], { type: "image/png" }), "qris.png");
        form.append("caption", caption);
        form.append("parse_mode", "HTML");
        form.append("reply_parameters", JSON.stringify({ message_id: msg.message_id, allow_sending_without_reply: true }));
        const sent = await fetchFn(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendPhoto`, {
          method: "POST", body: form,
        }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));
        if (sent?.ok) return null;
        return reply(chatId, "❌ QRIS gagal terkirim: <code>" + esc(sent?.description || "unknown") + "</code>");
      }
      case "/readqr": {
        const replied = msg.reply_to_message;
        if (!replied?.photo) {
          return reply(
            chatId,
            "Reply foto yang berisi QR code dengan perintah <code>/readqr</code>.",
          );
        }
        if (!env.BOT_TOKEN) return reply(chatId, "⚠️ Fitur read QR butuh BOT_TOKEN di Worker.");
        const photo = replied.photo[replied.photo.length - 1];
        const fileRes = await tg("getFile", { file_id: photo.file_id });
        const filePath = fileRes?.result?.file_path;
        if (!filePath) return reply(chatId, "❌ Foto tidak bisa diambil dari Telegram.");
        const fileRes2 = await fetchFn(
          "https://api.telegram.org/file/bot" + env.BOT_TOKEN + "/" + filePath,
        );
        const blob = await fileRes2.blob();
        const form = new FormData();
        form.append("file", blob, "qr.jpg");
        const decodeRes = await fetchFn("https://api.qrserver.com/v1/read-qr-code/", {
          method: "POST",
          body: form,
        });
        const decoded = await decodeRes.json().catch(() => null);
        const symbol = decoded?.[0]?.symbol?.[0];
        if (symbol?.data) {
          return reply(chatId, "🔍 <b>Hasil QR:</b>\n\n<code>" + esc(symbol.data) + "</code>");
        }
        return reply(
          chatId,
          "❌ QR code tidak terbaca" + (symbol?.error ? ": " + esc(symbol.error) : "."),
        );
      }
      case "/ocr": {
        const src = msg.photo ? msg : msg.reply_to_message;
        const photo = src?.photo?.[src.photo.length - 1];
        const docImg =
          src?.document && /^image\//.test(src.document.mime_type || "") ? src.document : null;
        if (!photo && !docImg) {
          return reply(
            chatId,
            "Reply foto dengan perintah <code>.ocr</code>, atau kirim foto dengan caption <code>.ocr</code>.",
          );
        }
        if (!env.BOT_TOKEN) return reply(chatId, "⚠️ Fitur OCR butuh BOT_TOKEN di Worker.");
        try {
          const fileRes = await tg("getFile", { file_id: (photo || docImg).file_id });
          const filePath = fileRes?.result?.file_path;
          if (!filePath) return reply(chatId, "❌ OCR gagal: foto tidak bisa diambil dari Telegram.");
          const dl = await fetchFn(
            "https://api.telegram.org/file/bot" + env.BOT_TOKEN + "/" + filePath,
          );
          if (!dl.ok) return reply(chatId, `❌ OCR gagal: unduh foto HTTP ${dl.status}.`);
          const blob = await dl.blob();
          const filename = filePath.split("/").pop() || "image.jpg";
          const { text, language } = await lensOcr(fetchFn, blob, filename);
          if (!text) return reply(chatId, "🔤 OCR selesai, tapi tidak ada teks yang terbaca di foto itu.");
          const shown = text.length > 3500 ? text.slice(0, 3500) + "\n…(dipotong)" : text;
          return reply(
            chatId,
            "🔤 <b>Hasil OCR</b>" + (language ? ` (${esc(language)})` : "") + ":\n\n<code>" + esc(shown) + "</code>",
          );
        } catch (e) {
          return reply(chatId, "❌ OCR gagal: " + esc(e.message || String(e)));
        }
      }
      case "/scc": {
        // .scc <ticketid> <nd> -> Instant SCC (match[1]=ticket, match[2]=nd)
        const ticket = args[0] || "";
        const nd = args[1] || "";
        if (!ticket || !nd) {
          return reply(chatId, "Format:\n<code>.scc INC56481248 152610238777</code>");
        }
        const sccUrl =
          "https://scc.telkom.co.id/CloseTicket.Internet/Check_embededev/?ticketId=" +
          encodeURIComponent(ticket) +
          "&nd=" +
          encodeURIComponent(nd);
        const tscUrl = "https://tsc.infomedia.co.id/pages/check";
        const html =
          "<p><b>⚡ Instant SCC Generated</b></p>" +
          "<table border=\"1\">" +
          "<tr><th>Field</th><th>Value</th></tr>" +
          "<tr><td>🎫 Ticket ID</td><td><code>" + esc(ticket) + "</code></td></tr>" +
          "<tr><td>📞 ND</td><td><code>" + esc(nd) + "</code></td></tr>" +
          "</table>" +
          btnRow(btn("🔗 Buka SCC Telkom", sccUrl, "success")) +
          btnRow(btn("🔍 Cek di TSC Infomedia", tscUrl, "secondary"));
        if (env.BOT_TOKEN) {
          const rich = await tg("sendRichMessage", {
            chat_id: chatId,
            reply_to_message_id: msg.message_id,
            rich_message: { html },
            ...(msg.chat.type === "private" ? { message_effect_id: "5107584321108051014" } : {}),
          }).catch(() => null);
          if (rich && rich.ok) return null;
        }
        return reply(
          chatId,
          `⚡ <b>Instant SCC Generated</b>\n\n` +
            `🎫 Ticket ID: <code>${esc(ticket)}</code>\n` +
            `📞 ND: <code>${esc(nd)}</code>`,
          {
            disable_web_page_preview: true,
            reply_markup: {
              inline_keyboard: [
                [{ text: "🔗 Buka SCC Telkom", style: "success", url: sccUrl }],
                [{ text: "🔍 Cek di TSC Infomedia", style: "primary", url: tscUrl }],
              ],
            },
          },
        );
      }
    }


    // ----- deteksi tiket INC otomatis (private saja) -----
    if (msg.chat.type === "private") {
      const incMatch = text.match(/\bINC\d{6,}\b/i);
      if (incMatch) {
        const ticket = incMatch[0].toUpperCase();
        const ndMatch =
          text.match(/\bND[:\s]*([0-9]{9,14})/i) ||
          text.match(/\b(152[0-9]{9})\b/) ||
          text.match(/\b(035[0-9]{7,9})\b/) ||
          text.match(/\b([0-9]{12})\b/);
        const nd = ndMatch ? ndMatch[1] : null;
        const phoneMatch2 = text.match(/(?:\+?62|0)8\d{8,11}/);
        const phone = phoneMatch2 ? normalizePhone(phoneMatch2[0]) : null;
        const sccUrl = nd
          ? "https://scc.telkom.co.id/CloseTicket.Internet/Check_embededev/?ticketId=" +
            encodeURIComponent(ticket) + "&nd=" + encodeURIComponent(nd)
          : null;
        const tscUrl = "https://tsc.infomedia.co.id/pages/check";
        const rows = [];
        if (sccUrl) rows.push([{ text: "🔗 Buka SCC Telkom", style: "success", url: sccUrl }]);
        rows.push([{ text: "🔍 Cek di TSC Infomedia", style: "primary", url: tscUrl }]);
        if (phone) {
          const display = "0" + phone.slice(2);
          rows.push([{ text: "✳️ WA " + display, style: "success", url: waLink(phone) }]);
          rows.push([
            { text: "SQM/REGULER", style: "primary", url: waLink(phone, TPL.sqm) },
            { text: "UNSPEK", style: "primary", url: waLink(phone, TPL.unspek) },
          ]);
          rows.push([
            { text: "EDU GARANSI", style: "primary", url: waLink(phone, TPL.eduGaransi) },
            { text: "EDU GAMAS", style: "primary", url: waLink(phone, TPL.eduGamas) },
          ]);
          rows.push([
            { text: "REPLACE ONT", style: "primary", url: waLink(phone, TPL.replaceOnt) },
            { text: "PSB", style: "primary", url: waLink(phone, TPL.psb) },
          ]);
        }
        return reply(
          chatId,
          "🎫 <b>Tiket terdeteksi</b>\n\n" +
            `🎫 Ticket ID: <code>${esc(ticket)}</code>\n` +
            (nd ? `📞 ND: <code>${esc(nd)}</code>\n` : "📞 ND: tidak ditemukan di pesan\n") +
            (phone ? `📱 HP pelanggan: <code>0${esc(phone.slice(2))}</code>\n` : "") +
            "\nPaket lengkapnya di bawah 👇",
          { disable_web_page_preview: true, reply_markup: { inline_keyboard: rows } },
        );
      }
    }

    // ----- hears nomor HP -> template WhatsApp -----
    const phoneMatch = text.match(/(?:\+?62|0)8\d{8,11}/);
    if (phoneMatch) {
      const phone = normalizePhone(phoneMatch[0]);
      if (!phone) {
        return reply(
          chatId,
          "❌ Nomor tidak valid.\nKirim nomor dengan format:\n• 08xxxxxxxxxx\n• +628xxxxxxxxxx\n• 628xxxxxxxxxx",
        );
      }
      const display = "0" + phone.slice(2);
      if (env.BOT_TOKEN) {
        const rich = await tg("sendRichMessage", {
          chat_id: chatId,
          reply_to_message_id: msg.message_id,
          rich_message: { html: waRichHtml(phone, display) },
        }).catch(() => null);
        if (rich && rich.ok) return null;
      }
      return send(waFallbackPayload(chatId, phone, display));
    }
    return null;
  } catch (e) {
    const chatId = update.message?.chat?.id || update.callback_query?.message?.chat?.id;
    if (env.BOT_TOKEN) {
      const text = "🚨 <b>Error wortifubot</b>\n\n<code>" +
        esc(String(e?.stack || e).slice(0, 1500)) + "</code>";
      const sent = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: -1001521169676, message_thread_id: 12233, text, parse_mode: "HTML" }),
      }).then((r) => r.json()).catch((err) => ({ ok: false, description: String(err) }));
      if (!sent.ok && env.LOGS)
        await env.LOGS.put("error:last", JSON.stringify({ at: Date.now(), telegram: sent }), { expirationTtl: 86400 }).catch(() => null);
    }
    if (chatId) return reply(chatId, "❌ Error: " + esc(e.message));
    return null;
  }
}


// ---------- Dashboard monitor (/admin) ----------
function logEntry(update) {
  const msg = update.message || update.callback_query?.message;
  const from = update.message?.from || update.callback_query?.from || update.inline_query?.from;
  if (!from) return null;
  let action = "message";
  if (update.inline_query) action = "inline_query";
  else if (update.callback_query) action = "callback:" + (update.callback_query.data || "");
  else if (msg?.text) {
    const first = msg.text.trim().split(/\s+/)[0].toLowerCase().replace(/@\w+$/, "");
    if (/^[./!$][a-z]/.test(first)) action = "/" + first.slice(1);
    else if (/^[.!\/]run\b/i.test(msg.text.trim())) action = ".run";
    else if (/(?:\+?62|0)8\d{8,11}/.test(msg.text)) action = "template-wa";
    else action = "text";
  } else if (msg?.photo) action = "photo";
  return {
    ts: Date.now(),
    user_id: from.id,
    name: [from.first_name, from.last_name].filter(Boolean).join(" "),
    username: from.username || null,
    chat_type: msg?.chat?.type || "inline",
    chat_id: msg?.chat?.id || null,
    chat_title: msg?.chat?.title || null,
    chat_username: msg?.chat?.username || null,
    action,
  };
}

async function recordLog(env, update) {
  if (!env.LOGS) return;
  if (update.my_chat_member) {
    const chat = update.my_chat_member.chat;
    const status = update.my_chat_member.new_chat_member?.status;
    if (chat && (chat.type === "group" || chat.type === "supergroup" || chat.type === "channel")) {
      await env.LOGS.put(
        "group:" + chat.id,
        JSON.stringify({
          chat_id: chat.id,
          title: chat.title || null,
          type: chat.type,
          username: chat.username || null,
          status,
          updated: Date.now(),
        }),
      );
    }
    return;
  }
  const msg = update.message;
  if (msg?.photo && !/^[./!$][a-z]/i.test((msg.caption || "").trim())) {
    const wizard = msg.from
      ? await env.LOGS.get("editexif:" + msg.from.id, "json").catch(() => null)
      : null;
    if (!wizard) return;
  }
  const entry = logEntry(update);
  if (!entry) return;
  const key = "log:" + entry.ts + ":" + Math.random().toString(36).slice(2, 8);
  await env.LOGS.put(key, JSON.stringify(entry), { expirationTtl: 60 * 60 * 24 * 30 });
}

async function sessionToken(env) {
  const data = new TextEncoder().encode("wortifubot-admin:" + (env.ADMIN_PASSWORD || ""));
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function checkAdmin(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const cookie = request.headers.get("cookie") || "";
  const match = cookie.match(/admin_session=([a-f0-9]{64})/);
  if (match && match[1] === (await sessionToken(env))) return true;
  const auth = request.headers.get("authorization") || "";
  if (auth.startsWith("Basic ")) {
    try {
      const decoded = atob(auth.slice(6));
      return decoded.slice(decoded.indexOf(":") + 1) === env.ADMIN_PASSWORD;
    } catch {
      return false;
    }
  }
  return false;
}

function loginHtml(error) {
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wortifubot Monitor — Login</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;background:#0F1C38;color:#f4f4f4;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px}
.card{background:#0B4352;border-radius:20px;padding:28px;width:100%;max-width:360px}
h1{font-size:22px;margin:0 0 6px}.sub{color:#9fb0cc;margin-bottom:18px}
input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #ffffff2a;background:#0F1C38;color:#f4f4f4;margin-bottom:12px;font-size:16px}
button{width:100%;padding:12px;border:0;border-radius:12px;background:linear-gradient(90deg,#157A7A,#FA932C);color:#fff;font-size:16px;font-weight:700;cursor:pointer}
.ic{width:24px;height:24px;vertical-align:-5px;color:#FA932C}
@keyframes fadeUp{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
.card{animation:fadeUp .55s ease both}
button{transition:transform .2s ease,filter .2s ease}button:hover{transform:translateY(-1px);filter:brightness(1.08)}
.err{background:#5c2430;color:#ffb3c1;padding:10px 12px;border-radius:10px;margin-bottom:12px;font-size:14px}
</style></head><body>
<form class="card" method="POST" action="/admin/login">
<h1><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4"/><circle cx="12" cy="4" r="1"/><circle cx="9" cy="14" r="1" fill="currentColor"/><circle cx="15" cy="14" r="1" fill="currentColor"/></svg> Wortifubot Monitor</h1>
<div class="sub">Masuk untuk melihat statistik & log bot.</div>
${error ? '<div class="err">Password salah, coba lagi.</div>' : ""}
<input type="password" name="password" placeholder="Password admin" autocomplete="current-password" required autofocus>
<button type="submit">Masuk</button>
</form></body></html>`;
}

async function kvGetMany(kv, names) {
  // Bulk get: 1 subrequest per 100 key, biar tidak kena limit 50/invocation.
  const out = [];
  for (let i = 0; i < names.length; i += 100) {
    const chunk = names.slice(i, i + 100);
    try {
      const res = await kv.get(chunk, "json");
      if (res instanceof Map) out.push(...chunk.map((n) => res.get(n) ?? null));
      else if (res && typeof res === "object" && chunk.some((n) => n in res))
        out.push(...chunk.map((n) => res[n] ?? null));
      else throw new Error("bulk get tidak didukung");
    } catch {
      out.push(...(await Promise.all(chunk.map((n) => kv.get(n, "json").catch(() => null)))));
    }
  }
  return out;
}

async function adminStats(env) {
  const now = Date.now();
  let entries = [];
  if (env.LOGS) {
    let cursor;
    for (let page = 0; page < 2; page++) {
      const listed = await env.LOGS.list({ prefix: "log:", limit: 1000, cursor });
      const values = await kvGetMany(env.LOGS, listed.keys.map((k) => k.name));
      entries.push(...values.filter(Boolean));
      if (listed.list_complete) break;
      cursor = listed.cursor;
    }
  }
  entries.sort((a, b) => b.ts - a.ts);
  const dayMs = 24 * 60 * 60 * 1000;
  const today = entries.filter((e) => now - e.ts < dayMs);
  const countBy = (arr, fn) => {
    const map = {};
    for (const e of arr) map[fn(e)] = (map[fn(e)] || 0) + 1;
    return Object.entries(map)
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);
  };
  const hourly = Array.from({ length: 24 }, (_, i) => {
    const start = now - (23 - i) * 60 * 60 * 1000;
    return {
      label: new Date(start).toLocaleTimeString("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
      }),
      count: entries.filter((e) => e.ts >= start && e.ts < start + 60 * 60 * 1000).length,
    };
  });
  const daily = Array.from({ length: 7 }, (_, i) => {
    const start = now - (6 - i) * dayMs;
    return {
      label: new Date(start).toLocaleDateString("id-ID", {
        timeZone: "Asia/Jakarta",
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
      count: entries.filter((e) => e.ts >= start && e.ts < start + dayMs).length,
    };
  });
  let kvKeys = 0;
  if (env.LOGS) {
    let cursor;
    for (let page = 0; page < 10; page++) {
      const listed = await env.LOGS.list({ limit: 1000, cursor });
      kvKeys += listed.keys.length;
      if (listed.list_complete) break;
      cursor = listed.cursor;
    }
  }
  let d1Rows = 0;
  if (env.MIKROTIK_DB) {
    const row = await env.MIKROTIK_DB.prepare("SELECT COUNT(*) AS n FROM mikrotik_samples").first().catch(() => null);
    d1Rows = row?.n || 0;
  }
  let groups = [];
  if (env.LOGS) {
    const listedGroups = await env.LOGS.list({ prefix: "group:", limit: 1000 });
    groups = (await kvGetMany(env.LOGS, listedGroups.keys.map((k) => k.name))).filter(Boolean);
  }
  const seenGroups = new Map(groups.map((g) => [g.chat_id, g]));
  for (const e of entries) {
    if (e.chat_id && (e.chat_type === "group" || e.chat_type === "supergroup") && !seenGroups.has(e.chat_id)) {
      seenGroups.set(e.chat_id, {
        chat_id: e.chat_id,
        title: e.chat_title,
        type: e.chat_type,
        username: null,
        status: "member",
        updated: e.ts,
      });
    }
  }
  groups = [...seenGroups.values()]
    .filter((g) => g.status !== "left" && g.status !== "kicked")
    .sort((a, b) => (b.updated || 0) - (a.updated || 0));
  return {
    ok: true,
    groups,
    version: VERSION,
    server_time: new Date(now).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
    total_30d: entries.length,
    total_24h: today.length,
    unique_users_24h: new Set(today.map((e) => e.user_id)).size,
    unique_users_30d: new Set(entries.map((e) => e.user_id)).size,
    top_commands: countBy(entries, (e) => e.action).slice(0, 10),
    top_users: countBy(entries, (e) => (e.username ? "@" + e.username : e.name || String(e.user_id))).slice(0, 10),
    hourly,
    daily,
    recent: entries.slice(0, 100),
    kv_keys: kvKeys,
    d1_rows: d1Rows,
  };
}

function adminHtml() {
  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wortifubot Monitor</title>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/materialize/1.0.0/css/materialize.min.css">
<style>
body{background:#FFF5F5;font-family:system-ui,sans-serif;color:#3B0A0A;transition:background .3s ease,color .3s ease}
body.dark{background:#1A0505;color:#FBE9E9}
body.dark .card-panel{background:#2B0D0D!important;color:#FBE9E9;box-shadow:0 2px 10px rgba(0,0,0,.45)}
body.dark .muted{color:#D8A7A7}
body.dark .rowline{border-bottom-color:#4A1A1A}
body.dark th,body.dark td{border-color:#5C2222}
body.dark input[type=text]{color:#FBE9E9}
body.dark .modal{background:#2B0D0D;color:#FBE9E9}
body.dark .modal-footer{background:#2B0D0D}
body.dark .modal-footer .btn-flat{color:#EF9A9A}
main{max-width:480px;margin:0 auto;padding:16px}
.app-header{background:#FFEBEE;background:linear-gradient(98deg, rgba(255,235,238,1) 0%, rgba(255,205,210,1) 90%);padding:18px 16px 14px;margin-bottom:14px;color:#7F1010;box-shadow:0 4px 16px rgba(183,28,28,.15);position:sticky;top:0;z-index:50}
body.dark .app-header{background-image:linear-gradient(to top, #1A0505 0%, #2B0D0D 100%);color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.4)}
.app-header .ic{color:#C62828}
body.dark .app-header .ic{color:#fff}
.app-header #meta{color:#8D5A5A!important}
body.dark .app-header #meta{color:#FFCDD2!important}
.card-panel{border-radius:0;padding:16px;margin:0 0 12px;box-shadow:0 2px 10px rgba(183,28,28,.10)}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes growBar{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes pulseDot{0%,100%{opacity:1}50%{opacity:.35}}
.fade-up{animation:fadeUp .55s ease both}
.bars{display:flex;align-items:flex-end;gap:3px;height:120px;margin-top:10px}
.bar{transform-origin:bottom;animation:growBar .7s cubic-bezier(.22,1,.36,1) both;background:linear-gradient(180deg,#EF5350,#C62828);flex:1 1 0;min-width:0}
.dot{animation:pulseDot 1.6s ease-in-out infinite}
h1{font-size:26px;font-weight:800;margin:0;display:flex;align-items:center;gap:8px}
h2{font-size:17px;font-weight:700;margin:0;display:flex;align-items:center;gap:8px}
.ic{width:22px;height:22px;color:#C62828;flex-shrink:0}
.big{font-size:30px;font-weight:800;line-height:1.1}
.muted{color:#8D5A5A;font-size:13px}
.rowline{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid #F6DEDE}
.rowline:last-child{border-bottom:none}
.rowline span{min-width:0;overflow-wrap:anywhere}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border:1px solid #F0C9C9;padding:6px 8px;text-align:left}
input[type=text]:focus{border-bottom:1px solid #C62828!important;box-shadow:0 1px 0 0 #C62828!important}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style></head>
<body>
<main>
  <header class="fade-up app-header">
  <h1>
    <svg class="ic" style="width:28px;height:28px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4"/><circle cx="12" cy="4" r="1"/><circle cx="9" cy="14" r="1" fill="currentColor"/><circle cx="15" cy="14" r="1" fill="currentColor"/></svg>
    Wortifubot Monitor
  </h1>
  <div style="display:flex;align-items:center;gap:8px;margin:6px 0 14px">
    <span class="dot" style="width:10px;height:10px;border-radius:50%;background:#43A047;display:inline-block"></span>
    <span id="meta" style="flex:1;color:#FFCDD2;font-size:13px">Memuat…</span>
    <button onclick="toggleTheme()" id="themeBtn" title="Ganti tema" aria-label="Ganti tema" class="btn waves-effect waves-light red darken-3" style="padding:0 12px">
      <svg style="width:20px;height:20px;vertical-align:middle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
    </button>
    <button onclick="load()" title="Refresh" aria-label="Refresh" class="btn waves-effect waves-light red darken-3" style="padding:0 12px">
      <svg style="width:20px;height:20px;vertical-align:middle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/></svg>
    </button>
  </div>
  </header>

  <div class="row" style="margin:0 -6px">
    <div class="col s6" style="padding:0 6px"><div class="card-panel white fade-up"><div class="big" id="t24">–</div><div class="muted">Pesan 24 jam</div></div></div>
    <div class="col s6" style="padding:0 6px"><div class="card-panel white fade-up"><div class="big" id="u24">–</div><div class="muted">Pengguna unik 24 jam</div></div></div>
    <div class="col s6" style="padding:0 6px"><div class="card-panel white fade-up"><div class="big" id="t30">–</div><div class="muted">Total 30 hari</div></div></div>
    <div class="col s6" style="padding:0 6px"><div class="card-panel white fade-up"><div class="big" id="u30">–</div><div class="muted">Pengguna unik 30 hari</div></div></div>
  </div>

  <section class="card-panel white fade-up">
    <h2>Aktivitas per jam (24 jam)</h2>
    <div id="hourly" class="bars"></div>
    <div class="muted" style="display:flex;justify-content:space-between;margin-top:6px"><span id="h0"></span><span>sekarang</span></div>
  </section>
  <button onclick="openModal('cmdsModal')" class="btn waves-effect waves-light red darken-3 fade-up" style="width:100%;margin-bottom:12px;height:48px;line-height:48px">Command Terpopuler</button>
  <div id="cmdsModal" class="modal">
    <div class="modal-content">
      <h4 style="font-size:20px;font-weight:700">Command Terpopuler</h4>
      <div id="cmds" style="margin-top:6px"></div>
    </div>
    <div class="modal-footer"><a href="#!" class="modal-close waves-effect waves-red btn-flat">Tutup</a></div>
  </div>
  <button onclick="openModal('groupsModal')" class="btn waves-effect waves-light red darken-3 fade-up" style="width:100%;margin-bottom:12px;height:48px;line-height:48px">Grup Terdaftar (<span id="gcount">0</span>)</button>
  <div id="groupsModal" class="modal">
    <div class="modal-content">
      <h4 style="font-size:20px;font-weight:700">Grup Terdaftar</h4>
      <div id="groups" style="margin-top:6px"></div>
    </div>
    <div class="modal-footer"><a href="#!" class="modal-close waves-effect waves-red btn-flat">Tutup</a></div>
  </div>
  <button onclick="openUsers()" class="btn waves-effect waves-light red darken-3 fade-up" style="width:100%;margin-bottom:12px;height:48px;line-height:48px">Pengguna Teraktif</button>
  <div id="usersModal" class="modal">
    <div class="modal-content">
      <h4 style="font-size:20px;font-weight:700">Pengguna Teraktif</h4>
      <div id="users" style="margin-top:6px"></div>
    </div>
    <div class="modal-footer">
      <a href="#!" class="modal-close waves-effect waves-red btn-flat">Tutup</a>
    </div>
  </div>

  <button onclick="openModal('limitsModal')" class="btn waves-effect waves-light red darken-3 fade-up" style="width:100%;margin-bottom:12px;height:48px;line-height:48px">Limitasi Cloudflare</button>
  <div id="limitsModal" class="modal">
    <div class="modal-content">
      <h4 style="font-size:20px;font-weight:700">Limitasi Cloudflare (Free)</h4>
      <p class="muted">Kuota per satu akun, reset 00.00 UTC / 07.00 WIB. Cloudflare tidak memberi angka pemakaian realtime ke bot, jadi kolom pemakaian adalah perkiraan dari data bot sendiri. Tanda ± artinya estimasi, bukan nol.</p>
      <div style="overflow-x:auto">
      <table>
        <thead><tr><th>Layanan</th><th>Batas Gratis</th><th>Pemakaian Bot</th></tr></thead>
        <tbody id="limitsBody"></tbody>
      </table>
      </div>
      <p class="muted" style="margin-top:10px">Yang paling mungkin tercapai: tulis KV 1.000/hari (log tiap pesan). Kalau tercapai, bot tetap jalan, log berhenti dicatat sampai besok.</p>
    </div>
    <div class="modal-footer"><a href="#!" class="modal-close waves-effect waves-red btn-flat">Tutup</a></div>
  </div>

  <section class="card-panel white fade-up">
    <h2><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/></svg>Log pengguna terakhir</h2>
    <div class="input-field" style="margin-top:10px">
      <input id="filter" type="text" placeholder="Filter nama / username / command / chat id…" oninput="logPage=0;renderLogs()">
    </div>
    <div style="overflow-x:auto">
      <table>
        <thead><tr><th>Waktu (WIB)</th><th>Pengguna</th><th>Aksi</th><th>Chat</th><th>Chat ID</th></tr></thead>
        <tbody id="logs"></tbody>
      </table>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px">
      <button id="logPrev" onclick="logPageMove(-1)" class="btn-small waves-effect waves-light red darken-3">‹ Prev</button>
      <span id="logPageInfo" class="muted"></span>
      <button id="logNext" onclick="logPageMove(1)" class="btn-small waves-effect waves-light red darken-3">Next ›</button>
    </div>
  </section>
</main>
<script src="https://cdnjs.cloudflare.com/ajax/libs/materialize/1.0.0/js/materialize.min.js"></script>
<script>
let recent=[];let logPage=0;const LOG_PER_PAGE=10;
function bars(el,data){if(!document.getElementById(el))return;const max=Math.max(1,...data.map(d=>d.count));
document.getElementById(el).innerHTML=data.map(d=>'<div class="bar" style="height:'+Math.max(2,d.count/max*100)+'%" title="'+d.label+': '+d.count+'"></div>').join('');}
function rows(el,data){document.getElementById(el).innerHTML=data.length?data.map(d=>'<div class="rowline"><span>'+d.key+'</span><b>'+d.count+'</b></div>').join(''):'<div class="muted" style="padding:8px 0">Belum ada data</div>';}
function logPageMove(dir){logPage+=dir;renderLogs();}
function renderLogs(){const q=document.getElementById('filter').value.toLowerCase();
const filtered=recent.filter(e=>!q||JSON.stringify(e).toLowerCase().includes(q));
const pages=Math.max(1,Math.ceil(filtered.length/LOG_PER_PAGE));
logPage=Math.min(Math.max(0,logPage),pages-1);
const list=filtered.slice(logPage*LOG_PER_PAGE,(logPage+1)*LOG_PER_PAGE);
document.getElementById('logPageInfo').textContent='Halaman '+(logPage+1)+' / '+pages+' · '+filtered.length+' log';
document.getElementById('logPrev').disabled=logPage===0;
document.getElementById('logNext').disabled=logPage>=pages-1;
document.getElementById('logs').innerHTML=list.map(e=>'<tr><td>'+new Date(e.ts).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+'</td><td>'+(e.name||'')+(e.username?' (@'+e.username+')':'')+'<br><small>'+e.user_id+'</small></td><td><code>'+e.action+'</code></td><td>'+e.chat_type+'</td><td><code>'+(e.chat_id??'-')+'</code></td></tr>').join('')||'<tr><td colspan="5">Tidak ada log</td></tr>';}
async function load(){const r=await fetch('/admin/api');const d=await r.json();
document.getElementById('meta').textContent='Online · v'+d.version+' · '+d.server_time+' WIB';
t24.textContent=d.total_24h;u24.textContent=d.unique_users_24h;t30.textContent=d.total_30d;u30.textContent=d.unique_users_30d;
bars('hourly',d.hourly);
h0.textContent=d.hourly[0].label;
rows('cmds',d.top_commands);rows('users',d.top_users);
gcount.textContent=(d.groups||[]).length;
document.getElementById('groups').innerHTML=(d.groups||[]).length?d.groups.map(g=>'<div class="rowline"><span>'+(g.title||g.chat_id)+(g.username?' (@'+g.username+')':'')+'<br><small class="muted">'+g.chat_id+' · '+g.type+' · '+g.status+'</small></span><span style="flex-shrink:0">'+new Date(g.updated).toLocaleDateString('id-ID',{timeZone:'Asia/Jakarta'})+'</span></div>').join(''):'<div class="muted" style="padding:8px 0">Belum ada grup tercatat.</div>';
const pct=(n,m)=>m?Math.min(100,Math.round(n/m*100))+'%':'-';
const lim=[
['Worker request','100.000 / hari','±'+d.total_24h+' pesan 24 jam ('+pct(d.total_24h,100000)+')'],
['Worker CPU','10 ms / request','tidak diukur Cloudflare ke bot'],
['Subrequest','50 / request','±5-15 / pesan (bulk get)'],
['KV baca','100.000 / hari','±'+(d.total_24h*3)+' / hari (perkiraan)'],
['KV tulis','1.000 / hari','±'+d.total_24h+' log 24 jam ('+pct(d.total_24h,1000)+')'],
['KV hapus / list','1.000 / hari','list hanya saat buka monitor'],
['KV storage','1 GB',(d.kv_keys??'-')+' key tersimpan'],
['D1 baca','5 juta baris / hari','cek Mikrotik tiap 5 menit'],
['D1 tulis','100.000 baris / hari',(d.d1_rows??0)+' baris tersimpan'],
['D1 storage','5 GB',(d.d1_rows??'-')+' baris sampel'],
['Cron trigger','5 / akun','1 dipakai (tiap 5 menit)'],
['Worker','100 / akun','1 dipakai (wortifubot)'],
];
document.getElementById('limitsBody').innerHTML=lim.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td><td>'+r[2]+'</td></tr>').join('');
recent=d.recent;renderLogs();}
function toggleTheme(){const dark=document.body.classList.toggle('dark');localStorage.setItem('wortifu-theme',dark?'dark-red':'light');}
if(localStorage.getItem('wortifu-theme')==='dark-red')document.body.classList.add('dark');
function openModal(id){M.Modal.getInstance(document.getElementById(id)).open();}
function openUsers(){openModal('usersModal');}
document.addEventListener('DOMContentLoaded',function(){M.Modal.init(document.querySelectorAll('.modal'));});
load();setInterval(load,60000);
</script></body></html>`;
}

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export default {
  async scheduled(event, env, ctx) {
    // Cron tiap 5 menit: alert kalau Mikrotik berhenti push.
    if (ctx?.waitUntil) ctx.waitUntil(checkMikrotikOffline(env).catch(() => {}));
    else await checkMikrotikOffline(env).catch(() => {});
  },

  async fetch(request, env, ctx) {
    try {
      return await handleFetch(request, env, ctx);
    } catch (err) {
      if (env.BOT_TOKEN) {
        const text = "🚨 <b>Error wortifubot</b>\n\n<code>" +
          String(err?.stack || err).slice(0, 1500).replace(/&/g, "&amp;").replace(/</g, "&lt;") +
          "</code>\n\nPath: <code>" + new URL(request.url).pathname + "</code>";
        const sent = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: -1001521169676, message_thread_id: 12233, text, parse_mode: "HTML" }),
        }).then((r) => r.json()).catch((e) => ({ ok: false, description: String(e) }));
        if (!sent.ok && env.LOGS)
          await env.LOGS.put("error:last", JSON.stringify({ at: Date.now(), telegram: sent }), { expirationTtl: 86400 }).catch(() => null);
      }
      return new Response("error", { status: 500 });
    }
  },
};

async function handleFetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/quote.svg") {
      const text = (url.searchParams.get("t") || "").slice(0, 280);
      const name = (url.searchParams.get("n") || "wortifubot").slice(0, 40);
      const escXml = (v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const words = text.split(/\s+/).filter(Boolean);
      const lines = [];
      let cur = "";
      for (const w of words) {
        if ((cur + " " + w).trim().length > 26 && cur) { lines.push(cur); cur = w; }
        else cur = (cur + " " + w).trim();
      }
      if (cur) lines.push(cur);
      const shown = lines.slice(0, 8);
      const height = Math.max(220, 150 + shown.length * 42);
      const tspans = shown.map((l, i) => '<text x="48" y="' + (92 + i * 42) + '" fill="#FFFFFF" font-family="sans-serif" font-size="30">' + escXml(l) + "</text>").join("");
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="' + height + '">' +
        '<rect width="640" height="' + height + '" rx="28" fill="#1B1429"/>' +
        '<rect x="0" y="0" width="10" height="' + height + '" fill="#C62828"/>' +
        '<text x="48" y="52" fill="#EF9A9A" font-family="sans-serif" font-size="24" font-weight="bold">' + escXml(name) + "</text>" +
        tspans +
        '<text x="592" y="' + (height - 24) + '" fill="#8D7FA8" font-family="sans-serif" font-size="18" text-anchor="end">@wortifubot</text></svg>';
      return new Response(svg, { headers: { "content-type": "image/svg+xml" } });
    }

    if (request.method === "GET" && url.pathname === "/qr.png") {
      // Proxy QR untuk inline query: Telegram fetch dari domain Worker,
      // bukan api.qrserver.com yang gagal diambil Telegram.
      const data = (url.searchParams.get("data") || "").slice(0, 900);
      if (!data) return jsonResponse({ ok: false, error: "data kosong" }, 400);
      const img = await fetch(
        "https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=10&data=" +
          encodeURIComponent(data),
      ).catch(() => null);
      if (!img?.ok) return jsonResponse({ ok: false, error: "server QR tidak bisa dihubungi" }, 502);
      return new Response(img.body, {
        headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
      });
    }

    if (request.method === "GET" && url.pathname === "/qris-frame.svg") {
      // Frame merah-putih QRIS; payload dari secret, nominal dari query.
      const amount = Number((url.searchParams.get("amt") || "").replace(/[^0-9]/g, ""));
      if (!amount || !env.QRIS_PAYLOAD) return jsonResponse({ ok: false, error: "amt/secret kosong" }, 400);
      let payload;
      try { payload = qrisDynamic(env.QRIS_PAYLOAD, amount); }
      catch (e) { return jsonResponse({ ok: false, error: e.message }, 500); }
      const img = await fetch(
        "https://api.qrserver.com/v1/create-qr-code/?size=560x560&margin=0&data=" + encodeURIComponent(payload),
      ).catch(() => null);
      if (!img?.ok) return jsonResponse({ ok: false, error: "server QR tidak bisa dihubungi" }, 502);
      const buf = new Uint8Array(await img.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode(...buf.subarray(i, i + 8192));
      const b64 = btoa(bin);
      const rp = "Rp" + amount.toLocaleString("id-ID");
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="800" height="1060">' +
        '<rect width="800" height="1060" fill="#DCE3FF"/>' +
        '<rect x="10" y="10" width="780" height="1040" fill="none" stroke="#9FC2FF" stroke-width="16"/>' +
        '<rect x="18" y="18" width="764" height="150" fill="#9FC2FF"/>' +
        '<text x="400" y="122" fill="#FFF7C0" font-family="sans-serif" font-size="72" font-weight="bold" text-anchor="middle">QRIS</text>' +
        '<text x="400" y="248" fill="#1E2A5A" font-family="sans-serif" font-size="44" font-weight="bold" text-anchor="middle">Semampir Indah tbk</text>' +
        '<rect x="100" y="280" width="600" height="600" fill="#FFFFFF"/>' +
        '<image x="120" y="300" width="560" height="560" href="data:image/png;base64,' + b64 + '"/>' +
        '<text x="400" y="965" fill="#1E2A5A" font-family="sans-serif" font-size="64" font-weight="bold" text-anchor="middle">' + rp + "</text>" +
        '<text x="400" y="1018" fill="#4A5A8A" font-family="sans-serif" font-size="30" text-anchor="middle">Scan untuk bayar · nominal terkunci</text></svg>';
      return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "no-store" } });
    }

    if (request.method === "GET" && url.pathname === "/") {
      return jsonResponse({ ok: true, service: "wortifubot", platform: "cloudflare-workers", version: VERSION });
    }


    if (request.method === "POST" && url.pathname === "/notify") {
      // Jalur pengiriman aman untuk cron Muse: hanya ke admin, secret wajib.
      if (!env.NOTIFY_SECRET || request.headers.get("x-notify-secret") !== env.NOTIFY_SECRET)
        return jsonResponse({ ok: false, error: "unauthorized" }, 401);
      const payload = await request.json().catch(() => null);
      const text = (payload?.text || "").toString().slice(0, 4000);
      if (!text) return jsonResponse({ ok: false, error: "text kosong" }, 400);
      const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: ADMIN_IDS[0], text }),
      });
      const data = await res.json().catch(() => ({}));
      return jsonResponse({ ok: !!data.ok }, data.ok ? 200 : 502);
    }
    if (request.method === "POST" && url.pathname === "/post-channel") {
      // Jalur posting aman: hanya ke channel wortifux, secret wajib.
      if (!env.NOTIFY_SECRET || request.headers.get("x-notify-secret") !== env.NOTIFY_SECRET)
        return jsonResponse({ ok: false, error: "unauthorized" }, 401);
      const payload = await request.json().catch(() => null);
      const markup = {
        inline_keyboard: [[{ text: "🚀 Join Muse", url: "https://muse.ai", style: "primary" }]],
      };
      if (payload?.edit_markup_message_id) {
        const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/editMessageReplyMarkup`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            chat_id: -1001925796099,
            message_id: Number(payload.edit_markup_message_id),
            reply_markup: markup,
          }),
        });
        const data = await res.json().catch(() => ({}));
        return jsonResponse(
          { ok: !!data.ok, message_id: data.result?.message_id || null, error: data.description || null },
          data.ok ? 200 : 502,
        );
      }
      const text = (payload?.text || "").toString().slice(0, 4000);
      if (!text) return jsonResponse({ ok: false, error: "text kosong" }, 400);
      const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: -1001925796099, text, parse_mode: "HTML", reply_markup: markup }),
      });
      const data = await res.json().catch(() => ({}));
      return jsonResponse(
        { ok: !!data.ok, message_id: data.result?.message_id || null, error: data.description || null },
        data.ok ? 200 : 502,
      );
    }
    if (request.method === "POST" && url.pathname === "/mikrotik/push") {
      return handleMikrotikPush(request, env);
    }

    if (request.method === "POST" && url.pathname === "/admin/login") {
      const form = await request.formData().catch(() => null);
      const password = form?.get("password") || "";
      if (env.ADMIN_PASSWORD && password === env.ADMIN_PASSWORD) {
        return new Response(null, {
          status: 303,
          headers: {
            Location: "/admin",
            "Set-Cookie":
              "admin_session=" + (await sessionToken(env)) +
              "; Path=/admin; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000",
          },
        });
      }
      return new Response(loginHtml(true), {
        status: 401,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }

    if (request.method === "GET" && (url.pathname === "/admin" || url.pathname === "/admin/api")) {
      if (!(await checkAdmin(request, env))) {
        if (url.pathname === "/admin/api") return jsonResponse({ ok: false, error: "unauthorized" }, 401);
        return new Response(loginHtml(false), {
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      }
      if (url.pathname === "/admin/api") return jsonResponse(await adminStats(env));
      return new Response(adminHtml(), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
    }

    if (request.method === "GET" && url.pathname === "/setup") {
      if (!env.WEBHOOK_SECRET || url.searchParams.get("key") !== env.WEBHOOK_SECRET) {
        return jsonResponse({ ok: false, error: "unauthorized" }, 401);
      }
      if (!env.BOT_TOKEN) {
        return jsonResponse({ ok: false, error: "BOT_TOKEN belum diisi di secret Worker" }, 400);
      }
      const tg = async (method, payload) => {
        const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        return res.json().catch(() => ({}));
      };
      const me = await tg("getMe", {});
      const webhook = await tg("setWebhook", {
        url: `${url.origin}/webhook`,
        secret_token: env.WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query", "inline_query", "my_chat_member"],
      });
      await tg("setMyCommands", { commands: [] });
      await tg("setMyCommands", { commands: [], scope: { type: "all_group_chats" } });
      await tg("setMyCommands", { commands: [], scope: { type: "all_chat_administrators" } });
      const commands = await tg("setMyCommands", {
        commands: COMMANDS,
        scope: { type: "all_private_chats" },
      });
      const adminCommands = await tg("setMyCommands", {
        commands: ADMIN_COMMANDS,
        scope: { type: "chat", chat_id: 95344878 },
      });
      const settings = await tg("setMySettings", {
        supports_inline_queries: true,
        can_join_groups: true,
        can_read_all_group_messages: true,
      });
      return jsonResponse({
        ok: Boolean(webhook.ok),
        bot: me.result ? { username: me.result.username, name: me.result.first_name } : null,
        webhook,
        commands_ok: Boolean(commands.ok),
        admin_commands_ok: Boolean(adminCommands.ok),
        commands_count: COMMANDS.length,
        admin_commands_count: ADMIN_COMMANDS.length,
        settings_ok: Boolean(settings.ok),
      });
    }

    if (request.method === "POST" && url.pathname === "/webhook") {
      if (
        env.WEBHOOK_SECRET &&
        request.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET
      ) {
        return jsonResponse({ ok: false, error: "unauthorized" }, 401);
      }
      let update;
      try {
        update = await request.json();
      } catch {
        return jsonResponse({ ok: false, error: "invalid json" }, 400);
      }
      if (ctx?.waitUntil) ctx.waitUntil(recordLog(env, update).catch(() => {}));
      const payload = await handleUpdate(update, env);
      return jsonResponse(payload || { ok: true });
    }

    return jsonResponse({ ok: false, error: "not found" }, 404);
}
