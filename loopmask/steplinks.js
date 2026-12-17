// Algorithm 1's step headings scroll their paragraph to the middle of the screen, not the top.
document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll('a[href^="#step-"]').forEach(function (a) {
    a.onclick = function (e) {
      e.preventDefault();
      document.querySelector(a.getAttribute("href")).closest("p").scrollIntoView({ block: "center", behavior: "smooth" });
      history.replaceState(null, "", a.getAttribute("href"));
    };
  });
});
