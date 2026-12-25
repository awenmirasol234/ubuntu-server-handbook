(function () {
  var storageKey = "ctu-handbook-theme";
  var root = document.documentElement;
  var toggle = document.querySelector("[data-theme-toggle]");
  var label = document.querySelector("[data-theme-label]");

  if (!toggle || !label) {
    return;
  }

  function updateToggle() {
    var isDark = root.dataset.theme === "dark";

    toggle.setAttribute("aria-pressed", String(isDark));
    if (isDark) {
      label.textContent = "Light theme";
      toggle.setAttribute("aria-label", "Use light theme");
      return;
    }

    label.textContent = "Dark theme";
    toggle.setAttribute("aria-label", "Use dark theme");
  }

  toggle.addEventListener("click", function () {
    var nextTheme = "dark";
    if (root.dataset.theme === "dark") {
      nextTheme = "light";
    }

    root.dataset.theme = nextTheme;
    window.localStorage.setItem(storageKey, nextTheme);
    updateToggle();
  });

  updateToggle();
})();

(function () {
  var menuButton = document.querySelector("[data-menu-toggle]");
  var menuLabel = document.querySelector("[data-menu-label]");
  var sidebar = document.querySelector("#site-sidebar");
  var backdrop = document.querySelector("[data-mobile-backdrop]");
  var navigationLinks;

  if (!menuButton || !menuLabel || !sidebar || !backdrop) {
    return;
  }

  navigationLinks = sidebar.querySelectorAll("a");

  function setMenuState(isOpen) {
    menuButton.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      menuButton.setAttribute("aria-label", "Close navigation");
      menuLabel.textContent = "Close navigation";
      sidebar.classList.add("is-open");
      backdrop.classList.add("is-visible");
      document.body.classList.add("menu-open");
      return;
    }

    menuButton.setAttribute("aria-label", "Open navigation");
    menuLabel.textContent = "Open navigation";
    sidebar.classList.remove("is-open");
    backdrop.classList.remove("is-visible");
    document.body.classList.remove("menu-open");
  }

  menuButton.addEventListener("click", function () {
    var isOpen = menuButton.getAttribute("aria-expanded") === "true";
    setMenuState(!isOpen);
  });

  backdrop.addEventListener("click", function () {
    setMenuState(false);
  });

  navigationLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      setMenuState(false);
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      setMenuState(false);
    }
  });
})();
