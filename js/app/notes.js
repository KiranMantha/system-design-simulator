/* Personal notes: storage, editor, and JSON backup. One Markdown note per topic, cached in localStorage. */
(function (S) {
  var A = S.app, $ = A.$, el = A.el, toast = A.toast;
  var PREFIX = "syslab-note:", API = "/api/notes";

  // One note per topic: { body, updated }, one localStorage entry and one server file each. A.notes is the in-memory copy.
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
  function cache(t) {
    try { localStorage.setItem(PREFIX + t, JSON.stringify(A.notes[t])); }
    catch (e) { toast("This browser is out of space, so it kept no local copy."); }
  }
  function loadNotes() {
    var found = {};
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf(PREFIX) === 0) try { found[k.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(k)); } catch (e) { /* skip a broken entry */ }
    });
    return normalize(found);
  }
  A.notes = loadNotes();

  // 404 = no API here (local dev), so it stays quiet.
  function send(method, t, payload) {
    var failed = method === "PUT" ? "Not synced to the server. Save this note again later." : "Not deleted on the server. It may come back.";
    fetch(API + "?topic=" + encodeURIComponent(t), { method: method, headers: { "Content-Type": "application/json" }, body: payload && JSON.stringify(payload) })
      .then(function (r) { if (!r.ok && r.status !== 404) toast(r.status === 413 ? "This note is over 1 MB, so it was not synced." : failed); }, function () { toast(failed); });
  }
  function getJson(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) { if (r.status === 404) return {}; if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  // Opening a topic this browser has no copy of fetches it from the server.
  // shortcut: a local copy is never re-read from the server, so another device's edits to that topic don't show; compare "updated" if that starts to matter.
  var loading = {};
  function load(t) {
    loading[t] = true;
    getJson(API + "?topic=" + encodeURIComponent(t)).then(function (n) {
      if (typeof n.body === "string" && !A.notes[t]) { A.notes[t] = { body: n.body, updated: n.updated }; cache(t); }
    }).catch(function () { toast("Could not load this topic's saved note."); }).then(function () {
      delete loading[t]; if (shown === t) A.syncEditor(true);
    });
  }

  A.refreshAll = function () { A.syncEditor(true); };

  // Under the lab the note of the topic open in the URL is shown as a preview; Edit swaps it for the textarea.
  var shown = null;
  function formTopic() { return A.currentTopic; }
  function setEditing(on) { $("edView").hidden = on; $("edForm").hidden = !on; if (on) $("edBody").focus(); }
  A.syncEditor = function (reload) {
    var t = formTopic(), n = A.notes[t];
    if (!reload && t === shown) return;
    shown = t; if (!reload && !n && !loading[t]) load(t);
    $("edBody").value = n ? n.body : "";
    var pv = $("edPreview"); pv.innerHTML = "";
    pv.appendChild(n ? A.markdown(n.body) : el("p", "note", loading[t] ? "Loading…" : "No note for this topic yet."));
    $("editNote").textContent = n ? "Edit" : "Add note";
    $("editNote").disabled = !n && !!loading[t];                     // so a blank draft can't overwrite a note still on its way
    $("deleteNote").hidden = !n; setEditing(false);                  // a new topic or a saved change goes back to the preview
  };
  function deleteNote(t) {
    delete A.notes[t];
    try { localStorage.removeItem(PREFIX + t); } catch (e) { /* storage blocked: nothing cached to remove */ }
    send("DELETE", t); A.refreshAll(); toast("Note deleted.");
  }
  function save(t, note) { A.notes[t] = note; cache(t); send("PUT", t, { body: note.body }); }

  $("editNote").addEventListener("click", function () { setEditing(true); });
  $("cancelNote").addEventListener("click", function () { A.syncEditor(true); });                  // drop unsaved edits, show the saved note again
  $("deleteNote").addEventListener("click", function () { deleteNote(formTopic()); });
  $("saveNote").addEventListener("click", function () {
    var body = $("edBody").value.replace(/\s+$/, "");                                              // keep leading indentation (code), drop trailing blank lines
    if (!body.trim()) { toast("Write something first."); return; }
    save(formTopic(), { body: body, updated: new Date().toISOString() });
    toast("Saved."); A.refreshAll();
  });

  // ----- Backup: export / import (menu in the top bar) -----
  var menu = $("backupMenu");
  document.addEventListener("click", function (e) { if (!menu.contains(e.target)) menu.open = false; });
  // Every note the server has plus this browser's, the newer one winning per topic.
  function everyNote() {
    return getJson(API).then(normalize).catch(function () { toast("Server not reachable: only this browser's notes are included."); return {}; }).then(function (all) {
      Object.keys(A.notes).forEach(function (t) { if (!all[t] || A.notes[t].updated >= all[t].updated) all[t] = A.notes[t]; });
      return all;
    });
  }
  $("exportNotes").addEventListener("click", function () {
    menu.open = false;
    everyNote().then(function (notes) {
      var data = JSON.stringify({ app: "syslab", version: 2, exportedAt: new Date().toISOString(), notes: notes }, null, 2);
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
      a.download = "syslab-notes-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); toast("Backup saved (" + Object.keys(notes).length + " notes).");
    });
  });
  $("importBtn").addEventListener("click", function () { menu.open = false; $("importNotes").click(); });
  $("importNotes").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      var incoming = {}, added = 0, updated = 0;
      try { incoming = normalize(JSON.parse(reader.result)); } catch (err) { /* reported below */ }
      e.target.value = "";
      if (!Object.keys(incoming).length) { toast("That file is not a Syslab backup."); return; }
      everyNote().then(function (have) {
        Object.keys(incoming).forEach(function (t) {                 // per topic, the newer note wins
          if (!have[t]) added++; else if (incoming[t].updated > have[t].updated) updated++; else return;
          save(t, incoming[t]);
        });
        A.refreshAll(); toast("Imported " + added + " new and " + updated + " updated notes.");
      });
    };
    reader.readAsText(f);
  });
})(window.Syslab);
