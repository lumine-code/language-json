const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

describe("json editing settings", () => {
  let editor;

  beforeEach(async () => {
    const pack = await lumine.packages.activatePackage(path.resolve(__dirname, "../.."));
    await pack.resourceLoadPromise;
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.json"));
    editor.update({ autoIndent: false });
    await editor.whenGrammarSettled();
  });

  afterEach(() => editor?.destroy());

  async function setText(text) {
    editor.setText(text);
    assert.equal(await editor.whenGrammarSettled(), true);
  }

  it("uses JSON pairs for JSON, JSONC and raw notebook source", async () => {
    await lumine.packages.activatePackage("bracket-matcher");
    for (const scope of ["source.json", "source.json.jsonc", "source.jupyter"]) {
      editor.setGrammar(lumine.grammars.grammarForScopeName(scope));
      for (const [typed, expected] of [
        ["[", "[]"],
        ["{", "{}"],
        ['"', '""'],
        ["'", "'"],
        ["`", "`"],
        ["(", "("],
        ["“", "“"],
      ]) {
        await setText("");
        await editor.insertText(typed);
        await editor.whenGrammarSettled();
        assert.equal(editor.getText(), expected, scope + typed);
      }
    }
  });

  it("keeps JSON5 single-quoted strings without adding JavaScript-only syntax pairs", async () => {
    await lumine.packages.activatePackage("bracket-matcher");
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.json5"));
    for (const [typed, expected] of [
      ["'", "''"],
      ['"', '""'],
      ["[", "[]"],
      ["{", "{}"],
      ["(", "("],
      ["`", "`"],
    ]) {
      await setText("");
      await editor.insertText(typed);
      await editor.whenGrammarSettled();
      assert.equal(editor.getText(), expected, typed);
    }
  });

  it("keeps raw notebook JSON comment-free with generic source settings active", async () => {
    await lumine.packages.activatePackage("language-source");
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.jupyter"));
    const source = '{"cells": [], "metadata": {}}';
    await setText(source);
    const delimiters = await editor.getCommentDelimitersForBufferPosition([0, 0]);
    assert.equal(delimiters, null);
    await editor.toggleLineCommentsForBufferRows(0, 0);
    assert.equal(editor.getText(), source);
  });

  it("owns JSON5 line and block metadata with generic source settings active", async () => {
    await lumine.packages.activatePackage("language-source");
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.json5"));
    await setText("{value: 1}");
    assert.deepEqual(await editor.getCommentDelimitersForBufferPosition([0, 0]), {
      line: "//",
      block: ["/*", "*/"],
    });
    await editor.toggleLineCommentsForBufferRows(0, 0);
    assert.equal(editor.getText(), "// {value: 1}");
    await editor.toggleLineCommentsForBufferRows(0, 0);
    assert.equal(editor.getText(), "{value: 1}");
  });

  it("keeps explicit user pair overrides authoritative", async () => {
    await lumine.packages.activatePackage("bracket-matcher");
    lumine.config.set("bracket-matcher.autocompleteCharacters", ["''"], {
      scopeSelector: ".source.json",
    });
    try {
      await setText("");
      await editor.insertText("'");
      await editor.whenGrammarSettled();
      assert.equal(editor.getText(), "''");
    } finally {
      lumine.config.unset("bracket-matcher.autocompleteCharacters", {
        scopeSelector: ".source.json",
      });
    }
  });
});
