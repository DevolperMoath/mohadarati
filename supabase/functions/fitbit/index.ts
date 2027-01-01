// fitbit: يربط سعراتي ونشاطي بأسوارة Fitbit عن طريق Google Health API، ويحفظ النشاط والنوم والنبض.
// Secrets المطلوبة: GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET
// المفاتيح تنحط في Supabase بس، ولا تنكتب هنا أبدًا.
//
// Rows in `items`: cal-fitbit/me (the link; Google's token is encrypted), cal-steps/<day> {n}, cal-burn/<day> {k},
// fit-day/<day> (daily numbers), fit-sleep/<day> {list} and fit-ex/<day> {list}. The fit- rows belong to نشاطي (fitness/).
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
const scope = (name: string) => `https://www.googleapis.com/auth/googlehealth.${name}.readonly`;
const SCOPE = scope("activity_and_fitness"), SLEEP = scope("sleep"), BODY = scope("health_metrics_and_measurements");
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

// نشاطي. One page of results after another, for the types that are lists.
async function points(access: string, type: string, filter: string, size: number) {
  const out: any[] = [];
  let next = "";
  for (let i = 0; i < 8; i++) {
    const q = new URLSearchParams({ filter, pageSize: String(size), ...(next ? { pageToken: next } : {}) });
    const r = await web(`${HEALTH}/${type}/dataPoints:reconcile?${String(q).replaceAll("+", "%20")}`, { headers: { Authorization: "Bearer " + access } });
    if (!r.ok) {
      console.error(type, r.status, (await r.text()).slice(0, 500));
      throw new Stop(502, r.status === 403 ? "denied" : "google");
    }
    const j = await r.json();
    out.push(...(j.dataPoints ?? []));
    if (!(next = j.nextPageToken ?? "")) break;
  }
  return out;
}
const iso = (d: any) => `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
const secs = (s: unknown) => parseFloat(String(s ?? "0")) || 0; // "10800s"
// The band's own local day, from the civil time when Google sends it and from the offset when it does not.
const localDay = (at: string, offset: unknown, civilAt: any) =>
  civilAt?.date ? iso(civilAt.date) : new Date(Date.parse(at) + secs(offset) * 1000).toISOString().slice(0, 10);
const minutes = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 6e4);

function night(s: any) {
  const v = s.interval, start = v.startTime, sum = s.summary ?? {}, by: Record<string, number> = {};
  const parts = (s.stages ?? []).map((x: any) => [minutes(start, x.startTime), minutes(x.startTime, x.endTime), x.type]).filter((x: any) => x[1] > 0);
  if (sum.stagesSummary?.length) for (const x of sum.stagesSummary) by[x.type] = (by[x.type] ?? 0) + Number(x.minutes ?? 0);
  else for (const [, n, type] of parts) by[type] = (by[type] ?? 0) + n;
  const total = minutes(start, v.endTime);
  // mainSleep and nap are both optional, so the page falls back to the longest sleep of the day.
  return { s: start, e: v.endTime, total, asleep: Number(sum.minutesAsleep ?? total - (by.AWAKE ?? 0)), by, parts, main: s.metadata?.mainSleep === true, nap: s.metadata?.nap === true };
}
function workout(x: any) {
  const v = x.interval, m = x.metricsSummary ?? {}, n = (k: string) => Math.round(Number(m[k] ?? 0));
  return { s: v.startTime, type: x.exerciseType ?? "", name: x.displayName ?? "", min: Math.round(secs(x.activeDuration) / 60) || minutes(v.startTime, v.endTime), k: n("caloriesKcal"), m: Math.round(n("distanceMillimeters") / 1000), hr: n("averageHeartRateBeatsPerMinute") };
}
// Everything نشاطي shows. Steps must arrive; any other part that fails is left out and named in `failed`.
async function health(access: string, from: string, day: string, midnight: number, granted: string[]) {
  const failed: string[] = [], can = (s: string) => !granted.length || granted.includes(s);
  const part = async <T>(name: string, scope: string, run: () => Promise<T>, none: T): Promise<T> => {
    if (!can(scope)) return none;
    try { return await run(); } catch (e) { failed.push((e as Error).message === "denied" ? name + ":denied" : name); return none; }
  };
  const blank = () => new Map<string, number>();
  const group = (list: any[], name: string, edge: "start" | "end", make: (x: any) => any) => {
    const out = new Map<string, any[]>();
    for (const p of list) {
      const x = p[name], v = x?.interval;
      if (!v?.startTime || !v?.endTime) continue;
      const d = edge === "end" ? localDay(v.endTime, v.endUtcOffset, v.civilEndTime) : localDay(v.startTime, v.startUtcOffset, v.civilStartTime);
      out.set(d, [...(out.get(d) ?? []), make(x)]);
    }
    return out;
  };
  const perDay = (type: string, key: string, value: string, digits = 0) => part(key, BODY, async () => {
    const out = blank(), snake = type.replaceAll("-", "_");
    for (const p of await points(access, type, `${snake}.date >= "${from}"`, 100)) {
      const x = p[key], n = Number(x?.[value]);
      if (x?.date && n > 0) out.set(iso(x.date), Number(n.toFixed(digits)));
    }
    return out;
  }, blank());
  // total-calories allows 14 days a call.
  const burnAll = async () => {
    const out = blank();
    for (let a = from; a <= day; a = shift(a, 14)) {
      const b = shift(a, 13) < day ? shift(a, 13) : day;
      for (const [d, n] of await daily(access, "total-calories", a, b, (p) => p.totalCalories?.kcalSum)) out.set(d, n);
    }
    return out;
  };
  const hours = async () => {
    const out = new Map<string, number[]>(), start = midnight - 6 * 864e5;
    const r = await web(`${HEALTH}/steps/dataPoints:rollUp`, {
      method: "POST", headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" },
      body: JSON.stringify({ range: { startTime: new Date(start).toISOString(), endTime: new Date(midnight + 864e5).toISOString() }, windowSize: "3600s" }),
    });
    if (!r.ok) { console.error("hours", r.status, (await r.text()).slice(0, 500)); throw new Stop(502, "google"); }
    for (const p of (await r.json()).rollupDataPoints ?? []) {
      const at = Math.floor((Date.parse(p.startTime) - start) / 36e5), n = Number(p.steps?.countSum ?? 0);
      if (!(at >= 0 && at < 168) || !(n > 0)) continue;
      const d = shift(day, Math.floor(at / 24) - 6);
      if (!out.has(d)) out.set(d, Array(24).fill(0));
      out.get(d)![at % 24] += n;
    }
    return out;
  };
  const zones = (p: any) => { const z = p.activeZoneMinutes ?? {}; return ["sumInFatBurnHeartZone", "sumInCardioHeartZone", "sumInPeakHeartZone"].reduce((a, k) => a + Number(z[k] ?? 0), 0); };
  const [n, m, z, fl, k, h, rhr, hrv, ox, br, sleep, ex] = await Promise.all([
    daily(access, "steps", from, day, (p) => p.steps?.countSum),
    part("distance", SCOPE, () => daily(access, "distance", from, day, (p) => Number(p.distance?.millimetersSum) / 1000), blank()),
    part("zones", SCOPE, () => daily(access, "active-zone-minutes", from, day, zones), blank()),
    part("floors", SCOPE, () => daily(access, "floors", from, day, (p) => p.floors?.countSum), blank()),
    part("burn", SCOPE, burnAll, blank()),
    part("hours", SCOPE, hours, new Map<string, number[]>()),
    perDay("daily-resting-heart-rate", "dailyRestingHeartRate", "beatsPerMinute"),
    perDay("daily-heart-rate-variability", "dailyHeartRateVariability", "averageHeartRateVariabilityMilliseconds"),
    perDay("daily-oxygen-saturation", "dailyOxygenSaturation", "averagePercentage", 1),
    perDay("daily-respiratory-rate", "dailyRespiratoryRate", "breathsPerMinute", 1),
    part("sleep", SLEEP, async () => group(await points(access, "sleep", `sleep.interval.civil_end_time >= "${from}"`, 25), "sleep", "end", night), new Map<string, any[]>()),
    part("exercise", SCOPE, async () => group(await points(access, "exercise", `exercise.interval.civil_start_time >= "${from}"`, 25), "exercise", "start", workout), new Map<string, any[]>()),
  ]);
  const days = new Map<string, any>();
  for (const [key, map] of Object.entries({ n, m, z, fl, k, h, rhr, hrv, ox, br })) for (const [d, v] of map as Map<string, unknown>) days.set(d, { ...days.get(d), [key]: v });
  const denied = (name: string) => failed.some((f) => f === name + ":denied");
  const need = [(!can(SLEEP) || denied("sleep")) && "sleep", (!can(BODY) || denied("dailyRestingHeartRate")) && "body"].filter(Boolean);
  return { days, sleep, ex, need, failed: failed.filter((f) => !f.endsWith(":denied")) };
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
      const q = new URLSearchParams({ client_id: env("GOOGLE_CLIENT_ID"), redirect_uri: BACK, response_type: "code", scope: [SCOPE, SLEEP, BODY].join(" "), access_type: "offline", prompt: "consent", state: body.state });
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
    if (body.action === "sync" || body.action === "health") {
      const day = String(body.day ?? "");
      if (!/^\d{4}-\d\d-\d\d$/.test(day) || !(Math.abs(Date.parse(day) - Date.now()) < 3 * 864e5)) throw new Stop(400, "bad_request");
      const v = await link();
      if (!v) return reply(200, { linked: false, days: [] });
      const dead = async () => { await db("POST", "", [row("cal-fitbit", "me", { dead: true })]); return new Stop(409, "expired"); };
      const refresh = v.t ? await unlock(v) : null;
      if (!refresh) throw v.dead ? new Stop(409, "expired") : await dead();
      let access = "", granted: string[] = [];
      try { const got = await token({ grant_type: "refresh_token", refresh_token: refresh }); access = got.access_token; granted = String(got.scope ?? "").split(" ").filter(Boolean); }
      catch (e) { throw (e as Error).message === "expired" ? await dead() : e; }

      if (body.action === "health") {
        const midnight = Date.parse(body.midnight), first = shift(day, 1 - (body.days === 30 ? 30 : DAYS));
        if (!(Math.abs(midnight - Date.parse(day)) <= 15 * 36e5)) throw new Stop(400, "bad_request");
        const got = await health(access, first, day, midnight, granted);
        const span = `id=gte.${first}&id=lte.${day}&select=id,data`, mine = `?user_id=eq.${uid}`;
        const [was, count] = await Promise.all([db("GET", `${mine}&col=eq.fit-day&${span}`), db("GET", `${mine}&col=eq.cal-steps&${span}`)]);
        const old = new Map<string, any>(was.map((r: any) => [r.id, r.data])), had = new Map<string, number>(count.map((r: any) => [r.id, r.data?.n ?? 0]));
        // New numbers go over the saved ones, so a part that failed today does not wipe what is there.
        const days = [...got.days].map(([d, v]) => {
          const o = old.get(d) ?? {};
          return [d, (v.n ?? 0) < (o.n ?? 0) ? { ...o, ...v, n: o.n, h: o.h ?? v.h } : { ...o, ...v }] as [string, any];
        });
        const list = (col: string, map: Map<string, any[]>) => [...map].map(([d, l]) => row(col, d, { list: l }));
        // PostgREST saves a batch in one step, so the day is either all new or all old.
        const rows = [
          ...days.map(([d, v]) => row("fit-day", d, v)), ...list("fit-sleep", got.sleep), ...list("fit-ex", got.ex),
          ...days.filter(([d, v]) => v.n > (had.get(d) ?? 0)).map(([d, v]) => row("cal-steps", d, { n: v.n })),
          ...days.filter(([, v]) => v.k).map(([d, v]) => row("cal-burn", d, { k: v.k })),
        ];
        if (rows.length) await db("POST", "", rows);
        return reply(200, { linked: true, days: Object.fromEntries(days), sleep: Object.fromEntries(got.sleep), ex: Object.fromEntries(got.ex), need: got.need, failed: got.failed });
      }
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
