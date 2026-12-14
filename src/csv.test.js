import assert from "node:assert/strict";
import { test } from "node:test";
import { applicationsToCsv } from "./csv.js";

test("CSV export quotes delimiters and embedded quotes", () => {
  const csv = applicationsToCsv([
    {
      company: 'Acme, "Inc."',
      role: "Engineer\nIntern",
      status: "Applied",
      notes: "Follow up, next week",
    },
  ]);

  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"Acme, ""Inc."""'));
  assert.ok(csv.includes('"Engineer\nIntern"'));
  assert.ok(csv.includes('"Follow up, next week"'));
});

test("CSV export neutralizes formula-like user content", () => {
  const csv = applicationsToCsv([
    {
      company: "=HYPERLINK(\"https://example.com\",\"open\")",
      role: "Intern",
      notes: "  @SUM(A1:A2)",
    },
  ]);

  assert.ok(csv.includes(`"'=HYPERLINK(""https://example.com"",""open"")"`));
  assert.ok(csv.includes('"\'  @SUM(A1:A2)"'));
});
