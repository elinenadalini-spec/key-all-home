import { useState } from "react";
import { CalendarCheck, ChevronDown, KeyRound, ShieldCheck, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const features = [
  {
    icon: CalendarCheck,
    t: "Calendário vivo",
    d: "Bloqueie datas e ajuste diárias em segundos. Atualiza na hora para quem você autorizou.",
    more: "Bloqueie datas e mude a diária de cada dia direto no calendário. Quem recebeu a autorização vê a nova disponibilidade e o valor atual na mesma hora, sem ligação nem mensagem.",
  },
  {
    icon: KeyRound,
    t: "Você decide quem vê",
    d: "Escolha quais corretores e imobiliárias trabalham cada imóvel.",
    more: "A autorização é dada imóvel por imóvel: um corretor, uma imobiliária ou vários profissionais. Quem não tem autorização não vê o imóvel, as fotos nem os contatos.",
  },
  {
    icon: ShieldCheck,
    t: "Só CRECI ativo",
    d: "Todo corretor e imobiliária passa por conferência do CRECI antes de entrar.",
    more: "Corretores e imobiliárias informam o CRECI-SC e só entram depois que o administrador confere o registro. Assim você trabalha apenas com quem tem vínculo profissional válido.",
  },
  {
    icon: Wallet,
    t: "Mensalidade simples",
    d: "Um valor fixo por mês para cada perfil, sem surpresas.",
    more: "Mensalidade única de R$ 199,99 por perfil, com vencimento, forma de pagamento e situação na tela Meu Plano. Sem cobrança por imóvel e sem comissão embutida.",
  },
];

export function LandingBenefits() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="mx-auto grid max-w-5xl gap-4 px-5 py-14 sm:grid-cols-2">
      {features.map((f, i) => {
        const isOpen = open === i;
        const panelId = `beneficio-${i}`;
        return (
          <div key={f.t} className="relative">
            {isOpen && (
              <span aria-hidden className="pointer-events-none absolute -inset-2 rounded-[1.75rem] bg-led blur-2xl" />
            )}
            <div
              className={cn(
                "relative h-full rounded-2xl border bg-card p-6 transition-all duration-300",
                isOpen ? "border-accent/70 shadow-led" : "shadow-soft hover:border-accent/40",
              )}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="w-full text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <f.icon className="h-6 w-6 text-accent" />
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300",
                      isOpen && "rotate-180",
                    )}
                  />
                </div>
                <h2 className="mt-3 text-xl font-semibold">{f.t}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
              </button>
              <div
                id={panelId}
                role="region"
                aria-label={f.t}
                hidden={!isOpen}
                className="animate-in fade-in-0 slide-in-from-top-1 duration-200"
              >
                <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">{f.more}</p>
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
