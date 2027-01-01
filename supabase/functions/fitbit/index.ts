// fitbit: يربط سعراتي بأسوارة Fitbit عن طريق Google Health API، ويحفظ الخطوات والسعرات المحروقة.
// Secrets المطلوبة: GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET
// المفاتيح تنحط في Supabase بس، ولا تنكتب هنا أبدًا.
//
// Rows in `items`: cal-fitbit/me (the link; Google's token is encrypted), cal-steps/<day> {n}, cal-burn/<day> {k}.
// Every database call uses the caller's own sign-in, so the database rules still decide which rows it can touch.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
class Stop extends Error { status: number; constructor(status: number, code: string) { super(code); this.status = status; } }

const BACK = "https://moath.space/calories/"; // must match the redirect address in Google Cloud exactly
const SCOPE = "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly";
const HEALTH = "https://health.googleapis.com/v4/users/me/dataTypes";
const DAYS = 7; // total-calories allows 14 at most
const env = (k: string) => Deno.env.get(k) ?? "";
const web = (url: string, init: RequestInit = {}) =>
  fetch(url, { ...init, signal: AbortSignal.timeout(15000) }).catch(() => { throw new Stop(502, "google"); });

// The token is encrypted with a key made from the client secret, so the database row alone is useless.
const b64 = (a: Uint8Array) => btoa(String.fromCharCode(...a));
const raw = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function key() {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("saarati-fitbit:" + env("GOOGLE_CLIENT_SECRET")));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function lock(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), new TextEncoder().encode(text));
  return { iv: b64(iv), t: b64(new Uint8Array(data)) };
}
async function unlock(v: { iv: string; t: string }) {
  try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw(v.iv) }, await key(), raw(v.t))); }
  catch { return null; } // the client secret was changed
}

async function token(form: Record<string, string>) {
  const r = await web("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), client_secret: env("GOOGLE_CLIENT_SECRET"), ...form }),
  });
  const j = await r.json().catch(() => ({}));
  if (r.ok) return j;
  console.error("token", r.status, j.error, j.error_description);
  if (j.error === "invalid_grant") throw new Stop(409, "expired");
  throw new Stop(502, j.error === "invalid_client" || j.error === "redirect_uri_mismatch" ? "setup" : "google");
}

const shift = (day: string, n: number) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const civil = (day: string) => {
  const [year, month, d] = day.split("-").map(Number);
  return { date: { year, month, day: d }, time: { hours: 0, minutes: 0, seconds: 0, nanos: 0 } };
};
// One number per day, in Fitbit's own local time.
async function daily(access: string, type: string, from: string, to: string, pick: (p: any) => unknown) {
  const r = await web(`${HEALTH}/${type}/dataPoints:dailyRollUp`, {
    method: "POST",
    headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" },
    body: JSON.stringify({ range: { start: civil(from), end: civil(shift(to, 1)) }, windowSizeDays: 1 }),
  });
  if (!r.ok) {
    console.error(type, r.status, (await r.text()).slice(0, 500));
    throw new Stop(502, r.status === 403 ? "denied" : "google");
  }
  const out = new Map<string, number>();
  for (const p of (await r.json()).rollupDataPoints ?? []) {
    const at = p.civilStartTime?.date, n = Math.round(Number(pick(p)));
    if (at && n > 0) out.set(`${at.year}-${String(at.month).padStart(2, "0")}-${String(at.day).padStart(2, "0")}`, n);
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });
  try {
    const auth = req.headers.get("Authorization") ?? "", apikey = req.headers.get("apikey") ?? "", base = env("SUPABASE_URL");
    const who = await fetch(base + "/auth/v1/user", { headers: { Authorization: auth, apikey } }).catch(() => null);
    const uid = who?.ok ? (await who.json()).id : null;
    if (!uid) throw new Stop(401, "unauthorized");
    if (!env("GOOGLE_CLIENT_ID") || !env("GOOGLE_CLIENT_SECRET")) throw new Stop(500, "setup");

    const db = async (method: string, query: string, body?: unknown) => {
      const r = await fetch(`${base}/rest/v1/items${query}`, {
        method, body: body ? JSON.stringify(body) : undefined,
        headers: { Authorization: auth, apikey, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      });
      if (!r.ok) { console.error("db", method, r.status, (await r.text()).slice(0, 300)); throw new Stop(500, "server"); }
      return method === "GET" ? await r.json() : null;
    };
    const row = (col: string, id: string, data: unknown) => ({ user_id: uid, col, id, data, updated_at: new Date().toISOString() });
    const LINK = `?user_id=eq.${uid}&col=eq.cal-fitbit&id=eq.me`;
    const link = async () => (await db("GET", LINK + "&select=data"))[0]?.data ?? null;

    const body = await req.json().catch(() => ({}));
    if (body.action === "start") {
      if (!/^[\w-]{20,80}$/.test(body.state ?? "")) throw new Stop(400, "bad_request");
      // offline + consent: Google only hands out a lasting token when both are present.
      const q = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: BACK, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state: body.state });
      return reply(200, { url: "https://accounts.google.com/o/oauth2/v2/auth?" + q });
    }
    if (body.action === "finish") {
      if (typeof body.code !== "string" || !body.code || body.code.length > 1000) throw new Stop(400, "bad_request");
      const got = await token({ grant_type: "authorization_code", code: body.code, redirect_uri: BACK });
      if (!String(got.scope ?? "").split(" ").includes(SCOPE)) throw new Stop(409, "scope");
      if (!got.refresh_token) throw new Stop(502, "google");
      await db("POST", "", [row("cal-fitbit", "me", await lock(got.refresh_token))]);
      return reply(200, { linked: true });
    }
    if (body.action === "unlink") {
      const v = await link(), refresh = v?.t ? await unlock(v) : null;
      await db("DELETE", LINK);
      if (refresh) await web("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: refresh }) }).catch(() => null);
      return reply(200, { linked: false });
    }
    if (body.action === "sync") {
      const day = String(body.day ?? "");
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || !(Math.abs(Date.parse(day) - Date.now()) < 3 * 864e5)) throw new Stop(400, "bad_request");
      const v = await link();
      if (!v) return reply(200, { linked: false, days: [] });
      const dead = async () => { await db("POST", "", [row("cal-fitbit", "me", { dead: true })]); return new Stop(409, "expired"); };
      const refresh = v.t ? await unlock(v) : null;
      if (!refresh) throw v.dead ? new Stop(409, "expired") : await dead();
      let access = "";
      try { access = (await token({ grant_type: "refresh_token", refresh_token: refresh })).access_token; }
      catch (e) { throw (e as Error).message === "expired" ? await dead() : e; }

      const from = shift(day, 1 - DAYS);
      const [steps, burn, had] = await Promise.all([
        daily(access, "steps", from, day, (p) => p.steps?.countSum),
        daily(access, "total-calories", from, day, (p) => p.totalCalories?.kcalSum),
        db("GET", `?user_id=eq.${uid}&col=eq.cal-steps&id=gte.${from}&id=lte.${day}&select=id,data`),
      ]);
      // Steps only grow during a day, so a smaller number is a band that has not synced yet (widget.js has the same rule).
      const old = new Map<string, number>(had.map((r: any) => [r.id, r.data?.n ?? 0]));
      for (const [d, n] of steps) if (n <= (old.get(d) ?? 0)) steps.delete(d);
      const rows = [...[...steps].map(([d, n]) => row("cal-steps", d, { n })), ...[...burn].map(([d, k]) => row("cal-burn", d, { k }))];
      if (rows.length) await db("POST", "", rows);
      return reply(200, { linked: true, steps: Object.fromEntries(steps), burn: Object.fromEntries(burn) });
    }
    throw new Stop(400, "bad_request");
  } catch (e) {
    if (e instanceof Stop) return reply(e.status, { error: e.message });
    console.error(String(e));
    return reply(500, { error: "server" });
  }
});
