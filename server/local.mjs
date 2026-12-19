import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { randomUUID, scryptSync, randomBytes } from "node:crypto";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { handle } from "../netlify/functions/portfolio.mjs";
export function storage(file) {
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, data TEXT NOT NULL,etag TEXT NOT NULL)",
  );
  const getWithMetadata = (key) => {
    const row = db.prepare("SELECT * FROM records WHERE id=?").get(key);
    return row ? { data: JSON.parse(row.data), etag: row.etag } : null;
  };
  return {
    getWithMetadata,
    get: (key) => getWithMetadata(key)?.data ?? null,
    delete: (key) => db.prepare("DELETE FROM records WHERE id=?").run(key),
    setJSON(key, data, opts = {}) {
      const v = JSON.stringify(data),
        etag = randomUUID();
      const result = opts.onlyIfNew
        ? db
            .prepare("INSERT OR IGNORE INTO records VALUES(?,?,?)")
            .run(key, v, etag)
        : opts.onlyIfMatch
          ? db
              .prepare("UPDATE records SET data=?,etag=? WHERE id=? AND etag=?")
              .run(v, etag, key, opts.onlyIfMatch)
          : db
              .prepare("INSERT OR REPLACE INTO records VALUES(?,?,?)")
              .run(key, v, etag);
      return { modified: !!result.changes, etag };
    },
    close: () => db.close(),
  };
}
export function serve(store, env) {
  const root = resolve("dist");
  return createServer(async (req, res) => {
    try {
      const host = "127.0.0.1:" + req.socket.localPort;
      if (req.headers.host !== host) {
        res.writeHead(403);
        return res.end();
      }
      const url = new URL(req.url, "http://" + host);
      if (url.host !== host) {
        res.writeHead(403);
        return res.end();
      }
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self' blob:; img-src 'self' data:",
      );
      if (url.pathname === "/api/portfolio") {
        const parts = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 2800000) {
            res.writeHead(413);
            return res.end();
          }
          parts.push(chunk);
        }
        const request = new Request(url, {
          method: req.method,
          headers: req.headers,
          body: parts.length ? Buffer.concat(parts) : undefined,
        });
        const response = await handle(
          request,
          { ip: req.socket.remoteAddress },
          store,
          env,
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        return res.end(Buffer.from(await response.arrayBuffer()));
      }
      const path = ["/", "/admin", "/admin/", "/resume"].includes(url.pathname)
        ? "index.html"
        : url.pathname.slice(1);
      const file = resolve(root, path);
      const mime = {
        ".html": "text/html; charset=utf-8",
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".pdf": "application/pdf",
        ".jpg": "image/jpeg",
        ".png": "image/png",
        ".ico": "image/x-icon",
        ".woff2": "font/woff2",
        ".txt": "text/plain",
      }[extname(file)];
      if (!mime || !file.startsWith(root + sep) || !existsSync(file)) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader("Content-Type", mime);
      res.end(readFileSync(file));
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!existsSync("dist/index.html")) throw Error("Run npm run build first");
  mkdirSync(".local-data", { recursive: true, mode: 0o700 });
  const db = storage(".local-data/portfolio.sqlite");
  const pass = randomBytes(18).toString("base64url"),
    salt = randomBytes(16).toString("hex");
  const env = {
    OWNER_NAME: "owner",
    OWNER_HASH: salt + ":" + scryptSync(pass, salt, 64).toString("hex"),
  };
  serve(db, env).listen(8080, "127.0.0.1", () =>
    console.log(
      "Local admin http://127.0.0.1:8080/admin\nUsername owner\nTemporary local password",
      pass,
    ),
  );
}
