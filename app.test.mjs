import assert from "node:assert/strict";
import test from "node:test";
import { filterProjects, normalizeSearchText } from "./app.mjs";

const projects = [
  {
    id: "embedded",
    category: "embedded",
    title: "Arduino Sensor Suite",
    description: "Firmware and circuit simulation",
    technologies: ["C++", "Proteus"],
  },
  {
    id: "electronics",
    category: "electronics",
    title: "Decade Counter",
    description: "Sequential digital logic",
    technologies: ["SPICE", "Multisim"],
  },
  {
    id: "software",
    category: "software",
    title: "Windows Audio Toolkit",
    description: "Bluetooth diagnostics and automation",
    technologies: ["PowerShell", "Android ADB"],
  },
];

test("normalizes case, whitespace, and accented characters", () => {
  assert.equal(normalizeSearchText("  Électronics  "), "electronics");
});

test("matches every search term across title, description, and technologies", () => {
  assert.deepEqual(
    filterProjects(projects, { query: "arduino PROTEUS" }).map(({ id }) => id),
    ["embedded"],
  );
  assert.deepEqual(
    filterProjects(projects, { query: "digital multisim" }).map(({ id }) => id),
    ["electronics"],
  );
});

test("combines category and saved-project filters", () => {
  const savedIds = new Set(["embedded", "software"]);

  assert.deepEqual(
    filterProjects(projects, {
      category: "embedded",
      savedOnly: true,
      savedIds,
    }).map(({ id }) => id),
    ["embedded"],
  );
  assert.deepEqual(
    filterProjects(projects, { savedOnly: true, savedIds }).map(({ id }) => id),
    ["embedded", "software"],
  );
});

test("returns no matches for a query with an unmatched term without changing input", () => {
  const source = projects.slice();

  assert.deepEqual(filterProjects(projects, { query: "arduino bluetooth" }), []);
  assert.deepEqual(projects, source);
});
