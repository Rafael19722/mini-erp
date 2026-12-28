# API

| Método | Rota | O que faz |
|---|---|---|
| `POST` | `/customers` | Cadastra cliente |
| `GET` / `PATCH` | `/customers`, `/customers/:id` | Lista, consulta e altera clientes |
| `POST` | `/products` | Cadastra produto |
| `GET` / `PATCH` | `/products`, `/products/:id` | Lista, consulta e altera produtos |
| `GET` | `/orders?status=&limit=&offset=` | Lista pedidos com cliente, quantidade de itens e total (`ListOrders`) |
| `GET` | `/orders/:id` | Detalhe do pedido com itens (`GetOrderDetail`) |
| `POST` | `/orders` | Cria pedido em rascunho (`CreateOrder`) |
| `POST` | `/orders/:id/items` | Adiciona item com o preço de tabela atual (`AddItem`) |
| `DELETE` | `/orders/:id/items/:productId` | Remove item (`RemoveItem`) |
| `POST` | `/orders/:id/approval-request` | Solicita aprovação (`RequestApproval`), responde `202` |
| `POST` | `/orders/:id/invoice` | Fatura (`InvoiceOrder`) |
| `POST` | `/orders/:id/cancel` | Cancela (`CancelOrder`) |
| `GET` | `/stock`, `/stock/:productId` | Saldo físico, reservado e disponível (`GetStockAvailability`) |
| `POST` | `/stock/:productId/entries` | Registra entrada de estoque (`RegisterStockEntry`) |

`ConfirmApproval`, `RejectApproval`, `ReserveStock`, `ReleaseReservation` e `DeductStock` são commands internos, sem rota. Quem vai dispará-los é a saga da etapa 2, ainda em construção. Até lá, um pedido que pede aprovação fica em `pending_reservation`.

Erros de domínio respondem `{ statusCode, code, message }`: `404` para recurso inexistente, `409` para transição de status inválida e `422` para as demais regras.
