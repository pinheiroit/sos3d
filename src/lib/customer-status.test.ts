import { describe, expect, it } from "vitest";
import {
  assertCustomerCanReceiveSale,
  defaultCustomerStatusFilter,
  filterCustomersByStatus,
} from "./customer-status";

const customers = [
  { name: "Cliente ativo", active: true },
  { name: "Cliente inativo", active: false },
];

describe("situação do cliente", () => {
  it("inicia mostrando somente clientes ativos", () => {
    expect(defaultCustomerStatusFilter).toBe("active");
    expect(filterCustomersByStatus(customers, defaultCustomerStatusFilter).map((c) => c.name)).toEqual([
      "Cliente ativo",
    ]);
  });

  it("mostra somente inativos quando esse filtro é escolhido", () => {
    expect(filterCustomersByStatus(customers, "inactive").map((c) => c.name)).toEqual([
      "Cliente inativo",
    ]);
  });

  it("permite consultar ativos e inativos juntos", () => {
    expect(filterCustomersByStatus(customers, "all")).toHaveLength(2);
  });

  it("bloqueia nova venda para cliente inativo sem impedir cliente ativo", () => {
    expect(() => assertCustomerCanReceiveSale(customers[0]!)).not.toThrow();
    expect(() => assertCustomerCanReceiveSale(customers[1]!)).toThrow(
      "Cliente inativo. Reative o cadastro antes de criar uma venda.",
    );
  });
});
