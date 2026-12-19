// Character n-gram TF-IDF nearest-neighbour model for short English headings.
// Training examples stay in the browser. No PDF content is sent to a model provider.
const classes = {
  summary:
    "Summary|Professional summary|Profile|Personal profile|Career objective|Objective|About me|Executive summary|Professional overview|Career profile",
  skills:
    "Skills|Technical skills|Skills and tools|Technical expertise|Core competencies|Technologies|Tech stack|Technical proficiencies|Skills & technologies|Key skills",
  projects:
    "Projects|Selected projects|Academic projects|Personal projects|Technical projects|Project experience|Project portfolio|Key projects|Professional projects|Relevant projects",
  experience:
    "Experience|Work experience|Professional experience|Employment|Work history|Internships|Internship experience|Employment history|Relevant experience|Industry experience|Career history|Professional background",
  education:
    "Education|Academic background|Academics|Educational qualifications|Academic qualifications|Education and training|Qualifications",
  skip: "Contact|Languages|Interests|Achievements|Certifications|References|Awards|Hobbies|Extracurricular activities|Additional information|Volunteering|Personal details",
};
function features(text) {
  const v = new Map();
  for (const word of text.toLowerCase().match(/[a-z]+/g) || []) {
    const s = " " + word + " ";
    for (let i = 0; i < s.length - 2; i++) v.set(s.slice(i, i + 3), 1);
  }
  return v;
}
const training = Object.entries(classes).flatMap(([type, labels]) =>
  labels.split("|").map((label) => ({ type, x: features(label) })),
);
const freq = new Map();
for (const { x } of training)
  for (const key of x.keys()) freq.set(key, (freq.get(key) || 0) + 1);
function vector(x) {
  let total = 0;
  for (const k of x.keys()) {
    const w = Math.log((training.length + 1) / (1 + (freq.get(k) || 0))) + 1;
    x.set(k, w);
    total += w * w;
  }
  for (const [k, w] of x) x.set(k, w / Math.sqrt(total));
  return x;
}
training.forEach((t) => vector(t.x));
export function classify(s) {
  if (
    s.length > 44 ||
    /[|@•0-9.,]/.test(s) ||
    s.split(/\s+/).length > 6 ||
    /:./.test(s)
  )
    return;
  const x = vector(features(s));
  const scores = {};
  for (const row of training) {
    let similarity = 0;
    for (const [k, w] of x) similarity += w * (row.x.get(k) || 0);
    scores[row.type] = Math.max(similarity, scores[row.type] || 0);
  }
  const [top, next] = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (top[1] > 0.74 && top[1] - next[1] > 0.055) return top[0];
}
const clean = (s) => s.trim().replace(/\s+/g, " ");
const bullet = /^[•●▪◦‣–*-]\s*/;
const parts = (s) =>
  s
    .split(/\s*\|\s*|\s+[–—]\s+/)
    .map(clean)
    .filter(Boolean);
function records(lines, job) {
  const out = [];
  let row,
    details = false;
  for (const line of lines) {
    const p = parts(line),
      isDate = /\b(?:19|20)\d{2}\b|\bpresent\b/i.test(line);
    if (!bullet.test(line) && job && row && isDate && !details && !row.date) {
      row.date = line;
      continue;
    }
    if (
      !bullet.test(line) &&
      ((p.length > 1 && line.length < 205) ||
        ((!row || details) &&
          line.length < 85 &&
          !/[.,;:]$/.test(line) &&
          /^[A-Z]/.test(line)))
    ) {
      const last = job && isDate && p.length > 1 ? p.pop() : "";
      if (job && p.length === 1 && /\s+at\s+/i.test(p[0]))
        p.splice(0, 1, ...p[0].split(/\s+at\s+/i));
      if (
        job &&
        p.length > 1 &&
        /\b(intern|engineer|developer|designer|analyst|manager)\b/i.test(p[1])
      )
        [p[0], p[1]] = [p[1], p[0]];
      row = job
        ? {
            title: p.slice(1).join(" · "),
            subtitle: p[0],
            date: last,
            body: "",
          }
        : { title: p[0], subtitle: p.slice(1).join(" · "), body: "" };
      out.push(row);
      details = false;
    } else if (row) {
      if (job && !details && !row.title && !bullet.test(line)) {
        row.title = line;
        continue;
      }
      row.body = clean(row.body + " " + line.replace(bullet, ""));
      details = true;
    }
  }
  return out.filter((r) => r.title && r.body);
}
export function parseResume(text) {
  const groups = {},
    patch = {},
    warnings = [];
  let key;
  for (const line of text.split(/\r?\n/).map(clean).filter(Boolean)) {
    const head = classify(line);
    if (head) {
      key = head;
      groups[key] ??= [];
      continue;
    }
    if (key && key !== "skip" && !/^(page )?\d+\s*(of|\/)\s*\d+$/i.test(line))
      groups[key].push(line);
  }
  for (const k of ["summary", "education"]) {
    if (groups[k]?.length)
      patch[k] = groups[k].join(k === "education" ? " · " : " ");
  }
  for (const k of ["projects", "experience"]) {
    const rows = records(groups[k] || [], k === "experience");
    if (rows.length) patch[k] = rows;
  }
  if (groups.skills?.length) {
    const list = [];
    for (const l of groups.skills) {
      const m = l.match(/^([^:]{1,46}):\s*(.+)$/);
      if (m) list.push({ title: m[1], body: m[2] });
      else if (list.length) list.at(-1).body += " " + l.replace(bullet, "");
      else list.push({ title: "Skills", body: l.replace(bullet, "") });
    }
    patch.skills = list;
  }
  for (const k of [
    "summary",
    "skills",
    "projects",
    "experience",
    "education",
  ]) {
    if (!patch[k]) warnings.push(k);
  }
  if (!Object.keys(patch).length)
    throw Error(
      "No readable sections found. Use a text PDF with section headings.",
    );
  return { patch, warnings };
}
