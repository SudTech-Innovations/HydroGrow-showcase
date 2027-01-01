// Comportement de la barre de navigation (navigation.astro).
// L'état est porté par la page (aria-expanded, data-solid, is-open) : les styles en découlent.

const LG = 1024;
const STICKY_AFTER = 8; // px défilés avant que la barre prenne un fond
const CLOSE_DELAY = 140; // ms pour rejoindre le panneau sans qu'il se ferme

const isExpanded = (button: Element) => button.getAttribute("aria-expanded") === "true";

export function initNavigation(): void {
  const bar = document.getElementById("nav-bar");
  const burger = document.getElementById("nav-burger");
  const mobile = document.getElementById("nav-mobile");
  if (!bar || !burger || !mobile) return;

  const menus = [...bar.querySelectorAll<HTMLElement>("[data-nav-menu]")].flatMap((item) => {
    const button = item.querySelector("button");
    const panel = item.querySelector<HTMLElement>(".nav-panel");
    return button && panel ? [{ item, button, panel }] : [];
  });
  let closeTimer: ReturnType<typeof setTimeout> | undefined;

  const updateBar = () => bar.toggleAttribute("data-solid", window.scrollY > STICKY_AFTER || isExpanded(burger));

  // Un seul sous-menu ouvert à la fois ; null les ferme tous
  const openMenu = (opened: HTMLElement | null) => {
    for (const { button, panel } of menus) {
      button.setAttribute("aria-expanded", String(button === opened));
      panel.classList.toggle("is-open", button === opened);
    }
  };

  const setMobileOpen = (open: boolean) => {
    if (open === isExpanded(burger)) return;
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    mobile.classList.toggle("is-open", open);
    // Le panneau fermé ne doit pas recevoir le focus ; ouvert, c'est la page derrière lui qui ne le doit pas
    mobile.inert = !open;
    for (const id of ["contenu", "footer"]) {
      const behind = document.getElementById(id);
      if (behind) behind.inert = open;
    }
    document.body.style.overflow = open ? "hidden" : "";
    updateBar();
  };

  for (const { item, button, panel } of menus) {
    // Au doigt, pas de survol : il ouvrirait le sous-menu juste avant que le clic ne le referme
    item.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "touch") return;
      clearTimeout(closeTimer);
      openMenu(button);
    });
    item.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "touch") return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => openMenu(null), CLOSE_DELAY);
    });
    button.addEventListener("click", () => openMenu(isExpanded(button) ? null : button));
    button.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown") return;
      e.preventDefault();
      openMenu(button);
      // Le panneau n'accepte le focus qu'une fois visible
      setTimeout(() => panel.querySelector("a")?.focus(), 30);
    });
    panel.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const links = [...panel.querySelectorAll("a")];
      const current = links.findIndex((link) => link === document.activeElement);
      if (current === -1) return;
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      links[(current + step + links.length) % links.length]?.focus();
    });
  }

  burger.addEventListener("click", () => setMobileOpen(!isExpanded(burger)));

  // Sous-menus mobiles : un seul déplié à la fois
  const subButtons = [...mobile.querySelectorAll<HTMLElement>("[data-nav-sub]")];
  const openSub = (opened: HTMLElement | null) => {
    for (const button of subButtons) {
      const panel = document.getElementById(button.getAttribute("aria-controls") ?? "");
      button.setAttribute("aria-expanded", String(button === opened));
      panel?.classList.toggle("is-open", button === opened);
      if (panel) panel.hidden = button !== opened;
    }
  };
  for (const button of subButtons) {
    button.addEventListener("click", () => openSub(isExpanded(button) ? null : button));
  }

  // Un lien suivi referme tout
  for (const zone of [bar, mobile]) {
    zone.addEventListener("click", (e) => {
      if (!(e.target instanceof Element) || !e.target.closest("a")) return;
      openMenu(null);
      setMobileOpen(false);
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const opened = menus.find(({ button }) => isExpanded(button));
    if (opened) {
      openMenu(null);
      opened.button.focus();
    }
    if (isExpanded(burger)) {
      setMobileOpen(false);
      burger.focus();
    }
  });

  // Clic hors de la barre : on referme le sous-menu ordinateur
  document.addEventListener("mousedown", (e) => {
    if (e.target instanceof Node && !bar.contains(e.target)) openMenu(null);
  });

  // Passage en largeur ordinateur : on referme le panneau mobile
  window.addEventListener("resize", () => {
    if (window.innerWidth >= LG) setMobileOpen(false);
  });

  window.addEventListener("scroll", updateBar, { passive: true });
  updateBar();
}
