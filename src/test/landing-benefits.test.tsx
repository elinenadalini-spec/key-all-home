import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LandingBenefits } from "@/components/LandingBenefits";

function panel(index: number) {
  const node = document.getElementById(`beneficio-${index}`);
  if (!node) throw new Error(`painel beneficio-${index} não encontrado`);
  return node;
}

describe("Benefícios clicáveis da apresentação", () => {
  it("acende o cartão e abre o texto informativo ao clicar, e apaga ao clicar de novo", () => {
    render(<LandingBenefits />);
    const card = screen.getByRole("button", { name: /Calendário vivo/ });

    expect(card).toHaveAttribute("aria-expanded", "false");
    expect(panel(0)).toHaveAttribute("hidden");

    fireEvent.click(card);

    expect(card).toHaveAttribute("aria-expanded", "true");
    expect(panel(0)).not.toHaveAttribute("hidden");
    expect(panel(0)).toHaveTextContent("Bloqueie datas e mude a diária");

    fireEvent.click(card);

    expect(card).toHaveAttribute("aria-expanded", "false");
    expect(panel(0)).toHaveAttribute("hidden");
  });

  it("mantém um único cartão aceso por vez", () => {
    render(<LandingBenefits />);

    fireEvent.click(screen.getByRole("button", { name: /Você decide quem vê/ }));
    expect(panel(1)).not.toHaveAttribute("hidden");

    fireEvent.click(screen.getByRole("button", { name: /Calendário vivo/ }));
    expect(panel(0)).not.toHaveAttribute("hidden");
    expect(panel(1)).toHaveAttribute("hidden");
  });
});
