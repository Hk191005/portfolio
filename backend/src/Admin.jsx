import React, { useState, useEffect } from "react";
import { initial } from "./profile";
import "./admin.css";

const review = import.meta.env.VITE_REVIEW === "true";
const labels = {
  role: "Headline",
  summary: "Introduction",
  first: "Sri SS Gas Agency",
  second: "KL Traders",
  experience: "Grevya Technologies",
  previous: "AJ & VG Media",
  skills: "Skills · separate the four groups with |",
};
async function request(action, body = {}) {
  const r = await fetch("/api/portfolio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
  });
  if (!r.ok)
    throw Object.assign(
      Error(
        {
          401: "Sign in again with your owner account.",
          409: "This page changed elsewhere. Refresh before saving.",
          429: "Too many requests. Try again later.",
          503: "Owner access is not configured or storage is unavailable.",
        }[r.status] || "Check your fields or PDF and try again.",
      ),
      { status: r.status },
    );
  return r.json();
}
async function extract(file) {
  if (!file || file.size > 2000000 || file.type !== "application/pdf")
    throw Error("Choose a PDF under 2 MB.");
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const task = pdfjs.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  });
  const doc = await task.promise;
  let text = "";
  try {
    if (doc.numPages > 5) throw Error("Use up to five pages.");
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      text += content.items.map((item) => item.str || "").join(" ") + " ";
    }
  } finally {
    await task.destroy();
  }
  const clean = text.replace(/\s+/g, " ");
  const summary = clean.match(/Professional Summary (.+?) Education/i)?.[1];
  const skills = [
    "Frontend",
    "Backend",
    "Data & security",
    "Tools & practices",
  ].map((label) =>
    clean
      .split(label + ": ")[1]
      ?.split(/(?:Backend|Data & security|Tools & practices):|Projects/)[0]
      .trim(),
  );
  const patch = {};
  if (summary && summary.length < 680) patch.summary = summary;
  if (skills.every(Boolean) && skills.join("|").length < 680)
    patch.skills = skills.join("|");
  const pdf = await new Promise((resolve, reject) => {
    const f = new FileReader();
    f.onload = () => resolve(f.result.split(",")[1]);
    f.onerror = reject;
    f.readAsDataURL(file);
  });
  return { pdf, patch };
}
export default function Admin({ Portfolio }) {
  const [info, updateInfo] = useState({}),
    [messages, showMessages] = useState([]);
  async function inbox() {
    showMessages((await request("inbox")).messages);
  }
  const [d, set] = useState(review ? initial : null),
    [views, stats] = useState({}),
    [revision, rev] = useState(null),
    [msg, say] = useState(""),
    [busy, lock] = useState(false),
    [pdf, file] = useState(null),
    [show, preview] = useState(false);
  async function run(task) {
    lock(true);
    say("");
    try {
      await task();
    } catch (e) {
      if (e.status === 401) {
        set(null);
        file(null);
        showMessages([]);
        updateInfo({});
        stats({});
      }
      say(e.message || "Could not complete your request.");
    } finally {
      lock(false);
    }
  }
  async function refresh() {
    const r = await request("dashboard");
    set(r.data);
    updateInfo(r);
    await inbox();
    stats(r.views);
    rev(r.revision);
  }
  useEffect(() => {
    if (!review)
      run(async () => {
        try {
          await refresh();
        } catch (e) {
          if (e.status !== 401) throw e;
        }
      });
  }, []);
  const update = (k, v) => set((prev) => ({ ...prev, [k]: v }));
  if (show)
    return (
      <>
        <button className="return" onClick={() => preview(false)}>
          Return to editor
        </button>
        <Portfolio
          data={d}
          resume={
            pdf
              ? "data:application/pdf;base64," + pdf
              : info.uploaded
                ? "/api/portfolio?pdf=1"
                : "/Harikanth_SS_Resume.pdf"
          }
        />
      </>
    );
  return (
    <main className="admin">
      <a href="/">← Portfolio</a>
      <h1>{review ? "Try the editor" : "Portfolio manager"}</h1>
      {review && (
        <p>
          This private demo keeps edits in memory. Refresh to reset. Live
          analytics and publishing are disabled.
        </p>
      )}
      {!d ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const body = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await request("login", body);
              await refresh();
            });
          }}
        >
          <label>
            Username
            <input name="name" required autoComplete="username" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button disabled={busy}>Sign in</button>
        </form>
      ) : (
        <>
          {!review && (
            <>
              <button
                onClick={() =>
                  run(async () => {
                    await request("logout");
                    set(null);
                    updateInfo({});
                    showMessages([]);
                    stats({});
                    file(null);
                  })
                }
              >
                Sign out
              </button>
              <h2>Inbox · {messages.filter((m) => !m.read).length} unread</h2>
              <p>Messages from the contact form appear here for 90 days.</p>
              <button disabled={busy} onClick={() => run(inbox)}>
                Refresh inbox
              </button>
              {messages.map((m) => (
                <div className="inquiry" key={m.id}>
                  <strong>
                    {m.read ? "" : "New · "}
                    {m.topic} · {m.name}
                  </strong>
                  <time>{new Date(m.at).toLocaleString()}</time>
                  <p>{m.message}</p>
                  <a
                    href={
                      "mailto:" +
                      encodeURIComponent(m.reply).replace("%40", "@")
                    }
                  >
                    {m.reply}
                  </a>
                  <div className="actions">
                    {!m.read && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            await request("mark", { id: m.id });
                            await inbox();
                          })
                        }
                      >
                        Mark read
                      </button>
                    )}
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Delete this message permanently?"))
                          run(async () => {
                            await request("remove", { id: m.id });
                            await inbox();
                          });
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              <h2>Page views</h2>
              <p>Daily totals in UTC for the last 30 dates with activity.</p>
              {Object.keys(views).length
                ? Object.entries(views)
                    .sort()
                    .reverse()
                    .map(([day, count]) => (
                      <div className="row" key={day}>
                        {day}
                        <meter
                          value={count}
                          max={Math.max(...Object.values(views))}
                        />
                        {count}
                      </div>
                    ))
                : "No views recorded yet."}
              <h2>Publishing</h2>
              <p>
                Save text and appearance privately. A selected PDF is sent only
                when you publish.
              </p>
              <div className="actions">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await request("draft", {
                        data: d,
                        revision,
                        draftRevision: info.draftRevision,
                      });
                      updateInfo(await request("dashboard"));
                      say("Draft saved privately.");
                    })
                  }
                >
                  Save draft
                </button>
                {info.draft && (
                  <>
                    <button
                      disabled={busy}
                      onClick={() => {
                        set(info.draft.data);
                        file(null);
                        say("Draft loaded. Review before publishing.");
                      }}
                    >
                      Load draft
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Discard the saved draft?"))
                          run(async () => {
                            await request("discard", {
                              revision,
                              draftRevision: info.draftRevision,
                            });
                            updateInfo(await request("dashboard"));
                          });
                      }}
                    >
                      Discard draft
                    </button>
                  </>
                )}
                {info.canRestore && (
                  <button
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm("Restore the previous published text and PDF?")
                      )
                        run(async () => {
                          await request("restore", { revision });
                          file(null);
                          await refresh();
                          say("Previous version restored.");
                        });
                    }}
                  >
                    Restore previous version
                  </button>
                )}
              </div>
            </>
          )}
          <label>
            Use a test PDF only · published files become public
            <input
              key={pdf ? "selected" : "empty"}
              type="file"
              disabled={busy}
              accept="application/pdf"
              onChange={(e) => {
                const f = e.target.files[0];
                file(null);
                if (f)
                  run(async () => {
                    const r = await extract(f);
                    file(r.pdf);
                    set((prev) => ({ ...prev, ...r.patch }));
                    say(
                      "PDF ready. Review these imported fields before saving — " +
                        (Object.keys(r.patch).join(", ") ||
                          "no matching fields"),
                    );
                  });
              }}
            />
          </label>
          {pdf && (
            <button type="button" onClick={() => file(null)}>
              Remove pending PDF
            </button>
          )}
          <small>
            Matching summary and skills sections fill the draft. Check every
            field. Saving replaces the downloadable PDF if selected.
          </small>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!review)
                run(async () => {
                  await request("save", { data: d, revision, pdf });
                  file(null);
                  await refresh();
                  say("Published successfully.");
                });
            }}
          >
            <label>
              <input
                type="checkbox"
                checked={d.available}
                onChange={(e) => update("available", e.target.checked)}
              />{" "}
              Open to work
            </label>
            <label>
              Accent
              <select
                value={d.accent}
                onChange={(e) => update("accent", e.target.value)}
              >
                <option value="sage">Sage</option>
                <option value="gold">Gold</option>
              </select>
            </label>
            {Object.entries(labels).map(([k, label]) => (
              <label key={k}>
                {label}
                <textarea
                  required
                  rows={k === "role" ? 1 : 4}
                  maxLength={k === "role" ? 60 : 680}
                  value={d[k]}
                  onChange={(e) => update(k, e.target.value)}
                />
              </label>
            ))}
            <div className="actions">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  preview(true);
                  window.scrollTo(0, 0);
                }}
              >
                Preview changes
              </button>
              {!review && <button disabled={busy}>Publish changes</button>}
            </div>
          </form>
        </>
      )}
      <output role="status">{busy ? "Working…" : msg}</output>
    </main>
  );
}
