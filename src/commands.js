
const waitingForPassword = new Set();
const authenticated = new Set();

function userKey(ctx) {
  return `${ctx.from.id}:${ctx.chat.id}`;
}

function isAuthorized(ctx) {
  return authenticated.has(userKey(ctx));
}

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    const key = userKey(ctx);
    authenticated.delete(key);
    waitingForPassword.add(key);

    await ctx.reply("🔐 أهلاً بك. أدخل كلمة المرور للمتابعة:");
  });

  bot.command("help", async (ctx) => {
    if (!isAuthorized(ctx)) {
      return ctx.reply("🔒 يجب تسجيل الدخول أولاً باستخدام /start");
    }

    await ctx.reply(
      "الأوامر المتاحة:\n/start - تسجيل الدخول\n/help - المساعدة\n/ping - اختبار الاتصال\n/id - رقم حسابك"
    );
  });

  bot.command("ping", async (ctx) => {
    if (!isAuthorized(ctx)) {
      return ctx.reply("🔒 سجّل الدخول أولاً.");
    }

    await ctx.reply("Pong! البوت يعمل ✅");
  });

  bot.command("id", async (ctx) => {
    if (!isAuthorized(ctx)) {
      return ctx.reply("🔒 سجّل الدخول أولاً.");
    }

    await ctx.reply(`Telegram ID: ${ctx.from.id}`);
  });

  bot.on("message:text", async (ctx) => {
    const key = userKey(ctx);

    if (!waitingForPassword.has(key)) return;
    if (ctx.message.text.startsWith("/")) return;

    waitingForPassword.delete(key);

    const password = process.env.BOT_PASSWORD;

    if (!password) {
      return ctx.reply("⚠️ كلمة المرور لم تُضبط على الخادم.");
    }

    if (ctx.message.text.trim() !== password) {
      return ctx.reply("❌ كلمة المرور غير صحيحة. أرسل /start للمحاولة مجدداً.");
    }

    authenticated.add(key);
    await ctx.reply("✅ تم تسجيل الدخول بنجاح. أرسل /help لعرض الأوامر.");
  });
}
