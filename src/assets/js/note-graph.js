(function () {
  var root = document.querySelector("[data-note-graph]");
  if (!root) return;

  var svg = root.querySelector("svg");
  var dataEl = root.querySelector("script[data-graph-json]");
  var numEl = root.querySelector("[data-inspector-num]");
  var titleEl = root.querySelector("[data-inspector-title]");
  var metaEl = root.querySelector("[data-inspector-meta]");
  var linkEl = root.querySelector("[data-inspector-link]");
  if (!svg || !dataEl) return;

  var nodes = JSON.parse(dataEl.textContent || "[]");
  if (!nodes.length) return;

  var nodeEls = Array.prototype.slice.call(svg.querySelectorAll(".graph-node"));
  var edgeEls = Array.prototype.slice.call(svg.querySelectorAll(".graph-edge"));
  var isCoarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  var activeIdx = null;
  var pinnedIdx = null;

  function renderInspector(idx) {
    var n = nodes[idx];
    if (!n) return;
    if (numEl) numEl.textContent = "#" + n.number;
    if (titleEl) titleEl.textContent = n.title;
    if (metaEl) {
      var linksWord = n.degree === 1 ? "link" : "links";
      metaEl.textContent = n.topic + " · " + n.degree + " " + linksWord;
    }
    if (linkEl) linkEl.setAttribute("href", n.url);
  }

  function highlight(idx) {
    activeIdx = idx;
    var n = nodes[idx];
    if (!n) return;
    var neighborSet = new Set(n.neighbors || []);
    svg.classList.add("has-active");

    for (var i = 0; i < nodeEls.length; i++) {
      var el = nodeEls[i];
      var ni = Number(el.getAttribute("data-idx"));
      el.classList.toggle("is-active", ni === idx);
      el.classList.toggle("is-neighbor", neighborSet.has(ni));
    }

    for (var j = 0; j < edgeEls.length; j++) {
      var edge = edgeEls[j];
      var a = Number(edge.getAttribute("data-a"));
      var b = Number(edge.getAttribute("data-b"));
      edge.classList.toggle("is-active", a === idx || b === idx);
    }

    renderInspector(idx);
  }

  function clearHighlight() {
    if (pinnedIdx !== null) {
      highlight(pinnedIdx);
      return;
    }
    activeIdx = null;
    svg.classList.remove("has-active");
    for (var i = 0; i < nodeEls.length; i++) {
      nodeEls[i].classList.remove("is-active", "is-neighbor");
    }
    for (var j = 0; j < edgeEls.length; j++) {
      edgeEls[j].classList.remove("is-active");
    }
    // Keep inspector populated with the newest note (index 0)
    renderInspector(0);
  }

  nodeEls.forEach(function (el) {
    var idx = Number(el.getAttribute("data-idx"));

    el.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "touch") return;
      highlight(idx);
    });

    el.addEventListener("focus", function () {
      highlight(idx);
    });

    el.addEventListener("blur", function () {
      if (pinnedIdx === null) clearHighlight();
    });

    el.addEventListener("click", function (e) {
      if (isCoarse && pinnedIdx !== idx) {
        e.preventDefault();
        pinnedIdx = idx;
        highlight(idx);
      }
    });
  });

  svg.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "touch") return;
    if (pinnedIdx === null) clearHighlight();
  });

  svg.addEventListener("click", function (e) {
    if (e.target === svg || e.target.classList.contains("graph-bg")) {
      pinnedIdx = null;
      clearHighlight();
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && (pinnedIdx !== null || activeIdx !== null)) {
      pinnedIdx = null;
      clearHighlight();
    }
  });

  // Expose a clean helper for programmatic selection (e.g. testing/screenshots)
  root.selectNoteIndex = function (idx) {
    pinnedIdx = idx;
    highlight(idx);
  };
})();
