# Conferência da opção de nota fiscal

## Regra
Dados fiscais do cliente são obrigatórios apenas quando “Cliente precisa de nota fiscal” está marcada. Só a administração altera essa opção. Entrega continua precisando de endereço; emissão efetiva de NF-e continua exigindo dados de destinatário.

## Lugares conferidos
| Lugar | Evidência | Resultado |
| --- | --- | --- |
| Clientes e membros: novo/editar, site e televendas | CustomerRegistrationDialog, admin.tsx; navegador autenticado, salvamento e reabertura | Opção visível, persistida; dados exigidos conforme marcação. Novo cliente temporário removido. |
| Nova venda: listagem, seleção, edição, gerar pedido | TeleSalesAdmin, createSalesOrder e upsertCustomerRow; navegador autenticado e testes da regra | Situação fiscal visível; cadastro compartilhado; servidor resolve a marcação salva antes da venda. |
| Cadastro próprio /cadastro | cadastro.tsx, myFiscalProfile, saveMyFiscalProfile; navegador autenticado | Opção visível, não alterável pelo próprio cliente; servidor usa a marcação salva e só altera a ficha do usuário. |
| Criar conta por e-mail/Google, contas de vendedores | auth.tsx, handle_new_user lida do banco, criação de vendedor identificada no código | Cadastro de acesso não impõe dados fiscais; sem ficha fiscal a opção começa desmarcada. Permissões não alteradas. |
| Conta e acesso no admin | updateMemberProfile, diálogo de conta em admin.tsx | Gerencia perfil de acesso, não altera a opção da ficha fiscal; o botão Editar cadastro abre a ficha fiscal completa. |
| Compra online: entrega/coleta | checkout.tsx, createOrder, getMyCheckoutData; navegador com produto real no carrinho | Corrigida exigência incondicional de CPF/telefone e endereço de coleta. Endereço de entrega mantido; servidor continua validando a ficha salva. Nenhum pedido criado nesta conferência. |
| Consignação: nova venda/perda com cobrança | manageConsignment, assertConsignmentFiscalCustomer, consignment-fiscal.test.ts, manage_consignment lida do banco | Adicionada validação da ficha exata antes de novas vendas/cobranças. Não altera remessas, retornos, pagamentos ou fechamentos existentes. |
| Consignação: credenciamento/remessa/devolução/inventário sem cobrança/fechamento/pagamento | ConsignmentAdmin, consignment.functions, consignment.ts e manage_consignment lida do banco | São operações sobre vínculo/estoque/vendas já registradas, sem cadastro fiscal paralelo. Mantidas sem alterações. |
| Conta Azul: cliente individual, pedido e comparação | ensureCustomer, syncOrderToContaAzul, forceIntegration, integrationPanel; testes com respostas simuladas | Corrigida identificação do cliente selecionado sem documento/e-mail; omite endereço opcional vazio; comparação de vendas prioriza vínculo do usuário. Marcações verificadas antes de envio. |
| Conta Azul: seleção e envio em lote | conta-azul-batch e conta-azul.functions; testes | Exclui bloqueados e reutiliza envio individual; mantém proteção contra duplicação. |
| O.S./P.A.: criação, edição, resposta de orçamento, equipamento | CreateServiceOrderDialog, service.functions, ServiceAdmin, MemberService | Registros operacionais/orçamentos, não criam vendas de e-commerce nem enviam serviços à Conta Azul. Nota apresentada do equipamento é outro campo. Sem mudanças. |
| NF-e: painel, emissão/cancelamento, serviço externo | NfeEmissao, fiscal.functions, nfe-service/src/payload.js | Emissão deliberada exige destinatário fiscal, independente da opção de cadastro. Emissão real não exercitada: serviço externo ainda não configurado. Documentos existentes intactos. |
| Edição de pedido pendente / separação / documentos / meus pedidos | updatePendingOrderItems, replace_pending_order_items lida do banco; demais caminhos identificados no código | Operam pedidos existentes; não alteram a opção do cliente. Função SQL recusa pedidos não pendentes ou faturados. Sem mudanças. |
| Carrinhos abandonados e avisos WhatsApp | cart-tracking.functions, chamadas de orders.functions | Contato opcional; não gravam opção fiscal nem exigem dados fiscais. Sem mudanças. |
| Banco: customers, coluna requires_invoice, gatilho updated_at | Migrações 0001/0008/0018/0019; set_updated_at lida do banco | Campos vazios permitidos e opção false por padrão; acesso administrativo preservado. Nenhuma migração necessária. |

## Verificação e limites
- 58 testes passaram, incluindo dados obrigatórios condicionais, endereço opcional, cliente exato, novas cobranças consignadas e envio em lote.
- Navegador autenticado: cadastro próprio, cadastro administrativo, persistência da opção entre cadastro/venda, compra com entrega/coleta e janela móvel; sem erros de execução observados.
- Integração externa validada por código e testes simulados; nenhum novo cliente ou venda enviado à Conta Azul nesta conferência.
- Nenhum pedido pago/enviado/concluído, fechamento quitado, devolução, permissão ou configuração existente foi alterado.