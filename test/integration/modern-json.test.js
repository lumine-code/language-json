const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const HIGHLIGHTS_PATH = path.join(__dirname, "../..", "grammars", "json-highlights.scm");

describe("modern JSON grammars", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-json");
  });

  it("names the commented JSON grammar JSONC", () => {
    const grammar = lumine.grammars.grammarForScopeName("source.json.jsonc");

    assert.notEqual(grammar, undefined);
    assert.equal(grammar.name, "JSONC");
  });

  it("owns Jupyter notebooks with a root-only Tree-sitter descriptor", async () => {
    const grammar = lumine.grammars.selectGrammar("analysis.ipynb", "");
    assert.equal(grammar.name, "Jupyter Notebook");
    assert.equal(grammar.scopeName, "source.jupyter");
    assert.equal(grammar.constructor.name, "TreeSitterGrammar");
    const descriptor = require("../../grammars/jupyter.json");
    assert.equal(Object.hasOwn(descriptor, "injectionRegex"), false);
    assert.equal(Object.hasOwn(descriptor, "injectionNames"), false);

    const editor = await lumine.workspace.open("analysis.ipynb");
    editor.setText('{"cells": []}');
    await editor.getBuffer().getLanguageMode().ready;
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);
  });

  it("uses the generic separator scope for object and array commas", async () => {
    const editor = await lumine.workspace.open("test.json");
    editor.setText('{"a": 1, "b": 2}\n[1, 2]');
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.json"));
    await editor.getBuffer().languageMode.ready;

    const objectCommaScopes = editor.scopeDescriptorForBufferPosition([0, 7]).getScopesArray();
    const arrayCommaScopes = editor.scopeDescriptorForBufferPosition([1, 2]).getScopesArray();

    assert.ok(objectCommaScopes.includes("punctuation.separator.comma.json"));
    assert.ok(!objectCommaScopes.includes("punctuation.separator.object.comma.json"));
    assert.ok(arrayCommaScopes.includes("punctuation.separator.comma.json"));
    assert.ok(!arrayCommaScopes.includes("punctuation.separator.array.comma.json"));
  });

  it("distinguishes both delimiters of an empty string", async () => {
    const editor = await lumine.workspace.open("empty-string.json");
    editor.setText('""');
    await editor.getBuffer().languageMode.ready;

    const opening = editor.scopeDescriptorForBufferPosition([0, 0]).getScopesArray();
    const closing = editor.scopeDescriptorForBufferPosition([0, 1]).getScopesArray();
    assert.ok(opening.includes("punctuation.definition.string.begin.json"));
    assert.ok(!opening.includes("punctuation.definition.string.end.json"));
    assert.ok(closing.includes("punctuation.definition.string.end.json"));
    assert.ok(!closing.includes("punctuation.definition.string.begin.json"));
  });

  it("highlights trailing commas as valid punctuation in JSONC", async () => {
    const editor = await lumine.workspace.open("test.jsonc");
    editor.setText('{"value": 1,}\n[1,]');
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.json.jsonc"));
    await editor.getBuffer().languageMode.ready;

    const objectCommaScopes = editor.scopeDescriptorForBufferPosition([0, 11]).getScopesArray();
    const arrayCommaScopes = editor.scopeDescriptorForBufferPosition([1, 2]).getScopesArray();

    assert.ok(objectCommaScopes.includes("punctuation.separator.comma.json"));
    assert.ok(!objectCommaScopes.includes("invalid.illegal.comma.json"));
    assert.ok(arrayCommaScopes.includes("punctuation.separator.comma.json"));
    assert.ok(!arrayCommaScopes.includes("invalid.illegal.comma.json"));
  });

  it("continues to mark trailing commas as invalid in strict JSON", async () => {
    const editor = await lumine.workspace.open("test.json");
    editor.setText('{"value": 1,}');
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.json"));
    await editor.getBuffer().languageMode.ready;

    const commaScopes = editor.scopeDescriptorForBufferPosition([0, 11]).getScopesArray();
    assert.ok(commaScopes.includes("invalid.illegal.comma.json"));
  });

  it("keeps escapes local within a long soft-wrapped string", async () => {
    const querySource = fs.readFileSync(HIGHLIGHTS_PATH, "utf8");
    assert.doesNotMatch(querySource, /\(string\s+\(escape_sequence\)/);
    assert.ok(querySource.includes("(#is? test.childOfType string)"));

    const editor = await lumine.workspace.open("long-string.json");
    const escapeCount = 20000;
    const text = `"${"\\n".repeat(escapeCount)}"`;
    editor.setText(text);
    const languageMode = editor.getBuffer().languageMode;
    await languageMode.ready;
    assert.equal(editor.languageMode.tree.rootNode.hasError, false);

    const startColumn = 1 + escapeCount;
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([0, startColumn])
        .getScopesArray()
        .includes("constant.character.escape.json"),
    );
    const queryCaptures = (await editor.getGrammar().getQuery("highlightsQuery")).captures(
      editor.languageMode.tree.rootNode,
      {
        startPosition: new Point(0, startColumn),
        endPosition: new Point(0, startColumn + 12),
      },
    );
    const captures = queryCaptures;
    const escapes = captures.filter(({ name }) => name === "constant.character.escape.json");
    assert.equal(escapes.length, 6);
    assert.equal(
      escapes.every(
        ({ node }) =>
          node.startPosition.column >= startColumn && node.startPosition.column < startColumn + 12,
      ),
      true,
    );
    editor.destroy();
  });
});
