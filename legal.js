// German at #de, English otherwise; the buttons switch in place.
(function () {
  function show(lang) {
    document.querySelectorAll(".lang[data-lang]").forEach(function (el) { el.hidden = el.dataset.lang !== lang; });
    document.querySelectorAll(".langbar button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.switch === lang)); });
    document.documentElement.lang = lang;
    document.title = "Loon Rush: " + document.querySelector('.lang[data-lang="' + lang + '"] h2').textContent;
  }
  document.querySelectorAll("[data-switch]").forEach(function (b) {
    b.addEventListener("click", function () {
      history.replaceState(null, "", b.dataset.switch === "de" ? "#de" : location.pathname);
      show(b.dataset.switch);
    });
  });
  show(location.hash === "#de" ? "de" : "en");
})();
