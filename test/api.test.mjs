import test from "node:test";
import assert from "node:assert/strict";
import { scryptSync, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { handle } from "../netlify/functions/portfolio.mjs";
import { initial } from "../src/profile.js";
const salt = randomBytes(16).toString("hex"),
  password = randomBytes(16).toString("hex");
const env = {
  OWNER_NAME: "owner",
  OWNER_HASH: salt + ":" + scryptSync(password, salt, 64).toString("hex"),
};
const origin = "https://portfolio.example";
function setup() {
  const map = new Map();
  const store = {
    get: (key) => structuredClone(map.get(key)?.data),
    getWithMetadata: (key) => structuredClone(map.get(key)),
    delete: (key) => map.delete(key),
    setJSON(key, data, options = {}) {
      if (
        (options.onlyIfNew && map.has(key)) ||
        (options.onlyIfMatch && map.get(key)?.etag !== options.onlyIfMatch)
      )
        return { modified: false };
      map.set(key, { data, etag: crypto.randomUUID() });
      return { modified: true };
    },
  };
  let cookie = "";
  const call = (body, from = origin, config = env, path = "") =>
    handle(
      new Request(
        origin + "/api/portfolio" + path,
        body
          ? {
              method: "POST",
              headers: {
                origin: from,
                cookie,
                "content-type": "application/json",
              },
              body: JSON.stringify(body),
            }
          : {},
      ),
      { ip: "127.0.0.1" },
      store,
      config,
    );
  async function login() {
    const r = await call({ action: "login", name: "owner", password });
    assert.equal(r.status, 200);
    cookie = r.headers.get("set-cookie");
    assert.match(cookie, /Secure; HttpOnly; SameSite=Strict/);
  }
  return { call, login, map };
}
test("public response omits private fields", async () => {
  const { call } = setup();
  assert.deepEqual(await (await call()).json(), {
    data: initial,
    uploaded: false,
  });
});
test("no owner configuration fails closed", async () =>
  assert.equal(
    (await setup().call({ action: "login" }, origin, {})).status,
    503,
  ));
test("unauthenticated write blocked", async () =>
  assert.equal(
    (await setup().call({ action: "save", data: initial })).status,
    401,
  ));
test("cross origin blocked", async () =>
  assert.equal(
    (await setup().call({ action: "view" }, "https://other.example")).status,
    403,
  ));
test("login limit", async () => {
  const { call } = setup();
  for (let i = 0; i < 7; i++)
    assert.equal(
      (await call({ action: "login", password: "wrong" })).status,
      i === 6 ? 429 : 401,
    );
});
test("end session and reject replay", async () => {
  const { call, login } = setup();
  await login();
  await call({ action: "logout" });
  assert.equal((await call({ action: "dashboard" })).status, 401);
});
test("expired session", async () => {
  const { call, login, map } = setup();
  await login();
  map.get("session").data.expires = 0;
  assert.equal((await call({ action: "dashboard" })).status, 401);
});
test("views require sign in to read", async () => {
  const { call, login } = setup();
  await call({ action: "view" });
  await call({ action: "view" });
  await login();
  assert.deepEqual(
    Object.values((await (await call({ action: "dashboard" })).json()).views),
    [2],
  );
});
test("edit, stale write and PDF round trip", async () => {
  const { call, login } = setup();
  await login();
  const pdf = existsSync("public/Harikanth_SS_Resume.pdf")
    ? readFileSync("public/Harikanth_SS_Resume.pdf")
    : Buffer.from("%PDF-1.4\ntransport sample\n%%EOF");
  const save = {
    action: "save",
    data: { ...initial, available: false },
    pdf: pdf.toString("base64"),
    revision: null,
  };
  assert.equal((await call(save)).status, 200);
  assert.equal((await call(save)).status, 409);
  assert.deepEqual(await (await call()).json(), {
    data: save.data,
    uploaded: true,
  });
  assert.deepEqual(
    Buffer.from(await (await call(null, origin, env, "?pdf=1")).arrayBuffer()),
    pdf,
  );
});
test("reject malformed PDF, fields and oversized submission", async () => {
  const { call, login } = setup();
  await login();
  for (const bad of [
    { pdf: "AAAA" },
    { data: { ...initial, role: 42 } },
    { data: { ...initial, accent: "bad" } },
  ])
    assert.equal(
      (await call({ action: "save", data: initial, revision: null, ...bad }))
        .status,
      400,
    );
  assert.equal(
    (await call({ action: "save", pdf: "a".repeat(2800000) })).status,
    413,
  );
});
test("draft isolation, conflict, publish and restore", async () => {
  const { login, call } = setup();
  await login();
  const data = { ...initial, role: "Updated headline" };
  const draft = { action: "draft", data, revision: null };
  assert.equal((await call(draft)).status, 200);
  assert.equal((await call(draft)).status, 409);
  assert.equal((await (await call()).json()).data.role, initial.role);
  const saved = await (await call({ action: "dashboard" })).json();
  assert.deepEqual(saved.draft.data, data);
  assert.equal(
    (await call({ action: "save", data, revision: null })).status,
    200,
  );
  const current = await (await call({ action: "dashboard" })).json();
  assert.equal(current.canRestore, true);
  assert.equal((await call({ action: "restore", revision: null })).status, 409);
  assert.equal(
    (await call({ action: "restore", revision: current.revision })).status,
    200,
  );
  assert.deepEqual((await (await call()).json()).data, initial);
});
const contact = {
  action: "contact",
  name: "Test",
  reply: "test@example.com",
  topic: "Project",
  message: "Sample enquiry",
};
test("private inbox, mark, deduplicate and remove", async () => {
  const { login, call } = setup();
  for (let i = 0; i < 2; i++) assert.equal((await call(contact)).status, 201);
  assert.equal((await call({ action: "inbox" })).status, 401);
  assert.equal((await call()).clone().headers.get("cache-control"), "no-store");
  assert.ok(!(await (await call()).text()).includes("test@example.com"));
  await login();
  const inbox = async () =>
    (await (await call({ action: "inbox" })).json()).messages;
  const items = await inbox();
  assert.equal(items.length, 1);
  const { id } = items[0];
  await call({ action: "mark", id });
  assert.ok((await inbox())[0].read);
  await call({ action: "remove", id });
  assert.deepEqual(await inbox(), []);
});
test("spam and invalid input rejected", async () => {
  const { call } = setup();
  for (const bad of [
    { reply: "test\n@x.com" },
    { name: " " },
    { topic: "invalid" },
    { website: "spam" },
    { message: "x".repeat(551) },
  ])
    assert.equal((await call({ ...contact, ...bad })).status, 400);
  for (let i = 0; i < 6; i++)
    assert.equal(
      (await call({ ...contact, message: String(i) })).status,
      i === 5 ? 429 : 201,
    );
});
