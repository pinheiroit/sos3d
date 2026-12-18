import printer1 from "@/assets/printer-1.jpg";
import printer2 from "@/assets/printer-2.jpg";
import printer3 from "@/assets/printer-3.jpg";
import filament1 from "@/assets/filament-1.jpg";
import filament2 from "@/assets/filament-2.jpg";
import filament3 from "@/assets/filament-3.jpg";

export type Category = "impressoras" | "filamentos" | "acessorios" | (string & {});

export type Spec = { label: string; value: string };

/** Plano de parcelamento cadastrado pelo admin (valores já com juros/acréscimo). */
export type InstallmentPlan = { months: number; installment: number; total: number };

export function sortPlans(plans: InstallmentPlan[]) {
  return [...plans].sort((a, b) => a.months - b.months);
}

/** Melhor parcela (menor valor mensal) para exibir na vitrine. */
export function bestPlan(plans?: InstallmentPlan[] | null): InstallmentPlan | null {
  if (!plans || !Array.isArray(plans) || plans.length === 0) return null;
  return plans.reduce((best, p) => (p.installment < best.installment ? p : best));
}

/** Plano de parcelamento para o número de parcelas escolhido (ou o maior possível abaixo dele). */
export function planForMonths(
  plans: InstallmentPlan[] | null | undefined,
  months: number,
): InstallmentPlan | null {
  if (!plans || !Array.isArray(plans) || plans.length === 0) return null;
  const exact = plans.find((p) => p.months === months);
  if (exact) return exact;
  const lower = plans.filter((p) => p.months <= months).sort((a, b) => b.months - a.months);
  return lower[0] ?? sortPlans(plans)[0] ?? null;
}

/** Valor unitário no cartão: usa o total da tabela do produto quando cadastrada. */
export function cardUnitPrice(
  product: { price: number; installments?: InstallmentPlan[] | null },
  months: number,
): number {
  const plan = planForMonths(product.installments, months);
  return plan && plan.total > 0 ? plan.total : product.price;
}



export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  brandId: string | null;
  category: Category;
  subcategory: string;
  subtitle: string;
  price: number;
  oldPrice?: number;
  image: string;
  imageKey: string;
  imageUrl?: string;
  badge?: string;
  promotion?: { label: string; percent: number };
  stock: number;
  active: boolean;
  /** Pode ser vendido sem estoque (sob encomenda), considerando produto, categoria e subcategoria. */
  backorder: boolean;
  useCases: string[];
  description: string;
  specs: Spec[];
  installments: InstallmentPlan[];
};

/** Rótulos de fallback; a fonte oficial é a tabela de categorias. */
export const categoryLabels: Record<string, string> = {
  impressoras: "Impressoras 3D",
  filamentos: "Filamentos e insumos",
  acessorios: "Peças e acessórios",
};

export const imageOptions = [
  { key: "printer-1", label: "Impressora 1", src: printer1 },
  { key: "printer-2", label: "Impressora 2", src: printer2 },
  { key: "printer-3", label: "Impressora 3", src: printer3 },
  { key: "filament-1", label: "Filamento 1", src: filament1 },
  { key: "filament-2", label: "Filamento 2", src: filament2 },
  { key: "filament-3", label: "Filamento 3", src: filament3 },
] as const;

export function imageFor(key: string | null | undefined, url?: string | null) {
  if (url) return url;
  return imageOptions.find((o) => o.key === key)?.src ?? printer1;
}

/** Linha crua vinda do banco (Data API). */
export type ProductRow = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  brand_id?: string | null;
  category: string;
  subcategory?: string | null;
  subtitle: string;
  description: string;
  price: number | string;
  old_price: number | string | null;
  image_key: string;
  image_url: string | null;
  badge: string | null;
  stock: number;
  active: boolean;
  backorder?: boolean | null;
  use_cases: string[] | null;
  specs: unknown;
  installments?: unknown;
};

export function mapProduct(row: ProductRow): Product {
  const specs = Array.isArray(row.specs) ? (row.specs as Spec[]) : [];
  const installments = Array.isArray(row.installments)
    ? sortPlans(
        (row.installments as InstallmentPlan[])
          .map((i) => ({
            months: Number(i?.months) || 0,
            installment: Number(i?.installment) || 0,
            total: Number(i?.total) || 0,
          }))
          .filter((i) => i.months > 1 && i.installment > 0),
      )
    : [];
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    brandId: row.brand_id ?? null,
    category: (row.category as Category) ?? "acessorios",
    subcategory: row.subcategory ?? "",
    subtitle: row.subtitle ?? "",
    description: row.description ?? "",
    price: Number(row.price),
    ...(row.old_price != null ? { oldPrice: Number(row.old_price) } : {}),
    image: imageFor(row.image_key, row.image_url),
    imageKey: row.image_key,
    ...(row.image_url ? { imageUrl: row.image_url } : {}),
    ...(row.badge ? { badge: row.badge } : {}),
    stock: row.stock ?? 0,
    active: row.active ?? true,
    backorder: row.backorder ?? false,
    useCases: row.use_cases ?? [],
    specs,
    installments,
  };
}

export function brandsOf(list: Product[]) {
  return Array.from(new Set(list.map((p) => p.brand))).sort();
}

export function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
