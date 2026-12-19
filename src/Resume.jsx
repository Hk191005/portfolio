import React from "react";
export default function Resume({ data: d, mail }) {
  return (
    <main className="cv">
      <div className="row">
        <a href="/">← Portfolio</a>
        <button className="btn outline" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>
      <h1>Harikanth S S</h1>
      <b>{d.role} · Coimbatore, India</b>
      <div>
        <a href={"mailto:" + mail}>{mail}</a>
        <a href="https://www.linkedin.com/in/harikanthss/">
          linkedin.com/in/harikanthss
        </a>
      </div>
      <p>{d.summary}</p>
      {["experience", "projects", "skills"].map(
        (k) =>
          d[k].length > 0 && (
            <section key={k}>
              <h2>{k}</h2>
              {d[k].map((r, i) => (
                <div key={i}>
                  <strong>{r.title}</strong>
                  {r.subtitle && " · " + r.subtitle}
                  {r.date && " · " + r.date}
                  {k === "skills" ? " — " + r.body : <p>{r.body}</p>}
                </div>
              ))}
            </section>
          ),
      )}
      <h2>Education</h2>
      <p>{d.education}</p>
    </main>
  );
}
