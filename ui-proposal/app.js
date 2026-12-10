// Proposal-only interactions (not wired to the real app).
(function () {
  var page = document.body.dataset.page || "";
  document.querySelectorAll(".rail-link").forEach(function (a) {
    var href = a.getAttribute("href") || "";
    if (href.split("/").pop().split("?")[0] === page) a.classList.add("active");
  });

  document.querySelectorAll("[data-group]").forEach(function (group) {
    var buttons = group.querySelectorAll("button");
    buttons.forEach(function (btn, i) {
      if (btn.dataset.default !== undefined || (i === 0 && !group.querySelector("[data-default]"))) {
        btn.classList.add("active");
      }
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
      });
    });
  });

  document.querySelectorAll("[data-count]").forEach(function (el) {
    var target = parseFloat(el.dataset.count);
    var suffix = el.dataset.suffix || "";
    var start = null;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / 900);
      var val = Math.round(target * p * 10) / 10;
      el.textContent = (Number.isInteger(val) ? String(val) : val.toFixed(1)) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });

  var logBox = document.getElementById("liveLog");
  var bar = document.getElementById("runBar");
  if (logBox) {
    var lines = [
      ["reasoning-01", "66ms"], ["instruction-01", "4ms"], ["coding-01", "3ms"],
      ["math-01", "5ms"], ["identity-01", "3ms"], ["knowledge-01", "3ms"],
      ["multilingual-01", "3ms"], ["json-01", "3ms"]
    ];
    var idx = 0;
    function stamp() {
      var d = new Date();
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ":" + String(d.getSeconds()).padStart(2, "0");
    }
    function tick() {
      if (idx >= lines.length) return;
      var row = document.createElement("div");
      row.className = "term-line";
      row.innerHTML = '<span class="t">' + stamp() + '</span> <span class="ok">ok</span> <span class="id">' + lines[idx][0] + '</span> <span class="ms">' + lines[idx][1] + '</span>';
      logBox.appendChild(row);
      idx += 1;
      if (bar) bar.style.width = Math.round((idx / lines.length) * 100) + "%";
      var cur = document.getElementById("currentProbe");
      if (cur && lines[idx]) cur.textContent = lines[idx][0];
      setTimeout(tick, 1100);
    }
    setTimeout(tick, 600);
  }
})();
