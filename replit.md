# W Rescisão

Simulador educativo de rescisão trabalhista no regime CLT brasileiro.

## Executar

- `pnpm --filter @workspace/w-rescisao run dev` — inicia o aplicativo.
- `pnpm --filter @workspace/w-rescisao run typecheck` — verifica os tipos.
- `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/w-rescisao run build` — gera a versão estática.

## Estrutura

- `artifacts/w-rescisao/src/lib/calculation.ts` — regras e cálculos locais.
- `artifacts/w-rescisao/src/pages/home.tsx` — fluxo principal e telas.
- `artifacts/w-rescisao/src/components/` — componentes reutilizáveis.
- `artifacts/w-rescisao/public/` — manifest, favicon e cache offline.

## Decisões do produto

- O cálculo é executado no navegador, sem login, cadastro ou envio de dados.
- O histórico e o rascunho usam apenas o armazenamento local do navegador.
- A multa do FGTS é exibida separadamente do total das verbas.
- O resultado é uma estimativa educativa e não substitui orientação profissional.