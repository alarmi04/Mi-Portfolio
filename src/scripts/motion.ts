import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

// Todo parte del contenido visible: sin JS o con "reducir movimiento" la página se ve entera.
// Se espera a la fuente para que SplitText mida bien las letras.
async function init() {
  await document.fonts.ready;
  const mm = gsap.matchMedia();

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    // Portada: las letras del nombre suben desde una máscara
    const name = SplitText.create(".hero-line", { type: "chars", mask: "chars" });
    gsap
      .timeline({ defaults: { ease: "expo.out" } })
      .from(name.chars, { yPercent: 110, duration: 1, stagger: 0.03 })
      .from(".hero-hello, .hero-foot > *", { autoAlpha: 0, y: 20, duration: 0.7, stagger: 0.08 }, 0.35);

    // Al bajar, las dos líneas del nombre se separan y el fondo se desplaza
    const heroScroll = { trigger: ".hero", start: "top top+=68", end: "bottom top", scrub: true };
    gsap.to(".hero-line:not(.hero-line-2)", { xPercent: -8, ease: "none", scrollTrigger: heroScroll });
    gsap.to(".hero-line-2", { xPercent: 8, ease: "none", scrollTrigger: heroScroll });
    gsap.to(".hero-glow", { yPercent: 35, scale: 1.2, ease: "none", scrollTrigger: heroScroll });

    // Barra de progreso de lectura
    gsap.to(".progress", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });

    // Banda de tecnologías: cada fila avanza en un sentido con el scroll
    gsap.utils.toArray<HTMLElement>(".marquee-row").forEach((row) => {
      const reverse = row.dataset.reverse === "true";
      gsap.fromTo(
        row,
        { xPercent: reverse ? -35 : 0 },
        {
          xPercent: reverse ? 0 : -35,
          ease: "none",
          scrollTrigger: { trigger: ".marquee", start: "top bottom", end: "bottom top", scrub: 0.5 },
        },
      );
    });

    // Títulos de sección: letra a letra
    gsap.utils.toArray<HTMLElement>(".section h2, .footer h2").forEach((title) => {
      const split = SplitText.create(title, { type: "words,chars", mask: "chars" });
      gsap.from(split.chars, {
        yPercent: 110,
        duration: 0.8,
        ease: "expo.out",
        stagger: 0.02,
        scrollTrigger: { trigger: title, start: "top 88%", once: true },
      });
    });

    // Línea de tiempo que se dibuja
    gsap.from(".timeline-line", {
      scaleY: 0,
      ease: "none",
      scrollTrigger: { trigger: ".timeline-wrap", start: "top 80%", end: "bottom 55%", scrub: true },
    });
    gsap.utils.toArray<HTMLElement>(".timeline li").forEach((item) => {
      gsap.from(item, {
        autoAlpha: 0,
        x: 30,
        duration: 0.7,
        ease: "expo.out",
        scrollTrigger: { trigger: item, start: "top 85%", once: true },
      });
    });

    // Habilidades: aparecen en cascada
    gsap.utils.toArray<HTMLElement>(".skills").forEach((list) => gsap.from(list.children, {
      autoAlpha: 0,
      y: 30,
      scale: 0.9,
      duration: 0.6,
      ease: "back.out(1.6)",
      stagger: { each: 0.05, from: "random" },
      scrollTrigger: { trigger: list, start: "top 85%", once: true },
    }));
  });

  // Tarjetas apiladas: la de abajo encoge cuando la siguiente la tapa
  mm.add("(min-width: 769px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)", () => {
    const cards = gsap.utils.toArray<HTMLElement>(".project");
    cards.slice(0, -1).forEach((card, i) => {
      gsap.to(card, {
        scale: 1 - (cards.length - 1 - i) * 0.025,
        ease: "none",
        scrollTrigger: { trigger: cards[i + 1], start: "top bottom", end: "top 30%", scrub: true },
      });
    });
  });
}

init();
