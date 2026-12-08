const assert = require("node:assert/strict");
const { formatJson, minifyJson, jsonToCsv, errorLine } = require("./app.js");
assert.equal(formatJson('{"a":1}'), '{\n  "a": 1\n}');
assert.equal(minifyJson('{ "a": 1 }'), '{"a":1}');
assert.equal(jsonToCsv([{ a: "x,y", b: 2 }, { a: 'say "hi"' }]), 'a,b\r\n"x,y",2\r\n"say ""hi""",');
assert.equal(jsonToCsv([{ value: "=1+1" }, { value: "@SUM(A1:A2)" }, { value: "-text" }, { value: "+text" }]), "value\r\n'=1+1\r\n'@SUM(A1:A2)\r\n'-text\r\n'+text");
assert.throws(() => jsonToCsv({ a: 1 }), /array of JSON objects/);
assert.equal(errorLine('{\n "a": }', new SyntaxError("Unexpected token at position 8")), 2);
console.log("JSON formatter self-check passed.");
