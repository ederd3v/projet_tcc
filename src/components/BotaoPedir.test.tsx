// @vitest-environment jsdom
// Testes da TELA do botão de pedido (RF02 + registro no CRM): quantidade, total,
// link do WhatsApp e chamada à API — sem mandar preço pelo navegador.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BotaoPedir } from "./BotaoPedir";
import { botaoPorTexto, clicar, desmontarTudo, montar } from "@/test/render";

const abrirJanela = vi.fn();
const chamarApi = vi.fn();

beforeEach(() => {
  abrirJanela.mockReset();
  chamarApi.mockReset().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
  vi.stubGlobal("open", abrirJanela);
  vi.stubGlobal("fetch", chamarApi);
});
afterEach(() => {
  desmontarTudo();
  vi.unstubAllGlobals();
});

const produto = { produtoId: "figo", nome: "Licor de Figo", preco: 39.9, fotoUrl: "/products/licor-figo.png", volumeMl: 500 };
const textoDe = (el: Element) => (el.textContent ?? "").replace(/\s/g, " ");

describe("BotaoPedir (tela)", () => {
  it("abre a confirmação com nome, volume, preço e quantidade 1", async () => {
    const tela = await montar(<BotaoPedir {...produto} />);
    const dialogo = tela.querySelector("dialog")!;
    expect(dialogo.open).toBe(false);
    await clicar(botaoPorTexto(tela, "Pedir no WhatsApp"));
    expect(dialogo.open).toBe(true);
    expect(textoDe(dialogo)).toContain("Licor de Figo");
    expect(textoDe(dialogo)).toContain("500ml");
    expect(textoDe(dialogo)).toContain("R$ 39,90 cada");
    expect(tela.querySelector("[aria-live]")!.textContent).toBe("1");
  });

  it("aumenta e diminui a quantidade, recalculando o total", async () => {
    const tela = await montar(<BotaoPedir {...produto} />);
    const mais = tela.querySelector('[aria-label="Aumentar"]');
    const menos = tela.querySelector<HTMLButtonElement>('[aria-label="Diminuir"]')!;
    expect(menos.disabled).toBe(true); // não deixa ir abaixo de 1
    await clicar(mais);
    await clicar(mais);
    expect(tela.querySelector("[aria-live]")!.textContent).toBe("3");
    expect(textoDe(tela)).toContain("R$ 119,70");
    await clicar(menos);
    expect(tela.querySelector("[aria-live]")!.textContent).toBe("2");
  });

  it("não passa de 50 unidades (mesmo limite da API)", async () => {
    const tela = await montar(<BotaoPedir {...produto} />);
    const mais = tela.querySelector('[aria-label="Aumentar"]');
    for (let i = 0; i < 60; i++) await clicar(mais);
    expect(tela.querySelector("[aria-live]")!.textContent).toBe("50");
  });

  it("ao confirmar: abre o WhatsApp com a mensagem e registra só produto e quantidade", async () => {
    const tela = await montar(<BotaoPedir {...produto} />);
    await clicar(botaoPorTexto(tela, "Pedir no WhatsApp"));
    await clicar(tela.querySelector('[aria-label="Aumentar"]'));
    await clicar(botaoPorTexto(tela, "Confirmar no WhatsApp"));

    expect(abrirJanela).toHaveBeenCalledTimes(1);
    const link = decodeURIComponent(abrirJanela.mock.calls[0][0]).replace(/\s/g, " ");
    expect(link).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(link).toContain("2× Licor de Figo");
    expect(link).toContain("R$ 79,80");

    expect(chamarApi).toHaveBeenCalledTimes(1);
    const [url, opcoes] = chamarApi.mock.calls[0];
    expect(url).toBe("/api/pedido-do-site");
    expect(opcoes.method).toBe("POST");
    expect(JSON.parse(opcoes.body)).toEqual({ produtoId: "figo", quantidade: 2 }); // sem preço
    expect(tela.querySelector("dialog")!.open).toBe(false); // fecha ao terminar
  });

  it("se a API falhar, a venda não trava: o WhatsApp já abriu e a janela fecha", async () => {
    chamarApi.mockRejectedValue(new Error("sem internet"));
    const tela = await montar(<BotaoPedir {...produto} />);
    await clicar(botaoPorTexto(tela, "Pedir no WhatsApp"));
    await clicar(botaoPorTexto(tela, "Confirmar no WhatsApp"));
    expect(abrirJanela).toHaveBeenCalledTimes(1);
    expect(tela.querySelector("dialog")!.open).toBe(false);
    expect(botaoPorTexto(tela, "Confirmar no WhatsApp")!.disabled).toBe(false);
  });

  it("cancelar fecha e volta a quantidade para 1", async () => {
    const tela = await montar(<BotaoPedir {...produto} />);
    await clicar(botaoPorTexto(tela, "Pedir no WhatsApp"));
    await clicar(tela.querySelector('[aria-label="Aumentar"]'));
    await clicar(botaoPorTexto(tela, "Cancelar"));
    expect(tela.querySelector("dialog")!.open).toBe(false);
    expect(tela.querySelector("[aria-live]")!.textContent).toBe("1");
    expect(chamarApi).not.toHaveBeenCalled();
  });
});
