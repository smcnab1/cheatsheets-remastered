const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const React = require("react");

function loadWith(path, replacements) {
  const original = Module._load;
  try {
    Module._load = function (name, ...args) {
      return replacements[name] ?? original.call(this, name, ...args);
    };
    return require(path);
  } finally {
    Module._load = original;
  }
}

test("copy preserves original Markdown and reports clipboard denial or a failed read without claiming success", async () => {
  const writes = [];
  const toasts = [];
  const { copySheet } = loadWith("../.test-dist/copy-sheet", {
    "@raycast/utils": {
      showFailureToast: (error, options) => toasts.push({ ...options, style: "failure", message: error.message }),
    },
    "@raycast/api": {
      Clipboard: {
        copy(text) {
          writes.push(text);
          if (writes.length > 1) throw new Error("Access denied");
        },
      },
      Toast: { Style: { Success: "success", Failure: "failure" } },
      showToast: (toast) => toasts.push(toast),
    },
  });
  const source = "\uFEFF---\r\ntitle: Sample\r\n---\r\n# Heading  \r\n";
  await copySheet(async () => source);
  await copySheet(async () => source);
  await copySheet(async () => {
    throw new Error("Unavailable");
  });
  assert.equal(toasts[1].message, "Access denied");
  assert.equal(toasts[2].message, "Unavailable");
  assert.deepEqual(writes, [source, source]);
  assert.deepEqual(
    toasts.map(({ style, title }) => [style, title]),
    [
      ["success", "Copied"],
      ["failure", "Could Not Copy Sheet"],
      ["failure", "Could Not Load Sheet"],
    ],
  );
});

test("repository actions have distinct shortcuts and copy the URL and clone command separately", () => {
  // Raycast Common.Copy uses the shifted primary modifier on both platforms.
  const { shortcut } = require("../.test-dist/shortcuts");
  const Common = { Copy: shortcut("c", true), Refresh: shortcut("r"), Open: shortcut("o"), Edit: shortcut("e") };
  const { RepositoryDetailsWithAuth } = loadWith("../.test-dist/repository-details-oauth", {
    react: {
      ...React,
      useState: (value) => [Array.isArray(value) ? [{ title: "Guide", filePath: "Guide.md" }] : value],
      useEffect() {},
    },
    "@raycast/api": {
      Keyboard: { Shortcut: { Common } },
      Icon: {},
      Detail: { Metadata: {} },
      ActionPanel: {},
      Action: {},
    },
    "@raycast/utils": { withAccessToken: () => (component) => component, getAccessToken: () => ({}) },
    "./service": {},
    "./github-oauth": {},
    "./edit-repository-form": {},
  });
  const url = "https://github.com/example/reference";
  const panel = RepositoryDetailsWithAuth({ repo: { url } }).props.actions;
  const actions = React.Children.toArray(panel.props.children).flatMap((section) =>
    React.Children.toArray(section.props.children),
  );
  const content = (title) => actions.find((action) => action.props.title === title).props.content;
  assert.equal(content("Copy URL"), url);
  assert.equal(content("Copy Clone URL"), "git clone " + url + ".git");
  for (const platform of ["macOS", "Windows"]) {
    const keys = actions
      .filter((action) => action.props.shortcut)
      .map((action) => {
        const { modifiers, key } = action.props.shortcut[platform];
        return [...modifiers].sort().concat(key).join("+");
      });
    assert.equal(new Set(keys).size, keys.length, platform);
  }
});
