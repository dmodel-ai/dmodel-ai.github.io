// The light/dark switch, shared with the home page through localStorage "theme"; with none saved, the system decides.
(function () {
  var d = document.documentElement, saved = localStorage.getItem("theme");
  if (saved === "dark" || saved === "light") d.setAttribute("data-theme", saved);
  var dark = function () {
    var cur = d.getAttribute("data-theme");
    return cur ? cur === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  };
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.querySelector(".theme-toggle");
    b.textContent = dark() ? "☀" : "☾";
    b.onclick = function () {
      var next = dark() ? "light" : "dark";
      var apply = function () {
        d.setAttribute("data-theme", next);
        localStorage.setItem("theme", next);
        b.textContent = next === "dark" ? "☀" : "☾";
      };
      // Cross-fade the whole page as one image; browsers without view transitions fade each element's colours.
      if (document.startViewTransition) return void document.startViewTransition(apply);
      d.classList.add("theme-fade");
      setTimeout(function () { d.classList.remove("theme-fade"); }, 1300);
      apply();
    };
  });
})();
