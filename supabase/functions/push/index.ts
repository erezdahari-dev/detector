// ILDetect — Web Push sender. Called only from inside the database (pg_net) with a secret header.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });

type Lang = "he" | "en" | "ru";
const TXT: Record<string, Record<Lang, string>> = {
  find: { he: "👥 ממצא חדש בקבוצה", en: "👥 New find in the group", ru: "👥 Новая находка в группе" },
  event: { he: "📅 יציאה קבוצתית חדשה", en: "📅 New group outing", ru: "📅 Новый групповой выход" },
  lost: { he: '🔎 בקשת "אבד לי" חדשה', en: '🔎 New "lost item" request', ru: "🔎 Новый запрос «я потерял»" },
  comment: { he: "💬 תגובה חדשה על ממצא ששיתפתם", en: "💬 New comment on a find you shared", ru: "💬 Новый комментарий к вашей находке" },
  due: { he: "⏰ עבר זמן החזרה", en: "⏰ Return time has passed", ru: "⏰ Время возвращения прошло" },
  test: { he: "🔔 בדיקת התראת דחיפה", en: "🔔 Push notification test", ru: "🔔 Проверка push-уведомлений" },
  testBody: { he: "אם אתם רואים את זה, התראות הדחיפה עובדות.", en: "If you can see this, push notifications work.", ru: "Если вы это видите, push-уведомления работают." },
  dueBody: { he: "אמרתם שתחזרו עד {t}. אם הכול בסדר, עדכנו את איש הקשר.", en: "You said you'd be back by {t}. If all is well, update your contact.", ru: "Вы собирались вернуться к {t}. Если всё в порядке, сообщите контакту." },
};
const tx = (k: string, l: string) => TXT[k][(["he", "en", "ru"].includes(l) ? l : "he") as Lang];
const clip = (s: unknown, n = 120) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

let vapidReady = false;
async function initVapid(): Promise<boolean> {
  if (vapidReady) return true;
  let { data: pub } = await db.rpc("push_secret", { p_name: "vapid_public" });
  if (!pub) {
    const k = webpush.generateVAPIDKeys();
    await db.rpc("push_store_vapid", { p_public: k.publicKey, p_private: k.privateKey });
    ({ data: pub } = await db.rpc("push_secret", { p_name: "vapid_public" }));
  }
  const { data: priv } = await db.rpc("push_secret", { p_name: "vapid_private" });
  const { data: contact } = await db.rpc("push_secret", { p_name: "contact" });
  if (!pub || !priv) return false;
  webpush.setVapidDetails(contact || "mailto:erez.dahari@gmail.com", pub, priv);
  return vapidReady = true;
}

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; prefs: Record<string, unknown>; lang: string };
const wants = (s: Sub, kind: string) => s.prefs?.on !== false && s.prefs?.[kind] !== false;

async function send(subs: Sub[], make: (s: Sub) => Record<string, unknown>, urgency: "normal" | "high" = "normal") {
  const res = { sent: 0, gone: 0, failed: 0 };
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(make(s)), { TTL: urgency === "high" ? 3600 : 6 * 3600, urgency });
      res.sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { res.gone++; await db.from("push_subscriptions").delete().eq("id", s.id); }
      else { res.failed++; console.warn("push failed", code, String((e as Error).message).slice(0, 200)); }
    }
  }));
  return res;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const { data: hook } = await db.rpc("push_secret", { p_name: "hook" });
  const given = req.headers.get("x-hook-secret") || "";
  if (!hook || given.length !== hook.length || given !== hook) return json({ error: "forbidden" }, 403);
  let body: { type?: string; id?: string };
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  if (!(await initVapid())) return json({ error: "vapid" }, 500);
  if (body.type === "init") return json({ ok: true });

  if (body.type === "shared" && body.id) {
    const { data: row } = await db.from("shared").select("id,group_id,owner,kind,data").eq("id", body.id).maybeSingle();
    if (!row || !["find", "event", "lost"].includes(row.kind)) return json({ skip: true });
    const { data: mem } = await db.from("group_members").select("user_id").eq("group_id", row.group_id).neq("user_id", row.owner);
    const ids = (mem || []).map((m) => m.user_id);
    if (!ids.length) return json({ sent: 0 });
    const { data: subs } = await db.from("push_subscriptions").select("*").in("user_id", ids);
    const d = row.data || {};
    const text = row.kind === "find" ? [d.by, d.title || d.cat].filter(Boolean).join(": ") : row.kind === "event" ? (d.title || d.site) : d.what;
    return json(await send(((subs || []) as Sub[]).filter((s) => wants(s, "group")), (s) => ({ title: tx(row.kind, s.lang), body: clip(text), tag: "group", url: "./?v=group" })));
  }

  if (body.type === "comment" && body.id) {
    const { data: c } = await db.from("comments").select("id,shared_id,user_id,display_name,body").eq("id", body.id).maybeSingle();
    if (!c) return json({ skip: true });
    const { data: sh } = await db.from("shared").select("owner").eq("id", c.shared_id).maybeSingle();
    if (!sh || sh.owner === c.user_id) return json({ skip: true });
    const { data: subs } = await db.from("push_subscriptions").select("*").eq("user_id", sh.owner);
    return json(await send(((subs || []) as Sub[]).filter((s) => wants(s, "group")), (s) => ({ title: tx("comment", s.lang), body: clip(`${c.display_name || ""}: ${c.body || ""}`), tag: "group", url: "./?v=group" })));
  }

  if (body.type === "test" && (body as { user?: string }).user) {
    const { data: subs } = await db.from("push_subscriptions").select("*").eq("user_id", (body as { user?: string }).user);
    return json(await send((subs || []) as Sub[], (s) => ({ title: tx("test", s.lang), body: tx("testBody", s.lang), tag: "test", url: "./?v=more" }), "high"));
  }

  if (body.type === "due") {
    const since = new Date(Date.now() - 12 * 3600e3).toISOString(), now = new Date().toISOString();
    const { data: toks } = await db.from("live_tokens").select("user_id,due_at").lt("due_at", now).gt("due_at", since);
    const out = { sent: 0, gone: 0, failed: 0, users: 0 };
    for (const t of toks || []) {
      const { data: live } = await db.from("live_locations").select("sharing").eq("user_id", t.user_id).maybeSingle();
      if (!live?.sharing) continue;
      const { data: st } = await db.from("push_state").select("due_sent_for").eq("user_id", t.user_id).maybeSingle();
      if (st?.due_sent_for && new Date(st.due_sent_for).getTime() === new Date(t.due_at).getTime()) continue;
      const { data: subs } = await db.from("push_subscriptions").select("*").eq("user_id", t.user_id);
      const list = ((subs || []) as Sub[]).filter((s) => wants(s, "due"));
      await db.from("push_state").upsert({ user_id: t.user_id, due_sent_for: t.due_at });
      if (!list.length) continue;
      out.users++;
      const r = await send(list, (s) => {
        const time = new Date(t.due_at).toLocaleTimeString(s.lang === "he" ? "he-IL" : s.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
        return { title: tx("due", s.lang), body: tx("dueBody", s.lang).replace("{t}", time), tag: "due", url: "./?v=map", requireInteraction: true };
      }, "high");
      out.sent += r.sent; out.gone += r.gone; out.failed += r.failed;
    }
    return json(out);
  }
  return json({ error: "type" }, 400);
});
