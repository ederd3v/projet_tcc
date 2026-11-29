// @vitest-environment jsdom
// Testes da VITRINE (RF01): as páginas de categoria e a home leem o banco e só
// mostram produtos ativos, com preço, selo "★ Mais pedido" e botão de pedido.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { desmontarTudo, montar } from "@/test/render";

const findMany = vi.fn();
const count = vi.fn();
const groupBy = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: {
    produto: { findMany: (...a: unknown[]) => findMany(...a), count: (...a: unknown[]) => count(...a) },
    itemPedido: { groupBy: (...a: unknown[]) => groupBy(...a) },
  },
}));
// next/navigation só existe dentro do Next; o Header usa o caminho atual.
vi.mock("next/navigation", () => ({ usePathname: () => "/licores", useSearchParams: () => new URLSearchParams() }));

const { CategoryPage } = await import("./CategoryPage");
const { default: LicoresPage } = await import("@/app/(site)/licores/page");
const { default: KombuchasPage } = await import("@/app/(site)/kombuchas/page");
const { default: IcePage } = await import("@/app/(site)/ice/page");
const { default: HomePage } = await import("@/app/(site)/page");
const { default: SobrePage } = await import("@/app/(site)/sobre/page");

const produto = (id: string, nome: string, preco: number, categoria = "licor") => ({
  id, nome, preco, categoria, descricao: `Descrição de ${nome}`, fotoUrl: `/products/${id}.png`,
  volumeMl: 500, ativo: true, destaque: false, estoque: 10, selo: null, criadoEm: new Date(),
});

// Componentes do servidor (async) viram elementos comuns antes de montar.
async function renderizarServidor(componente: unknown) {
  return montar((await componente) as React.ReactNode);
}
const texto = (el: Element) => (el.textContent ?? "").replace(/\s/g, " ");

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([produto("figo", "Licor de Figo", 39.9), produto("anis", "Licor de Anis", 29.9)]);
  count.mockReset().mockResolvedValue(2);
  groupBy.mockReset().mockResolvedValue([]);
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  desmontarTudo();
  vi.unstubAllGlobals();
});

describe("Página de categoria (vitrine)", () => {
  it("pede ao banco só os produtos ATIVOS da categoria, do mais barato ao mais caro", async () => {
    await renderizarServidor(CategoryPage({ categoria: "licor", titulo: "Licores", intro: "x" }));
    const consulta = findMany.mock.calls[0][0];
    expect(consulta.where).toEqual({ categoria: "licor", ativo: true });
    expect(consulta.orderBy[0]).toEqual({ preco: "asc" });
  });

  it("mostra cada produto com nome, preço em reais e o botão de pedir", async () => {
    const tela = await renderizarServidor(CategoryPage({ categoria: "licor", titulo: "Licores", intro: "Intro" }));
    expect(tela.querySelector("h1")!.textContent).toBe("Licores");
    expect(tela.querySelectorAll("article")).toHaveLength(2);
    expect(texto(tela)).toContain("Licor de Figo");
    expect(texto(tela)).toContain("R$ 39,90");
    expect([...tela.querySelectorAll("button")].filter((b) => b.textContent === "Pedir no WhatsApp")).toHaveLength(2);
  });

  it("marca '★ Mais pedido' só no produto mais vendido (a partir de 3 unidades)", async () => {
    groupBy.mockResolvedValue([{ produtoId: "figo", _sum: { quantidade: 5 } }]);
    const tela = await renderizarServidor(CategoryPage({ categoria: "licor", titulo: "Licores", intro: "x" }));
    const cards = [...tela.querySelectorAll("article")];
    expect(texto(cards.find((c) => texto(c).includes("Figo"))!)).toContain("Mais pedido");
    expect(texto(cards.find((c) => texto(c).includes("Anis"))!)).not.toContain("Mais pedido");
  });

  it("avisa quando não há produto ativo na categoria", async () => {
    findMany.mockResolvedValue([]);
    const tela = await renderizarServidor(CategoryPage({ categoria: "ice", titulo: "Ice", intro: "x" }));
    expect(texto(tela)).toContain("Nenhum produto ativo nesta categoria.");
  });

  it.each([
    [LicoresPage, "licor", "Licores"],
    [KombuchasPage, "kombucha", "Kombuchas"],
    [IcePage, "ice", "Ice"],
  ])("cada página consulta a sua categoria (%#)", async (Pagina, categoria, titulo) => {
    const tela = await renderizarServidor(CategoryPage((Pagina() as { props: Parameters<typeof CategoryPage>[0] }).props));
    expect(findMany.mock.calls[0][0].where.categoria).toBe(categoria);
    expect(tela.querySelector("h1")!.textContent).toContain(titulo);
  });
});

describe("Home", () => {
  it("busca 4 destaques ativos de cada linha e mostra os cards", async () => {
    const tela = await renderizarServidor(HomePage());
    const consultas = findMany.mock.calls.map((c) => c[0]);
    expect(consultas.map((c) => c.where.categoria).sort()).toEqual(["ice", "kombucha", "licor"]);
    for (const c of consultas) {
      expect(c.where.ativo).toBe(true);
      expect(c.take).toBe(4);
    }
    // a contagem de sabores por linha também só conta os ativos
    expect(count.mock.calls.map((c) => c[0].where)).toEqual([
      { categoria: "licor", ativo: true },
      { categoria: "kombucha", ativo: true },
      { categoria: "ice", ativo: true },
    ]);
    expect(texto(tela)).toContain("Licor de Figo");
  });

  it("tem link para o WhatsApp e para as três linhas de produto", async () => {
    const tela = await renderizarServidor(HomePage());
    const links = [...tela.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
    expect(links.some((h) => h.startsWith("https://wa.me/"))).toBe(true);
    for (const rota of ["/licores", "/kombuchas", "/ice"]) expect(links).toContain(rota);
  });
});

describe("Sobre", () => {
  it("mostra a história e o contato pelo WhatsApp", async () => {
    const tela = await renderizarServidor(SobrePage());
    expect(tela.querySelector("h1")).not.toBeNull();
    expect([...tela.querySelectorAll("a")].some((a) => (a.getAttribute("href") ?? "").startsWith("https://wa.me/"))).toBe(true);
  });
});
