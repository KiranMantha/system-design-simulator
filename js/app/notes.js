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
  A.noteList = function () {
    return Object.keys(A.notes).map(function (t) { return { topic: t, body: A.notes[t].body, updated: A.notes[t].updated }; })
      .sort(function (a, b) { return b.updated.localeCompare(a.updated); });
  };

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

  function topicOptions() { return [{ id: "general", title: "General" }].concat(A.ALL.map(function (t) { return { id: t.id, title: t.title }; })); }
  function fillSelects() {
    var filter = $("noteFilter"), prev = filter.value;
    filter.innerHTML = "";
    filter.appendChild(new Option("All topics (" + Object.keys(A.notes).length + ")", ""));
    topicOptions().forEach(function (t) { if (A.notes[t.id]) filter.appendChild(new Option(t.title, t.id)); });
    filter.value = prev;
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

  A.renderNotes = function () {
    var f = $("noteFilter").value, q = $("noteSearch").value.trim().toLowerCase();
    var list = A.noteList().filter(function (n) { return (!f || n.topic === f) && (!q || n.body.toLowerCase().indexOf(q) !== -1); });
    var grid = $("noteList"); grid.innerHTML = "";
    list.forEach(function (n) {
      var card = el("article", "card note-card");
      card.appendChild(el("span", "tag notes", A.topicName(n.topic)));
      card.appendChild(renderBody(n.body));
      card.appendChild(el("div", "meta", "Updated " + new Date(n.updated).toLocaleString()));
      var row = el("div", "row"), edit = el("button", "btn", "Edit"), del = el("button", "btn danger", "Delete");
      edit.addEventListener("click", function () { editTopicNote(n.topic); });
      del.addEventListener("click", function () {
        if (del.dataset.armed) { deleteNote(n.topic); return; }
        del.dataset.armed = "1"; del.textContent = "Click again to delete";
        setTimeout(function () { delete del.dataset.armed; del.textContent = "Delete"; }, 3000);
      });
      row.appendChild(edit); row.appendChild(del); card.appendChild(row); grid.appendChild(card);
    });
    $("noteEmpty").hidden = list.length > 0;
    $("noteEmpty").textContent = Object.keys(A.notes).length ? "No notes match this filter." : "No notes yet. Open a topic and write one under the lab.";
  };

  A.refreshAll = function () { fillSelects(); A.renderNotes(); A.renderTopics(); A.syncEditor(true); };

  // The form is always visible and always shows the note of the topic open in the URL (or an empty one).
  var shown = null, forced = null, lastCurrent = null;
  function formTopic() { return forced || A.currentTopic || "general"; }
  A.syncEditor = function (reload) {
    if (A.currentTopic !== lastCurrent) { lastCurrent = A.currentTopic; forced = null; }
    var t = formTopic(), n = A.notes[t];
    if (reload || t !== shown) { shown = t; $("edBody").value = n ? n.body : ""; }
    $("edTopicLabel").textContent = A.topicName(t);
    $("editorHeading").textContent = n ? "Edit note" : "New note";
    $("deleteNote").hidden = !n;
  };
  A.renderTopicNotes = function () { A.syncEditor(); };
  function editTopicNote(topic) {                                                                 // from a card in My notes: jump to that topic's form
    var t = A.byId(topic);
    if (t) A.openTopic(t, true); else { forced = topic; }
    A.syncEditor(true); $("editor").scrollIntoView({ behavior: "smooth", block: "center" }); $("edBody").focus();
  }
  function deleteNote(topic) {
    delete A.notes[topic];
    if (persist()) { A.refreshAll(); toast("Note deleted."); }
  }

  $("cancelNote").addEventListener("click", function () { A.syncEditor(true); });                  // drop unsaved edits, show the saved note again
  $("deleteNote").addEventListener("click", function () { deleteNote(formTopic()); });
  $("saveNote").addEventListener("click", function () {
    var body = $("edBody").value.replace(/\s+$/, "");                                              // keep leading indentation (code), drop trailing blank lines
    if (!body.trim()) { toast("Write something first."); return; }
    A.notes[formTopic()] = { body: body, updated: new Date().toISOString() };         // update this topic's note in place
    if (persist()) { toast("Saved."); A.refreshAll(); }
  });
  $("noteFilter").addEventListener("change", A.renderNotes);
  $("noteSearch").addEventListener("input", A.renderNotes);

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
