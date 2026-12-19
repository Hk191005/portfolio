export const initial = {
  summary:
    "I built the dashboard my family uses to run our gas agency and the product catalogue for an agricultural exporter.",
  role: "Full-stack developer",
  available: true,
  accent: "sage",
  about:
    "I’m a final-year IT student in Coimbatore. Helping with my family’s gas agency taught me what I want from software. When a customer calls, I should be able to find their last payment while we’re still on the phone.",
  education:
    "B.Tech in Information Technology · 2027 — Sri Krishna College of Technology (Autonomous), Coimbatore",
  projects: [
    {
      title: "Sri SS Gas Agency",
      subtitle: "React · TypeScript · Vite · Supabase",
      body: "I built a dashboard for our family business so we can check customer records, supplier purchases, sales and payments in one place.",
    },
    {
      title: "KL Traders",
      subtitle: "Next.js · React · TypeScript",
      body: "I built the public website for an agricultural exporter. Buyers can browse fresh produce and review individual products before getting in touch.",
    },
  ],
  experience: [
    {
      title: "Grevya Technologies Pvt Ltd",
      subtitle: "AI&ML Intern",
      date: "Feb – Jul 2026",
      body: "I reproduced bugs, tested fixes with developers and took part in sprint planning and code reviews.",
    },
    {
      title: "AJ & VG Media",
      subtitle: "Full-Stack Developer Intern",
      date: "May 2025",
      body: "I connected React screens to Spring Boot REST APIs and designed SQL schemas for the data behind them.",
    },
  ],
  skills: [
    {
      title: "Frontend",
      body: "React, TypeScript, Next.js, HTML, CSS, Tailwind CSS, JavaScript",
    },
    {
      title: "Backend",
      body: "Node.js, Express, Java, Spring Boot, REST APIs, Python",
    },
    {
      title: "Data & access",
      body: "SQL, PostgreSQL, Supabase, MySQL, MongoDB, RLS, JWT",
    },
    {
      title: "Tools & testing",
      body: "Git, GitHub, Netlify, Vercel, code review, functional testing",
    },
  ],
};
export function validProfile(d) {
  if (
    !d ||
    Object.keys(d).length !== Object.keys(initial).length ||
    !["sage", "gold"].includes(d.accent) ||
    typeof d.available !== "boolean"
  )
    return false;
  const fits = (s, n) => typeof s === "string" && s.length <= n;
  if (
    !["role", "summary", "education", "about"].every(
      (k) => fits(d[k], k === "role" ? 90 : 1600) && d[k].trim(),
    )
  )
    return false;
  return ["skills", "projects", "experience"].every(
    (k) =>
      Array.isArray(d[k]) &&
      d[k].length <= 16 &&
      d[k].every(
        (r) =>
          r &&
          Object.keys(r).length === Object.keys(initial[k][0]).length &&
          Object.keys(initial[k][0]).every((f) =>
            fits(r[f], f === "body" ? 2000 : 250),
          ) &&
          r.title.trim() &&
          r.body.trim(),
      ),
  );
}
