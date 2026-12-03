import { createCvModel, loadCv } from "./cv-model";

const dialog = document.querySelector<HTMLDialogElement>("#cv-dialog")!;
const stage = dialog.querySelector<HTMLElement>(".cv-stage")!;
const sheet = dialog.querySelector<HTMLElement>(".cv-sheet")!;
const status = dialog.querySelector<HTMLElement>(".cv-status")!;
const count = dialog.querySelector<HTMLElement>(".cv-count")!;
const button = (name: string) => dialog.querySelector<HTMLButtonElement>(`[data-cv="${name}"]`)!;
let zoomed = false;
let total = 1;

const model = createCvModel({
  stage,
  sheet,
  locked: () => zoomed,
  onPage(page, pages) {
    total = pages;
    count.textContent = `Página ${page} de ${pages}`;
    button("prev").disabled = page === 1;
    button("next").disabled = page === pages;
  },
});

async function render(page = model.page) {
  if (!dialog.open) return;
  try {
    const pdf = await loadCv();
    const base = (await pdf.getPage(1)).getViewport({ scale: 1 });
    status.hidden = true;
    sheet.hidden = false;
    const fit = Math.min((stage.clientWidth - 32) / base.width, (stage.clientHeight - 32) / base.height);
    // Ampliado: a lo ancho (como mínimo el doble en móvil) y con desplazamiento.
    const scale = zoomed ? Math.max(fit * 2, Math.min((stage.clientWidth - 32) / base.width, 2)) : fit;
    await model.show(pdf, page, base.width * scale * window.devicePixelRatio);
  } catch (error) {
    console.error(error);
    sheet.hidden = true;
    status.hidden = false;
    status.textContent = "No se ha podido mostrar el CV. Puedes descargarlo con el botón de arriba.";
  }
}

document.querySelectorAll("[data-cv-open]").forEach((trigger) =>
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    dialog.showModal();
    render();
  }),
);

function go(step: number) {
  stage.scrollTo(0, 0);
  render(Math.max(1, Math.min(total, model.page + step)));
}

function setZoom(value: boolean) {
  zoomed = value;
  stage.classList.toggle("zoomed", zoomed);
  button("zoom").setAttribute("aria-pressed", String(zoomed));
  button("zoom").textContent = zoomed ? "Reducir" : "Ampliar";
  button("turn").disabled = zoomed;
  render();
}

button("close").addEventListener("click", () => dialog.close());
button("prev").addEventListener("click", () => go(-1));
button("next").addEventListener("click", () => go(1));
button("turn").addEventListener("click", () => model.flip());
button("zoom").addEventListener("click", () => setZoom(!zoomed));
dialog.addEventListener("close", () => setZoom(false));

let resizing = 0;
window.addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = window.setTimeout(() => render(), 200);
});
