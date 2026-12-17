// In-page links scroll their target to the middle of the screen, not the top.
document.addEventListener("click", function (e) {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.getAttribute("href").length < 2) return;
  let t = document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)));
  if (!t || !t.getClientRects().length) return;
  if (t.id.startsWith("step-")) t = t.closest("p");
  else if (t.tagName === "SECTION") t = t.querySelector("h1, h2, h3") || t;
  e.preventDefault();
  t.scrollIntoView({ block: "center", behavior: "smooth" });
  history.replaceState(null, "", a.getAttribute("href"));
});
