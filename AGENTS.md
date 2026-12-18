<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Sales/customer management share CustomerRegistrationDialog for consistent invoice validation.
- Customer fiscal rules share customer-fiscal.ts; resolve stored flags/explicit customer IDs before sales, consignment charges and provider writes. Only admin edits flags; self-edits accept no IDs/flag changes to protect ownership.

- Service orders (P.A./O.S.) tables are server-only (service_role grants, no client policies); all access goes through `src/lib/service.functions.ts`, which checks ownership or admin role — keeps previous-owner and internal bench data private.
- Service files live in the private `service-files` bucket, uploaded via signed upload URLs and read via signed URLs; history (`service_events`) is append-only.
- Stock write-offs (consumo/avaria) go through `register_stock_withdrawal` (service_role-only SQL function called from `src/lib/admin.functions.ts` after `assertAdmin`) — decrements stock and logs reason atomically, never below zero.
- Abandoned carts: the browser cart syncs (debounced) to server-only `cart_sessions` via public `trackCart` in `src/lib/cart-tracking.functions.ts`; prices/names are resolved server-side, entry page/origin come from sessionStorage on first page of the visit, and `createOrder` marks the session `convertido` by `cartSessionId`.
- Telesales customers are unified: `listCustomers` merges site accounts (profiles + last order) with `customers` rows linked by `customers.user_id` (or matching e-mail); telesales orders for site accounts set `orders.user_id` so they show in the client's "Meus pedidos".
- Pending-order edits go through `updatePendingOrderItems` (admin) which prices new lines server-side and calls service_role-only `replace_pending_order_items`; it locks the order, refuses non-pending or invoiced orders, adjusts stock by quantity delta and rewrites items/totals atomically.
- Sales analytics (Visão geral + Pedidos) are pure client-side functions in `src/lib/sales-analytics.ts` over the full order history loaded (paged) by `adminOverview`; one shared filter state drives both screens; channel = notes starting with "Televendas", delivery = `shipping_address.fulfillment`. Unit tests run with `bunx vitest run` (config in `vitest.config.ts`).
- Order picking (Separação): sellers are the `seller` role in `user_roles` and always also get `admin`; claim/check items/complete/release go through `src/lib/picking.functions.ts` (rules in `src/lib/picking.ts`, tested), claim is a conditional update on `picker_id IS NULL` so two sellers never get the same order; seller accounts are created via Auth admin `createUser`, never with passwords stored in app tables.
- Order print/PDF documents are built once as scoped HTML in `src/lib/order-document.ts` (company header data lives there); print opens it in a popup, PDF rasterizes the same HTML with html2canvas-pro + jsPDF loaded on demand — one layout for both outputs.
- Order item editing uses a viewport-bounded dialog with a scrollable body and fixed totals/actions; responsive grid rows prevent long product names from overflowing.
- Service staff access accepts admin or seller roles; direct O.S. creation stores a customer snapshot in reported, links site accounts when supplied, and logs creation/edits without exposing internal records publicly.
- O.S. mutation handlers send one fixed-recipient notification through service-notifications.server.ts after saving; managed email handles delivery and send failures must not undo the service record.
- Consignment uses existing customer/profile links, server-only operational tables and service-role-only manage_consignment RPC after authenticated role checks; stock, settlements and payments are atomic and audit events append-only to prevent overselling and duplicate billing.
- Consignment shipment actions share the same sale, return and settlement dialogs; settlement success navigates to receivables and pending mutations disable operational controls to prevent overlapping actions.
- Consignment form availability subtracts pending return reservations, shipment-context dialogs ignore unrelated listing filters, and changing shipment partner clears lines to prevent carrying another customer's negotiated prices.
- Conta Azul OAuth uses a POST server route with bearer-session and admin checks, a single server-only token row, and no token responses or raw OAuth error logs; this protects the workspace-owned financial account.
- OAuth token requests use a serialized form body and manual redirects; this stays Worker-compatible and never forwards credentials to a redirect target, while transport logs contain only allowlisted error categories.
- Conta Azul authorization starts through an admin-only server function that stores a hashed, short-lived state in a server-only table bound to that administrator; the callback deletes it (single use) before exchanging the code — prevents login CSRF without depending on browser cookies across domains.
- Never pass the global fetch unbound as a dependency (e.g. fetcher: fetch); wrap it in an arrow function — workerd throws Illegal invocation when fetch is called with another 'this', while Node tolerates it.
- Conta Azul order sync runs only server-side (conta-azul-api.server.ts) with auto-refreshed tokens; each order is claimed in server-only conta_azul_order_sync before sending so it is never sent twice, customers/products are mapped once in conta_azul_links, and pure payload rules live in conta-azul-sales.ts (tested).
- Conta Azul reconciliation reads paged local/provider records behind admin checks, compares stable IDs/SKU/document/email and serializes provider reads; forcing integration reuses existing senders and never resends sent sales or silently overwrites divergent inventory. O.S. comparisons project only operational identifiers through service.functions.ts until a dedicated service sender exists.
- Bulk reconciliation uses the existing authenticated single-record sender sequentially, customers/products before sales, with per-item results and only eligible pending/error records — preserves duplicate safeguards and avoids parallel provider writes.
- Product brands live in `partner_brands` (`products.brand_id`); DB triggers keep the denormalized `products.brand` text in sync and match imported text by `brand_key` — one registry for forms, promos and filters. Promos never stack: `promoFor` in pricing.ts returns the first active match in saved list order.
