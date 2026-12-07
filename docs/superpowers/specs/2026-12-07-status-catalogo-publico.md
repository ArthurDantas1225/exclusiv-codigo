# Status do catálogo público

## Objetivo
Permitir que administradores da EXCLUSIV pausem a vitrine pública sem parar o ERP nem apagar dados, e personalizem a tela de manutenção.

## Decisões
- Fonte única: `app_settings` do ERP, chave `catalog_publication`, gravada pela RPC administrativa já existente.
- A Edge Function ERP `catalog` expõe uma consulta `view=maintenance` sem cache, consulta o telefone oficial já salvo em `app_settings.whatsapp` e não publica produtos nem promoções enquanto pausado.
- As páginas pública independente e embarcada consultam esse estado antes de montar a vitrine; falha na consulta não libera dados antigos.
- A função independente `create-order` repete a consulta imediatamente antes de criar pedido. Respostas idempotentes de pedidos já registrados continuam disponíveis.
- ERP continua operacional. A interface aparece na aba administrativa Configurações > Status do Catálogo.

## Interface
Interruptor Ativo/Em manutenção, campos de título/mensagem/contato, prévia ao vivo e feedback de salvamento. Valores padrão têm a mensagem fornecida pelo usuário. Sem telefone configurado, o botão de contato é omitido.

## Segurança e resiliência
RPC `command` exige administrador autenticado; leitura pública limitada a estado e conteúdo da manutenção. `no-store` em todas as respostas de controle. A página ativa consulta na abertura, retorno à aba e a cada 15s; pedidos ficam bloqueados no servidor mesmo antes da atualização do cliente.

## Validação
Testes automatizados da sanitização de configuração e do bloqueio server-side; testes existentes, lint, typecheck/build dos dois apps quando possível; conferir deploy e endpoints após publicação.
