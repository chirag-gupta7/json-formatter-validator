(() => {
  const formatJson = text => JSON.stringify(JSON.parse(text), null, 2);
  const minifyJson = text => JSON.stringify(JSON.parse(text));
  const jsonToCsv = value => {
    if (!Array.isArray(value) || !value.length || value.some(row => !row || typeof row !== "object" || Array.isArray(row))) throw new Error("CSV export needs an array of JSON objects.");
    const headers = [...new Set(value.flatMap(Object.keys))];
    const cell = val => { let text = val == null ? "" : typeof val === "object" ? JSON.stringify(val) : String(val); if (typeof val === "string" && /^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`; return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text; };
    return [headers.map(cell).join(","), ...value.map(row => headers.map(key => cell(row[key])).join(","))].join("\r\n");
  };
  const errorLine = (text, error) => { const position = Number(error.message.match(/position\s+(\d+)/i)?.[1]); return Number.isFinite(position) ? text.slice(0, position).split("\n").length : 1; };
  if (typeof module !== "undefined") module.exports = { formatJson, minifyJson, jsonToCsv, errorLine };
  if (typeof document === "undefined") return;
  const $ = s => document.querySelector(s), input = $("#input"), output = $("#output");
  let parsed = null, isValid = false, theme = localStorage.getItem("shape.theme") || "light", errorLineNumber = 0, outputExtension = "json";
  document.documentElement.dataset.theme = theme;
  const status = (message, type = "") => { $("#status").textContent = message; $("#status").className = `status ${type}`; };
  const lineCount = text => Math.max(1, text.split("\n").length);
  const updateGutter = () => { const count = lineCount(input.value); $("#gutter").innerHTML = Array.from({length:count}, (_, i) => `<span class="${i + 1 === errorLineNumber ? "bad-line" : ""}">${i + 1}</span>`).join("\n"); $("#input-count").textContent = `${count} line${count === 1 ? "" : "s"}`; };
  const showError = error => {
    isValid = false; parsed = null; $("#output-count").textContent = "Invalid JSON";
    const line = errorLine(input.value, error); errorLineNumber = line; updateGutter();
    $("#error-line").hidden = false; $("#error-line").textContent = `Syntax error · line ${line} — ${error.message}`;
    status("This JSON has a syntax error. Fix it and try again.", "error"); renderTree();
  };
  const parseInput = () => { try { parsed = JSON.parse(input.value); isValid = true; errorLineNumber = 0; updateGutter(); $("#error-line").hidden = true; return true; } catch (error) { showError(error); return false; } };
  const complete = (text, message) => { output.value = text; $("#output-count").textContent = `${lineCount(text)} lines`; status(message, "success"); };
  const escapeHtml = text => text.replace(/[&<>"']/g, char => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);
  const renderTree = () => {
    const container = $("#tree"), query = $("#search").value.trim().toLowerCase();
    if (!isValid) { container.innerHTML = '<p class="tree-empty">A collapsible view of your JSON will appear here.</p>'; return; }
    const highlight = text => { const safe = escapeHtml(String(text)); if (!query) return safe; const index = String(text).toLowerCase().indexOf(query); return index < 0 ? safe : `${escapeHtml(String(text).slice(0,index))}<mark>${escapeHtml(String(text).slice(index,index+query.length))}</mark>${escapeHtml(String(text).slice(index+query.length))}`; };
    const renderValue = (value, key = "") => {
      const label = key ? `<span class="key">"${highlight(key)}"</span>: ` : "";
      if (Array.isArray(value)) return `<details open><summary>${label}<span class="muted">Array (${value.length})</span></summary>${value.map((v,i) => `<div>${renderValue(v, String(i))}</div>`).join("")}</details>`;
      if (value && typeof value === "object") return `<details open><summary>${label}<span class="muted">Object (${Object.keys(value).length})</span></summary>${Object.entries(value).map(([k,v]) => `<div>${renderValue(v,k)}</div>`).join("")}</details>`;
      const type = value === null ? "null" : typeof value;
      const rendered = typeof value === "string" ? `"${highlight(value)}"` : escapeHtml(String(value));
      return `${label}<span class="${type}">${rendered}</span>`;
    };
    container.innerHTML = renderValue(parsed);
    if (query) container.querySelectorAll("details").forEach(detail => { if (detail.textContent.toLowerCase().includes(query)) detail.open = true; });
  };
  const run = mode => {
    if (!input.value.trim()) { status("Add JSON to the input panel first.", "error"); input.focus(); return; }
    if (!parseInput()) return;
    if (mode === "csv") { try { outputExtension = "csv"; complete(jsonToCsv(parsed), "CSV created. Copy or download your output."); } catch (error) { status(error.message, "error"); } }
    else { outputExtension = "json"; complete(mode === "minify" ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2), mode === "validate" ? "Valid JSON — no syntax errors found." : mode === "minify" ? "JSON minified." : "JSON formatted."); }
    renderTree();
  };
  input.addEventListener("input", () => { updateGutter(); if (!input.value.trim()) { isValid = false; parsed = null; output.value = ""; $("#output-count").textContent = "Ready"; $("#error-line").hidden = true; status("Paste JSON or load a sample to get started."); renderTree(); } });
  input.addEventListener("scroll", () => { $("#gutter").scrollTop = input.scrollTop; });
  $("#format").onclick = () => run("format"); $("#minify").onclick = () => run("minify"); $("#validate").onclick = () => run("validate"); $("#csv").onclick = () => run("csv");
  $("#clear").onclick = () => { input.value = ""; output.value = ""; parsed = null; isValid = false; errorLineNumber = 0; updateGutter(); $("#error-line").hidden = true; $("#output-count").textContent = "Ready"; status("Workspace cleared."); renderTree(); input.focus(); };
  $("#sample").onclick = () => { input.value = JSON.stringify({ project:"Atlas", active:true, owner:{ name:"Riley Chen", team:"Research" }, currencies:[{code:"USD",rate:1},{code:"EUR",rate:0.92}], updated:"2025-04-18" }, null, 2); updateGutter(); run("format"); };
  $("#copy").onclick = async () => { if (!output.value) { status("There is no output to copy yet.", "error"); return; } try { await navigator.clipboard.writeText(output.value); status("Output copied to clipboard.", "success"); } catch { output.focus(); output.select(); status("Clipboard access is blocked. Select the output and copy it.", "error"); } };
  $("#download").onclick = () => { if (!output.value) { status("There is no output to download yet.", "error"); return; } const blob = new Blob([output.value], { type:outputExtension === "csv" ? "text/csv" : "application/json" }), url = URL.createObjectURL(blob), link = document.createElement("a"); link.href = url; link.download = `formatted.${outputExtension}`; link.click(); URL.revokeObjectURL(url); };
  $("#search").oninput = renderTree;
  $("#theme").onclick = () => { theme = theme === "light" ? "dark" : "light"; document.documentElement.dataset.theme = theme; localStorage.setItem("shape.theme", theme); $("#theme").setAttribute("aria-label", `Switch to ${theme === "light" ? "dark" : "light"} theme`); };
  input.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") run("format"); });
  $("#theme").setAttribute("aria-label", `Switch to ${theme === "light" ? "dark" : "light"} theme`);
  updateGutter();
})();
