/* Personal notes: storage, editor, list, and JSON backup. Notes live in this browser's localStorage. */
(function (S) {
  var A = S.app, $ = A.$, el = A.el, toast = A.toast;
  var NOTES_KEY = "syslab-notes-v1", API = "/api/notes", syncTimer = null;

  // One note per topic, stored as { "<topic id>": { body, updated } }. A.notes is the in-memory copy.
  // normalize() keeps only well-formed entries; it also unwraps the export envelope { notes: {...} }.
  function normalize(data) {
    if (data && data.notes && typeof data.notes === "object") data = data.notes;
    var out = {}, now = new Date().toISOString();
    if (data && typeof data === "object" && !Array.isArray(data)) {
      Object.keys(data).forEach(function (t) {
        var n = data[t]; if (n && typeof n.body === "string") out[t] = { body: n.body, updated: typeof n.updated === "string" ? n.updated : now };
      });
    }
    return out;
  }
  function loadNotes() { try { return normalize(JSON.parse(localStorage.getItem(NOTES_KEY))); } catch (e) { return {}; } }
  A.notes = loadNotes();
  // localStorage is the working copy; every change is also pushed to /api/notes (Vercel Blob).
  function persist() {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(A.notes)); }
    catch (e) { toast("This browser would not save. Export a backup now."); return false; }
    clearTimeout(syncTimer); syncTimer = setTimeout(push, 400);
    return true;
  }
  function push() {
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(A.notes) })
      .then(function (r) {
        if (!r.ok && r.status !== 404) toast("Saved in this browser, but syncing to the server failed.");   // 404 = no API here (local dev)
      }, function () { toast("Saved in this browser. You look offline, so it will sync on the next save."); });
  }
  // On load: use this browser's copy if there is one, otherwise fetch the server copy (first visit or a new device).
  // shortcut: once a browser has a local copy it never re-reads the server, so edits made on another device show up only after clearing site data or importing; needs per-note merge for real multi-device use.
  function pull() {
    if (localStorage.getItem(NOTES_KEY) !== null) return;
    return fetch(API, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (remote) {
      var notes = normalize(remote); if (!Object.keys(notes).length) return;
      A.notes = notes; persist(); A.refreshAll();
    }).catch(function () { /* offline or no API: start empty */ });
  }

  // Body text with ``` fenced code blocks and "## " headings. Built with textContent only, so note text can never inject HTML.
  function renderBody(text) {
    var box = el("div", "note-body"), lines = text.split("\n"), buf = [], code = null;
    var flush = function () { var t = buf.join("\n").trim(); buf = []; if (t) box.appendChild(el("p", null, t)); };
    lines.forEach(function (line) {
      if (/^```/.test(line.trim())) {
        if (code) { var pre = el("pre"), c = el("code", null, code.join("\n")); pre.appendChild(c); box.appendChild(pre); code = null; }
        else { flush(); code = []; }
      } else if (code) code.push(line);
      else if (/^## /.test(line)) { flush(); box.appendChild(el("h4", null, line.slice(3))); }
      else buf.push(line);
    });
    if (code) { var p2 = el("pre"); p2.appendChild(el("code", null, code.join("\n"))); box.appendChild(p2); }     // unclosed fence: still show it as code
    flush(); return box;
  }

  A.refreshAll = function () { A.syncEditor(true); };

  // Under the lab the note of the topic open in the URL is shown as a preview; Edit swaps it for the textarea.
  var shown = null;
  function formTopic() { return A.currentTopic; }
  function setEditing(on) { $("edView").hidden = on; $("edForm").hidden = !on; if (on) $("edBody").focus(); }
  A.syncEditor = function (reload) {
    var t = formTopic(), n = A.notes[t];
    if (!reload && t === shown) return;
    shown = t; $("edBody").value = n ? n.body : "";
    var pv = $("edPreview"); pv.innerHTML = "";
    pv.appendChild(n ? renderBody(n.body) : el("p", "note", "No note for this topic yet."));
    $("editNote").textContent = n ? "Edit" : "Add note";
    $("deleteNote").hidden = !n; setEditing(false);                                                // a new topic or a saved change goes back to the preview
  };
  function deleteNote(topic) {
    delete A.notes[topic];
    if (persist()) { A.refreshAll(); toast("Note deleted."); }
  }

  $("editNote").addEventListener("click", function () { setEditing(true); });
  $("cancelNote").addEventListener("click", function () { A.syncEditor(true); });                  // drop unsaved edits, show the saved note again
  $("deleteNote").addEventListener("click", function () { deleteNote(formTopic()); });
  $("saveNote").addEventListener("click", function () {
    var body = $("edBody").value.replace(/\s+$/, "");                                              // keep leading indentation (code), drop trailing blank lines
    if (!body.trim()) { toast("Write something first."); return; }
    A.notes[formTopic()] = { body: body, updated: new Date().toISOString() };         // update this topic's note in place
    if (persist()) { toast("Saved."); A.refreshAll(); }
  });

  setTimeout(pull, 0);   // after the rest of the app has loaded

  // ----- Backup: export / import (menu in the top bar) -----
  var menu = $("backupMenu");
  document.addEventListener("click", function (e) { if (!menu.contains(e.target)) menu.open = false; });
  $("exportNotes").addEventListener("click", function () {
    menu.open = false;
    var data = JSON.stringify({ app: "syslab", version: 2, exportedAt: new Date().toISOString(), notes: A.notes }, null, 2);
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = "syslab-notes-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast("Backup saved (" + Object.keys(A.notes).length + " notes).");
  });
  $("importBtn").addEventListener("click", function () { menu.open = false; $("importNotes").click(); });
  $("importNotes").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var incoming = normalize(JSON.parse(reader.result)), added = 0, updated = 0;
        Object.keys(incoming).forEach(function (t) {                                                // per topic, the newer note wins
          if (!A.notes[t]) { A.notes[t] = incoming[t]; added++; }
          else if (incoming[t].updated > A.notes[t].updated) { A.notes[t] = incoming[t]; updated++; }
        });
        if (!added && !updated && !Object.keys(incoming).length) throw new Error("no notes");
        persist(); A.refreshAll(); toast("Imported " + added + " new and " + updated + " updated notes.");
      } catch (err) { toast("That file is not a Syslab backup."); }
      e.target.value = "";
    };
    reader.readAsText(f);
  });
})(window.Syslab);
