# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato segue o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e este projeto adota o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [v1.2.0] - 2026-12-12

Comparação de mudanças entre `v1.1.0` (2026-12-06) e `v1.2.0` (2026-12-12).

### Adicionado

- **Referência de endereço (`/beneficiarios`)**: adicionado o campo opcional **Referência** (`reference`, até 120 caracteres) na seção *Endereço* do cadastro e da edição do beneficiário e na ficha do registro, persistido no modelo `Beneficiary` pela migração `20261212160000_add_beneficiary_reference`.
- **Parentesco e emprego**: adicionadas as opções *Cônjuge* (`spouse`) no parentesco dos familiares e *Aposentado* (`retired`) na situação de emprego do titular e dos familiares.

### Alterado

- **Listagem de beneficiários (`/beneficiarios`)**: a lista e os resultados de busca passam a ser ordenados alfabeticamente em `pt-BR` e agrupados pela letra inicial do nome (nomes sem letra inicial caem no grupo `#`).
- **Contatos no formulário de beneficiários**: o primeiro contato do titular e de cada familiar deixa de ser obrigatório. Contatos extras em branco continuam inválidos, o formato e a duplicidade seguem validados, e telefones vazios são descartados antes da gravação.
- **Cache de leitura**: o tempo de vida (`cacheLife`) das consultas de beneficiários e usuários sobe de `minutes` para `days`, e o da organização de `hours` para `weeks`.
- **Página Sobre (`/sobre`)**: o crédito do contribuidor passa a exibir o nome completo Mateus Amarante Araújo, em bloco separado do criador.
- **Versão do pacote**: atualizada em `package.json` de `v1.1.0` para `v1.2.0`.

### Corrigido

- **Organização em telas pequenas (`/organizacao`)**: o cabeçalho da seção deixa de inverter a ordem no mobile (`flex-col-reverse` para `flex-col`), alinhando identidade e ações na sequência natural.

## [v1.1.0] - 2026-12-06

Comparação de mudanças entre `v1.0.0` (2026-11-26) e `v1.1.0` (2026-12-06).

### Adicionado

- **Meu Perfil (`ProfileDrawer`)**: nova opção **Meu perfil** no menu do usuário (`NavUser`, desktop e mobile) para que membros e administradores visualizem e editem seus próprios dados cadastrais, endereço, setor e alterem sua senha sem acesso a controles administrativos de terceiros ou exclusão de conta. Na listagem de `/membros`, o registro do usuário autenticado passa a exibir ícone de usuário direcionando ao próprio perfil.
- **Gerenciamento de Organização (`/organizacao`)**: novo módulo administrativo para cadastro e edição dos dados da instituição (modelo `Organization`, migração `20261205012000_add_organization`), com cache dedicado, registro em auditoria e exibição de `OrganizationIdentityBadge` na barra lateral e na tela de login.
- **Setor e autocomplete com pré-busca**: adicionado o campo obrigatório `sector` (*Setor*) no modelo `User`, no cadastro/edição de membros (seção *Atribuição*) e no perfil do usuário, além de pré-busca ao focar e sugestões automáticas para **Setor**, **Bairro** e **Cidade** via `AutocompleteField` e `PlaceAutocompleteField` com índices no banco (migração `20261205230000_add_user_sector_and_autocomplete_indexes`).
- **Retirada de cesta em nome de responsável (`/cestas`)**: adicionada a etapa *"Retirar em nome de alguém?"* no fluxo administrativo de retirada de cestas (agora em 4 etapas), separando *Assistentes* vinculados ao beneficiário e *Demais administradores* (com destaque para *"Você"*), além dos campos `registeredBy*` no modelo `BasketHistory` (migração `20261206000000_add_basket_history_registered_by`) exibidos nos feeds de histórico.
- **Página global 404**: adicionada `src/app/not-found.tsx` para rotas inexistentes e chamadas a `notFound()`, com identidade visual do Solidarize, metadados dedicados e retorno à página inicial.
- **Limpeza automática de logs de auditoria**: adicionado endpoint cron `/api/cron/audit-cleanup` (autenticado por `CRON_SECRET`) e agendamento diário às 03:00 UTC em `vercel.json` para remoção de registros com mais de 120 dias, acompanhado de aviso informativo na página `/auditoria`.
- **Página Sobre (`/sobre`)**: adicionados os créditos do contribuidor Mateus Amarante.

### Alterado

- **Endereços estruturados para usuários e beneficiários**: substituído o campo único de endereço por campos estruturados (`street`, `number`, `complement`, `neighborhood`, `city`, `state`) com validações próprias (migração `20261205021500_update_address_fields`) e atualização das variáveis `PRIMARY_USER_*` e `CRON_SECRET` em `.env.example`.
- **Formulário de login (`/entrar`)**: refatoradas as validações e mensagens de erro de e-mail e senha no `LoginForm`, com limpeza e reinicialização do estado do formulário ao navegar entre páginas.
- **Ajustes visuais e de navegação**: atualizados ícones no painel `/indicadores`, substituído o ícone de beneficiário não listado por `CircleQuestionMarkIcon` nos fluxos de retirada de cestas e alimentos, refinados os ícones nos painéis de famílias/retirada e adicionada navegação de retorno (`showBack`) e ajustes responsivos em `/organizacao`, `/sobre` e `OrganizationIdentityBadge`.
- **Versão do pacote**: atualizada a versão em `package.json` de `v1.0.0` (passando pela atualização intermediária `v1.0.1`) para `v1.1.0`.

### Segurança

- **Redirecionamento pós-login seguro**: implementado suporte ao parâmetro `next` no login e em `src/proxy.ts`, com validação de destino interno seguro em `src/lib/post-login-redirect.ts`.

### Corrigido

- **Feedback de validação e troca de senha em formulários**: adicionados `useId()`, notificação `toast`, extração de `validationErrors` das actions e rolagem/foco automático até o campo inválido em `ProfileDrawer` e `MemberDrawer`; corrigido o fluxo de troca da própria senha para revogar outras sessões sem encerrar prematuramente o stream da resposta.
- **Acessibilidade Base UI na paginação**: adicionada a propriedade `nativeButton={false}` aos botões de paginação e navegação baseados em `<Link>` em `HistoryFeed`, `FoodsListPanel` e `DeliveryHistoryFeed`.
- **Hidratação SSR e Service Worker**: introduzido `PrehydrationScript` e ajustado o registro condicional em `SerwistProvider` e `ThemeProvider` para evitar problemas durante SSR e hidratação.

## [v1.0.0] - 2026-11-26

- Versão inicial da plataforma **Solidarize** com controle de acesso por perfis (*Membro*, *Administrador Leitura* e *Administrador Total*), gestão de beneficiários e famílias assistidas, estoque de alimentos e cestas básicas, retiradas na área *Para Você* e *Gestão*, painel de indicadores, trilha de auditoria, página *Sobre* e suporte a PWA com tela offline.
