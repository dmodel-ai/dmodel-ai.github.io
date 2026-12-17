// Interactive Figures 1-4. Each <div class="saefig" data-fig="N"> in the post is filled from data/figs.json:
// Figure 1 is an SVG scatter of score against cost; Figures 2-4 are one tabbed viewer (one tab per feature) showing the
// two descriptions side by side and the excerpts underneath, with every shaded token hoverable for its raw activation.
(function () {
  "use strict";
  var SVGNS = "http://www.w3.org/2000/svg";

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // ---- one tooltip for the page ----
  var tip = el("div", "sf-tip");
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  function showTip(target, html) {
    tip.innerHTML = html;
    tip.hidden = false;
    var r = target.getBoundingClientRect(), t = tip.getBoundingClientRect();
    var x = Math.min(Math.max(8, r.left + r.width / 2 - t.width / 2), innerWidth - t.width - 8);
    var y = r.top - t.height - 8;
    if (y < 8) y = r.bottom + 8;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  }
  function hideTip() { tip.hidden = true; }
  function hoverable(node, html) {
    node.addEventListener("mouseenter", function () { showTip(node, html()); });
    node.addEventListener("mouseleave", hideTip);
    node.addEventListener("focus", function () { showTip(node, html()); });
    node.addEventListener("blur", hideTip);
  }
  addEventListener("scroll", hideTip, { passive: true });

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function money(c) { return "$" + (c < 0.1 ? c.toFixed(4) : c < 1 ? c.toFixed(3) : c.toFixed(2)); }
  function act(v) { return v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2); }

  // ---------------------------------------------------------------- Figure 1
  function figure1(host, f) {
    var W = 720, H = 450, L = 64, R = 18, T = 14, B = 58;
    var xmin = Math.log10(0.007), xmax = Math.log10(3.5), ymin = 0.45, ymax = 0.60;
    function X(c) { return L + (Math.log10(c) - xmin) / (xmax - xmin) * (W - L - R); }
    function Y(s) { return T + (ymax - s) / (ymax - ymin) * (H - T - B); }
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, class: "sf1", role: "img",
      "aria-label": "Mean grade against cost per description for " + f.points.length + " models" });

    var g = svg("g", { class: "sf1-grid" }, s);
    [0.01, 0.03, 0.1, 0.3, 1, 3].forEach(function (c, i) {
      svg("line", { x1: X(c), x2: X(c), y1: T, y2: H - B }, g);
      svg("text", { x: X(c), y: H - B + 22, class: "sf1-tick", "text-anchor": "middle" }, s).textContent =
        ["$0.01", "$0.03", "$0.10", "$0.30", "$1.00", "$3.00"][i];
    });
    for (var y = 0.45; y <= 0.6001; y += 0.025) {
      svg("line", { x1: L, x2: W - R, y1: Y(y), y2: Y(y) }, g);
      svg("text", { x: L - 8, y: Y(y) + 4, class: "sf1-tick", "text-anchor": "end" }, s).textContent = y.toFixed(3);
    }
    svg("line", { x1: L, x2: L, y1: T, y2: H - B, class: "sf1-axis" }, s);
    svg("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "sf1-axis" }, s);
    svg("text", { x: (L + W - R) / 2, y: H - 10, class: "sf1-title", "text-anchor": "middle" }, s).textContent =
      "Cost per description (USD, log scale)";
    svg("text", { x: 16, y: (T + H - B) / 2, class: "sf1-title", "text-anchor": "middle",
      transform: "rotate(-90 16 " + (T + H - B) / 2 + ")" }, s).textContent = "Score";

    var byName = {};
    f.points.forEach(function (p) { byName[p.name] = p; });
    function stepPath(names) {
      var pts = names.map(function (n) { return byName[n]; });
      var d = "M" + X(pts[0].cost_usd_per_description) + "," + Y(pts[0].score);
      for (var i = 1; i < pts.length; i++) {
        d += "H" + X(pts[i].cost_usd_per_description) + "V" + Y(pts[i].score);
      }
      return d + "H" + X(3.5);
    }
    var before = svg("path", { d: stepPath(f.frontier_before_our_model.points_in_order), class: "sf1-before" }, s);
    var withOurs = svg("path", { d: stepPath(f.frontier_with_our_model.points_in_order), class: "sf1-with" }, s);

    // the arrow from the base model to the fine-tune, as in the PDF
    var base = byName["DeepSeek base"], ours = byName["Fine-tune"];
    if (base && ours) {
      var bx = X(base.cost_usd_per_description) + 3, by = Y(base.score) - 9;
      var ox = X(ours.cost_usd_per_description) + 9, oy = Y(ours.score) + 12;
      svg("path", { d: "M" + bx + "," + by + "Q" + (bx + 22) + "," + ((by + oy) / 2) + " " + ox + "," + oy,
        class: "sf1-arrow", "marker-end": "url(#sf1-head)" }, s);
      var defs = svg("defs", {}, s), mk = svg("marker", { id: "sf1-head", viewBox: "0 0 10 10", refX: 8, refY: 5,
        markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
      svg("path", { d: "M0,0L10,5L0,10", class: "sf1-arrowhead" }, mk);
    }

    // label offsets in points from plot_v12.py, scaled to this drawing
    var OFF = { "GPT-6.2 Astra": [0, 8, "middle"], "Claude Fable 5.2": [-6, 11, "middle"], "Claude Opus 5.5": [-8, 4, "end"],
      "GPT-6.2 Sol": [-8, 6, "end"], "Gemini 4 Carbon": [0, 8, "middle"], "Fine-tune": [-10, 4, "end"],
      "Claude Sonnet 5.5": [8, -14], "Kimi K3.1 Pro": [8, -14], "DeepSeek base": [8, -14],
      "Claude Haiku 5.5": [0, 8, "middle"], "Gemini 4 Neon": [-8, -14, "end"], "Grok 4.7": [8, -4],
      "StepFun Step 5": [6, -14] };
    var K = 1.45;
    var marks = svg("g", {}, s);
    f.points.forEach(function (p) {
      var cx = X(p.cost_usd_per_description), cy = Y(p.score);
      var o = OFF[p.name] || [8, -4], anchor = o[2] || "start";
      var lab = svg("text", { x: cx + o[0] * K, y: cy - o[1] * K + 4, "text-anchor": anchor,
        class: "sf1-label" + (p.ours ? " sf1-ours-label" : "") }, marks);
      if (p.name === "Claude Fable 5.2") {
        svg("tspan", { x: cx + o[0] * K, dy: -14 }, lab).textContent = p.name;
        svg("tspan", { x: cx + o[0] * K, dy: 15 }, lab).textContent = "(" + p.score.toFixed(3) + ")";
      } else {
        lab.textContent = p.name + " (" + p.score.toFixed(3) + ")";
      }
      var m;
      if (p.ours) {
        var pts = [];
        for (var i = 0; i < 10; i++) {
          var r = i % 2 ? 6 : 15, a = -Math.PI / 2 + i * Math.PI / 5;
          pts.push((cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1));
        }
        m = svg("polygon", { points: pts.join(" "), class: "sf1-star" }, marks);
      } else {
        m = svg("circle", { cx: cx, cy: cy, r: p.open_weight ? 6 : 5, class: p.open_weight ? "sf1-open" : "sf1-closed" }, marks);
      }
      var hit = svg("circle", { cx: cx, cy: cy, r: 16, class: "sf1-hit", tabindex: 0,
        "aria-label": p.name + ": score " + p.score.toFixed(3) + ", " + money(p.cost_usd_per_description) + " per description" }, marks);
      hoverable(hit, function () {
        var kind = p.ours ? "Our fine-tune of DeepSeek V4.1 Flash 1017" : p.open_weight ? "Open-weight model" : "Closed model";
        var extra = "";
        if (p.ours && base) {
          extra = '<div class="sf-tip-sub">+' + (p.score - base.score).toFixed(3) + " over DeepSeek base (" +
            base.score.toFixed(3) + ") at " + money(base.cost_usd_per_description) + "</div>";
        }
        return "<b>" + esc(p.name) + "</b><div class=\"sf-tip-sub\">" + kind + "</div>" +
          '<div class="sf-tip-grid"><span>Score</span><b>' + p.score.toFixed(3) + "</b><span>Cost per description</span><b>" +
          money(p.cost_usd_per_description) + "</b></div>" + extra;
      });
      hit.addEventListener("mouseenter", function () { m.classList.add("on"); });
      hit.addEventListener("mouseleave", function () { m.classList.remove("on"); });
    });

    // legend; the two line entries switch their lines on and off
    var leg = el("div", "sf1-legend");
    function lineKey(cls, label, path) {
      var b = el("button", "sf1-key");
      b.type = "button";
      b.setAttribute("aria-pressed", "true");
      b.innerHTML = '<svg width="34" height="10" aria-hidden="true"><line x1="1" x2="33" y1="5" y2="5" class="' + cls +
        '"/></svg>' + esc(label);
      b.onclick = function () {
        var on = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", on);
        path.style.display = on ? "" : "none";
      };
      leg.appendChild(b);
    }
    lineKey("sf1-before", f.legend[0], before);
    lineKey("sf1-with", f.legend[1], withOurs);
    [["sf1-open", f.legend[2]], ["sf1-closed", f.legend[3]], ["sf1-star", f.legend[4]]].forEach(function (k) {
      var sp = el("span", "sf1-key static");
      var shape = k[0] === "sf1-star"
        ? '<polygon class="sf1-star" points="9,0 11,6 17,6 12,10 14,16 9,12 4,16 6,10 1,6 7,6"/>'
        : '<circle cx="9" cy="8" r="5" class="' + k[0] + '"/>';
      sp.innerHTML = '<svg width="18" height="17" aria-hidden="true">' + shape + "</svg>" + esc(k[1]);
      leg.appendChild(sp);
    });
    var wrap = el("div", "sf1-wrap");
    wrap.appendChild(leg);
    wrap.appendChild(s);
    host.appendChild(wrap);
    var hint = el("p", "sf-hint", "Hover or tab to a point for its score and cost. Click a line in the legend to hide it.");
    host.appendChild(hint);
  }

  // ---------------------------------------------------------------- Figures 2-4
  function descText(d) {
    var p = el("p", "sf-quote");
    var text = d.text, parts = [{ t: text, b: false }];
    (d.bold || []).forEach(function (b) {
      parts = parts.flatMap(function (x) {
        if (x.b) return [x];
        var i = x.t.indexOf(b);
        if (i < 0) return [x];
        return [{ t: x.t.slice(0, i), b: false }, { t: b, b: true }, { t: x.t.slice(i + b.length), b: false }];
      });
    });
    p.appendChild(document.createTextNode("“"));
    parts.forEach(function (x) {
      if (!x.t) return;
      p.appendChild(x.b ? el("strong", null, x.t) : document.createTextNode(x.t));
    });
    p.appendChild(document.createTextNode("”"));
    return p;
  }

  function descCard(kind, label, d) {
    var c = el("div", "sf-desc " + kind);
    var head = el("div", "sf-desc-head");
    head.appendChild(el("span", "sf-desc-label", label));
    var sc = el("span", "sf-score", "(" + d.score.toFixed(2) + ")");
    sc.title = "This description's score from our grader";
    head.appendChild(sc);
    c.appendChild(head);
    c.appendChild(descText(d));
    return c;
  }

  // Figure 2: segments with one highlighted peak token and the grader-panel activation at the right
  function peakExcerpt(ex) {
    var row = el("div", "sf-row" + (ex.near_miss ? " near" : ""));
    if (ex.near_miss) row.appendChild(el("span", "sf-tag", "near-miss"));
    var txt = el("span", "sf-text" + (ex.monospace ? " mono" : ""));
    ex.segments.forEach(function (sg) {
      if (!sg.highlight) { txt.appendChild(document.createTextNode(sg.text)); return; }
      var m = el("mark", "sf-peak", sg.text);
      m.tabIndex = 0;
      hoverable(m, function () {
        return ex.near_miss
          ? "<b>" + esc(sg.text.trim() || sg.text) + "</b><div class=\"sf-tip-sub\">Activation 0.00: a look-alike the feature does not fire on</div>"
          : "<b>" + esc(sg.text.trim() || sg.text) + "</b><div class=\"sf-tip-sub\">Peak token, raw SAE activation " + act(ex.activation) + "</div>";
      });
      txt.appendChild(m);
    });
    row.appendChild(txt);
    row.appendChild(el("span", "sf-act", ex.activation.toFixed(2)));
    return row;
  }

  // Figures 3-4: every token shaded by its raw activation relative to the excerpt's peak
  function shadedExcerpt(ex) {
    var row = el("div", "sf-row shaded");
    var txt = el("span", "sf-text" + (ex.monospace ? " mono" : ""));
    var peak = Math.max.apply(null, ex.tokens.map(function (t) { return t.act || 0; }));
    ex.tokens.forEach(function (t) {
      if (!t.act) { txt.appendChild(document.createTextNode(t.text)); return; }
      var sp = el("span", "sf-tok" + (t.act === peak ? " is-peak" : ""), t.text);
      sp.style.setProperty("--a", (0.18 + 0.82 * t.act / peak).toFixed(3));
      sp.tabIndex = 0;
      hoverable(sp, function () {
        return "<b>" + esc(JSON.stringify(t.text)) + "</b><div class=\"sf-tip-sub\">Raw SAE activation " + act(t.act) +
          (t.act === peak ? " (peak of this excerpt)" : "") + "</div>";
      });
      txt.appendChild(sp);
    });
    row.appendChild(txt);
    return row;
  }

  var LABELS = { 2: ["Untrained description", "Trained description"],
    3: ["Neuronpedia’s description", "Our model’s description"], 4: ["Neuronpedia’s description", "Our model’s description"] };
  function featureViewer(host, fig) {
    var n = fig.figure, rows = fig.rows;
    var tabs = el("div", "sf-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", "Feature");
    var panels = [], buttons = [];
    rows.forEach(function (r, i) {
      var id = "sf" + n + "-" + i;
      var b = el("button", "sf-tab");
      b.type = "button";
      b.id = id + "-tab";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-controls", id);
      b.innerHTML = "<b>" + esc(r.model) + "</b><span>layer " + r.layer + " · feature " + r.feature + "</span>";
      var a = r.untrained || r.neuronpedia, z = r.trained || r.ours;
      b.innerHTML += '<span class="sf-tab-delta">' + a.score.toFixed(2) + " → " + z.score.toFixed(2) + "</span>";
      buttons.push(b);
      tabs.appendChild(b);

      var p = el("div", "sf-panel");
      p.id = id;
      p.setAttribute("role", "tabpanel");
      p.setAttribute("aria-labelledby", b.id);
      var head = el("div", "sf-feat");
      head.innerHTML = "<b>" + esc(r.model) + "</b> layer " + r.layer + ", feature " + r.feature;
      if (r.training_means) {
        head.innerHTML += '<span class="sf-means" title="Mean score over rollouts at each point in training">mean over training ' +
          r.training_means[0].toFixed(2) + " → " + r.training_means[1].toFixed(2) + "</span>";
      }
      p.appendChild(head);
      var descs = el("div", "sf-descs");
      descs.appendChild(descCard("left", LABELS[n][0], a));
      descs.appendChild(el("div", "sf-arrow", "→"));
      descs.appendChild(descCard(n === 2 ? "right teal" : "right orange", LABELS[n][1], z));
      p.appendChild(descs);

      var box = el("div", "sf-excerpts");
      var note = el("p", "sf-note", r.note);
      if (n === 4) box.appendChild(note);
      r.excerpts.forEach(function (ex) { box.appendChild(ex.tokens ? shadedExcerpt(ex) : peakExcerpt(ex)); });
      if (n !== 4) box.appendChild(note);
      p.appendChild(box);
      panels.push(p);
    });

    function select(i, focus) {
      buttons.forEach(function (b, j) {
        b.setAttribute("aria-selected", i === j);
        b.tabIndex = i === j ? 0 : -1;
        panels[j].hidden = i !== j;
      });
      if (focus) buttons[i].focus();
    }
    buttons.forEach(function (b, i) {
      b.onclick = function () { select(i); };
      b.onkeydown = function (e) {
        var k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (k) { e.preventDefault(); select((i + k + buttons.length) % buttons.length, true); }
      };
    });
    if (rows.length > 1) host.appendChild(tabs);
    panels.forEach(function (p) { host.appendChild(p); });
    select(0);
    host.appendChild(el("p", "sf-hint", n === 2
      ? (rows.length > 1 ? "Pick a feature above. " : "") + "Hover a highlighted token for its activation."
      : (rows.length > 1 ? "Pick a feature above. " : "") + "Hover a shaded token for its raw SAE activation."));
  }

  function init(data) {
    document.body.appendChild(tip);
    document.querySelectorAll(".saefig").forEach(function (host) {
      var n = +host.dataset.fig;
      host.textContent = "";
      if (n === 1) figure1(host, data.fig1);
      else featureViewer(host, data["fig" + n]);
    });
  }

  function start() {
    fetch("data/figs.json").then(function (r) { return r.json(); }).then(init).catch(function (e) {
      document.querySelectorAll(".saefig").forEach(function (h) {
        h.textContent = "This figure could not load its data (" + e.message + ").";
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
