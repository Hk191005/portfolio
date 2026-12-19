import React, { useState, useEffect } from "react";
import { initial } from "./profile";
import "./admin.css";

const review = import.meta.env.VITE_REVIEW === "true";
import { parseResume } from "./reader";
import { validProfile } from "./profile";
const labels = {
  role: "Headline",
  summary: "Introduction",
  about: "About me",
  education: "Education",
};
function Rows({ items, kind, update }) {
  const fields =
    kind === "experience"
      ? {
          title: "Company",
          subtitle: "Position",
          date: "Location and dates",
          body: "Responsibilities",
        }
      : kind === "projects"
        ? { title: "Project", subtitle: "Technologies", body: "Description" }
        : { title: "Group", body: "Skills" };
  function move(i, j) {
    const copy = [...items];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    update(kind, copy);
  }
  return (
    <section className="records">
      <h2>
        {kind[0].toUpperCase() + kind.slice(1)} · {items.length}
      </h2>
      {items.map((row, i) => (
        <fieldset key={i}>
          <legend>{row.title || "New entry"}</legend>
          {Object.entries(fields).map(([key, label]) => (
            <label key={key}>
              {label}
              <textarea
                rows={key === "body" ? 3 : 1}
                required={key === "body" || key === "title"}
                maxLength={key === "body" ? 2000 : 250}
                value={row[key]}
                onChange={(e) =>
                  update(
                    kind,
                    items.map((r, j) =>
                      j === i ? { ...r, [key]: e.target.value } : r,
                    ),
                  )
                }
              />
            </label>
          ))}
          <div className="actions">
            <button type="button" disabled={!i} onClick={() => move(i, i - 1)}>
              Move up
            </button>
            <button
              type="button"
              disabled={i === items.length - 1}
              onClick={() => move(i, i + 1)}
            >
              Move down
            </button>
            <button
              type="button"
              onClick={() =>
                update(
                  kind,
                  items.filter((_, j) => j !== i),
                )
              }
            >
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        disabled={items.length >= 16}
        onClick={() =>
          update(kind, [
            ...items,
            Object.fromEntries(Object.keys(fields).map((f) => [f, ""])),
          ])
        }
      >
        Add{" "}
        {kind === "projects"
          ? "project"
          : kind === "skills"
            ? "skill group"
            : "position"}
      </button>
    </section>
  );
}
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
          403: "Invalid or expired setup file, or request origin rejected.",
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
      text +=
        content.items
          .map((item) => (item.str || "") + (item.hasEOL ? "\n" : " "))
          .join("") + "\n";
    }
  } finally {
    await task.destroy();
  }
  const { patch, warnings } = parseResume(text);
  const pdf = await new Promise((resolve, reject) => {
    const f = new FileReader();
    f.onload = () => resolve(f.result.split(",")[1]);
    f.onerror = reject;
    f.readAsDataURL(file);
  });
  return { pdf, patch, warnings };
}
export default function Admin({ Portfolio }) {
  const [setup, setupMode] = useState(false);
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
          const response = await fetch("/api/portfolio?health=1");
          const h = await response.json();
          setupMode(!!h.setup);
          if (h.ownerConfigured) await refresh();
          else if (!h.setup)
            say("Owner setup unavailable. Check the hosting configuration.");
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
                : review || import.meta.env.VITE_BUNDLED_PDF === "true"
                  ? "/Harikanth_SS_Resume.pdf"
                  : "/resume"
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
              if (setup) {
                if (body.password !== body.confirm)
                  throw Error("Passwords do not match.");
                if (!body.ticket?.size || body.ticket.size > 256)
                  throw Error("Choose your private setup file.");
                await request("activate", {
                  ticket: (await body.ticket.text()).trim(),
                  name: body.name,
                  password: body.password,
                });
                setupMode(false);
              }
              await request("login", {
                name: body.name,
                password: body.password,
              });
              await refresh();
            });
          }}
        >
          {setup && (
            <>
              <h2>Set up owner access</h2>
              <p>
                Choose the private setup file and create your own login. Use
                3–50 letters, digits, dashes, dots or underscores for your
                username and at least 16 characters for your password.
              </p>
              <label>
                Owner setup file
                <input name="ticket" type="file" accept=".txt" required />
              </label>
            </>
          )}
          <label>
            Username
            <input name="name" required autoComplete="username" />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={setup ? 16 : 1}
              maxLength={256}
              autoComplete={setup ? "new-password" : "current-password"}
              required
            />
          </label>
          {setup && (
            <label>
              Confirm password
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
              />
            </label>
          )}
          <button disabled={busy}>
            {setup ? "Create owner account" : "Sign in"}
          </button>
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
                Drafts save the text, appearance and attached PDF privately.
              </p>
              <div className="actions">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await request("draft", {
                        pdf,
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
                        file(info.draft.pdf || null);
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
            Import résumé · PDF up to 2 MB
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
                      "PDF ready. Review " +
                        Object.entries(r.patch)
                          .map(([k, v]) =>
                            Array.isArray(v) ? v.length + " " + k : k,
                          )
                          .join(", ") +
                        (r.warnings.length
                          ? ". Unchanged sections: " + r.warnings.join(", ")
                          : "") +
                        ".",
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
            The reader updates projects, positions, education, summary and
            skills locally. Check every field. Saving replaces the downloadable
            PDF if selected.
          </small>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!review)
                run(async () => {
                  if (!validProfile(d))
                    throw Error("Check section lengths and required fields.");
                  if (
                    pdf &&
                    !confirm(
                      "Publishing makes the entire attached PDF available to visitors, including any phone number and email in it. Publish it?",
                    )
                  )
                    return;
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
                  maxLength={k === "role" ? 90 : 1600}
                  value={d[k]}
                  onChange={(e) => update(k, e.target.value)}
                />
              </label>
            ))}
            {["projects", "experience", "skills"].map((k) => (
              <Rows key={k} kind={k} items={d[k]} update={update} />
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
