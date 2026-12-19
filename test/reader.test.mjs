import { test } from "node:test";
import assert from "node:assert/strict";
import { parseResume, classify } from "../src/reader.js";
import { validProfile, initial } from "../src/profile.js";
test("projects, education, skills and multiple roles import together", () => {
  const { patch, warnings } = parseResume(`Professional summary
Web developer
Technical Skills
Languages: Java, SQL
Tools: Git
Education
B.Tech 2027
Projects
Inventory | React
• Created a stock view.
Store | Catalog | Next.js
• Shipped an export
catalogue.
Work Experience
Developer | Sample Labs
India | Feb to Jul 2026
• Tested releases.
Engineer | Example Office
May 2025
• Built forms.`);
  assert.equal(patch.experience.length, 2);
  assert.equal(patch.experience[0].title, "Sample Labs");
  assert.equal(patch.projects[1].body, "Shipped an export catalogue.");
  assert.equal(patch.skills.length, 2);
  assert.equal(warnings.length, 0);
  assert.ok(validProfile({ ...initial, ...patch }));
});
test("different headings, unrelated content and unreadable PDFs", () => {
  assert.equal(classify("Relevant work experience"), "experience");
  assert.equal(classify("Selected technical projects"), "projects");
  assert.throws(() => parseResume("no text"));
  assert.deepEqual(parseResume("Skills\nReact, CSS").warnings, [
    "summary",
    "projects",
    "experience",
    "education",
  ]);
});
test("invalid nested data rejected", () => {
  assert.equal(
    validProfile({ ...initial, skills: [{ title: 5, body: "" }] }),
    false,
  );
  assert.equal(
    validProfile({ ...initial, projects: Array(17).fill(initial.projects[0]) }),
    false,
  );
});
