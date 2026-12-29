const toggle = document.querySelector(".menu-toggle");
const links = document.querySelector(".nav-links");
toggle.addEventListener("click", () => {
  const open = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", String(!open));
  toggle.setAttribute("aria-label", open ? "Otevřít navigaci" : "Zavřít navigaci");
  links.classList.toggle("open", !open);
});
links.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    links.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Otevřít navigaci");
  }),
);
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();
const revealItems = document.querySelectorAll(
  ".section-head,.intro-visual,.intro-copy>*,.service,.approach-copy>*,.approach-art,.workshop,.workshop-note,.contact-inner>*",
);
revealItems.forEach((item, index) => {
  item.classList.add("reveal");
  item.style.setProperty("--reveal-delay", `${(index % 3) * 90}ms`);
});
document.body.classList.add("motion-ready");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }),
    { threshold: 0.13, rootMargin: "0px 0px -35px 0px" },
  );
  revealItems.forEach((item) => observer.observe(item));
} else revealItems.forEach((item) => item.classList.add("is-visible"));
const progress = document.querySelector(".scroll-progress span");
let ticking = false;
const updateScroll = () => {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.setProperty("--progress", max > 0 ? window.scrollY / max : 0);
  document.body.classList.toggle("is-scrolled", window.scrollY > 24);
  ticking = false;
};
window.addEventListener(
  "scroll",
  () => {
    if (!ticking) {
      requestAnimationFrame(updateScroll);
      ticking = true;
    }
  },
  { passive: true },
);
updateScroll();
const hero = document.querySelector(".hero");
if (hero) {
  hero.addEventListener("pointermove", (event) => {
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    hero.style.setProperty("--pointer-x", x * 16 + "px");
    hero.style.setProperty("--pointer-y", y * 12 + "px");
  });
  hero.addEventListener("pointerleave", () => {
    hero.style.setProperty("--pointer-x", "0px");
    hero.style.setProperty("--pointer-y", "0px");
  });
}
document.querySelectorAll(".pathways .service").forEach((card) =>
  card.addEventListener("pointermove", (event) => {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--spot-x", event.clientX - rect.left + "px");
    card.style.setProperty("--spot-y", event.clientY - rect.top + "px");
  }),
);
document.querySelectorAll("[data-parallax]").forEach((item) => {
  const speed = Number(item.dataset.parallax);
  window.addEventListener(
    "scroll",
    () => {
      item.style.setProperty(
        "--scroll-shift",
        Math.round(window.scrollY * speed * 0.025) + "px",
      );
    },
    { passive: true },
  );
});
document.querySelectorAll(".workshop-inline > details").forEach((details) => {
  const card = details.closest(".workshop-inline");
  details.addEventListener("toggle", () => card.classList.toggle("is-open", details.open));
});
