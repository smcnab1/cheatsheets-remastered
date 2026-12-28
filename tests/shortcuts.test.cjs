const { test } = require("node:test");
const assert = require("node:assert/strict");
const { shortcut } = require("../.test-dist/shortcuts");

test("plain and shifted action shortcuts use the primary modifier for each platform", () => {
  assert.deepEqual(shortcut("h"), {
    macOS: { modifiers: ["cmd"], key: "h" },
    Windows: { modifiers: ["ctrl"], key: "h" },
  });
  assert.deepEqual(shortcut("s", true), {
    macOS: { modifiers: ["cmd", "shift"], key: "s" },
    Windows: { modifiers: ["ctrl", "shift"], key: "s" },
  });
});
