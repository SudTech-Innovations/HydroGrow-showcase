import navigation from "@data/navigation.json";
import tagGroups from "@data/blog-tag-groups.json";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useKeyPress } from "../../hooks/useKeyPress";
import { useSticky } from "../../hooks/useSticky";
import { tagUrl } from "../../shared/tags";

// Barre de navigation.
// Ordinateur (lg et plus) : liens en ligne, sous-menus en panneaux (Solution : pages illustrées,
// Blog : mots-clés en pastilles), point vert sous la page active.
// Mobile : panneau plein écran, entrées qui arrivent l'une après l'autre, sous-menus dépliables.
// Styles d'animation dans styles/global.css (section « Navigation »).

const LG = 1024;

const normalizePath = (path) => {
  if (!path) return "";
  return path.endsWith("/") ? path : `${path}/`;
};

// Classes sans espaces superflus : le rendu serveur les retire, l'hydratation doit retrouver la même chaîne
const cx = (s) => s.replace(/\s+/g, " ").trim();

const formatTag = (tag) => tag.charAt(0).toLocaleUpperCase("fr-FR") + tag.slice(1);

/**
 * @param {{ pageUrl?: any; blogTags?: string[] }} props
 */
export default function Navigation({ pageUrl, blogTags = [] }) {
  const isSticky = useSticky(8);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null); // index du sous-menu ouvert (ordinateur)
  const [mobileSub, setMobileSub] = useState(null); // index du sous-menu déplié (mobile)
  const closeTimer = useRef(null);
  const panelRef = useRef(null);
  const navRef = useRef(null);
  const burgerRef = useRef(null);

  useBodyScrollLock(mobileOpen);

  const closeAll = useCallback(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, []);

  useKeyPress("Escape", () => {
    if (openMenu !== null) {
      const btn = document.getElementById(`nav-btn-${openMenu}`);
      setOpenMenu(null);
      btn?.focus();
    }
    if (mobileOpen) {
      setMobileOpen(false);
      burgerRef.current?.focus();
    }
  });

  // Le panneau mobile fermé ne doit pas recevoir le focus ; ouvert, c'est la page derrière lui qui ne le doit pas
  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !mobileOpen;
    const behind = [document.getElementById("contenu"), document.getElementById("footer")].filter(Boolean);
    behind.forEach((el) => (el.inert = mobileOpen));
    return () => behind.forEach((el) => (el.inert = false));
  }, [mobileOpen]);

  // Passage en largeur ordinateur : on referme le panneau mobile
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= LG) setMobileOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Clic hors de la barre : on referme le sous-menu ordinateur
  useEffect(() => {
    if (openMenu === null) return;
    const onDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setOpenMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [openMenu]);

  const isPageActive = (link) => {
    if (!pageUrl?.pathname || !link) return false;
    return normalizePath(pageUrl.pathname) === normalizePath(link);
  };

  const configuredTags = new Set(tagGroups.flatMap((group) => group.tags));
  const visibleTags = new Set(blogTags);
  const blogGroups = [
    ...tagGroups
      .map((group) => ({ label: group.label, tags: group.tags.filter((tag) => visibleTags.has(tag)) }))
      .filter((group) => group.tags.length > 0),
    { label: "Autres sujets", tags: blogTags.filter((tag) => !configuredTags.has(tag)) },
  ].filter((group) => group.tags.length > 0);

  const isItemActive = (item) => {
    if (isPageActive(item.link)) return true;
    if (item.tags_menu) {
      return (pageUrl?.pathname ?? "").startsWith("/blog/") || blogTags.some((tag) => isPageActive(tagUrl(tag)));
    }
    return (item.dropdown ?? []).some((d) => isPageActive(d.dropdown_link));
  };

  const hasMenu = (item) => item.tags_menu || item.dropdown?.length > 0;

  // Survol avec un court délai de fermeture, pour pouvoir rejoindre le panneau
  const enter = (i) => {
    clearTimeout(closeTimer.current);
    setOpenMenu(i);
  };
  const leave = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpenMenu(null), 140);
  };

  const onMenuButtonKey = (e, i) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpenMenu(i);
      setTimeout(() => document.querySelector(`#nav-panel-${i} a`)?.focus(), 30);
    }
  };

  const onPanelKey = (e, i) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const links = Array.from(document.querySelectorAll(`#nav-panel-${i} a`));
    const k = links.indexOf(document.activeElement);
    if (k === -1) return;
    e.preventDefault();
    const next = e.key === "ArrowDown" ? (k + 1) % links.length : (k - 1 + links.length) % links.length;
    links[next]?.focus();
  };

  const linkBase =
    "nav-link relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-[14px] px-3 py-2.5 text-base xl:px-4 transition-colors duration-200 hover:text-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  const solutionPanel = (item) => (
    <div className="grid grid-cols-2 gap-1 p-2">
      {item.dropdown.map((d) => {
        const active = isPageActive(d.dropdown_link);
        return (
          <a
            key={d.dropdown_link}
            data-astro-prefetch
            href={d.dropdown_link}
            onClick={closeAll}
            aria-current={active ? "page" : undefined}
            className={cx(
              `nav-card group/card flex items-start gap-3 rounded-[14px] p-3 transition-colors duration-200 hover:bg-night/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? "bg-night/50" : ""}`,
            )}
          >
            <span
              className={cx(
                `nav-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border text-xl transition-colors duration-200 ${active ? "border-primary/60 text-primary" : "border-pixel/50 text-mist group-hover/card:border-primary/60 group-hover/card:text-primary"}`,
              )}
            >
              <i className={cx(`ph ${d.dropdown_icon ?? "ph-arrow-right"}`)} aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className={cx(`block text-[15px] font-medium leading-5 ${active ? "text-primary" : "text-mist"}`)}>
                {d.dropdown_text}
              </span>
              {d.dropdown_description && (
                <span className="mt-1 block text-[13px] leading-[18px] text-gray-500">{d.dropdown_description}</span>
              )}
            </span>
          </a>
        );
      })}
    </div>
  );

  const blogPanel = (item, { mobile = false } = {}) => (
    <div className={mobile ? "pt-2" : "p-5"}>
      <a
        data-astro-prefetch
        href={item.link}
        onClick={closeAll}
        aria-current={isPageActive(item.link) ? "page" : undefined}
        className={cx(
          `group/all flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isPageActive(item.link) ? "border-primary/60 text-primary" : "border-pixel/50 text-mist hover:border-primary/60"}`,
        )}
      >
        <span className="flex items-center gap-3 font-medium">
          <i className="ph ph-article text-xl text-primary" aria-hidden="true" />
          Tous les articles
        </span>
        <i
          className="ph ph-arrow-right transition-transform duration-300 group-hover/all:translate-x-0.5"
          aria-hidden="true"
        />
      </a>
      <div className={mobile ? "mt-5 space-y-5" : "mt-5 grid grid-cols-2 gap-x-6 gap-y-5"}>
        {blogGroups.map((group) => (
          <div key={group.label}>
            <p className="text-[13px] font-semibold leading-[18px] text-gray-500">{group.label}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={group.label}>
              {group.tags.map((tag) => {
                const active = isPageActive(tagUrl(tag));
                return (
                  <li key={tag}>
                    <a
                      data-astro-prefetch
                      href={tagUrl(tag)}
                      onClick={closeAll}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        `nav-chip inline-flex min-h-8 items-center rounded-full border px-3 text-[13px] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${mobile ? "min-h-10 px-3.5 text-sm" : ""} ${active ? "border-primary text-primary" : "border-pixel/50 text-gray-700 hover:border-primary/70 hover:text-mist"}`,
                      )}
                    >
                      {formatTag(tag)}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );

  const solid = isSticky || mobileOpen;

  return (
    <>
      {/* Lien d'évitement : cible posée par layouts/Layout.astro sur toutes les pages */}
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[14px] focus:bg-primary focus:px-4 focus:py-3 focus:text-sm focus:font-medium focus:text-night"
      >
        Aller au contenu principal
      </a>

      <header
        className={cx(
          `nav-bar fixed inset-x-0 top-0 z-40 border-b transition-colors duration-300 ${solid ? "border-deep bg-night/90 backdrop-blur" : "border-transparent"}`,
        )}
      >
        <nav
          ref={navRef}
          className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-6 py-4 lg:px-14 lg:py-5"
          aria-label="Navigation principale"
        >
          <a
            data-astro-prefetch
            className="flex shrink-0 items-center rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            href="/"
            aria-label="Retour à l'accueil"
            onClick={() => setMobileOpen(false)}
          >
            <img src={navigation.logo} alt="HydroGrow" className="h-10 w-auto max-w-[140px] lg:h-12 lg:max-w-[155px]" />
          </a>

          {/* Ordinateur */}
          <ul className="hidden items-center gap-0.5 lg:flex xl:gap-1">
            {navigation.nav_items.map((item, i) => {
              const active = isItemActive(item);
              const color = active ? "text-primary" : "text-gray-700";
              if (!hasMenu(item)) {
                return (
                  <li key={item.link}>
                    <a
                      data-astro-prefetch
                      href={item.link}
                      aria-current={isPageActive(item.link) ? "page" : undefined}
                      className={cx(`${linkBase} ${color} ${active ? "is-active" : ""}`)}
                    >
                      {item.text}
                    </a>
                  </li>
                );
              }
              const open = openMenu === i;
              return (
                <li key={item.link} className="relative" onMouseEnter={() => enter(i)} onMouseLeave={leave}>
                  <button
                    type="button"
                    id={`nav-btn-${i}`}
                    className={cx(`${linkBase} ${color} ${active ? "is-active" : ""}`)}
                    aria-expanded={open}
                    aria-controls={`nav-panel-${i}`}
                    onClick={() => setOpenMenu(open ? null : i)}
                    onKeyDown={(e) => onMenuButtonKey(e, i)}
                  >
                    {item.text}
                    <i
                      className={cx(
                        `ph ph-caret-down text-sm transition-transform duration-300 ${open ? "rotate-180" : ""}`,
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {/* pt-3 : pont invisible entre le lien et le panneau, pour le survol */}
                  {/* oxlint-disable-next-line hydrogrow/acces-clavier -- écoute Échap et les flèches de ses liens */}
                  <div
                    id={`nav-panel-${i}`}
                    className={cx(`nav-panel absolute left-1/2 top-full pt-3 ${open ? "is-open" : ""}`)}
                    onKeyDown={(e) => onPanelKey(e, i)}
                  >
                    <div
                      className={cx(
                        `overflow-hidden rounded-[20px] border border-pixel/40 bg-deep shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)] ${item.tags_menu ? "w-[38rem]" : "w-[36rem]"}`,
                      )}
                    >
                      {item.tags_menu ? blogPanel(item) : solutionPanel(item)}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            {navigation.enable_nav_btn && (
              <a
                data-astro-prefetch
                href={navigation.nav_btn?.link}
                className="hidden min-h-12 items-center rounded-[14px] border border-primary bg-primary px-5 text-base font-medium text-night transition-colors duration-300 hover:bg-transparent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-night lg:inline-flex xl:px-6"
              >
                {navigation.nav_btn?.text}
              </a>
            )}

            <button
              ref={burgerRef}
              type="button"
              className={cx(
                `nav-burger relative flex h-11 w-11 items-center justify-center rounded-[14px] border text-mist transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden ${mobileOpen ? "is-open border-pixel/60 bg-deep" : "border-pixel/40"}`,
              )}
              aria-controls="nav-mobile"
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
              onClick={() => setMobileOpen((v) => !v)}
            >
              <span className="nav-burger-line" aria-hidden="true" />
              <span className="nav-burger-line" aria-hidden="true" />
              <span className="nav-burger-line" aria-hidden="true" />
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile : panneau plein écran, hors de l'en-tête (son flou casserait le positionnement fixe) */}
      <div
        ref={panelRef}
        id="nav-mobile"
        className={cx(`nav-mobile fixed inset-0 z-30 flex flex-col bg-night lg:hidden ${mobileOpen ? "is-open" : ""}`)}
      >
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-[5.5rem]">
          <ul className="border-t border-pixel/30">
            {navigation.nav_items.map((item, i) => {
              const active = isItemActive(item);
              const color = active ? "text-primary" : "text-mist";
              const rowBase =
                "flex w-full items-center justify-between gap-4 py-4 font-display text-[26px] leading-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-[14px]";
              return (
                <li key={item.link} className="nav-m-item border-b border-pixel/30" style={{ "--i": i }}>
                  {!hasMenu(item) ? (
                    <a
                      data-astro-prefetch
                      href={item.link}
                      onClick={closeAll}
                      aria-current={isPageActive(item.link) ? "page" : undefined}
                      className={cx(`${rowBase} ${color}`)}
                    >
                      {item.text}
                      {active && <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />}
                    </a>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={cx(`${rowBase} ${color}`)}
                        aria-expanded={mobileSub === i}
                        aria-controls={`nav-m-sub-${i}`}
                        onClick={() => setMobileSub(mobileSub === i ? null : i)}
                      >
                        {item.text}
                        <span
                          className={cx(
                            `flex h-9 w-9 items-center justify-center rounded-full border border-pixel/50 text-base text-mist transition-transform duration-300 ${mobileSub === i ? "rotate-180" : ""}`,
                          )}
                          aria-hidden="true"
                        >
                          <i className="ph ph-caret-down" />
                        </span>
                      </button>
                      <div
                        id={`nav-m-sub-${i}`}
                        className={cx(`nav-m-sub pb-5 ${mobileSub === i ? "is-open" : ""}`)}
                        hidden={mobileSub !== i}
                      >
                        {item.tags_menu ? (
                          blogPanel(item, { mobile: true })
                        ) : (
                          <ul className="grid gap-1">
                            {item.dropdown.map((d) => {
                              const on = isPageActive(d.dropdown_link);
                              return (
                                <li key={d.dropdown_link}>
                                  <a
                                    data-astro-prefetch
                                    href={d.dropdown_link}
                                    onClick={closeAll}
                                    aria-current={on ? "page" : undefined}
                                    className={cx(
                                      `flex items-center gap-3 rounded-[14px] p-2.5 transition-colors duration-200 hover:bg-deep/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? "bg-deep/60" : ""}`,
                                    )}
                                  >
                                    <span
                                      className={cx(
                                        `flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border text-xl ${on ? "border-primary/60 text-primary" : "border-pixel/50 text-mist"}`,
                                      )}
                                    >
                                      <i
                                        className={cx(`ph ${d.dropdown_icon ?? "ph-arrow-right"}`)}
                                        aria-hidden="true"
                                      />
                                    </span>
                                    <span className="min-w-0">
                                      <span
                                        className={cx(
                                          `block text-base font-medium ${on ? "text-primary" : "text-mist"}`,
                                        )}
                                      >
                                        {d.dropdown_text}
                                      </span>
                                      {d.dropdown_description && (
                                        <span className="block text-[13px] leading-[18px] text-gray-500">
                                          {d.dropdown_description}
                                        </span>
                                      )}
                                    </span>
                                  </a>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {navigation.enable_nav_btn && (
          <div
            className="nav-m-item border-t border-pixel/30 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4"
            style={{ "--i": navigation.nav_items.length }}
          >
            <a
              data-astro-prefetch
              href={navigation.nav_btn?.link}
              onClick={closeAll}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-primary px-6 text-base font-medium text-night focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-night"
            >
              {navigation.nav_btn?.text}
              <i className="ph ph-arrow-right" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </>
  );
}
