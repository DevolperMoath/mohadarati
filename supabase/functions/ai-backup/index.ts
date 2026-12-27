// ai-backup: يشتغل إذا رفض Gemini. يجرّب Mistral أول، وبعده OpenRouter.
// Secrets المطلوبة: MISTRAL_API_KEY و OPENROUTER_API_KEY (واحد منهم يكفي).
// المفاتيح تنحط في Supabase بس، ولا تنكتب هنا أبدًا.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const PROVIDERS = [
  { name: "Mistral", key: "MISTRAL_API_KEY", url: "https://api.mistral.ai/v1/chat/completions", model: "mistral-medium-latest", ms: 60000 },
  { name: "Mistral", key: "MISTRAL_API_KEY", url: "https://api.mistral.ai/v1/chat/completions", model: "mistral-small-latest", ms: 40000 },
  { name: "OpenRouter", key: "OPENROUTER_API_KEY", url: "https://openrouter.ai/api/v1/chat/completions", model: "openrouter/free", ms: 60000 },
];
const TOTAL_MS = 135000; // أقل من حد Supabase

// يطلع مصفوفة JSON من رد الموديل، حتى لو كتب كلام حولها أو انقطع الرد في النص
function parseList(raw: unknown): unknown[] | null {
  let t = Array.isArray(raw) ? raw.map((p) => (p && p.type === "text" ? p.text : "")).join("") : String(raw ?? "");
  t = t.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```(?:json)?/gi, "").trim();
  const tryParse = (s: string) => {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return v;
      const inner = v && typeof v === "object" ? Object.values(v).find(Array.isArray) : null;
      return (inner as unknown[]) ?? null;
    } catch { return null; }
  };
  const whole = tryParse(t);
  if (whole) return whole;
  for (let a = t.indexOf("["), n = 0; a >= 0 && n < 5; a = t.indexOf("[", a + 1), n++) {
    const body = t.slice(a), full = tryParse(body.slice(0, body.lastIndexOf("]") + 1));
    if (full) return full;
    for (let e = body.lastIndexOf("}"), k = 0; e > 0 && k < 5; e = body.lastIndexOf("}", e - 1), k++) {
      const cut = tryParse(body.slice(0, e + 1) + "]");
      if (cut && cut.length) return cut;
    }
  }
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });

  // لازم مستخدم مسجل دخول، عشان ما أحد غيرك يستهلك مفاتيحك
  const auth = req.headers.get("Authorization") ?? "", apikey = req.headers.get("apikey") ?? "";
  const me = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", { headers: { Authorization: auth, apikey } }).catch(() => null);
  if (!me || !me.ok) return reply(401, { error: "unauthorized" });

  let prompt = "", images: { mime?: string; data: string }[] = [];
  try { const b = await req.json(); prompt = String(b.prompt ?? ""); images = Array.isArray(b.images) ? b.images.slice(0, 8) : []; } catch { /* handled below */ }
  if (!prompt) return reply(400, { error: "bad_request" });

  const list = PROVIDERS.filter((p) => Deno.env.get(p.key));
  if (!list.length) return reply(500, { error: "no_key" });

  const content = [
    { type: "text", text: prompt },
    ...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mime || "image/jpeg"};base64,${i.data}` } })),
  ];
  const end = Date.now() + TOTAL_MS, statuses: number[] = [];
  for (const p of list) {
    const ms = Math.min(p.ms, end - Date.now());
    if (ms < 5000) break;
    try {
      const r = await fetch(p.url, {
        method: "POST",
        signal: AbortSignal.timeout(ms),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + Deno.env.get(p.key) },
        body: JSON.stringify({ model: p.model, messages: [{ role: "user", content }], temperature: 0.2, max_tokens: 16000 }),
      });
      if (!r.ok) { statuses.push(r.status); console.error(p.model, r.status, (await r.text()).slice(0, 300)); continue; }
      const result = parseList((await r.json())?.choices?.[0]?.message?.content);
      if (result) return reply(200, { result, provider: p.name });
      statuses.push(502); console.error(p.model, "no JSON list in reply");
    } catch (e) { statuses.push(504); console.error(p.model, String(e)); }
  }
  const limited = statuses.length > 0 && statuses.every((s) => s === 429);
  return reply(limited ? 429 : 502, { error: limited ? "rate_limited" : "backup_failed" });
});
