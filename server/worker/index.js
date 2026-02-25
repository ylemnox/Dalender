import { buildReportPdf } from "./report.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

const jsonResponse = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders }
  });

const textResponse = (text, status = 200) =>
  new Response(text, { status, headers: { ...corsHeaders } });

const parseJson = async (request) => {
  try {
    return await request.json();
  } catch (error) {
    return null;
  }
};

const base64ToUint8Array = (value) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const base64UrlToUint8Array = (value) => {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = padded.length % 4;
  const base64 =
    padLength === 0 ? padded : padded + "=".repeat(4 - padLength);
  return base64ToUint8Array(base64);
};

const decodeJwtPart = (value) =>
  JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(value)));

const dateString = (date) => date.toISOString().slice(0, 10);

const reportRangeFromNow = (base = new Date()) => {
  const end = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate())
  );
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);
  return { start, end };
};

let firebaseKeyCache = {
  expiresAt: 0,
  keys: null
};

const getFirebaseJwks = async () => {
  if (firebaseKeyCache.keys && firebaseKeyCache.expiresAt > Date.now()) {
    return firebaseKeyCache.keys;
  }
  const response = await fetch(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
  );
  if (!response.ok) {
    throw new Error("Unable to fetch Firebase JWKS");
  }
  const data = await response.json();
  const keys = (data.keys || []).reduce((acc, key) => {
    if (key.kid) acc[key.kid] = key;
    return acc;
  }, {});
  const cacheControl = response.headers.get("Cache-Control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\\d+)/);
  const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  firebaseKeyCache = {
    keys,
    expiresAt: Date.now() + maxAge * 1000
  };
  return keys;
};

const verifyFirebaseToken = async (token, env) => {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, signaturePart] = parts;
  const header = decodeJwtPart(headerPart);
  const payload = decodeJwtPart(payloadPart);
  if (!header?.kid) return null;
  if (!payload?.aud || payload.aud !== env.FIREBASE_PROJECT_ID) return null;
  if (
    payload.iss !== `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`
  ) {
    return null;
  }
  if (!payload.sub || payload.sub.length === 0) return null;
  if (payload.exp && payload.exp * 1000 < Date.now()) return null;
  const jwks = await getFirebaseJwks();
  const jwk = jwks[header.kid];
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const signature = base64UrlToUint8Array(signaturePart);
  const data = new TextEncoder().encode(`${headerPart}.${payloadPart}`);
  const isValid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature,
    data
  );
  return isValid ? payload : null;
};

const getFirebaseUser = async (request, env) => {
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";
  if (!token) return null;
  if (!env.FIREBASE_PROJECT_ID) {
    throw new Error("Missing Firebase project id");
  }
  const payload = await verifyFirebaseToken(token, env);
  if (!payload) return null;
  return {
    id: payload.user_id || payload.sub,
    email: payload.email || ""
  };
};

const resolveProvider = (env) => {
  if (env.AI_PROVIDER) return env.AI_PROVIDER;
  if (env.GROQ_API_KEY && !env.OPENAI_API_KEY) return "groq";
  return "openai";
};

const callLLM = async (env, messages) => {
  const provider = resolveProvider(env);
  let endpoint = "";
  let apiKey = "";
  let model = "";

  if (provider === "groq") {
    if (!env.GROQ_API_KEY) throw new Error("Missing GROQ key");
    endpoint = "https://api.groq.com/openai/v1/chat/completions";
    apiKey = env.GROQ_API_KEY;
    model = env.GROQ_MODEL || "llama-3.1-8b-instant";
  } else {
    if (!env.OPENAI_API_KEY) throw new Error("Missing OpenAI key");
    endpoint = "https://api.openai.com/v1/chat/completions";
    apiKey = env.OPENAI_API_KEY;
    model = env.OPENAI_MODEL || "gpt-4o-mini";
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7
    })
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `LLM error (${response.status}): ${errorText || "No response body"}`
    );
  }
  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || "";
};

const buildSummary = async (env, entries, language) => {
  const completed = entries.filter((entry) => entry.completed).length;
  const reflections = entries
    .filter((entry) => entry.reflection)
    .map((entry) => `${entry.date}: ${entry.reflection}`)
    .slice(0, 8);
  const base = language === "ko"
    ? `이번 주 완료한 챌린지는 ${completed}개이며, 회고는 ${reflections.length}개입니다.`
    : `You completed ${completed} challenges and wrote ${reflections.length} reflections this week.`;
  const provider = resolveProvider(env);
  if (
    reflections.length === 0 ||
    (provider === "groq" && !env.GROQ_API_KEY) ||
    (provider !== "groq" && !env.OPENAI_API_KEY)
  ) {
    return base;
  }
  const prompt =
    language === "ko"
      ? "아래 기록을 바탕으로 따뜻한 코칭 톤으로 4문장 요약을 작성해줘."
      : "Write a warm coaching summary in 4 sentences based on the notes.";
  const content = await callLLM(env, [
    { role: "user", content: `${prompt}\n${reflections.join("\n")}` }
  ]);
  return content || base;
};

const computeStats = (entries) => ({
  completed: entries.filter((entry) => entry.completed).length,
  reflections: entries.filter((entry) => entry.reflection).length
});

const collectEntries = async (env, userId, start, end) => {
  const result = await env.DB.prepare(
    "SELECT date, data FROM entries WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date"
  )
    .bind(userId, dateString(start), dateString(end))
    .all();
  return (result.results || []).map((row) => ({
    date: row.date,
    ...JSON.parse(row.data)
  }));
};


const handleAiChallenge = async (request, env) => {
  const provider = resolveProvider(env);
  if (provider === "groq" && !env.GROQ_API_KEY) {
    return jsonResponse({ error: "Missing GROQ key" }, 500);
  }
  if (provider !== "groq" && !env.OPENAI_API_KEY) {
    return jsonResponse({ error: "Missing OpenAI key" }, 500);
  }
  const body = await parseJson(request);
  const goal = body?.goal?.trim();
  const persona = body?.persona?.trim() || "coach";
  const language = body?.language === "ko" ? "ko" : "en";
  if (!goal) return jsonResponse({ error: "Missing goal" }, 400);
  const prompt =
    language === "ko"
      ? `${persona} 코치로서 목표를 1분 행동으로 바꿔줘. 한 문장으로만 답해줘.`
      : `You are a ${persona} coach. Turn the goal into a 1-minute micro-challenge. Respond with one sentence only.`;
  try {
    const text = await callLLM(env, [
      { role: "user", content: `${prompt}\nGoal: ${goal}` }
    ]);
    return jsonResponse({ text });
  } catch (error) {
    return jsonResponse({ error: error.message || "LLM error" }, 500);
  }
};

const handleAiVerify = async (request, env) => {
  const provider = resolveProvider(env);
  if (provider === "groq" && !env.GROQ_API_KEY) {
    return jsonResponse({ error: "Missing GROQ key" }, 500);
  }
  if (provider !== "groq" && !env.OPENAI_API_KEY) {
    return jsonResponse({ error: "Missing OpenAI key" }, 500);
  }
  const body = await parseJson(request);
  const challenge = body?.challenge?.trim();
  const language = body?.language === "ko" ? "ko" : "en";
  if (!challenge) return jsonResponse({ error: "Missing challenge" }, 400);
  const prompt =
    language === "ko"
      ? "사용자가 정말 했는지 확인하는 짧은 질문을 하나 만들어줘."
      : "Ask one short verification question to confirm the task was done.";
  try {
    const text = await callLLM(env, [
      { role: "user", content: `${prompt}\nTask: ${challenge}` }
    ]);
    return jsonResponse({ text });
  } catch (error) {
    return jsonResponse({ error: error.message || "LLM error" }, 500);
  }
};

const handleEntrySync = async (request, env, user) => {
  const body = await parseJson(request);
  if (!body?.date) return jsonResponse({ error: "Missing date" }, 400);
  const data = JSON.stringify(body);
  await env.DB.prepare(
    "INSERT INTO entries (user_id, date, data) VALUES (?, ?, ?) ON CONFLICT(user_id, date) DO UPDATE SET data = excluded.data"
  )
    .bind(user.id, body.date, data)
    .run();
  return jsonResponse({ ok: true });
};

const handleReportStatus = async (env, user) => {
  const { start } = reportRangeFromNow();
  const record = await env.DB.prepare(
    "SELECT status, week_start FROM report_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 1"
  )
    .bind(user.id)
    .first();
  return jsonResponse({
    status: record?.status || "none",
    weekStart: record?.week_start || dateString(start)
  });
};

const buildReportPayload = async (env, user, range) => {
  const parsedEntries = await collectEntries(env, user.id, range.start, range.end);
  const language =
    parsedEntries.find((entry) => entry.language)?.language === "ko" ? "ko" : "en";
  const summary = await buildSummary(env, parsedEntries, language);
  const stats = computeStats(parsedEntries);
  const reflections = parsedEntries
    .filter((entry) => entry.reflection)
    .map((entry) => ({
      date: entry.date,
      text: entry.reflection,
      emoji: entry.emoji
    }))
    .slice(-6);
  const pdfBase64 = await buildReportPdf({
    email: user.email || "sprout-user",
    weekStart: dateString(range.start),
    weekEnd: dateString(range.end),
    summary,
    stats,
    reflections
  });
  return {
    pdfBase64,
    summary,
    stats,
    reflections,
    weekStart: dateString(range.start),
    weekEnd: dateString(range.end)
  };
};

const handleReportRequest = async (env, user) => {
  const range = reportRangeFromNow();
  const orderId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO report_orders (id, user_id, week_start, status, created_at) VALUES (?, ?, ?, ?, ?)"
  )
    .bind(
      orderId,
      user.id,
      dateString(range.start),
      "requested",
      new Date().toISOString()
    )
    .run();
  return { orderId, range };
};

export default {
  async fetch(request, env, ctx) {
    try {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }
      const url = new URL(request.url);
      if (url.pathname === "/health") {
        return textResponse("ok");
      }
      if (url.pathname === "/ai/challenge" && request.method === "POST") {
        return handleAiChallenge(request, env);
      }
      if (url.pathname === "/ai/verify" && request.method === "POST") {
        return handleAiVerify(request, env);
      }
      if (url.pathname === "/data/entry" && request.method === "POST") {
        let user = null;
        try {
          user = await getFirebaseUser(request, env);
        } catch (error) {
          return jsonResponse({ error: error.message }, 500);
        }
        if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
        return handleEntrySync(request, env, user);
      }
      if (url.pathname === "/reports/status" && request.method === "GET") {
        let user = null;
        try {
          user = await getFirebaseUser(request, env);
        } catch (error) {
          return jsonResponse({ error: error.message }, 500);
        }
        if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
        return handleReportStatus(env, user);
      }
    if (url.pathname === "/reports/request" && request.method === "POST") {
      let user = null;
      try {
        user = await getFirebaseUser(request, env);
      } catch (error) {
        return jsonResponse({ error: error.message }, 500);
      }
      if (!user) return jsonResponse({ error: "Unauthorized" }, 401);
      const { orderId, range } = await handleReportRequest(env, user);
      try {
        const payload = await buildReportPayload(env, user, range);
        await env.DB.prepare(
          "UPDATE report_orders SET status = ?, sent_at = ? WHERE id = ?"
        )
          .bind("ready", new Date().toISOString(), orderId)
          .run();
        return jsonResponse({
          status: "ready",
          weekStart: payload.weekStart,
          weekEnd: payload.weekEnd,
          pdfBase64: payload.pdfBase64
        });
      } catch (error) {
        await env.DB.prepare(
          "UPDATE report_orders SET status = ? WHERE id = ?"
        )
          .bind("failed", orderId)
          .run();
        return jsonResponse({ error: error.message || "Report failed" }, 500);
      }
    }
      return jsonResponse({ error: "Not found" }, 404);
    } catch (error) {
      return jsonResponse({ error: error.message || "Server error" }, 500);
    }
  }
};
