//  ──────────────────────────────────────────────────────────────────────
//  📘 O QUE É: Ajudantes para testar as TELAS do site (React) sem navegador real.
//  ⚙️  COMO FUNCIONA: `montar()` desenha o componente num DOM simulado (jsdom)
//      e devolve o container; `clicar()`/`digitar()` disparam os eventos dentro
//      de `act()`, que espera o React terminar de atualizar a tela.
//  🎓 NA BANCA: É o mesmo React que roda no navegador; só a "janela" é simulada.
//  ──────────────────────────────────────────────────────────────────────
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Diz ao React que estamos num ambiente de teste (silencia o aviso do act).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// O jsdom não implementa <dialog>.showModal()/close(): versão mínima, igual ao navegador.
if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}

// O jsdom também não tem matchMedia (usado para respeitar "reduzir movimento").
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({ matches: false, media: query, onchange: null, addEventListener() {}, removeEventListener() {},
       addListener() {}, removeListener() {}, dispatchEvent: () => false }) as MediaQueryList;
}

const montados: Root[] = [];

export async function montar(no: ReactNode): Promise<HTMLElement> {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  montados.push(root);
  await act(async () => root.render(no));
  return container;
}

export function desmontarTudo() {
  for (const r of montados.splice(0)) act(() => r.unmount());
  document.body.innerHTML = "";
}

export async function clicar(el: Element | null) {
  if (!el) throw new Error("elemento não encontrado");
  await act(async () => {
    (el as HTMLElement).click();
  });
}

/** Preenche um <input> controlado pelo React (dispara o evento que o onChange escuta). */
export async function digitar(input: HTMLInputElement | null, valor: string) {
  if (!input) throw new Error("campo não encontrado");
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

export function botaoPorTexto(raiz: ParentNode, texto: string | RegExp): HTMLButtonElement | null {
  return (
    [...raiz.querySelectorAll("button")].find((b) =>
      typeof texto === "string" ? b.textContent?.trim() === texto : texto.test(b.textContent ?? ""),
    ) ?? null
  );
}
