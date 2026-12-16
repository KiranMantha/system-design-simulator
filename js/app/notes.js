/* Personal notes: storage, editor, list, and JSON backup. Notes live in this browser's localStorage. */
(function (S) {
  var A = S.app, $ = A.$, el = A.el, toast = A.toast;
  var NOTES_KEY = "syslab-notes-v1", editingId = null;

  function loadNotes() {
    try { var v = JSON.parse(localStorage.getItem(NOTES_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  A.notes = loadNotes();
  var API = "/api/notes", syncTimer = null;
  function migrate(list) {
    var changed = false;
    list.forEach(function (n) { if (A.ID_MAP[n.topic]) { n.topic = A.ID_MAP[n.topic]; changed = true; } });
    return changed;
  }
  var migrated = migrate(A.notes);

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
      if (!Array.isArray(remote) || !remote.length) return;
      migrate(remote); A.notes = remote;
      try { localStorage.setItem(NOTES_KEY, JSON.stringify(A.notes)); } catch (e) { /* keep the in-memory copy */ }
      A.refreshAll();
    }).catch(function () { /* offline or no API: start empty */ });
  }
  if (migrated) persist();
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  A.notesFor = function (topicId) {
    return A.notes.filter(function (n) { return n.topic === topicId; }).sort(function (a, b) { return b.updated.localeCompare(a.updated); });
  };

  function topicOptions() { return [{ id: "general", title: "General" }].concat(A.ALL.map(function (t) { return { id: t.id, title: t.title }; })); }
  function fillSelects() {
    var filter = $("noteFilter"), prev = filter.value;
    filter.innerHTML = "";
    filter.appendChild(new Option("All topics (" + A.notes.length + ")", ""));
    topicOptions().forEach(function (t) {
      var n = A.notes.filter(function (x) { return x.topic === t.id; }).length;
      if (n) filter.appendChild(new Option(t.title + " (" + n + ")", t.id));
    });
    filter.value = prev;
  }

  A.renderNotes = function () {
    var f = $("noteFilter").value, q = $("noteSearch").value.trim().toLowerCase();
    var list = A.notes.filter(function (n) { return (!f || n.topic === f) && (!q || (n.title + " " + n.body).toLowerCase().indexOf(q) !== -1); })
      .sort(function (a, b) { return b.updated.localeCompare(a.updated); });
    var grid = $("noteList"); grid.innerHTML = "";
    list.forEach(function (n) {
      var card = el("article", "card note-card");
      card.appendChild(el("span", "tag notes", A.topicName(n.topic)));
      card.appendChild(el("h3", null, n.title));
      card.appendChild(el("p", null, n.body));
      card.appendChild(el("div", "meta", "Updated " + new Date(n.updated).toLocaleString()));
      var row = el("div", "row"), edit = el("button", "btn", "Edit"), del = el("button", "btn danger", "Delete");
      edit.addEventListener("click", function () { editNote(n.id); });
      del.addEventListener("click", function () {
        if (del.dataset.armed) { deleteNote(n.id); return; }
        del.dataset.armed = "1"; del.textContent = "Click again to delete";
        setTimeout(function () { delete del.dataset.armed; del.textContent = "Delete"; }, 3000);
      });
      row.appendChild(edit); row.appendChild(del); card.appendChild(row); grid.appendChild(card);
    });
    $("noteEmpty").hidden = list.length > 0;
    $("noteEmpty").textContent = A.notes.length ? "No notes match this filter." : "No notes yet. Click New note or add one from a topic.";
  };

  A.refreshAll = function () { fillSelects(); A.renderNotes(); A.renderTopics(); A.renderTopicNotes(); };

  // The form is always visible. A new note attaches to the topic open in the URL; an edited note keeps its own topic.
  function formTopic() {
    if (editingId) { var n = A.notes.filter(function (x) { return x.id === editingId; })[0]; if (n) return n.topic; }
    return A.currentTopic || "general";
  }
  A.syncEditor = function () {
    $("edTopicLabel").textContent = A.topicName(formTopic());
    $("editorHeading").textContent = editingId ? "Edit note" : "New note";
    $("deleteNote").hidden = !editingId;
  };
  function resetEditor() { editingId = null; $("edTitle").value = ""; $("edBody").value = ""; A.syncEditor(); }
  function openEditor(note) {
    editingId = note.id; $("edTitle").value = note.title; $("edBody").value = note.body; A.syncEditor();
    $("edBody").focus(); $("editor").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function editNote(id) { var n = A.notes.filter(function (x) { return x.id === id; })[0]; if (n) openEditor(n); }
  function deleteNote(id) {
    A.notes = A.notes.filter(function (x) { return x.id !== id; });
    if (persist()) { if (editingId === id) resetEditor(); A.refreshAll(); toast("Note deleted."); }
  }
  A.editNote = editNote;
  A.showNotesFor = function (topicId) { $("noteFilter").value = topicId; A.renderNotes(); $("notes").scrollIntoView({ behavior: "smooth" }); };

  $("cancelNote").addEventListener("click", resetEditor);
  $("deleteNote").addEventListener("click", function () { if (editingId) deleteNote(editingId); });
  $("saveNote").addEventListener("click", function () {
    var body = $("edBody").value.trim(), title = $("edTitle").value.trim();
    if (!body && !title) { toast("Write something first."); return; }
    if (!title) title = body.split("\n")[0].slice(0, 60);
    var now = new Date().toISOString();
    if (editingId) {
      var n = A.notes.filter(function (x) { return x.id === editingId; })[0];
      if (n) { n.title = title; n.body = body; n.updated = now; }
    } else A.notes.push({ id: newId(), topic: formTopic(), title: title, body: body, updated: now });
    if (persist()) {
      toast("Saved.");
      resetEditor(); A.refreshAll();
    }
  });
  $("noteFilter").addEventListener("change", A.renderNotes);
  $("noteSearch").addEventListener("input", A.renderNotes);

  setTimeout(pull, 0);   // after the rest of the app has loaded

  // ----- Backup: export / import (menu in the top bar) -----
  var menu = $("backupMenu");
  document.addEventListener("click", function (e) { if (!menu.contains(e.target)) menu.open = false; });
  $("exportNotes").addEventListener("click", function () {
    menu.open = false;
    var data = JSON.stringify({ app: "syslab", version: 1, exportedAt: new Date().toISOString(), notes: A.notes }, null, 2);
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    a.download = "syslab-notes-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast("Backup saved (" + A.notes.length + " notes).");
  });
  $("importBtn").addEventListener("click", function () { menu.open = false; $("importNotes").click(); });
  $("importNotes").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result), incoming = Array.isArray(data) ? data : data.notes;
        if (!Array.isArray(incoming)) throw new Error("no notes");
        var added = 0, updated = 0;
        incoming.forEach(function (n) {
          if (!n || typeof n.id !== "string" || typeof n.body !== "string") return;
          n.topic = typeof n.topic === "string" ? n.topic : "general";
          n.title = typeof n.title === "string" ? n.title : n.body.split("\n")[0].slice(0, 60);
          n.updated = typeof n.updated === "string" ? n.updated : new Date().toISOString();
          var ex = A.notes.filter(function (x) { return x.id === n.id; })[0];
          if (!ex) { A.notes.push(n); added++; }
          else if (n.updated > ex.updated) { ex.topic = n.topic; ex.title = n.title; ex.body = n.body; ex.updated = n.updated; updated++; }
        });
        persist(); A.refreshAll(); toast("Imported " + added + " new and " + updated + " updated notes.");
      } catch (err) { toast("That file is not a Syslab backup."); }
      e.target.value = "";
    };
    reader.readAsText(f);
  });
})(window.Syslab);
