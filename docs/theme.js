const systemTheme = matchMedia("(prefers-color-scheme: dark)");
let preference;
try {
  preference = localStorage.getItem("generic-toolkit-theme");
} catch {
  // Storage may be disabled.
}

function applyTheme() {
  const dark = preference ? preference === "dark" : systemTheme.matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const button = document.querySelector("#theme");
  if (button) {
    button.textContent = dark ? "☀" : "☾";
    button.title = dark ? "ライトモードに切り替え" : "ダークモードに切り替え";
    button.setAttribute("aria-label", button.title);
  }
}
applyTheme();
systemTheme.addEventListener("change", applyTheme);
document.addEventListener("DOMContentLoaded", () => {
  applyTheme();
  document.querySelector("#theme").onclick = () => {
    preference =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme();
    try {
      localStorage.setItem("generic-toolkit-theme", preference);
    } catch {
      // Keep the change for this page.
    }
  };
});
