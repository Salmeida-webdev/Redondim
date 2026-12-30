# Redondim

Plataforma de gestão de oficinas mecânicas, com frontend React/Vite na Netlify e API Cloudflare Workers, banco D1 e arquivos privados em R2.

## Desenvolvimento

Requer Node 22 ou superior. Execute `npm ci`, `npm run check`, `npm test` e `npm run build:web`.

Para testar a API localmente, execute `npx wrangler d1 migrations apply redondim-production --local --config wrangler.redondim.jsonc --persist-to .wrangler/redondim-qa`. Em seguida, execute `npx wrangler dev --config wrangler.redondim.jsonc --local --persist-to .wrangler/redondim-qa --port 8796` e, em outro terminal, `node scripts/test-operational.mjs`. O teste cria apenas dados locais nesse endereço.

## Operação

A configuração Cloudflare está em `wrangler.redondim.jsonc`. As migrações SQL ficam em `drizzle`. O frontend usa a função `netlify/functions/api.mts` para acessar a API no mesmo domínio. O endereço da API deve corresponder ao Worker configurado.

O cadastro cria uma oficina independente e um proprietário. Em Configurações, o proprietário pode criar acessos vinculados aos cadastros de clientes e mecânicos. A página pública da oficina está disponível pelo link em Configurações. Os perfis de demonstração usam credenciais preenchidas automaticamente e operam em espaços separados. Use dados fictícios na demonstração.

O modo offline do mecânico é opcional e armazena dados no dispositivo após consentimento. Inspeções e fotografias são sincronizadas quando a sessão online correspondente é verificada. Use dispositivos confiáveis. A voz depende dos recursos e permissões do navegador.

Antes de uso comercial com dados reais, configure política de privacidade, recuperação de contas, rotina de backup e restauração, observabilidade e revisão de segurança independente. O assistente funciona com consultas estruturadas e regras em português.

Desenvolvido por LMX Soluções Digitais/Segundo Almeida.
