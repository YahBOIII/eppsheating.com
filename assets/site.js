(function () {
  function setFormStatus(statusElement, message, type) {
    if (!statusElement) return;
    statusElement.textContent = message;
    statusElement.className = "form-status" + (type ? " is-" + type : "");
  }

  const header = document.querySelector("header");
  const btn = document.querySelector("[data-menu-btn]");
  if (btn && header) {
    btn.addEventListener("click", () => {
      const open = header.getAttribute("data-open") === "true";
      header.setAttribute("data-open", String(!open));
      btn.setAttribute("aria-expanded", String(!open));
    });
  }

  // active nav
  const page = document.body.getAttribute("data-page");
  document.querySelectorAll("nav a[data-page]").forEach(a => {
    if (a.getAttribute("data-page") === page) a.classList.add("active");
  });

  const moreMenu = document.querySelector(".nav-more");
  const moreMenuBtn = moreMenu?.querySelector(".nav-more-btn") ?? null;
  if (moreMenu && moreMenuBtn) {
    if (moreMenu.querySelector(".nav-more-menu a.active")) {
      moreMenuBtn.classList.add("active");
    }

    const closeMoreMenu = (focusButton) => {
      moreMenu.classList.remove("is-open");
      moreMenuBtn.setAttribute("aria-expanded", "false");
      if (focusButton) {
        moreMenuBtn.focus();
      }
    };

    moreMenuBtn.addEventListener("click", () => {
      const isOpen = moreMenu.classList.toggle("is-open");
      moreMenuBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    moreMenu.querySelectorAll(".nav-more-menu a").forEach((link) => {
      link.addEventListener("click", () => {
        closeMoreMenu(false);
      });
    });

    document.addEventListener("click", (event) => {
      if (!moreMenu.classList.contains("is-open")) return;
      if (!moreMenu.contains(event.target)) {
        closeMoreMenu(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && moreMenu.classList.contains("is-open")) {
        closeMoreMenu(true);
      }
    });
  }

  const stickyActions = document.querySelector(".sticky-actions");
  if (stickyActions) {
    function updateStickyVisibility() {
      if (window.innerWidth > 720) {
        stickyActions.classList.remove("sticky-actions--hidden");
        return;
      }
      const distanceFromBottom = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
      if (distanceFromBottom < 80) {
        stickyActions.classList.add("sticky-actions--hidden");
      } else {
        stickyActions.classList.remove("sticky-actions--hidden");
      }
    }
    window.addEventListener("scroll", updateStickyVisibility, { passive: true });
    window.addEventListener("resize", updateStickyVisibility, { passive: true });
    updateStickyVisibility();
  }

  // Footer year
  var yearEl = document.getElementById("footerYear");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Back to top button
  var backToTop = document.getElementById("backToTop");
  if (backToTop) {
    function updateBackToTopVisibility() {
      backToTop.classList.toggle("visible", window.scrollY > 400);
    }
    window.addEventListener("scroll", updateBackToTopVisibility, { passive: true });
    updateBackToTopVisibility();
    backToTop.addEventListener("click", function () {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    });
  }

  const serviceForm = document.querySelector("#serviceForm");
  if (serviceForm) {
    const serviceField = serviceForm.querySelector("#service");
    const submitButton = serviceForm.querySelector('button[type="submit"]');
    const statusElement = document.querySelector("#formStatus");
    const params = new URLSearchParams(window.location.search);
    const requestedService = params.get("service");

    if (requestedService && serviceField) {
      serviceField.value = requestedService;
    }

    let submitting = false;
    serviceForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (submitting) return;

      if (!serviceForm.reportValidity()) {
        setFormStatus(statusElement, "Please complete the required fields.", "error");
        return;
      }

      submitting = true;
      const formData = new FormData(serviceForm);
      const payload = Object.fromEntries(formData.entries());

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
      }
      setFormStatus(statusElement, "Sending your request...", "");

      try {
        const response = await fetch(serviceForm.action, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload)
        });

        const result = await response.json().catch(function () {
          return {};
        });

        if (!response.ok) {
          throw new Error(result.error || "Unable to submit your request right now.");
        }

        serviceForm.reset();
        if (requestedService && serviceField) {
          serviceField.value = requestedService;
        }
        setFormStatus(statusElement, result.message || "Your request has been submitted. We’ll contact you soon.", "success");
        if (typeof result.message === "string" && result.message.length > 0) {
          window.eppsAnalytics?.track("generate_lead");
        }
      } catch (error) {
        setFormStatus(statusElement, error.message || "Unable to submit your request right now.", "error");
      } finally {
        submitting = false;
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = "Submit Request";
        }
      }
    });
  }
})();
