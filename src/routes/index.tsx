import { createFileRoute, Link } from "@tanstack/react-router";
import heroAsset from "@/assets/praia-aerea-apresentacao.png.asset.json";
import logoMark from "@/assets/e-imovel-marca-transparente.png.asset.json";
import logoStacked from "@/assets/e-imovel-logotipo.png.asset.json";
import { LandingBenefits } from "@/components/LandingBenefits";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "e-imóvel — Gestão de imóveis para proprietários e corretores" },
      { name: "description", content: "Proprietários gerenciam imóveis de venda, aluguel anual e temporada e liberam acesso a corretores e imobiliárias autorizados." },
      { property: "og:title", content: "e-imóvel — Gestão de imóveis para proprietários e corretores" },
      { property: "og:description", content: "Carteira de imóveis de venda, aluguel anual e temporada conectando proprietários a corretores e imobiliárias autorizados." },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="min-h-screen">
      <section className="relative min-h-[88vh] overflow-hidden">
        <img src={heroAsset.url} alt="Vista aérea de casa na areia, com mar e ondas ao fundo" width={1121} height={1403} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-veil" />
        <div className="relative mx-auto flex min-h-[88vh] max-w-5xl flex-col justify-between px-5 py-6 text-primary-foreground">
          <div className="flex justify-end">
            <Link to="/auth" className="rounded-full bg-background/95 px-4 py-1.5 text-sm font-semibold text-foreground shadow-soft backdrop-blur hover:bg-background">Entrar</Link>
          </div>
          <div className="mx-auto max-w-2xl pt-6 text-center">
            <h1 className="text-glow text-4xl font-bold leading-tight sm:text-6xl">Imóveis Sempre Atualizados<span className="sr-only"> — gestão de imóveis de venda, aluguel anual e temporada para proprietários e profissionais</span></h1>
            <p className="text-glow mt-3 text-base font-normal opacity-90 sm:text-lg">
              Diretamente pelo proprietário
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg" variant="accent"><Link to="/auth" search={{ cadastro: true }}>Criar conta</Link></Button>
              <Button asChild size="lg" variant="glass"><Link to="/auth">Já tenho conta</Link></Button>
            </div>
          </div>
          <div className="flex justify-center pb-4">
            <Link to="/" className="relative inline-flex">
              <span aria-hidden className="pointer-events-none absolute -inset-x-10 -inset-y-6 bg-smoke blur-2xl" />
              <img src={logoMark.url} alt="e-imóvel" width={790} height={911} className="relative h-20 w-auto sm:h-28" />
            </Link>
          </div>
        </div>
      </section>
      <LandingBenefits />
      <footer className="flex flex-col items-center gap-3 pb-10 text-center text-xs text-muted-foreground">
        <img src={logoStacked.url} alt="e-imóvel" width={767} height={885} className="h-20 w-auto" />
        <p>Mensalidade única de R$ 199,99 por perfil.</p>
      </footer>
    </div>
  );
}
