(function () {
  var storageKey = "ctu-handbook-theme";
  var root = document.documentElement;
  var toggle = document.querySelector("[data-theme-toggle]");
  var label = document.querySelector("[data-theme-label]");
  var themeIcon = document.querySelector("[data-theme-icon] use");

  if (!toggle || !label || !themeIcon) {
    return;
  }

  function updateToggle() {
    var isDark = root.dataset.theme === "dark";

    toggle.setAttribute("aria-pressed", String(isDark));
    if (isDark) {
      label.textContent = "Light theme";
      toggle.setAttribute("aria-label", "Use light theme");
      themeIcon.setAttribute("href", "assets/icons/lucide.svg#sun");
      return;
    }

    label.textContent = "Dark theme";
    toggle.setAttribute("aria-label", "Use dark theme");
    themeIcon.setAttribute("href", "assets/icons/lucide.svg#moon");
  }

  function saveTheme(theme) {
    try {
      window.localStorage.setItem(storageKey, theme);
    } catch (storageError) {
      return;
    }
  }

  toggle.addEventListener("click", function () {
    var nextTheme = "dark";
    if (root.dataset.theme === "dark") {
      nextTheme = "light";
    }

    root.dataset.theme = nextTheme;
    saveTheme(nextTheme);
    updateToggle();
  });

  updateToggle();
})();

(function () {
  var menuButton = document.querySelector("[data-menu-toggle]");
  var menuLabel = document.querySelector("[data-menu-label]");
  var sidebar = document.querySelector("#site-sidebar");
  var backdrop = document.querySelector("[data-mobile-backdrop]");
  var menuIcon = document.querySelector("[data-menu-icon] use");
  var navigationLinks;
  var previousFocus = null;

  if (!menuButton || !menuLabel || !sidebar || !backdrop || !menuIcon) {
    return;
  }

  navigationLinks = sidebar.querySelectorAll("a");

  function getFocusableElements() {
    return sidebar.querySelectorAll("a[href], button:not([disabled]), [tabindex]:not([tabindex=\"-1\"])");
  }

  function setMenuState(isOpen) {
    menuButton.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      menuButton.setAttribute("aria-label", "Close navigation");
      menuLabel.textContent = "Close navigation";
      menuIcon.setAttribute("href", "assets/icons/lucide.svg#x");
      sidebar.classList.add("is-open");
      backdrop.classList.add("is-visible");
      document.body.classList.add("menu-open");
      if (navigationLinks.length) {
        navigationLinks[0].focus();
      }
      return;
    }

    menuButton.setAttribute("aria-label", "Open navigation");
    menuLabel.textContent = "Open navigation";
    menuIcon.setAttribute("href", "assets/icons/lucide.svg#menu");
    sidebar.classList.remove("is-open");
    backdrop.classList.remove("is-visible");
    document.body.classList.remove("menu-open");
    if (previousFocus && typeof previousFocus.focus === "function") {
      previousFocus.focus();
    }
    previousFocus = null;
  }

  menuButton.addEventListener("click", function () {
    var isOpen = menuButton.getAttribute("aria-expanded") === "true";
    if (!isOpen) {
      previousFocus = document.activeElement;
    }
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
      return;
    }

    if (event.key !== "Tab" || !sidebar.classList.contains("is-open")) {
      return;
    }

    var focusableElements = getFocusableElements();
    var firstElement = focusableElements[0];
    var lastElement = focusableElements[focusableElements.length - 1];

    if (!firstElement || !lastElement) {
      event.preventDefault();
      return;
    }

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
      return;
    }

    if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  });
})();

(function () {
  var blocks = document.querySelectorAll(".command-block, .code-block");
  var status = document.querySelector("[data-copy-status]");

  function createIcon(symbol) {
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");

    icon.setAttribute("class", "icon");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");
    use.setAttribute("href", "assets/icons/lucide.svg#" + symbol);
    icon.appendChild(use);
    return icon;
  }

  function setButtonState(button, isCopied) {
    var icon = button.querySelector("use");
    button.dataset.copied = String(isCopied);
    if (isCopied) {
      button.setAttribute("aria-label", "Copied");
      icon.setAttribute("href", "assets/icons/lucide.svg#check");
      return;
    }

    button.setAttribute("aria-label", "Copy code");
    icon.setAttribute("href", "assets/icons/lucide.svg#copy");
  }

  function copyWithFallback(text) {
    return new Promise(function (resolve, reject) {
      var textarea = document.createElement("textarea");
      var copied;

      try {
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand("copy");
        if (copied) {
          resolve();
          return;
        }

        reject(new Error("Copy command failed."));
      } catch (copyError) {
        reject(copyError);
      } finally {
        if (textarea.parentNode) {
          textarea.parentNode.removeChild(textarea);
        }
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return copyWithFallback(text);
      });
    }

    return copyWithFallback(text);
  }

  blocks.forEach(function (block) {
    var code = block.querySelector("code");
    var button;

    if (!code) {
      return;
    }

    button = document.createElement("button");
    button.type = "button";
    button.className = "code-copy-button";
    button.appendChild(createIcon("copy"));
    block.appendChild(button);
    setButtonState(button, false);

    button.addEventListener("click", function () {
      copyText(code.textContent)
        .then(function () {
          setButtonState(button, true);
          if (status) {
            status.textContent = "Code copied.";
          }
          window.setTimeout(function () {
            setButtonState(button, false);
          }, 1600);
        })
        .catch(function () {
          button.setAttribute("aria-label", "Copy failed");
          if (status) {
            status.textContent = "Copy failed. Select the code manually.";
          }
        });
    });
  });
})();

(function () {
  var links = document.querySelectorAll(".contents-list a");
  var sections = [];

  function setActiveSection(sectionId) {
    links.forEach(function (link) {
      var isActive = link.getAttribute("href") === "#" + sectionId;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "location");
        return;
      }
      link.removeAttribute("aria-current");
    });
  }

  links.forEach(function (link) {
    var sectionId = link.getAttribute("href");
    var section;

    if (!sectionId || sectionId.charAt(0) !== "#") {
      return;
    }

    section = document.querySelector(sectionId);
    if (section) {
      sections.push(section);
    }
  });

  if (!sections.length) {
    return;
  }

  setActiveSection(sections[0].id);

  if (!("IntersectionObserver" in window)) {
    return;
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        setActiveSection(entry.target.id);
      }
    });
  }, {
    rootMargin: "-18% 0px -70% 0px",
    threshold: 0
  });

  sections.forEach(function (section) {
    observer.observe(section);
  });
})();
