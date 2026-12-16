/* Small Markdown renderer for notes. It only creates elements and text nodes (never innerHTML), so note text can't inject HTML. */
(function (S) {
  "use strict";
  var A = S.app, el = A.el;
  var ITEM = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/, FENCE = /^(\s*)```/, HEAD = /^(#{1,4})\s+(.*)$/, RULE = /^\s*(-{3,}|\*{3,})\s*$/, SEP = /^\s*\|?[\s:|-]*-[\s:|-]*$/;

  // `code`, **bold**, __bold__, *italic*, _italic_, [text](http link). Underscores only count at word edges, so trace_id stays as typed.
  function inline(node, text) {
    var re = /`([^`]+)`|\*\*(\S(?:.*?\S)?)\*\*|(?<!\w)__(\S(?:.*?\S)?)__(?!\w)|\*(?=[^\s*])([^*]*[^\s*])\*|(?<!\w)_(?=[^\s_])(.*?[^\s_])_(?!\w)|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, m, last = 0;
    var add = function (t) { if (t) node.appendChild(document.createTextNode(t)); };
    while ((m = re.exec(text))) {
      add(text.slice(last, m.index)); last = re.lastIndex;
      var bold = m[2] || m[3], italic = m[4] || m[5];
      if (m[1]) node.appendChild(el("code", null, m[1]));
      else if (bold || italic) { var s = el(bold ? "strong" : "em"); inline(s, bold || italic); node.appendChild(s); }
      else { var a = el("a", null, m[6]); a.href = m[7]; a.target = "_blank"; a.rel = "noopener noreferrer"; node.appendChild(a); }
    }
    add(text.slice(last));
    return node;
  }

  function cells(line) { return line.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); }); }

  function render(box, lines) {
    var para = [], lists = [], i, m;
    function flush() { var t = para.join("\n").trim(); para = []; if (t) box.appendChild(inline(el("p"), t)); }
    function end() { flush(); lists = []; }
    function add(node) { end(); box.appendChild(node); }

    for (i = 0; i < lines.length; i++) {
      var line = lines[i];
      if ((m = FENCE.exec(line))) {                       // an unclosed fence runs to the end, still shown as code
        var indent = m[1].length, code = [];
        while (++i < lines.length && !FENCE.test(lines[i])) code.push(lines[i].slice(0, indent).trim() ? lines[i] : lines[i].slice(indent));
        var pre = el("pre"); pre.appendChild(el("code", null, code.join("\n"))); add(pre);
      } else if ((m = HEAD.exec(line))) add(inline(el("h" + (m[1].length + 2)), m[2]));
      else if (RULE.test(line)) add(el("hr"));
      else if (line.indexOf("|") >= 0 && SEP.test(lines[i + 1] || "") && lines[i + 1].indexOf("|") >= 0) {
        var table = el("table"), tr = table.insertRow();
        cells(line).forEach(function (c) { tr.appendChild(inline(el("th"), c)); });
        for (i += 2; i < lines.length && lines[i].indexOf("|") >= 0; i++) {
          var row = table.insertRow(); cells(lines[i]).forEach(function (c) { inline(row.insertCell(), c); });
        }
        i--; add(table);
      } else if (/^>/.test(line)) {
        var quote = [];
        for (; i < lines.length && /^>/.test(lines[i]); i++) quote.push(lines[i].replace(/^>\s?/, ""));
        i--; var bq = el("blockquote"); render(bq, quote); add(bq);
      } else if ((m = ITEM.exec(line))) {
        flush();
        var depth = m[1].replace(/\t/g, "    ").length, tag = /\d/.test(m[2]) ? "ol" : "ul", top;
        while ((top = lists[lists.length - 1]) && (top.depth > depth || (top.depth === depth && top.tag !== tag))) lists.pop();
        if (!top || top.depth < depth) {
          var list = el(tag); if (tag === "ol") list.start = parseInt(m[2], 10);
          (top ? top.list.lastChild : box).appendChild(list);
          lists.push(top = { depth: depth, tag: tag, list: list });
        }
        top.list.appendChild(inline(el("li"), m[3]));
      } else if (lists.length && /^\s+\S/.test(line)) {   // indented text continues the last list item
        var li = lists[lists.length - 1].list.lastChild; li.appendChild(el("br")); inline(li, line.trim());
      } else if (!line.trim()) flush();
      else { lists = []; para.push(line); }
    }
    flush();
    return box;
  }

  A.markdown = function (text) { return render(el("div", "note-body"), String(text).split("\n")); };
})(window.Syslab);
