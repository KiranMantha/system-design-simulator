/* Personal notes: storage, editor, list, and JSON backup. Notes live in this browser's localStorage. */
(function (S) {
  var A = S.app, $ = A.$, el = A.el, toast = A.toast;
  var NOTES_KEY = "syslab-notes-v1", editingId = null;

  function loadNotes() {
    try { var v = JSON.parse(localStorage.getItem(NOTES_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  A.notes = loadNotes();
  var migrated = false;
  A.notes.forEach(function (n) { if (A.ID_MAP[n.topic]) { n.topic = A.ID_MAP[n.topic]; migrated = true; } });

  function persist() {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(A.notes)); return true; }
    catch (e) { toast("This browser would not save. Export a backup now."); return false; }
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
    var ed = $("edTopic"), prevEd = ed.value;
    ed.innerHTML = "";
    topicOptions().forEach(function (t) { ed.appendChild(new Option(t.title, t.id)); });
    if (prevEd) ed.value = prevEd;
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

  A.openEditor = function (note, topicId) {
    editingId = note ? note.id : null;
    $("edTopic").value = note ? note.topic : (topicId || A.currentTopic || "general");
    $("edTitle").value = note ? note.title : "";
    $("edBody").value = note ? note.body : "";
    $("editorHeading").textContent = note ? "Edit note" : "New note";
    $("deleteNote").hidden = !note; $("editor").hidden = false;
    $("edBody").focus(); $("editor").scrollIntoView({ behavior: "smooth", block: "center" });
  };
  function closeEditor() { editingId = null; $("editor").hidden = true; }
  function editNote(id) { var n = A.notes.filter(function (x) { return x.id === id; })[0]; if (n) A.openEditor(n); }
  function deleteNote(id) {
    A.notes = A.notes.filter(function (x) { return x.id !== id; });
    if (persist()) { if (editingId === id) closeEditor(); A.refreshAll(); toast("Note deleted."); }
  }
  A.editNote = editNote;
  A.showNotesFor = function (topicId) { $("noteFilter").value = topicId; A.renderNotes(); $("notes").scrollIntoView({ behavior: "smooth" }); };

  $("newNote").addEventListener("click", function () { A.openEditor(null, $("noteFilter").value || "general"); });
  $("cancelNote").addEventListener("click", closeEditor);
  $("deleteNote").addEventListener("click", function () { if (editingId) deleteNote(editingId); });
  $("saveNote").addEventListener("click", function () {
    var body = $("edBody").value.trim(), title = $("edTitle").value.trim();
    if (!body && !title) { toast("Write something first."); return; }
    if (!title) title = body.split("\n")[0].slice(0, 60);
    var now = new Date().toISOString();
    if (editingId) {
      var n = A.notes.filter(function (x) { return x.id === editingId; })[0];
      if (n) { n.topic = $("edTopic").value; n.title = title; n.body = body; n.updated = now; }
    } else A.notes.push({ id: newId(), topic: $("edTopic").value, title: title, body: body, updated: now });
    if (persist()) {
      toast("Saved.");
      var saved = $("edTopic").value;
      closeEditor(); A.refreshAll(); $("noteFilter").value = saved; A.renderNotes();
    }
  });
  $("noteFilter").addEventListener("change", A.renderNotes);
  $("noteSearch").addEventListener("input", A.renderNotes);

  // ----- Backup: export / import -----
  var downloadsApi = null;
  if (window.claude && typeof window.claude.use === "function") {
    window.claude.use("downloads").then(function (api) { downloadsApi = api; $("exportNotes").hidden = !api; }, function () { $("exportNotes").hidden = true; });
  }
  $("exportNotes").hidden = true;
  $("exportNotes").addEventListener("click", function () {
    if (!downloadsApi) { toast("Export is not available in this view. Open the page in a browser."); return; }
    var data = JSON.stringify({ app: "syslab", version: 1, exportedAt: new Date().toISOString(), notes: A.notes }, null, 2);
    downloadsApi.save({ filename: "syslab-notes-" + new Date().toISOString().slice(0, 10) + ".json", data: data })
      .then(function () { toast("Backup saved (" + A.notes.length + " notes)."); },
        function (err) { toast(err && err.code === "declined" ? "Backup cancelled." : "Could not save the backup."); });
  });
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
