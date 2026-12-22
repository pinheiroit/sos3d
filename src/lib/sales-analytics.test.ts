import { describe, expect, it } from "vitest";
import {
  computeKpis,
  orderSeller,
  defaultSalesFilters,
  filterOrders,
  itemBreakdown,
  resolveRange,
  roleComparison,
  sellerBreakdown,
  salesSellerOptions,
  salesPickerOptions,
  type ProductInfo,
  type SalesOrder,
} from "./sales-analytics";

const products: ProductInfo[] = [
  { id: "p1", slug: "pla-preto", name: "PLA Preto", brand: "Voolt3D", category: "filamentos", subcategory: "pla" },
  { id: "p2", slug: "a1-mini", name: "A1 Mini", brand: "Bambu Lab", category: "impressoras", subcategory: "" },
];

const order = (o: Partial<SalesOrder>): SalesOrder => ({
  id: Math.random().toString(36),
  reference: "SOS-1",
  created_at: "2026-10-20T15:00:00",
  status: "concluido",
  payment_method: "pix",
  total: 0,
  customer_name: "Cliente",
  customer_email: "c@x.com",
  customer_phone: null,
  customer_document: null,
  user_id: null,
  seller_id: null,
  seller_name: "",
  picker_id: null,
  picker_name: "",
  notes: null,
  shipping_address: {},
  order_items: [],
  ...o,
});

const orders = [
  order({
    total: 2100,
    customer_name: "Maria",
    order_items: [
      { id: "i1", product_id: "p1", product_slug: "pla-preto", product_name: "PLA Preto", qty: 2, unit_price: 50 },
      { id: "i2", product_id: "p2", product_slug: "a1-mini", product_name: "A1 Mini", qty: 1, unit_price: 2000 },
    ],
  }),
  order({
    total: 90,
    status: "cancelado",
    order_items: [{ id: "i3", product_id: "p1", product_slug: "pla-preto", product_name: "PLA Preto", qty: 1, unit_price: 90 }],
  }),
  order({
    total: 300,
    created_at: "2026-09-01T10:00:00",
    notes: "Televendas",
    seller_id: "seller-ana",
    seller_name: "Ana",
    customer_name: "João",
    order_items: [{ id: "i4", product_id: "p1", product_slug: "pla-preto", product_name: "PLA Preto", qty: 3, unit_price: 100 }],
  }),
];

const now = new Date("2026-10-27T12:00:00");

describe("vendas do painel", () => {
  it("inicia com cancelados desmarcados e fora da lista compartilhada", () => {
    expect(defaultSalesFilters.includeCancelled).toBe(false);
    expect(filterOrders(orders, products, { ...defaultSalesFilters, period: "all" })).toEqual([
      expect.objectContaining({ status: "concluido", customer_name: "Maria" }),
      expect.objectContaining({ status: "concluido", customer_name: "João" }),
    ]);
  });

  it("inicia sem vendas consignadas e as considera somente quando a opção estiver marcada", () => {
    const input = [
      order({ id: "comum", total: 200 }),
      order({ id: "consignada", total: 300, consignment_shipment_id: "remessa-1" }),
    ];
    const filters = { ...defaultSalesFilters, period: "all" as const };

    expect(defaultSalesFilters.includeConsignment).toBe(false);
    expect(filterOrders(input, products, filters).map((row) => row.id)).toEqual(["comum"]);
    expect(computeKpis(filterOrders(input, products, filters), false)).toMatchObject({ revenue: 200, orders: 1 });

    const included = filterOrders(input, products, { ...filters, includeConsignment: true });
    expect(included.map((row) => row.id)).toEqual(["comum", "consignada"]);
    expect(computeKpis(included, false)).toMatchObject({ revenue: 500, orders: 2 });
  });

  it("inclui cancelados somente quando a opção estiver marcada e continua respeitando o status", () => {
    const filters = { ...defaultSalesFilters, period: "all" as const, includeCancelled: true };
    expect(filterOrders(orders, products, filters)).toHaveLength(3);
    expect(filterOrders(orders, products, { ...filters, status: "cancelado" })).toEqual([
      expect.objectContaining({ status: "cancelado", total: 90 }),
    ]);
    expect(filterOrders(orders, products, { ...filters, includeCancelled: false, status: "cancelado" })).toEqual([]);
  });

  it("filtra pelo separador sem confundir vendedor e responsável pela separação", () => {
    const input = [
      order({ id: "site", total: 100, picker_id: "erick", picker_name: "Erick" }),
      order({ id: "tele", total: 200, notes: "Televendas", seller_id: "ana", seller_name: "Ana", picker_id: "erick", picker_name: "Erick" }),
      order({ id: "outro", total: 300, notes: "Televendas", seller_id: "erick", picker_id: "ana", picker_name: "Ana" }),
    ];
    const filters = { ...defaultSalesFilters, period: "all" as const, picker: "id:erick" };
    const selected = filterOrders(input, products, filters);
    expect(selected.map((row) => row.id)).toEqual(["site", "tele"]);
    expect(computeKpis(selected, false).revenue).toBe(300);
    expect(filterOrders(input, products, { ...filters, seller: "id:ana" }).map((row) => row.id)).toEqual(["tele"]);
  });

  it("sem separador exclui responsáveis identificados por ID ou nome histórico", () => {
    const input = [order({ id: "livre" }), order({ id: "id", picker_id: "erick" }), order({ id: "nome", picker_name: "Antigo" })];
    expect(filterOrders(input, products, { ...defaultSalesFilters, period: "all", picker: "unassigned" }).map((row) => row.id)).toEqual(["livre"]);
  });

  it("opções de separador preservam históricos e incluem cadastrados sem duplicar IDs", () => {
    const options = salesPickerOptions([order({ picker_id: "erick", picker_name: "Nome antigo" }), order({ picker_name: "Antigo" })], [{ id: "erick", name: "Erick" }, { id: "ana", name: "Ana" }]);
    expect(options).toEqual([
      { value: "id:ana", label: "Ana" },
      { value: "name:antigo", label: "Antigo" },
      { value: "id:erick", label: "Erick" },
      { value: "unassigned", label: "Sem separador" },
    ]);
  });

  it("inclui no filtro vendedores do cadastro mesmo sem vendas e usa o nome atual", () => {
    const options = salesSellerOptions(orders, [
      { id: "seller-ana", name: "Ana atualizada" },
      { id: "erick", name: "Erick" },
    ]);
    expect(options.filter((option) => option.value.startsWith("id:"))).toEqual([
      { value: "id:seller-ana", label: "Ana atualizada" },
      { value: "id:erick", label: "Erick" },
    ]);
  });

  it("ranking inclui vendedor cadastrado sem vendas com faturamento zero", () => {
    const f = { ...defaultSalesFilters, period: "all" as const };
    const rows = sellerBreakdown(filterOrders(orders, products, f), false, [
      { id: "erick", name: "Erick" },
      { id: "seller-ana", name: "Ana atualizada" },
    ]);
    expect(rows.map((row) => [row.key, row.value])).toEqual([["site", 2100], ["id:seller-ana", 300], ["id:erick", 0]]);
    expect(rows.find((row) => row.key === "id:erick")).toMatchObject({ orders: 0, qty: 0, share: 0 });
    expect(rows.find((row) => row.key === "id:seller-ana")?.label).toBe("Ana atualizada");
  });

  it("faturamento não conta pedidos cancelados", () => {
    const f = { ...defaultSalesFilters, period: "all" as const, includeCancelled: true };
    const kpis = computeKpis(filterOrders(orders, products, f), false);
    expect(kpis.revenue).toBe(2400);
    expect(kpis.orders).toBe(2);
    expect(kpis.cancelledCount).toBe(1);
  });

  it("últimos 7 dias inclui hoje e os 6 dias anteriores", () => {
    const r = resolveRange({ period: "7d", from: "", to: "" }, now);
    expect(r.start).toEqual(new Date(2026, 9, 21));
    expect(r.end).toEqual(new Date(2026, 9, 28));
  });

  it("filtro por período deixa de fora pedidos de fora do intervalo", () => {
    const f = { ...defaultSalesFilters, period: "custom" as const, from: "2026-10-01", to: "2026-10-31" };
    expect(filterOrders(orders, products, f).map((o) => o.customer_name)).toEqual(["Maria"]);
  });

  it("filtro por categoria soma só os itens da categoria", () => {
    const f = { ...defaultSalesFilters, period: "all" as const, category: "filamentos" };
    const kpis = computeKpis(filterOrders(orders, products, f), true);
    expect(kpis.revenue).toBe(400);
  });

  it("filtro por cliente e canal televendas", () => {
    const byName = { ...defaultSalesFilters, period: "all" as const, customer: "maria" };
    expect(filterOrders(orders, products, byName).map((o) => o.customer_name)).toEqual(["Maria"]);
    const tele = { ...defaultSalesFilters, period: "all" as const, channel: "televendas" as const };
    expect(filterOrders(orders, products, tele).map((o) => o.customer_name)).toEqual(["João"]);
  });

  it("vendas por categoria agrupam o valor dos itens", () => {
    const f = { ...defaultSalesFilters, period: "all" as const };
    const rows = itemBreakdown(filterOrders(orders, products, f), products, (_i, p) => ({
      key: p?.category ?? "-",
      label: p?.category ?? "-",
    }));
    expect(rows.map((r) => [r.key, r.value])).toEqual([
      ["impressoras", 2000],
      ["filamentos", 400],
    ]);
  });

  it("filtro por vendedor mantém apenas os pedidos registrados por ele", () => {
    const f = { ...defaultSalesFilters, period: "all" as const, seller: "id:seller-ana" };
    expect(filterOrders(orders, products, f).map((o) => o.customer_name)).toEqual(["João"]);
  });

  it("ranking de vendedores ordena pelo faturamento e ignora cancelados", () => {
    const sellerOrders = [
      order({ id: "v1", total: 300, notes: "Televendas", seller_id: "ana", seller_name: "Ana" }),
      order({ id: "v2", total: 500, notes: "Televendas", seller_id: "bruno", seller_name: "Bruno" }),
      order({ id: "v3", total: 900, status: "cancelado", notes: "Televendas", seller_id: "carlos", seller_name: "Carlos" }),
    ];
    const f = { ...defaultSalesFilters, period: "all" as const };
    const rows = sellerBreakdown(filterOrders(sellerOrders, products, f), false);
    expect(rows.map((r) => [r.label, r.value, r.orders])).toEqual([
      ["Bruno", 500, 1],
      ["Ana", 300, 1],
    ]);
  });

  it("compara por pessoa o que vendeu e o que separou, sem cancelados", () => {
    const input = [
      order({ id: "a", total: 200, notes: "Televendas", seller_id: "ana", seller_name: "Ana", picker_id: "erick", picker_name: "Erick" }),
      order({ id: "b", total: 300, notes: "Televendas", seller_id: "erick", seller_name: "Erick", picker_id: "ana", picker_name: "Ana" }),
      order({ id: "c", total: 100, picker_id: "erick", picker_name: "Erick" }),
      order({ id: "d", total: 900, status: "cancelado", notes: "Televendas", seller_id: "ana", picker_id: "ana" }),
    ];
    const rows = roleComparison(filterOrders(input, products, { ...defaultSalesFilters, period: "all" }), false, [{ id: "bia", name: "Bia" }]);
    expect(rows).toEqual([
      { key: "id:erick", label: "Erick", sold: { orders: 1, value: 300 }, picked: { orders: 2, value: 300 } },
      { key: "id:ana", label: "Ana", sold: { orders: 1, value: 200 }, picked: { orders: 1, value: 300 } },
      { key: "site", label: "Loja online · aguardando vendedor", sold: { orders: 1, value: 100 }, picked: { orders: 0, value: 0 } },
      { key: "id:bia", label: "Bia", sold: { orders: 0, value: 0 }, picked: { orders: 0, value: 0 } },
    ]);
  });

  it("venda do site com vendedor vinculado conta para o vendedor, não para a loja online", () => {
    expect(orderSeller({ notes: null, seller_id: "erick", seller_name: "Erick" })).toEqual({ key: "id:erick", label: "Erick" });
    expect(orderSeller({ notes: null, seller_id: null, seller_name: "" }).key).toBe("site");
  });
});
