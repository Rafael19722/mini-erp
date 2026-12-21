# Architecture Decision Records

Cada decisão com trade-off vira um ADR curto: contexto, decisão, consequências e o que faria mudar de ideia.

| # | Decisão | Status |
|---|---|---|
| [0001](0001-reserva-multi-item-pragmatica.md) | Reserva multi-item numa transação só | Aceito |
| [0002](0002-locking-otimista.md) | Locking otimista com coluna `version` | Aceito |
| [0003](0003-cancelamento-em-reserva-com-compensacao.md) | Cancelamento Em reserva com compensação | Aceito |
| [0004](0004-kysely-para-persistencia.md) | Kysely + pg para persistência | Aceito |
| [0005](0005-eventos-de-dominio.md) | Eventos de domínio publicados após o commit | Aceito |

Para criar um novo, copie a estrutura de um existente e use o próximo número.
