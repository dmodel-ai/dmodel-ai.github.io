// A simplified, modern approach that places all footnotes in a right-side column,
// preserving order and preventing overlap. This script expects Pandoc footnotes with:
//   (1) each footnote reference <a class="footnote-ref" href="#fnN"> in the text,
//   (2) a corresponding footnote <li id="fnN"> at the bottom.

(function () {
  // Debounce utility to avoid thrashing on resize.
  function debounce(fn, delay) {
    let timer = null;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  let sidenoteContainer = null;
  let sidenoteElements = [];
  let figureElements = [];
  let footnoteRefs = [];
  let leaderElements = [];
  let sidenoteMaxWidth = "18em";

  // Main initialization
  function initSidenotes() {
    // Get references to each footnote.
    footnoteRefs = Array.from(document.querySelectorAll("a.footnote-ref"));
    if (footnoteRefs.length === 0) {
      return; // No footnotes found.
    }

    // Create a container for all sidenotes.
    sidenoteContainer = document.createElement("div");
    sidenoteContainer.id = "sidenote-container";
    // Absolutely positioned to the right of main content.
    // You can adjust the width/top/right for your layout.
    sidenoteContainer.style.position = "absolute";
    sidenoteContainer.style.top = "0";
    // We'll place it once we know where main content ends.

    // Insert into DOM.
    document.body.appendChild(sidenoteContainer);
    figureElements = Array.from(document.querySelectorAll("figure"));

    // Build each sidenote and store references.
    footnoteRefs.forEach((ref, index) => {
      // The footnote ID is in the href, e.g. #fn1.
      const footnoteID = ref.getAttribute("href").slice(1); // remove '#'.
      const footnoteLi = document.getElementById(footnoteID);
      if (!footnoteLi) return;

      // Create a copy of footnote content.
      const sidenote = document.createElement("div");
      sidenote.classList.add("sidenote");
      sidenote.style.position = "absolute";
      sidenote.innerHTML = footnoteLi.innerHTML; // clone the inner HTML.

      // Optional: add a small heading or link back:
      sidenote.insertAdjacentHTML(
        'afterbegin',
        `<div class="sidenote-index"><a href="#fnref${index+1}">${index + 1}</a></div>`
      );

      // Append to container.
      sidenoteContainer.appendChild(sidenote);
      sidenoteElements.push(sidenote);

      // A faint dotted line across the gutter, from the text column to the note.
      const leader = document.createElement("div");
      leader.classList.add("sidenote-leader");
      sidenoteContainer.appendChild(leader);
      leaderElements.push(leader);
    });

    // Add hover listeners to highlight the corresponding ref & sidenote.
    footnoteRefs.forEach((ref, idx) => {
      const note = sidenoteElements[idx];
      if (!note) return;

      // When hovering over the reference, highlight.
      ref.addEventListener("mouseenter", () => highlightPair(idx, true));
      ref.addEventListener("mouseleave", () => highlightPair(idx, false));

      // When hovering over the sidenote, highlight.
      note.addEventListener("mouseenter", () => highlightPair(idx, true));
      note.addEventListener("mouseleave", () => highlightPair(idx, false));
    });

    // Position them initially.
    positionSidenotes();

    // Reposition on window resize.
    window.addEventListener("resize", debounce(positionSidenotes, 200));
    // and when figures or math above a note finish rendering and push the text down.
    new ResizeObserver(debounce(positionSidenotes, 100)).observe(document.body);
  }

  // Recompute positions of the sidenotes in the right column.
  function positionSidenotes() {
    if (!sidenoteContainer || footnoteRefs.length === 0) return;

    // Decide where to place the container horizontally.
    // For example, to the right of #markdownBody or #content.
    // If you don't have a main container, just fix it or place it on the right.
    const main = document.getElementById("markdownBody") || document.body;
    const mainRect = main.getBoundingClientRect();

    // We place the sidenote container at the right side of main.
    // You can tweak this offset.
    sidenoteContainer.style.left = (window.scrollX + mainRect.right - 26) + "px";   // 24px from the text (body padding: 50px)
    sidenoteContainer.style.width = "min(" + sidenoteMaxWidth + ", calc(100vw - " + sidenoteContainer.style.left + " - 48px))";   // keep 48px clear of the window edge

    // For vertical offset, we top-align with the top of main content.
    // You can tweak this offset or fix it at 0.
    const containerTop = window.scrollY + mainRect.top;
    sidenoteContainer.style.top = containerTop + "px";

    let currentBottom = 0; // track the bottom of the last placed sidenote.

    sidenoteElements.forEach((note, idx) => {
      // Each corresponding reference.
      const ref = footnoteRefs[idx];
      const refRect = ref.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(ref.closest("p"));   // the rest of the reference's line of text
      const onLine = [...range.getClientRects()].filter((r) => r.top < refRect.bottom && r.bottom > refRect.top);
      const lineEnd = Math.max(...onLine.map((r) => r.right));
      const line = onLine.reduce((a, r) => (r.height > a.height ? r : a));   // full-size text, not the raised reference number
      const half = parseFloat(getComputedStyle(note).lineHeight) / 2;
      const desiredTop = window.scrollY + (line.top + line.bottom) / 2 - half; // the note's first line sits level with it.

      // Convert desiredTop into local coords of container.
      const localTop = desiredTop - containerTop;

      // If it would collide with the previous note, shift it down a bit.
      const minTop = currentBottom + 10; // 10px gap.
      let nextTop = Math.max(localTop, minTop);

      // Force layout so we can measure note height.
      const noteHeight = note.offsetHeight;
      figureElements.forEach((fig, fidx) => {
          if (fig.matches("figure:has(> .inlinefig)"))
              return
          figRect = fig.getBoundingClientRect();
          figTop = window.scrollY + figRect.top;
          figBottom = window.scrollY + figRect.bottom;
          allowedOverlapPixels = 20;
          // If the note overlaps a figure
          if (nextTop < figBottom && nextTop + noteHeight > figTop + allowedOverlapPixels) {
              // If there's room to move it up without overlapping the previous note
              if (localTop - minTop > nextTop + noteHeight - figTop + allowedOverlapPixels) {
                  // Move it up
                  nextTop = figTop + allowedOverlapPixels - noteHeight;
              } else {
                  // Move it down
                  nextTop = figBottom;
              }
          }
      });
      note.style.top = nextTop + "px";
      const x1 = lineEnd + 8 - (mainRect.right - 26), x2 = -6, y1 = localTop + half, y2 = nextTop + half;
      const leader = leaderElements[idx];
      leader.style.left = x1 + "px";
      leader.style.top = y1 + "px";
      leader.style.width = Math.hypot(x2 - x1, y2 - y1) + "px";
      leader.style.transform = "rotate(" + Math.atan2(y2 - y1, x2 - x1) + "rad)";
      note.style.left = "0"; // keep everything in one column.


      currentBottom = nextTop + noteHeight;
    });
  }

  // Highlight or unhighlight the reference and note pair.
  function highlightPair(index, highlightOn) {
    const ref = footnoteRefs[index];
    const note = sidenoteElements[index];
    if (!ref || !note) return;

    if (highlightOn) {
      ref.classList.add("highlighted-footnote");
      note.classList.add("highlighted-footnote");
      leaderElements[index].classList.add("highlighted-footnote");
    } else {
      ref.classList.remove("highlighted-footnote");
      note.classList.remove("highlighted-footnote");
      leaderElements[index].classList.remove("highlighted-footnote");
    }
  }

  // Run on DOMContentLoaded.
  document.addEventListener("DOMContentLoaded", initSidenotes);
})();
