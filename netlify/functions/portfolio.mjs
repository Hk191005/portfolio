import { publicKey, until, hosts } from "../../server/setup.js";
import {
  verify,
  randomBytes,
  createHash,
  timingSafeEqual,
  scrypt,
} from "node:crypto";
import { promisify } from "node:util";
import { initial, validProfile } from "../../src/profile.js";

export const config = {
  path: "/api/portfolio",
  rateLimit: { windowSize: 60, windowLimit: 40, aggregateBy: ["ip"] },
};
const headers = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};
const reply = (body, status = 200, extra = {}) =>
  Response.json(body, { status, headers: { ...headers, ...extra } });
const fail = (status) => reply({ error: status }, status);
const digest = (x) => createHash("sha256").update(x).digest("hex");
const cookie = (token, seconds) =>
  "__Host-owner=" +
  token +
  "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
  seconds;
const read = (s, k) => s.get(k, { type: "json" });
async function increment(store, key, slot, limit) {
  for (let i = 0; i < 5; i++) {
    const old = await store.getWithMetadata(key, { type: "json" });
    const counts = old?.data || {};
    if ((counts[slot] || 0) >= limit) return false;
    counts[slot] = (counts[slot] || 0) + 1;
    for (const k of Object.keys(counts).sort().slice(0, -30)) delete counts[k];
    const saved = await store.setJSON(
      key,
      counts,
      old ? { onlyIfMatch: old.etag } : { onlyIfNew: true },
    );
    if (saved.modified) return true;
  }
  return false;
}
export async function change(store, key, fn) {
  for (let i = 0; i < 6; i++) {
    const old = await store.getWithMetadata(key, { type: "json" });
    const next = fn(old?.data);
    if (next === undefined) return false;
    const result = await store.setJSON(
      key,
      next,
      old ? { onlyIfMatch: old.etag } : { onlyIfNew: true },
    );
    if (result.modified) return true;
  }
  return false;
}
const today = () => new Date().toISOString().slice(0, 10);
function safeMessage(msg) {
  return (
    ["Hiring", "Project", "Say hello"].includes(msg.topic) &&
    ["name", "reply", "message"].every(
      (k) =>
        typeof msg[k] === "string" &&
        msg[k].trim() &&
        msg[k].length <= { name: 60, reply: 100, message: 550 }[k],
    ) &&
    !/[\r\n]/.test(msg.name) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.reply) &&
    !msg.website
  );
}
async function deliver(store, msg, ctx, salt) {
  if (!safeMessage(msg)) return fail(400);
  const now = Date.now();
  const key = digest(salt + today() + ctx.ip);
  const ok = await change(store, "contact-limits", (rows) => {
    const recent = (rows || []).filter((x) => x.at > now - 3600000);
    if (recent.length >= 120 || recent.filter((x) => x.key === key).length >= 5)
      return;
    return [...recent, { at: now, key }];
  });
  if (!ok) return fail(429);
  const entry = {
    id: randomBytes(16).toString("hex"),
    at: now,
    name: msg.name.trim(),
    reply: msg.reply.trim(),
    message: msg.message.trim(),
    topic: msg.topic,
    read: false,
  };
  const written = await change(store, "inbox", (rows) => {
    const current = (rows || []).filter((x) => x.at > now - 90 * 86400000);
    if (
      current.some(
        (x) =>
          x.at > now - 300000 &&
          x.reply === entry.reply &&
          x.message === entry.message,
      )
    )
      return current;
    if (current.length >= 400) return;
    return [entry, ...current];
  });
  return written ? reply({ ok: true }, 201) : fail(503);
}

export const valid = validProfile;
export async function handle(req, ctx, store, env) {
  const u = new URL(req.url);
  const canSet =
    hosts.includes(u.hostname) && u.protocol === "https:" && Date.now() < until;
  if (
    !env.OWNER_HASH &&
    (req.method === "POST" || u.searchParams.has("health"))
  ) {
    const credentials = await read(store, "owner");
    if (credentials) env = credentials;
  }
  if (req.method === "GET") {
    if (u.searchParams.has("health")) {
      await read(store, "views");
      return reply({
        storage: true,
        setup: canSet && !env.OWNER_HASH,
        ownerConfigured: !!(
          env.OWNER_NAME &&
          /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(env.OWNER_HASH || "")
        ),
      });
    }
    const profile = await read(store, "profile");
    if (u.searchParams.has("pdf")) {
      if (!profile?.pdf) return fail(404);
      return new Response(Buffer.from(profile.pdf, "base64"), {
        headers: {
          ...headers,
          "content-type": "application/pdf",
          "content-disposition":
            'attachment; filename="Harikanth_SS_Resume.pdf"',
          "content-security-policy": "sandbox; default-src 'none'",
        },
      });
    }
    return reply({ data: profile?.data || initial, uploaded: !!profile?.pdf });
  }
  if (req.method !== "POST") return fail(405);
  if (
    req.headers.get("origin") !== u.origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail(403);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > 2800000) return fail(413);
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return fail(400);
  }
  if (!msg?.action) return fail(400);
  if (!["save", "draft"].includes(msg.action) && raw.length > 32000)
    return fail(413);
  if (msg.action === "view") {
    const ok = await increment(
      store,
      "views",
      new Date().toISOString().slice(0, 10),
      1000000,
    );
    return ok ? reply({ ok }) : fail(429);
  }
  if (msg.action === "activate") {
    if (!canSet || env.OWNER_HASH) return fail(403);
    if (
      typeof msg.ticket !== "string" ||
      !/^[a-zA-Z0-9_-]{86}$/.test(msg.ticket) ||
      !verify(
        null,
        Buffer.from("portfolio-activation:" + u.hostname + ":" + until),
        publicKey,
        Buffer.from(msg.ticket, "base64url"),
      )
    )
      return fail(403);
    if (
      typeof msg.name !== "string" ||
      !/^[-a-zA-Z0-9_.]{3,50}$/.test(msg.name) ||
      typeof msg.password !== "string" ||
      msg.password.length < 16 ||
      msg.password.length > 256
    )
      return fail(400);
    const random = randomBytes(16).toString("hex");
    const key = await promisify(scrypt)(msg.password, random, 64);
    const saved = await store.setJSON(
      "owner",
      { OWNER_NAME: msg.name, OWNER_HASH: random + ":" + key.toString("hex") },
      { onlyIfNew: true },
    );
    return saved.modified ? reply({ ok: true }) : fail(409);
  }
  if (
    msg.action === "contact" &&
    !env.OWNER_HASH &&
    hosts.includes(u.hostname)
  ) {
    await store.setJSON("contact-salt", randomBytes(32).toString("hex"), {
      onlyIfNew: true,
    });
    const privateSalt = await read(store, "contact-salt");
    if (!privateSalt) return fail(503);
    return deliver(store, msg, ctx, privateSalt);
  }
  const [salt, hash] = (env.OWNER_HASH || "").split(":");
  if (
    !env.OWNER_NAME ||
    !/^\w{32}$/.test(salt) ||
    !/^([a-f0-9]{128})$/.test(hash)
  )
    return fail(503);
  if (msg.action === "contact") return deliver(store, msg, ctx, salt);
  if (msg.action === "login") {
    if (typeof msg.password !== "string" || msg.password.length > 256)
      return fail(400);
    const limitKey = digest(ctx.ip + salt);
    if (
      !(await change(store, "login-limits", (rows) => {
        const recent = (rows || []).filter(
          (row) => row.at > Date.now() - 900000,
        );
        if (
          recent.length >= 150 ||
          recent.filter((row) => row.key === limitKey).length >= 6
        )
          return;
        return [...recent, { key: limitKey, at: Date.now() }];
      }))
    )
      return fail(429);
    const key = await promisify(scrypt)(msg.password, salt, 64);
    if (
      !timingSafeEqual(key, Buffer.from(hash, "hex")) ||
      msg.name !== env.OWNER_NAME
    )
      return fail(401);
    const token = randomBytes(32).toString("hex");
    await store.setJSON("session", {
      id: digest(token + hash),
      expires: Date.now() + 1800000,
    });
    return reply({ ok: true }, 200, { "set-cookie": cookie(token, 1800) });
  }
  const token = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-owner=([a-f0-9]{64})(?:;|$)/)?.[1];
  const current = token && (await read(store, "session"));
  if (
    !current ||
    current.expires <= Date.now() ||
    current.id !== digest(token + hash)
  )
    return fail(401);
  if (msg.action === "logout") {
    await store.delete("session");
    return reply({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  if (msg.action === "mark" || msg.action === "remove") {
    const ok = await change(store, "inbox", (rows) => {
      if (!rows?.some((x) => x.id === msg.id)) return;
      return msg.action === "mark"
        ? rows.map((x) => (x.id === msg.id ? { ...x, read: true } : x))
        : rows.filter((x) => x.id !== msg.id);
    });
    return ok ? reply({ ok: true }) : fail(404);
  }
  const old = await store.getWithMetadata("profile", { type: "json" });
  const revision = old?.etag || null;
  let pdf = msg.action === "draft" ? null : old?.data.pdf || null;
  if (msg.pdf != null) {
    if (typeof msg.pdf !== "string" || !/^[a-zA-Z0-9+/]+={0,2}$/.test(msg.pdf))
      return fail(400);
    const bytes = Buffer.from(msg.pdf, "base64"),
      txt = bytes.toString("latin1");
    if (
      bytes.length > 2000000 ||
      !txt.startsWith("%PDF-") ||
      !txt.trimEnd().endsWith("%%EOF") ||
      /\/(JavaScript|JS|Launch|RichMedia)\b/i.test(txt) ||
      /\/EmbeddedFile\b(?!\s+\/Subtype\s+\/application#2Fc2pa\b)/i.test(txt)
    )
      return fail(400);
    pdf = bytes.toString("base64");
  }
  if (msg.action === "draft" || msg.action === "discard") {
    if (msg.revision !== revision) return fail(409);
    if (msg.action === "discard") {
      if (!msg.draftRevision) return fail(409);
      const result = await store.setJSON(
        "draft",
        { cleared: true },
        { onlyIfMatch: msg.draftRevision },
      );
      return result.modified ? reply({ ok: true }) : fail(409);
    }
    if (!valid(msg.data)) return fail(400);
    const result = await store.setJSON(
      "draft",
      { data: msg.data, pdf, revision, at: Date.now() },
      msg.draftRevision
        ? { onlyIfMatch: msg.draftRevision }
        : { onlyIfNew: true },
    );
    return result.modified ? reply({ ok: true }) : fail(409);
  }
  if (msg.action === "restore") {
    if (!old || msg.revision !== revision || !old.data.previous)
      return fail(409);
    const { data, pdf } = old.data;
    const result = await store.setJSON(
      "profile",
      { ...old.data.previous, previous: { data, pdf } },
      { onlyIfMatch: revision },
    );
    return result.modified ? reply({ ok: true }) : fail(409);
  }
  if (msg.action === "inbox") {
    const rows = (await read(store, "inbox")) || [],
      cutoff = Date.now() - 90 * 86400000;
    if (rows.some((x) => x.at <= cutoff))
      await change(store, "inbox", (current) =>
        current.filter((x) => x.at > cutoff),
      );
    return reply({ messages: rows.filter((x) => x.at > cutoff) });
  }
  const draft =
    msg.action === "dashboard"
      ? await store.getWithMetadata("draft", { type: "json" })
      : null;

  if (msg.action === "dashboard")
    return reply({
      draft: draft?.data?.cleared ? null : draft?.data || null,
      draftRevision: draft?.etag || null,
      uploaded: !!old?.data.pdf,
      canRestore: !!old?.data.previous,
      views: (await read(store, "views")) || {},
      data: old?.data.data || initial,
      revision: old?.etag || null,
    });
  if (msg.action !== "save" || !valid(msg.data)) return fail(400);
  if ((old?.etag || null) !== msg.revision) return fail(409);
  const result = await store.setJSON(
    "profile",
    {
      data: msg.data,
      pdf,
      previous: { data: old?.data.data || initial, pdf: old?.data.pdf || null },
    },
    old ? { onlyIfMatch: old.etag } : { onlyIfNew: true },
  );
  return result.modified ? reply({ ok: true }) : fail(409);
}
export default async (req, ctx) => {
  try {
    const { getStore } = await import("@netlify/blobs");
    const production = new URL(req.url).hostname === hosts[0];
    const env = production
      ? process.env
      : {
          OWNER_NAME: "owner",
          OWNER_HASH: process.env.PORTFOLIO_REVIEW_HASH_411,
        };
    return await handle(
      req,
      ctx,
      getStore({
        name: production
          ? "portfolio"
          : "portfolio-preview-" +
            digest(new URL(req.url).hostname).slice(0, 20),
        consistency: "strong",
      }),
      env,
    );
  } catch {
    return fail(503);
  }
};
