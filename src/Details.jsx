import React, { useEffect, useState, useRef } from "react";
import "./details.css";
export function useMotion() {
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("entered");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.06 },
    );
    const elements = document.querySelectorAll(
      ".project,article,.bio,#contact .reach,#contact form,#work h2,#experience h2",
    );
    elements.forEach((el) => {
      el.classList.add("reveal");
      observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);
}
export function Shot({ image, title, description, children }) {
  const dialog = useRef(null);
  const [demo, set] = useState(false);
  return (
    <div className="visual">
      {demo ? (
        children
      ) : (
        <button
          className="shot"
          aria-label={"Enlarge " + title + " screenshot"}
          onClick={() => dialog.current.showModal()}
        >
          <img loading="lazy" src={image} alt={description} />
          <span aria-hidden="true">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.8"
              fill="none"
            >
              <path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" />
            </svg>
          </span>
        </button>
      )}
      {children && (
        <button className="demo" aria-pressed={demo} onClick={() => set(!demo)}>
          {demo
            ? "← Show dashboard screenshot"
            : "Try the sample sales ledger →"}
        </button>
      )}
      <dialog
        ref={dialog}
        aria-label={title + " screenshot"}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="row">
          <b>{title}</b>
          <button
            aria-label="Close screenshot"
            onClick={() => dialog.current.close()}
          >
            Close ×
          </button>
        </div>
        <img src={image} loading="lazy" alt={description} />
      </dialog>
    </div>
  );
}
const topics = {
  Hiring: "Tell me about the role, team and location.",
  Project: "What would you like to build, and when do you need it?",
  "Say hello": "What’s on your mind?",
};
export function Composer({ mail }) {
  const [topic, pick] = useState("Hiring"),
    [note, feedback] = useState(""),
    [fallback, setFallback] = useState("");
  const [message, write] = useState("");
  const editor = useRef(null);
  const offline = import.meta.env.VITE_REVIEW === "true";
  const [sending, working] = useState(false);
  async function compose(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget),
      name = form.get("name").trim(),
      reply = form.get("reply").trim();
    if (!name || !message.trim()) {
      feedback("Enter your name and a short message.");
      return;
    }
    if (!offline) {
      const target = e.currentTarget;
      working(true);
      try {
        const result = await fetch("/api/portfolio", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "contact",
            topic,
            name,
            reply,
            message,
            website: form.get("website"),
          }),
        });
        if (result.status !== 201 || !(await result.json()).ok) throw Error();
        target.reset();
        write("");
        setFallback("");
        feedback("Delivered to the portfolio inbox. Thank you!");
        return;
      } catch {
        feedback("Delivery failed. Copy this draft and send it by email.");
      } finally {
        working(false);
      }
    }
    const subject = topic + " — " + name;
    const body = ["Hi Harikanth,", "", message.trim(), "", name, reply].join(
      "\n",
    );
    const address =
      "mailto:" +
      mail +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body);
    setFallback([mail, subject, body].join("\n\n"));
    if (offline) {
      feedback(
        "Send the draft from your email app. If it didn’t open, copy the draft below.",
      );
      window.location.href = address;
    }
  }
  return (
    <form
      className="compose"
      onSubmit={compose}
      onChange={() => {
        feedback("");
        setFallback("");
      }}
    >
      <input name="website" hidden autoComplete="off" tabIndex={-1} />
      <fieldset>
        <legend>What’s this about?</legend>
        <div className="topics">
          {Object.keys(topics).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => {
                pick(t);
                feedback("");
                setFallback("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="pair">
        <label>
          Your name
          <input
            name="name"
            autoComplete="name"
            placeholder="Full name"
            required
            maxLength={60}
          />
        </label>
        <label>
          Email address
          <input
            name="reply"
            autoComplete="email"
            type="email"
            placeholder="you@company.com"
            required
            maxLength={100}
          />
        </label>
      </div>
      <label>
        Message
        <textarea
          name="message"
          placeholder={topics[topic]}
          required
          rows="4"
          maxLength="550"
          value={message}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="row">
        <button className="btn solid" type="submit" disabled={sending}>
          {offline ? "Open email draft" : sending ? "Sending…" : "Send message"}{" "}
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
            fill="none"
          >
            <path d="M21 3 3 10l8 3 3 8zM11 13 21 3" />
          </svg>
        </button>
        <small>{message.length} / 550</small>
      </div>
      <output role="status">
        {note ||
          (offline
            ? "Review and send in your email app."
            : "Sent to my private inbox. Messages are visible for 90 days.")}
      </output>
      {fallback && (
        <div>
          <textarea
            aria-label="Email draft"
            ref={editor}
            readOnly
            value={fallback}
          />
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(fallback);
                feedback("Draft copied.");
              } catch {
                editor.current.select();
                feedback("Draft selected. Copy it into your email app.");
              }
            }}
          >
            Copy draft
          </button>
        </div>
      )}
    </form>
  );
}
