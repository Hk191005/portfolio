import Resume from "./Resume";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/host-grotesk";
import "./style.css";
import gas from "./assets/ssgass.jpg";
import kl from "./assets/kltraders.jpg";
import { Composer, Shot, useMotion } from "./Details";
import portrait from "./assets/profile-photo-hd.png";
import { initial } from "./profile";
const mail = "hkhk7367@gmail.com";
const api = "/api/portfolio";
const preview = import.meta.env.VITE_REVIEW === "true";
const paths = {
  arrow: "M5 12h14m-6-6 6 6-6 6",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z",
  menu: "M3 7h18M3 17h18",
  close: "M5 5l14 14M5 19 19 5",
  link: "M5 19 19 5M6 5h13v13",
  pin: "M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
};
function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
function Ledger() {
  const [filter, set] = useState("All");
  const records = [
    ["Bakery", "17 kg", "Paid"],
    ["Canteen", "21 kg", "Due"],
    ["Household", "12 kg", "Paid"],
  ];
  return (
    <div className="ledger">
      <div className="sheet">
        <div className="row">
          <b>Sales ledger</b>
          <small>Sample data</small>
        </div>
        <div className="filters">
          {["All", "Paid", "Due"].map((x) => (
            <button key={x} aria-pressed={x === filter} onClick={() => set(x)}>
              {x}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {records
            .filter((r) => filter === "All" || r[2] === filter)
            .map(([name, size, status]) => (
              <div className="record" key={name}>
                <strong>{name}</strong>
                <span>{size}</span>
                <span className={status}>{status}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
function Portfolio({ data: d, resume }) {
  useMotion();
  const [menu, toggle] = useState(false),
    [light, setLight] = useState(
      () => localStorage.getItem("mode") === "light",
    ),
    [copied, copy] = useState("");
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") {
        toggle(false);
        document.getElementById("menu").focus();
      }
    };
    if (menu) window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  useEffect(() => {
    if (location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  const links = (
    <>
      {!!d.projects.length && (
        <a href={d.projects.length ? "#work" : "#about"}>Work</a>
      )}
      {!!d.experience.length && <a href="#experience">Experience</a>}
      <a href="#about">About</a>
      <a href="#contact">Contact</a>
    </>
  );
  return (
    <div id="top" className={(light ? "light " : "") + d.accent}>
      <a className="skip" href={d.projects.length ? "#work" : "#about"}>
        Skip to work
      </a>
      <header className="wrap row">
        <a className="mark" aria-label="Harikanth home" href="#top">
          HK<span>.</span>
        </a>
        <nav
          id="navigation"
          className={menu ? "open" : ""}
          onClick={() => toggle(false)}
        >
          {links}
        </nav>
        <div className="controls">
          <button
            aria-label={light ? "Use dark mode" : "Use light mode"}
            onClick={() => {
              localStorage.setItem("mode", light ? "dark" : "light");
              setLight(!light);
            }}
          >
            <Icon name={light ? "moon" : "sun"} />
          </button>
          <a
            className="btn outline"
            href={resume}
            download={
              resume === "/resume" ? undefined : "Harikanth_SS_Resume.pdf"
            }
          >
            Résumé <Icon name="download" />
          </a>
          <button
            id="menu"
            aria-controls="navigation"
            aria-expanded={menu}
            aria-label="Navigation menu"
            onClick={() => toggle(!menu)}
          >
            <Icon name={menu ? "close" : "menu"} />
          </button>
        </div>
      </header>
      <main onClick={() => toggle(false)}>
        <section className="hero wrap">
          <div className="intro">
            {d.available && <div className="status">Open to work</div>}
            <h1>Harikanth S S</h1>
            <h2>{d.role}</h2>
            <p>{d.summary}</p>
            <div className="actions">
              <a
                href={d.projects.length ? "#work" : "#about"}
                className="btn solid"
              >
                {d.projects.length ? "View my work" : "About me"}{" "}
                <Icon name="arrow" />
              </a>
              <a className="btn outline" href="#contact">
                Get in touch
              </a>
            </div>
          </div>
          <figure>
            <div className="arch">
              <img src={portrait} fetchPriority="high" alt="Harikanth S S" />
            </div>
            <figcaption>
              <Icon name="pin" />
              Coimbatore, India
            </figcaption>
          </figure>
        </section>
        {d.projects.length > 0 && (
          <div className="paper" id="work">
            <div className="wrap block">
              <h2>
                Selected work<span>.</span>
              </h2>
              {d.projects.map(({ title, subtitle, body }, i) => {
                const agency = /sri\s*ss\s*gas/i.test(title),
                  traders = /^kl\s+traders/i.test(title);
                return (
                  <section
                    key={i}
                    className={
                      "project " +
                      (i % 2 ? "reverse" : "") +
                      (!agency && !traders ? " plain" : "")
                    }
                  >
                    {agency ? (
                      <Shot
                        image={gas}
                        title="Sri SS Gas Agency"
                        description="Dashboard with sample sales and stock"
                      >
                        <Ledger />
                      </Shot>
                    ) : traders ? (
                      <Shot
                        image={kl}
                        title="KL Traders"
                        description="KL Traders agricultural exports homepage"
                      />
                    ) : null}
                    <div>
                      <h3>{title}</h3>
                      <p>{body}</p>
                      <strong>{subtitle}</strong>
                      {agency && (
                        <details>
                          <summary>How it works</summary>
                          <p>
                            After signing in, we can check customer payments
                            alongside sales and export reports as CSV or PDF.
                          </p>
                        </details>
                      )}
                      {traders && (
                        <a
                          href="https://kltraders.netlify.app/"
                          className="textlink"
                        >
                          Visit website <Icon name="link" />
                        </a>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        )}
        {d.experience.length > 0 && (
          <section className="wrap block" id="experience">
            <h2>
              Experience<span>.</span>
            </h2>
            {d.experience.map(({ date, title, subtitle, body }, i) => (
              <article key={i}>
                <time>{date}</time>
                <div>
                  <h3>{title}</h3>
                  <b>{subtitle}</b>
                  <p>{body}</p>
                </div>
              </article>
            ))}
          </section>
        )}
        <div className="paper">
          <div className="wrap block">
            <section className="bio" id="about">
              <h2>
                About me<span>.</span>
              </h2>
              <p>{d.about}</p>
            </section>
            <section className="bio">
              <h3>Education</h3>
              <p>{d.education}</p>
            </section>
            {d.skills.length > 0 && (
              <section className="bio">
                <h3>Technical skills</h3>
                <div>
                  {d.skills.map(({ title, body }, i) => (
                    <div key={i}>
                      <b>{title}</b>
                      <p>{body}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
        <section className="wrap block" id="contact">
          <div className="reach">
            <svg className="flight" viewBox="0 0 300 94" aria-hidden="true">
              <path
                className="route"
                d="M2 68C40 25 116 95 125 49S71 42 106 64S187 72 243 26"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="5 6"
                fill="none"
              />
              <g className="plane">
                <path fill="currentColor" d="M225 19 291 4 254 60 249 33Z" />
                <path d="M249 33 291 4" stroke="var(--bg)" strokeWidth="2" />
              </g>
            </svg>
            <h2>
              Get in touch<span>.</span>
            </h2>
            <p>
              {d.available
                ? "I’m available to start now. If you’re hiring a developer or have a project in mind, I’d love to hear about it."
                : "Have a project in mind? Tell me what you’re working on."}
            </p>
            <div className="actions">
              <a className="email" href={"mailto:" + mail}>
                {mail}
              </a>
              <button
                aria-label="Copy email"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(mail);
                    copy("Copied");
                  } catch {
                    copy("Select the address to copy");
                  }
                  setTimeout(() => copy(""), 3000);
                }}
              >
                <Icon name="copy" />
              </button>
            </div>
            <small role="status">{copied}</small>
            <div className="actions">
              <a href="https://www.linkedin.com/in/harikanthss/">
                LinkedIn <Icon name="link" />
              </a>
              <a href="https://github.com/Hk191005">
                GitHub <Icon name="link" />
              </a>
            </div>
          </div>
          <Composer mail={mail} />
        </section>
      </main>
      <footer className="wrap row">
        © Harikanth S S<a href="#top">Back to top ↑</a>
      </footer>
    </div>
  );
}
function App() {
  const [state, set] = useState({
    data: initial,
    resume:
      import.meta.env.VITE_BUNDLED_PDF === "true" || preview
        ? "/Harikanth_SS_Resume.pdf"
        : "/resume",
  });
  useEffect(() => {
    if (preview) return;
    fetch(api)
      .then((r) => r.json())
      .then((r) => {
        if (r.data)
          set({
            data: r.data,
            resume: r.uploaded ? api + "?pdf=1" : state.resume,
          });
      })
      .catch(() => {});
    if (navigator.doNotTrack !== "1")
      fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"action":"view"}',
      }).catch(() => {});
  }, []);
  return location.pathname === "/resume" ? (
    <Resume data={state.data} mail={mail} />
  ) : (
    <Portfolio {...state} />
  );
}
const root = createRoot(document.getElementById("root"));
if (
  (preview && location.search === "?editor") ||
  ["/admin", "/admin/", "/admin/index.html"].includes(location.pathname)
)
  import("./Admin").then(({ default: Admin }) =>
    root.render(<Admin Portfolio={Portfolio} />),
  );
else root.render(<App />);
