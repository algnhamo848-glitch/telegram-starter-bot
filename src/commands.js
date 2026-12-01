
import { Keyboard } from "grammy";
import { timingSafeEqual } from "node:crypto";

const mainKeyboard = new Keyboard()
  .text("🖥 الأجهزة المرتبطة")
  .text("🔐 الحماية")
  .row()
  .text("📡 الاتصالات")
  .text("📊 الإحصائيات")
  .row()
  .text("📜 سجل العمليات")
  .text("⚙️ الإعدادات")
  .row()
  .text("👤 حسابي")
  .resized()
  .persistent();

const backKeyboard = new Keyboard()
  .text("↩️ رجوع")
  .resized()
  .persistent();

const sessions = new Map();
const attempts = new Map();

function checkPassword(input, expected) {
  const a = Buffer.from(input);
  const b = Buffer.from(expected);

  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function getAdminIds() {
  return (process.env.ADMIN_IDS || "")
    .split(",")
    .map(id => id.trim())
    .filter(Boolean);
}

function isAdmin(ctx) {
  return getAdminIds().includes(String(ctx.from?.id));
}

function isPrivate(ctx) {
  return ctx.chat?.type === "private";
}

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    sessions.delete(ctx.from.id);

    await ctx.reply(
      "♛ CART3R NEXUS\n" +
      "━━━━━━━━━━━━━━━━\n" +
      "SECURE ADMIN INTERFACE\n\n" +
      "مرحباً بك في نظام NEXUS.\n" +
      "استخدم /login لتسجيل دخول الإدارة.",
      { reply_markup: mainKeyboard }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "أوامر النظام:\n\n" +
      "/start - القائمة الرئيسية\n" +
      "/login - تسجيل دخول الإدارة\n" +
      "/panel - لوحة التحكم\n" +
      "/devices - الأجهزة المرتبطة\n" +
      "/status - حالة النظام\n" +
      "/logout - تسجيل الخروج"
    );
  });

  bot.command("login", async (ctx) => {
    if (!isPrivate(ctx)) {
      return ctx.reply("استخدم تسجيل الدخول في المحادثة الخاصة.");
    }

    if (!isAdmin(ctx)) {
      return ctx.reply("⛔ غير مصرح لك بدخول لوحة الإدارة.");
    }

    const attempt = attempts.get(ctx.from.id);

    if (attempt && Date.now() < attempt.until) {
      return ctx.reply("⏳ تم إيقاف المحاولات مؤقتاً.");
    }

    sessions.set(ctx.from.id, {
      waiting: "password",
      expires: Date.now() + 5 * 60 * 1000
    });

    await ctx.reply("🔐 أرسل كلمة مرور الإدارة في رسالة خاصة.");
  });

  bot.command("logout", async (ctx) => {
    sessions.delete(ctx.from.id);
    await ctx.reply("تم تسجيل الخروج بنجاح.");
  });

  bot.command("panel", async (ctx) => {
    if (!sessions.get(ctx.from.id)?.authenticated) {
      return ctx.reply("🔒 سجّل الدخول أولاً باستخدام /login");
    }

    await ctx.reply("♛ لوحة NEXUS الرئيسية", {
      reply_markup: mainKeyboard
    });
  });

  bot.command("devices", async (ctx) => {
    if (!sessions.get(ctx.from.id)?.authenticated) {
      return ctx.reply("🔒 يلزم تسجيل الدخول أولاً.");
    }

    await ctx.reply("🖥 الأجهزة المرتبطة\nلا توجد أجهزة مقترنة حالياً.");
  });

  bot.command("status", async (ctx) => {
    if (!sessions.get(ctx.from.id)?.authenticated) {
      return ctx.reply("🔒 يلزم تسجيل الدخول أولاً.");
    }

    await ctx.reply("📡 حالة البوت: متصل ويعمل.");
  });

  bot.on("message:text", async (ctx) => {
    if (!isPrivate(ctx)) return;

    const id = ctx.from.id;
    const message = ctx.message.text.trim();

    if (message.startsWith("/")) return;

    const session = sessions.get(id);

    if (session?.waiting === "password") {
      // محاولة حذف رسالة كلمة المرور من المحادثة
      try {
        await ctx.deleteMessage();
      } catch {
        // قد لا تسمح صلاحيات Telegram بالحذف
      }

      if (Date.now() > session.expires) {
        sessions.delete(id);
        return ctx.reply("انتهت مهلة تسجيل الدخول. استخدم /login مجدداً.");
      }

      const password = process.env.BOT_PASSWORD;

      if (!password) {
        sessions.delete(id);
        return ctx.reply("⚠️ إعداد BOT_PASSWORD غير موجود على السيرفر.");
      }

      const old = attempts.get(id) || {
        count: 0,
        until: 0
      };

      if (Date.now() < old.until) {
        sessions.delete(id);
        return ctx.reply("⏳ محاولات كثيرة. حاول لاحقاً.");
      }

      if (checkPassword(message, password)) {
        sessions.set(id, {
          authenticated: true
        });

        attempts.delete(id);

        return ctx.reply("✅ تم تسجيل الدخول بنجاح.", {
          reply_markup: mainKeyboard
        });
      }

      old.count++;

      if (old.count >= 5) {
        old.count = 0;
        old.until = Date.now() + 15 * 60 * 1000;
      }

      attempts.set(id, old);
      sessions.delete(id);

      return ctx.reply("❌ كلمة المرور غير صحيحة.");
    }

    if (!session?.authenticated) {
      return ctx.reply("🔒 استخدم /login أولاً.");
    }

    const sections = {
      "🖥 الأجهزة المرتبطة":
        "🖥 الأجهزة المرتبطة\nلا توجد أجهزة مقترنة حالياً.",

      "🔐 الحماية":
        "🔐 الحماية\nحالة إعدادات أمان الإدارة والاتصال.",

      "📡 الاتصالات":
        "📡 الاتصالات\nالبوت متصل بالسيرفر.",

      "📊 الإحصائيات":
        "📊 الإحصائيات\nلا توجد بيانات أجهزة مسجلة بعد.",

      "📜 سجل العمليات":
        "📜 سجل العمليات\nلا توجد عمليات مسجلة بعد.",

      "⚙️ الإعدادات":
        "⚙️ إعدادات البوت والإدارة.",

      "👤 حسابي":
        "👤 حساب الإدارة\nتم تسجيل الدخول بنجاح."
    };

    if (message === "↩️ رجوع") {
      return ctx.reply("♛ القائمة الرئيسية", {
        reply_markup: mainKeyboard
      });
    }

    if (sections[message]) {
      return ctx.reply(sections[message], {
        reply_markup: backKeyboard
      });
    }

    await ctx.reply("اختر قسماً من القائمة أو استخدم /help");
  });
}
