// One button per chapter. The interview reader temporarily owns the scroll target.
(function () {
  "use strict";

  const button = document.createElement("button");
  button.id = "pageTopBtn";
  button.type = "button";
  button.title = "返回顶部";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = window.getSymbol("up", 18);
  document.body.appendChild(button);

  let target, beforeReturn, lastY, hideTimer, returnTimer, restoreAnchor;
  let upward = 0;

  function hide() {
    upward = 0;
    if (button.tabIndex === -1) return;
    clearTimeout(hideTimer);
    button.classList.remove("show");
    button.tabIndex = -1;
    button.setAttribute("aria-hidden", "true");
  }

  function show() {
    if (button.tabIndex === -1) {
      button.classList.add("show");
      button.tabIndex = 0;
      button.setAttribute("aria-hidden", "false");
    }
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 4000);
  }

  function scrollY() {
    return target === window ? window.scrollY : target.scrollTop;
  }

  function blocked() {
    if (target !== window) {
      return target.closest("[inert]") || document.querySelector(".shared-interview-lightbox.active");
    }
    return button.inert || window.OverlayManager?.depth() ||
      document.querySelector("#tlModalOverlay.open, #tlLightbox.active, #lightbox.active");
  }

  function onScroll() {
    const y = scrollY();
    const delta = y - lastY;
    lastY = y;
    if (restoreAnchor || y < 240 || delta > 2) return hide();
    if (delta >= -2) return;
    const range = target === window
      ? document.documentElement.scrollHeight - window.innerHeight
      : target.scrollHeight - target.clientHeight;
    const threshold = Math.min(800, Math.max(240, range * 0.25));
    if (y < threshold || blocked()) return hide();
    upward -= delta;
    if (upward >= 160) show();
  }

  function finishReturn() {
    clearTimeout(returnTimer);
    restoreAnchor?.();
    restoreAnchor = null;
    lastY = scrollY();
  }

  function setTarget(element = window, onReturn, layer = "") {
    if (target) {
      finishReturn();
      target.removeEventListener("scroll", onScroll);
    }
    hide();
    target = element;
    beforeReturn = onReturn;
    button.classList.toggle("in-reader", target !== window);
    button.style.zIndex = layer;
    lastY = scrollY();
    target.addEventListener("scroll", onScroll, { passive: true });
  }

  document.addEventListener("pointerdown", event => {
    if (!button.contains(event.target)) hide();
  }, true);

  button.addEventListener("click", () => {
    hide();
    if (blocked() || restoreAnchor) return;
    beforeReturn?.();
    const anchor = target === window ? document.body : target;
    const previous = anchor.style.overflowAnchor;
    anchor.style.overflowAnchor = "none";
    restoreAnchor = () => { anchor.style.overflowAnchor = previous; };
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    target.scrollTo({ top: 0, behavior });
    returnTimer = setTimeout(finishReturn, 1200);
  });

  setTarget();
  window.PageTop = { hide, setTarget };
})();
