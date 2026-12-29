# Wortifubot

Bot Telegram **@wortifubot** yang berjalan di Cloudflare Workers.
Worker: `wortifubot` → https://wortifubot.wortifu.workers.dev

Dimigrasi dari Google Apps Script pada 28 Desember 2026.
Prefix command: `.` `/` `!` `$` (contoh `.scc`, `!qr`, `$help`).

## Fitur

### Umum
- `.start` banner + welcome + expandable quote, keyboard ringkas dengan tombol Lainnya (expand), efek api di private
- `.help` menu fitur berpaginasi, tombol berwarna (primary/success/danger)
- `.qr teks` QR code, `.readqr` baca QR dari foto, inline query QR + Donate
- `.q` / `.quotly` quote sticker (reply pesan)
- `.scc ticketid nd` Instant SCC (Rich Message tabel ber-border, efek like di private)
- Deteksi tiket INC otomatis (private): ND awalan 152/035, tombol SCC/TSC/WhatsApp
- Template WhatsApp teknisi IndiHome Kediri (SQM/REGULER, UNSPEK, EDU GARANSI, EDU GAMAS, REPLACE ONT, PSB)
- Kirim lokasi → alamat lengkap (Nominatim) + koordinat; `.geocode nama tempat`
- `.exif` baca EXIF foto, `.editexif` ganti EXIF (lokasi + waktu, template otomatis)
- `.stiker` foto jadi stiker, `.toimg` stiker jadi gambar
- Tools jaringan: `.dns`, `.ping`, `.subnet`, `.ip`
- `.donate` QRIS, `.status`, `.privacy`, `.json`
- Force subscribe channel @wortifux di chat private

### Grup
- Welcome anggota baru (template bisa diganti `.setwelcome`)
- Moderasi: `.kick` `.ban` `.unban` `.mute` `.unmute` `.warn` `.warns` `.unwarn` `.purge` (maks 10)
- AFK: `.afk` / `.unafk`, notifikasi mention
- Games: `.suit`, `.tebak`, `.math`, `.hangman` (121 kata), `.skor`
- `.poll` polling tombol dengan hasil langsung
- Mention @wortifu diteruskan diam-diam ke admin

### Admin (khusus pemilik)
- Menu 🛡️ Admin: Eval `.run`, Broadcast `.bc` + terjadwal `.bcat`, Maintenance, Ban user, Toggle fitur, Stats, Users, Groups, Export/clear log, Backup, Webhook, Catatan
- `.fokres` pelanggan WiFi belum terbayar (Cloudflare KV)
- `.mikrotik` monitor Mikrotik model push (D1, alert offline via cron 5 menit)
- `.dbsize` ukuran KV/D1 (Rich Message tabel)
- ⚙️ Bot Settings: toggle inline mode, join grup, privacy mode (Bot API 10.5 `setMySettings`)
- Notifikasi error Worker ke grup admin
- Dashboard monitor web `/admin` (Materialize, tema merah-putih + dark-red, grafik per jam, pagination log)

## Arsitektur

| Bagian | Teknologi |
|---|---|
| Runtime | Cloudflare Workers (webhook Telegram) |
| Penyimpanan | KV `LOGS` (log, skor, warn, AFK, poll, fokres, config) |
| Database | D1 `MIKROTIK_DB` (sampel Mikrotik) |
| Cron | `*/5 * * * *` cek Mikrotik offline |
| Tes | `npm test` (node --test) |

## Secret & Binding (jangan commit nilai aslinya)

- Secret: `BOT_TOKEN`, `WEBHOOK_SECRET`, `NOTIFY_SECRET`, `ADMIN_PASSWORD`, `MIKROTIK_SECRET`
- KV namespace `LOGS`, D1 `MIKROTIK_DB`

## Aktivasi

`GET /setup?key=<WEBHOOK_SECRET>` memasang webhook, menu perintah
(private-only), dan `setMySettings` (inline mode, join grup, privacy off).

## Pengembangan

```bash
npm test
```

Deploy: minify `src/index.js` dengan esbuild, lalu PUT ke Cloudflare
Workers API dengan binding lengkap (secret lama di-inherit,
`ADMIN_PASSWORD` jangan ditimpa).

---
by: Semampir Indah tbk. · wortifu 2026
