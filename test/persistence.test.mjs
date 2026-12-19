import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { storage } from "../server/local.mjs";
test("restart keeps data and refuses stale updates", () => {
  const dir = mkdtempSync(tmpdir() + "/portfolio-");
  let db = storage(dir + "/test.db");
  try {
    const a = db.setJSON("profile", { name: "First" }, { onlyIfNew: true });
    db.close();
    db = storage(dir + "/test.db");
    assert.equal(db.get("profile").name, "First");
    assert.equal(
      db.setJSON("profile", { name: "Second" }, { onlyIfMatch: a.etag })
        .modified,
      true,
    );
    assert.equal(
      db.setJSON("profile", { name: "Lost" }, { onlyIfMatch: a.etag }).modified,
      false,
    );
    assert.equal(db.get("profile").name, "Second");
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
