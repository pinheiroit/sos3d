export type CustomerStatusFilter = "active" | "inactive" | "all";

export const defaultCustomerStatusFilter: CustomerStatusFilter = "active";

export function filterCustomersByStatus<T extends { active: boolean }>(
  customers: T[],
  status: CustomerStatusFilter,
): T[] {
  if (status === "all") return customers;
  return customers.filter((customer) => customer.active === (status === "active"));
}

export function assertCustomerCanReceiveSale(customer: { active: boolean }) {
  if (!customer.active) {
    throw new Error("Cliente inativo. Reative o cadastro antes de criar uma venda.");
  }
}
