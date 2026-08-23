# W Rescisão

Calculadora client-side de rescisão trabalhista no regime CLT brasileiro.

## O que já funciona

- Fluxo em etapas para contrato, remuneração, detalhes e resultado.
- Motivos de desligamento e aviso prévio adaptável.
- Estimativa de saldo de salário, férias, 13º, aviso e rescisão antecipada de experiência.
- Multa de FGTS exibida separadamente, sem somar silenciosamente ao valor da rescisão.
- Memória de cálculo, nível de confiança, impressão e compartilhamento.
- Histórico opcional salvo apenas no `localStorage`.
- PWA com manifest e cache offline após o primeiro acesso.
- Nenhum login, backend, banco de dados ou dado pessoal solicitado.
- API autenticada para integrações de IA, com chaves revogáveis e limite diário configurável pelo Master.

## API para integração com IA

A referência completa está em [`docs/ai-api.md`](docs/ai-api.md), com exemplos, regras de privacidade e instruções para agentes. O contrato OpenAPI está em [`docs/openapi.yaml`](docs/openapi.yaml). A API usa `Authorization: Bearer wr_live_...` e cada chave só pode consultar o perfil ao qual foi vinculada.

## Desenvolvimento

```bash
pnpm install
pnpm --filter @workspace/w-rescisao run dev
pnpm --filter @workspace/w-rescisao run typecheck
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/w-rescisao run build
```

## Aviso importante

O resultado é uma simulação educativa e não substitui o cálculo oficial do empregador, contador, profissional de Departamento Pessoal, advogado ou órgãos competentes. Convenções coletivas, remuneração variável, decisões judiciais e particularidades contratuais podem alterar os valores.