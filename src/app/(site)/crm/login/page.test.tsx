// @vitest-environment jsdom
// Testes da TELA de login do dono (RF03): chama o NextAuth com o provider certo,
// mostra erro na senha errada e só redireciona para caminho interno (open redirect).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { botaoPorTexto, desmontarTudo, digitar, montar } from "@/test/render";
import { act } from "react";

const signIn = vi.fn();
let parametros = new URLSearchParams();
vi.mock("next-auth/react", () => ({ signIn: (...a: unknown[]) => signIn(...a) }));
vi.mock("next/navigation", () => ({ useSearchParams: () => parametros }));
const { default: LoginPage } = await import("./page");

const irPara = vi.fn();
beforeEach(() => {
  signIn.mockReset().mockResolvedValue({ ok: true, error: null });
  parametros = new URLSearchParams();
  irPara.mockReset();
  vi.stubGlobal("location", { ...window.location, assign: irPara });
});
afterEach(() => {
  desmontarTudo();
  vi.unstubAllGlobals();
});

async function entrar(email: string, senha: string) {
  const tela = await montar(<LoginPage />);
  await digitar(tela.querySelector('input[type="email"]'), email);
  await digitar(tela.querySelector('input[type="password"]'), senha);
  await act(async () => {
    tela.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
  return tela;
}

describe("Tela de login do painel", () => {
  it("envia e-mail e senha ao NextAuth (provider owner-fallback), sem recarregar a página", async () => {
    await entrar("jaisson@maruim.com.br", "segredo");
    expect(signIn).toHaveBeenCalledWith("owner-fallback", { email: "jaisson@maruim.com.br", password: "segredo", redirect: false });
  });

  it("login certo leva para o painel", async () => {
    await entrar("jaisson@maruim.com.br", "segredo");
    expect(irPara).toHaveBeenCalledWith("/painel");
  });

  it("senha errada mostra o aviso e não sai da tela", async () => {
    signIn.mockResolvedValue({ ok: false, error: "CredentialsSignin" });
    const tela = await entrar("jaisson@maruim.com.br", "errada");
    expect(tela.textContent).toContain("E-mail ou senha inválidos.");
    expect(irPara).not.toHaveBeenCalled();
    expect(botaoPorTexto(tela, "Entrar")!.disabled).toBe(false);
  });

  it("respeita o callbackUrl interno (volta para onde o dono estava)", async () => {
    parametros = new URLSearchParams({ callbackUrl: "/painel?aba=pedidos" });
    await entrar("jaisson@maruim.com.br", "segredo");
    expect(irPara).toHaveBeenCalledWith("/painel?aba=pedidos");
  });

  it.each(["https://site-malicioso.com", "//site-malicioso.com"])(
    "ignora callbackUrl para outro site (%s) e vai para /painel",
    async (externo) => {
      parametros = new URLSearchParams({ callbackUrl: externo });
      await entrar("jaisson@maruim.com.br", "segredo");
      expect(irPara).toHaveBeenCalledWith("/painel");
    },
  );

  it("cada campo tem o seu rótulo ligado (acessibilidade, apontado pelo SonarCloud)", async () => {
    const tela = await montar(<LoginPage />);
    for (const label of tela.querySelectorAll("label")) {
      const campo = tela.querySelector(`#${label.htmlFor}`);
      expect(campo?.tagName).toBe("INPUT");
    }
    expect(tela.querySelectorAll("label")).toHaveLength(2);
  });

  it("sem Cognito configurado, não mostra o botão 'Entrar com Cognito'", async () => {
    const tela = await montar(<LoginPage />);
    expect(botaoPorTexto(tela, "Entrar com Cognito")).toBeNull();
  });
});
