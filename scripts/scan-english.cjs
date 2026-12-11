const ts = require("typescript");
const fs = require("fs");
const path = require("path");
const TEXT_PROPS = new Set(["title","label","placeholder","accessibilityLabel","accessibilityHint","helper","error","description","subtitle","hint","message","body","text","heading","caption","actionLabel","cta","confirmLabel","cancelLabel","emptyText","parent","backLabel","note","legend","suffix","prefix","detail","tooltip","alt","aria-label"]);
function walk(d, out) { if (fs.statSync(d).isFile()) { out.push(d); return out; } for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p); } return out; }
const wordy = (s) => /[A-Za-z]{2,}/.test(s) && /[A-Z][a-z]|[a-z]{3,}/.test(s);
const SINGLE_PROPS = new Set(["message", "title", "label", "text", "placeholder", "error"]);
const singleWord = (s) => /^[A-Z][a-z]{2,}$/.test(s.trim());
const phrase = (s) => /[A-Za-z’']{2,}[ ][A-Za-z’']{1,}/.test(s.trim());
function scan(file) {
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const hits = [];
  const lines = src.split("\n");
  // A line carrying `// i18n-ok`, or the line above it, is skipped.
  const ok = (line) => /i18n-ok/.test(lines[line - 1] ?? "") || /i18n-ok/.test(lines[line - 2] ?? "");
  const add = (n, s, why) => { const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1; if (!ok(line)) hits.push({ file, line, text: s.replace(/\s+/g, " ").trim(), why }); };
  const inImportish = (n) => { const p = n.parent; return p && (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isImportTypeNode(p.parent ?? p)); };
  function visit(n) {
    if (ts.isJsxText(n)) { const s = n.getText(); if (wordy(s)) add(n, s, "jsx"); }
    else if (ts.isJsxAttribute(n) && n.initializer) {
      const name = n.name.getText();
      let init = n.initializer;
      if (ts.isJsxExpression(init) && init.expression) init = init.expression;
      if (TEXT_PROPS.has(name) && (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init) || ts.isTemplateExpression(init))) {
        const s = ts.isTemplateExpression(init) ? [init.head.text, ...init.templateSpans.map((x) => x.literal.text)].join("|") : init.text; if (ts.isTemplateExpression(init) ? s.split("|").some((q) => wordy(q) && /[A-Za-z]{2,}/.test(q)) : wordy(s)) add(n, `${name}=${s}`, "attr");
      }
    } else if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !inImportish(n)) {
      const p = n.parent;
      if (ts.isJsxAttribute(p)) { /* handled */ }
      else if (ts.isPropertyAssignment(p) && p.name === n) { }
      else if (ts.isPropertyAssignment(p) && SINGLE_PROPS.has(p.name.getText()) && singleWord(n.text)) add(n, `${p.name.getText()}: ${n.text}`, "word");
      else if (ts.isReturnStatement(p) && singleWord(n.text)) add(n, `return ${n.text}`, "word");
      else if (ts.isElementAccessExpression(p) && p.argumentExpression === n) { }
      else if (ts.isCaseClause(p)) { }
      else if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(p.operatorToken.kind)) { }
      else if (phrase(n.text)) add(n, n.text, "literal");
    } else if (ts.isTemplateExpression(n)) {
      const parts = [n.head.text, ...n.templateSpans.map((s) => s.literal.text)];
      if (parts.some(phrase) && !ts.isJsxAttribute(n.parent) && !ts.isJsxExpression(n.parent && n.parent.parent && ts.isJsxAttribute(n.parent.parent) ? n.parent : n)) add(n, n.getText(), "template");
    }
    ts.forEachChild(n, visit);
  }
  visit(sf);
  return hits;
}
module.exports = { walk, scan };
if (require.main === module) {
  const roots = process.argv.slice(2);
  let all = []; for (const r of roots) for (const f of walk(r, [])) all = all.concat(scan(f));
  const byFile = {}; for (const h of all) (byFile[h.file] ??= []).push(h);
  for (const [f, hs] of Object.entries(byFile)) { console.log(`${f} (${hs.length})`); if (process.env.V) for (const h of hs) console.log(`  ${h.line} [${h.why}] ${h.text.slice(0, 110)}`); }
  console.log("total", all.length, "files", Object.keys(byFile).length);
}
