# API de consultas para agentes de IA

**Versão:** `v1`  
**Base URL:** o domínio publicado do W Rescisão seguido de `/api`

## Objetivo

Esta API permite que uma integração autorizada consulte os dados de rescisão salvos pelo titular da chave. Ela foi desenhada para agentes de IA: o agente pode responder perguntas como “qual é minha última estimativa?” sem receber acesso a outros cadastros.

A API é somente de consulta para a integração. Ela não autoriza a IA a alterar salário, CPF, emprego ou resultado.

## Autenticação

Envie a chave criada pelo Master no header HTTP:

```http
Authorization: Bearer wr_live_...
```

A chave é criada no painel Master e exibida uma única vez. O servidor guarda somente um hash. Não coloque a chave em prompts, mensagens do usuário, código frontend ou logs.

## Consultar os dados do titular

```http
GET /api/v1/me/rescisao
Authorization: Bearer wr_live_SUA_CHAVE
```

Opcionalmente, selecione um dos empregos do próprio titular:

```http
GET /api/v1/me/rescisao?employmentId=UUID_DO_EMPrego
```

O `employmentId` só é aceito para filtrar os empregos já pertencentes à chave. Não existe parâmetro para consultar outra pessoa por CPF, e-mail ou ID.

Resposta resumida:

```json
{
  "apiVersion": "v1",
  "generatedAt": "2026-08-23T18:00:00.000Z",
  "usage": {
    "dailyLimit": 30,
    "usedToday": 4,
    "remainingToday": 26,
    "usageDate": "2026-08-23"
  },
  "user": {
    "name": "Nome do titular",
    "email": "titular@example.com",
    "lastUpdatedAt": "2026-08-23T17:40:00.000Z"
  },
  "employment": {
    "id": "uuid",
    "companyName": "Empresa",
    "admission": "2021-02-08",
    "currentFgtsBalance": "8500.00",
    "hasFgtsLoan": false,
    "fgtsBlockedAmount": "0.00"
  },
  "employments": [],
  "latestSimulation": {
    "id": "uuid",
    "createdAt": "2026-08-23T17:40:00.000Z",
    "data": {},
    "result": {}
  },
  "simulations": [],
  "disclaimer": "Estimativa educativa. Não substitui cálculo oficial, orientação jurídica ou conferência de documentos."
}
```

`result` contém os valores persistidos pelo calculador, incluindo `grossTotal`, `deductions`, `netTotal`, `fgtsFine`, `totalWithFgts` e as linhas da memória de cálculo. `data` contém os dados usados para produzir aquele resultado.

## Consultar o consumo

```http
GET /api/v1/me/usage
Authorization: Bearer wr_live_SUA_CHAVE
```

## Limites e erros

O limite é aplicado por chave e por dia no fuso definido pelo Master. Cada chamada bem autenticada consome uma consulta, inclusive `/usage`.

| HTTP | Código | Significado |
|---|---|---|
| 401 | `invalid_api_key` | Chave ausente, inválida, revogada ou usuário sem acesso |
| 429 | `daily_limit_exceeded` | Limite diário atingido; a resposta informa `limit`, `used` e `usageDate` |
| 500 | — | Erro temporário; não repetir em loop agressivo |

Quando receber `429`, o agente deve informar que o limite foi atingido e não tentar contornar o limite com outro identificador. Quando receber `401`, peça ao administrador para revogar e criar uma nova chave.

## Instruções para o agente de IA

1. Use somente os dados retornados pela API e informe sempre a data `generatedAt` ou `lastUpdatedAt`.
2. Nunca solicite CPF, e-mail ou ID de outra pessoa para tentar selecionar um cadastro.
3. Não invente parcelas, regras ou valores que não estejam no retorno.
4. Explique que o resultado é uma estimativa educativa, não aconselhamento jurídico.
5. Se não houver `latestSimulation`, diga que ainda não existe uma simulação salva.
6. Não exponha a chave de API na resposta ao usuário.
7. Não recomende pedido de demissão, acordo ou outra modalidade; apenas descreva os valores disponíveis.

## Exemplo com curl

```bash
curl -sS \
  -H "Authorization: Bearer wr_live_SUA_CHAVE" \
  "https://SEU_DOMINIO/api/v1/me/rescisao"
```

## Administração pelo Master

No painel Master, o administrador pode:

- definir o limite diário padrão;
- informar o fuso usado para a virada do dia;
- criar uma chave para um perfil específico;
- definir um limite individual opcional;
- revogar uma chave;
- consultar prefixo, status, data de criação e último uso.

O segredo completo nunca é retornado depois da criação. A revogação impede imediatamente novas consultas.

## Privacidade

As respostas são escopadas ao perfil associado à chave. A API não retorna CPF nem telefone. O servidor não deve registrar o header `Authorization`, a chave, CPF ou telefone nos logs.