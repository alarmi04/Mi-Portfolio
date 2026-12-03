// Modelo 3D de una hoja del CV: delante la página actual, detrás la siguiente.
import type { PDFDocumentProxy } from "pdfjs-dist";

export const CV_URL = "/files/CV_Alberto_Aracil_Millan.pdf";

let doc: Promise<PDFDocumentProxy> | undefined;
export function loadCv() {
  doc ??= (async () => {
    const [lib, worker] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]);
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib.getDocument({ url: CV_URL }).promise;
  })().catch((error) => {
    doc = undefined;
    throw error;
  });
  return doc;
}

const pages = new Map<string, Promise<{ canvas: HTMLCanvasElement; text: string }>>();
function pageImage(pdf: PDFDocumentProxy, number: number, width: number) {
  const key = `${number}@${width}`;
  let image = pages.get(key);
  if (!image) {
    image = (async () => {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      const content = await page.getTextContent();
      return { canvas, text: content.items.map((i) => ("str" in i ? i.str : "")).join(" ") };
    })();
    pages.set(key, image);
  }
  return image;
}

interface Options {
  stage: HTMLElement;
  sheet: HTMLElement;
  locked?: () => boolean; // no girar (p. ej. al estar ampliado)
  onPage?: (page: number, total: number) => void;
  onTap?: () => void;
}

export function createCvModel({ stage, sheet, locked, onPage, onTap }: Options) {
  const faces = [...sheet.querySelectorAll("canvas")];
  let pdf: PDFDocumentProxy;
  let page = 1;
  let half = 0; // medias vueltas dadas
  let width = 0; // anchura de la imagen en píxeles reales de pantalla
  let timer = 0;

  const visible = () => Math.abs(half % 2);
  const after = (n: number) => (n % pdf.numPages) + 1;

  async function paint(face: number, number: number) {
    const canvas = faces[face];
    canvas.dataset.page = String(number);
    const image = await pageImage(pdf, number, width);
    if (canvas.dataset.page !== String(number)) return; // ya se ha pedido otra
    canvas.width = image.canvas.width;
    canvas.height = image.canvas.height;
    canvas.getContext("2d")!.drawImage(image.canvas, 0, 0);
    canvas.setAttribute("aria-label", `Página ${number}. ${image.text}`);
  }

  function accessibility() {
    faces.forEach((canvas, i) => canvas.setAttribute("aria-hidden", String(i !== visible())));
    onPage?.(page, pdf.numPages);
  }

  const paintBoth = () => Promise.all([paint(visible(), page), paint(1 - visible(), after(page))]);

  function rotate(x: number, y: number) {
    // Sin giro no se aplica transform: así el texto queda totalmente nítido.
    sheet.style.transform = x || y % 360 ? `rotateX(${x}deg) rotateY(${y}deg)` : "none";
  }
  const settle = () => rotate(0, half * 180);

  // En reposo la hoja queda siempre de frente y sin ningún transform 3D,
  // que es lo que permite que el texto se vea nítido.
  async function flatten() {
    if (half % 2) await paint(0, page);
    if (drag) return;
    sheet.style.transition = "none";
    half = 0;
    settle();
    void sheet.offsetWidth; // aplica el cambio antes de recuperar la transición
    sheet.style.transition = "";
    accessibility();
    await paint(1, after(page));
  }

  // Gira hasta una cara. La que queda oculta recibe la página siguiente.
  function turnTo(next: number) {
    const changed = Math.abs(next - half) % 2 === 1;
    half = next;
    settle();
    if (!pdf || !changed) return;
    page = after(page);
    accessibility();
    clearTimeout(timer);
    timer = window.setTimeout(flatten, 480);
  }

  let drag: { x: number; y: number; dx: number; dy: number } | undefined;
  stage.addEventListener("pointerdown", (e) => {
    if (locked?.() || drag || !e.isPrimary || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    stage.setPointerCapture(e.pointerId);
    stage.classList.add("dragging");
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    const x = Math.max(-35, Math.min(35, -drag.dy * 0.25));
    rotate(x, half * 180 + drag.dx * 0.5);
  });
  function release(e: PointerEvent) {
    if (!drag) return;
    const { dx, dy } = drag;
    drag = undefined;
    stage.classList.remove("dragging");
    if (e.type === "pointerup" && Math.hypot(dx, dy) < 6) {
      settle();
      onTap?.();
    } else turnTo(half + Math.round((dx * 0.5) / 180));
  }
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  stage.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && onTap) onTap();
    else if (!locked?.() && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      turnTo(half + (e.key === "ArrowRight" ? 1 : -1));
    }
  });

  settle();
  return {
    flip: () => turnTo(half + 1),
    settle,
    get page() {
      return page;
    },
    async show(document_: PDFDocumentProxy, number: number, pixels: number) {
      pdf = document_;
      page = Math.max(1, Math.min(pdf.numPages, number));
      width = Math.round(pixels);
      clearTimeout(timer);
      half = 0;
      settle();
      accessibility();
      await paintBoth();
      // Un píxel de la imagen = un píxel de pantalla: sin reescalados.
      sheet.style.width = `${faces[0].width / window.devicePixelRatio}px`;
      sheet.style.height = `${faces[0].height / window.devicePixelRatio}px`;
    },
  };
}
