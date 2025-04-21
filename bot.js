const { Telegraf, Markup } = require("telegraf");
const { message } = require("telegraf/filters");
const { createWorker } = require("tesseract.js");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const cache = {};
const NodeCache = require("node-cache");
const { inlineKeyboard } = require("telegraf/markup");
const myCache = new NodeCache({ stdTTL: 60 }); // 60 detik TTL
const { env } = require("dotenv").config();

const bot = new Telegraf(process.env.BOT_TOKEN);

/////////////////////////////////////////////
process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection:", reason);
});

//////////////////////////////////////////////////
// EVALCODE
const OWNER_ID = 95344878; // Ganti dengan ID Telegram kamu
bot.command('eval', async (ctx) => {
  if (ctx.from.id !== OWNER_ID) {
    return ctx.reply('❌ Kamu tidak punya izin untuk menggunakan perintah ini.');
  }

  const input = ctx.message.text.split(' ').slice(1).join(' ');
  if (!input) return ctx.reply('⚠️ Kirim kode setelah /eval');

  try {
    // Simpan log output
    let logs = [];
    const originalLog = console.log;
    console.log = (...args) => {
      logs.push(args.map(String).join(' '));
      originalLog(...args); // tetap tampil di terminal juga
    };

    // Eksekusi kode
    let result = eval(input);
    if (typeof result === 'object') {
      result = JSON.stringify(result, null, 2);
    }

    // Gabungkan hasil console.log dan result
    let output = '';
    if (logs.length) output += `🖨️ console.log:\n${logs.join('\n')}\n\n`;
    if (typeof result !== 'undefined') {
      output += `✅ Hasil:\n${result}`;
    } else if (!logs.length) {
      output += `ℹ️ Tidak ada output.`;
    }

    // Reset console.log
    console.log = originalLog;

    // Kirim ke Telegram
    ctx.reply(`<pre>${output}</pre>`, { parse_mode: 'HTML' });
  } catch (err) {
    console.log = originalLog; // pastikan reset log walaupun error
    ctx.reply(`❌ Error:\n<pre>${err.message}</pre>`, { parse_mode: 'HTML' });
  }
});

//FORMAT HELPER
bot.hears(
  /^(INC?\d+|MANUAL|UNSPEK)[\s\n]*(152\d+|035\d+)[\s\n]*(.*)[\s\n]*(.*)[\s\n]*(.*)[\s\n]*(.*)[\s\n]*(ONT|STB|DROPCORE|ODP|ODC|FTM|DISTRIBUSI|FEEDER)[\s\n]*(YA|TIDAK|TIDAK MENGGUNAKAN MATERIAL|\-)/gim,
  (ctx) => {
    let pesan = "NO TIKET : " + ctx.match[1] + "\n";
    pesan += "NO INET/TELP : " + ctx.match[2] + "\n";
    pesan += "STO : KDI\n";
    pesan += "PENYEBAB GGN : " + ctx.match[3] + "\n";
    pesan += "PERBAIKAN GGN : " + ctx.match[4] + "\n";
    pesan += "TEKNISI : " + ctx.match[5] + "\n";
    pesan += "MATERIAL : " + ctx.match[6] + "\n";
    pesan += "LETAK PERBAIKAN : " + ctx.match[7] + "\n";
    pesan += "DROPCORE BEKAS : " + ctx.match[8];

    myCache.set(ctx.from.id, pesan);
    ctx.reply(
      "✳️ Silahkan pilih tipe order @" + ctx.from.username,
      Markup.inlineKeyboard([
        [Markup.button.callback("MANUAL", "MANUAL")],
        [Markup.button.callback("UNSPEK", "UNSPEK")],
        [Markup.button.callback("SQM", "SQM")],
        [Markup.button.callback("REGULER", "REGULER")],
      ])
    );
  }
);

//FORMAT HELPER - Tangani callback dari tombol
bot.on("callback_query", async (ctx) => {
  const data = ctx.callbackQuery.data;
  let stats = myCache.get(ctx.from.id);
  if (!stats) return ctx.reply("⛔ Cache kosong atau expired");
  try {
    await ctx.answerCbQuery(); // hilangkan loading di Telegram UI
    ctx.editMessageText(`<code>TYPE ORDER : ${data}\n${stats}</code>`, {
      parse_mode: "HTML"
    });
    myCache.del(ctx.from.id);
  } catch (e) {
    ctx.reply("ERROR : " + e.message);
  }
});

bot.command("save", (ctx) => {
  myCache.set(ctx.from.id, "Halo dari cache");
  ctx.reply("📦 Data disimpan ke cache dengan TTL 60 detik!");
});

bot.command("load", (ctx) => {
  const value = myCache.get(ctx.from.id);
  ctx.reply(value ? `✅ Cache: ${value}` : "⛔ Cache kosong atau expired");
});

bot.command("resetcache", (ctx) => {
  const deleted = myCache.del(ctx.from.id);
  if (deleted) {
    ctx.reply("✅ Cache berhasil dihapus.");
  } else {
    ctx.reply("⚠️ Tidak ada cache yang ditemukan.");
  }
});

//help
bot.help((ctx) => ctx.reply("hmmm anu"));
//scc
bot.hears(/\.scc ?(inc\d+) ?(152\d+)/gim, (ctx) => {
  let url = `https://scc.telkom.co.id/CloseTicket.Internet/Check_embededev/?ticketId=${ctx.match[1]}&nd=${ctx.match[2]}`;
  try {
    ctx.reply(`TEKAN TOMBOL BERIKUT REKAN @${ctx.from.username}`, {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: `SCC - ${ctx.match[1]} | ${ctx.match[2]}`,
              url: url,
            },
          ],
        ],
      },
    });
  } catch (e) {
    ctx.reply(e.message);
  }
});
//wa
bot.hears(/(^08\d{9,12})/gim, (ctx) => {
  let sqm = encodeURIComponent(
    "*Indihome Kediri*\n\nYth. Pelanggan IndiHome, mohon konfirmasinya apakah layanan indihome di rumah sedang terkendala?\n\nSegera respon chat ini agar kami bisa *menindaklanjuti*\nTerimakasih."
  );
  let unspec = encodeURIComponent(
    "*IndiHome Kediri*\n\nYth. Pelanggan IndiHome, kami informasikan bahwa layanan Bapak/Ibu sedang *Gangguan* / *Unspec* sehingga layanan tidak stabil, *bisa kami lakukan pengecekan di lokasi?*\n\nSegera respon chat ini agar kami bisa *menindaklanjuti*\nTerimakasih."
  );
  let garansi = encodeURIComponent(
    "*IndiHome Kediri*\n\nYth Pelanggan IndiHome, kami informasikan bahwa nomor Bapak/Ibu termasuk *PELANGGAN PRIORITAS*, Jika terjadi kendala kembali selama *60 Hari* ke depan bisa hubungi nomor ini saja.\n\nTerimakasih."
  );
  let gamas = encodeURIComponent(
    "*IndiHome Kediri*\n\nYth. Bapak/Ibu Pelanggan IndiHome\nKami beritahukan bahwa layanan indiHome di lokasi sedang terimbas *gangguan massal*.\n\nTim kami sedang melakukan perbaikan secepatnya, mohon menunggu update selanjutnya.\nTerimakasih"
  );
  let wa = "";

  let teks = ctx.message.text;

  let a = teks.match(/(^08\d{9,12})/gim);

  if (a.length > 6)
    return ctx.reply(
      "<code>❌ Maks 6 nomor ❌\n(limit telegram button)</code>\n\n"
    );
  let key = [];

  try {
    a.forEach((ya, ind) => {
      let urut = ind + 1;

      let link1 = "https://wa.me/62" + ya;
      let link2 = "https://wa.me/62" + ya + "?text=" + sqm;
      let link3 = "https://wa.me/62" + ya + "?text=" + unspec;
      let link4 = "https://wa.me/62" + ya + "?text=" + garansi;
      let link5 = "https://wa.me/62" + ya + "?text=" + gamas;
      wa += "「 " + urut + " 」" + ya + "\n";

      let klik1 = [{ text: `👉 💬 ${ya} 👈`, url: link1 }];
      let klik2 = [
        { text: `1⃣ SQM/REGULER`, url: link2 },
        { text: `2⃣ UNSPEK`, url: link3 },
      ];
      let klik3 = [
        { text: `3⃣ EDU GARANSI`, url: link4 },
        { text: `4⃣ EDU GAMAS`, url: link5 },
      ];

      key.push(klik1);
      key.push(klik2);
      key.push(klik3);
    });

    let teks1 = `<b><i>Solusi kirim WhatsApp tanpa simpan nomor</i></b>\n`;

    ctx.reply(
      `${teks1}<b>Apakah anda ingin menghubungi nomor berikut?</b>\n\n<pre>${wa}</pre>\n👤 <b>${ctx.from.first_name}\n</b><i>Silahkan klik button sesuai nomor</i>`,
      { reply_markup: { inline_keyboard: key }, parse_mode: "HTML" }
    );
  } catch (e) {
    ctx.reply(
      "<code>❌ Maks 6 nomor ❌\n(limit telegram button)</code>\n\n" +
        e.message,
      { parse_mode: "HTML" }
    );
  }
});

//ping
bot.command("ping", (ctx) => {
  ctx.reply("pong ...");
});
// ***********************
console.log("Ready to fuxss");
bot.launch();

// Enable graceful stop
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
