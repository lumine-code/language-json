const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

// The fixture beside this file is a plain sample of the language — the file to
// open when you want to look at the highlighting rather than assert on it. This
// spec is only what stops the sample quietly rotting: the grammar still claims
// it, and it still tokenizes.

describe("JSON sample fixtures", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-json");
  });

  it("parses sample.json without error", async () => {
    const editor = await lumine.workspace.open(
      path.join(__dirname, "../../spec/fixtures", "sample.json"),
    );
    const languageMode = editor.getBuffer().getLanguageMode();
    await languageMode.ready;

    assert.equal(editor.getGrammar().scopeName, "source.json");
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
  });

  it("parses sample.jsonc without error", async () => {
    const editor = await lumine.workspace.open(
      path.join(__dirname, "../../spec/fixtures", "sample.jsonc"),
    );
    const languageMode = editor.getBuffer().getLanguageMode();
    await languageMode.ready;

    assert.equal(editor.getGrammar().scopeName, "source.json.jsonc");
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
  });

  it("parses sample.json5 without error", async () => {
    const editor = await lumine.workspace.open(
      path.join(__dirname, "../../spec/fixtures", "sample.json5"),
    );
    const languageMode = editor.getBuffer().getLanguageMode();
    await languageMode.ready;

    assert.equal(editor.getGrammar().scopeName, "source.json5");
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([2, 2])
        .getScopesArray()
        .includes("constant.other.key.json5"),
    );
  });
});
