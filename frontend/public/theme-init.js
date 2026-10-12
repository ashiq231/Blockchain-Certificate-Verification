// Applies the saved colour theme before the first paint (kept external for a strict CSP).
try {
  var t = localStorage.getItem("theme");
  if (t === "dark" || (t !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
    document.documentElement.dataset.theme = "dark";
  }
} catch (e) { /* storage blocked */ }
