import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  ChevronDown,
  CircleDollarSign,
  FileSpreadsheet,
  GraduationCap,
  Image,
  LayoutDashboard,
  Wrench,
  Menu,
  BadgeCheck,
  FileText,
  Package,
  PackageCheck,
  PackageMinus,
  Palette,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Store,
  Tags,
  Trash2,
  Truck,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { formatBRL, imageFor } from "@/lib/catalog";
import { ImageUploader } from "@/components/site/ImageUploader";
import { bannerDefinitions, logoDefinitions, siteImagesQueryOptions } from "@/lib/site-images";
import { setSiteImage } from "@/lib/uploads.functions";
import { FooterAdmin } from "@/components/admin/FooterAdmin";
import { BrandsAdmin } from "@/components/admin/BrandsAdmin";
import { CategoriesAdmin } from "@/components/admin/CategoriesAdmin";
import { PrinterModelsAdmin } from "@/components/admin/PrinterModelsAdmin";
import { listPrinterModels } from "@/lib/printer-models.functions";
import { PricingAdmin } from "@/components/admin/PricingAdmin";
import { FeesAdmin } from "@/components/admin/FeesAdmin";
import { useCategories } from "@/lib/categories";
import { useSubcategories } from "@/lib/subcategories";
import { ProductsImport } from "@/components/admin/ProductsImport";
import { ProductPhotosAdmin } from "@/components/admin/ProductPhotosAdmin";
import { NfeImport } from "@/components/admin/NfeImport";
import { NfeEmissao } from "@/components/admin/NfeEmissao";
import { CustomerRegistrationDialog, customerToForm, emptyCustomer, type CustomerForm } from "@/components/admin/CustomerRegistrationDialog";
import { TeleSalesAdmin } from "@/components/admin/TeleSalesAdmin";
import { QuotesAdmin } from "@/components/admin/QuotesAdmin";
import { OrderEditDialog, type EditableOrder } from "@/components/admin/OrderEditDialog";
import { StockWithdrawalAdmin } from "@/components/admin/StockWithdrawalAdmin";
import { AbandonedCartsAdmin } from "@/components/admin/AbandonedCartsAdmin";
import { ServiceAdmin } from "@/components/admin/ServiceAdmin";
import { ConsignmentAdmin } from "@/components/admin/ConsignmentAdmin";
import { CoursesAdmin } from "@/components/admin/CoursesAdmin";
import { SellerPickingAdmin, type PickingOrderRow } from "@/components/admin/SellerPickingAdmin";
import { OrderDocumentActions } from "@/components/admin/OrderDocumentActions";
import { ContaAzulOrderButton, useContaAzulOrderSyncs } from "@/components/admin/ContaAzulOrderButton";
import { ordersNotSentToContaAzul } from "@/lib/conta-azul-order-filter";
import { OrderSellerSelect } from "@/components/admin/OrderSellerSelect";
import { ExportOrderConsignmentDialog, type ExportableOrder } from "@/components/admin/ExportOrderConsignmentDialog";
import { createSeller, setMemberSeller } from "@/lib/picking.functions";
import { PICKABLE_ORDER_STATUSES, pickingProgress } from "@/lib/picking";

type SellerForm = { fullName: string; email: string; phone: string; password: string };

function pickingBadge(o: PickingOrderRow) {
  if (o.picking_status === "separado")
    return <Badge className="bg-success text-primary-foreground">Separado por {o.picker_name || "vendedor"}</Badge>;
  if (o.picking_status === "em_separacao") {
    const p = pickingProgress(o);
    return (
      <Badge className="bg-accent text-accent-foreground">
        Separando: {o.picker_name || "vendedor"} ({p.done}/{p.total})
      </Badge>
    );
  }
  return null;
}
import {
  OrdersSummary,
  SalesFiltersBar,
  SalesOverview,
  type SalesLookups,
} from "@/components/admin/SalesDashboard";
import {
  defaultSalesFilters,
  filterOrders,
  hasItemFilter,
  orderChannel,
  orderDelivery,
  paymentLabels,
  statusLabels,
  type ProductInfo,
  type SalesFilters,
  type SalesOrder,
} from "@/lib/sales-analytics";
import {
  adminOverview,
  deleteProduct,
  quickUpdateProduct,
  saveProduct,
  listCustomers,
  setCustomerActive,
  setMembership,
  setMemberAdmin,
  setMemberPassword,
  sendMemberPasswordReset,
  updateMemberProfile,
  updateOrderStatus,
  type UnifiedCustomer,
} from "@/lib/admin.functions";
import {
  defaultCustomerStatusFilter,
  filterCustomersByStatus,
  type CustomerStatusFilter,
} from "@/lib/customer-status";
import { adminListBrands } from "@/lib/site-content.functions";

type MemberForm = {
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  notes: string;
  password: string;
};

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo | SOS.3D" },
      { name: "description", content: "Gestão de produtos, preços, estoque e pedidos SOS.3D." },
      { property: "og:title", content: "Painel administrativo | SOS.3D" },
      { property: "og:description", content: "Gestão interna da loja SOS.3D." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

const statusOptions = [
  "pendente",
  "pago",
  "em_producao",
  "enviado",
  "concluido",
  "cancelado",
] as const;

type AdminSection =
  | "overview"
  | "consignacao"
  | "assistencia"
  | "televendas"
  | "orcamentos"
  | "pedidos"
  | "separacao"
  | "carrinhos"
  | "nfe"
  | "produtos"
  | "estoque"
  | "entrada-nfe"
  | "baixas"
  | "importar"
  | "fotos"
  | "categorias"
  | "membros"
  | "cursos"
  | "modelos"
  | "banners"
  | "marcas"
  | "regras"
  | "taxas"
  | "rodape";

const adminGroups = [
  {
    label: "Principal",
    items: [{ value: "overview", label: "Visão geral", icon: LayoutDashboard }],
  },
  {
    label: "Vendas",
    items: [
      { value: "televendas", label: "Nova venda", icon: ShoppingCart },
      { value: "orcamentos", label: "Orçamentos", icon: FileText },
      { value: "consignacao", label: "Consignação", icon: Boxes },
      { value: "pedidos", label: "Pedidos", icon: ReceiptText },
      { value: "separacao", label: "Separação", icon: PackageCheck },
      { value: "carrinhos", label: "Carrinhos abandonados", icon: ShoppingBasket },
      { value: "nfe", label: "Emissão de NF-e", icon: ReceiptText },
    ],
  },
  {
    label: "Assistência técnica",
    items: [{ value: "assistencia", label: "Ordens de serviço", icon: Wrench }],
  },
  {
    label: "Catálogo",
    items: [
      { value: "produtos", label: "Produtos", icon: Package },
      { value: "fotos", label: "Fotos", icon: Image },
      { value: "categorias", label: "Categorias", icon: Tags },
    ],
  },
  {
    label: "Estoque",
    items: [
      { value: "estoque", label: "Controle de estoque", icon: Boxes },
      { value: "entrada-nfe", label: "Entrada por NF-e", icon: Truck },
      { value: "baixas", label: "Baixa de estoque", icon: PackageMinus },
      { value: "importar", label: "Planilhas", icon: FileSpreadsheet },
    ],
  },
  {
    label: "Clientes e membros",
    items: [
      { value: "membros", label: "Clientes e membros", icon: Users },
      { value: "cursos", label: "Cursos", icon: GraduationCap },
      { value: "modelos", label: "Modelos de impressora", icon: Store },
    ],
  },
  {
    label: "Site e configurações",
    items: [
      { value: "banners", label: "Imagens do site", icon: Palette },
      { value: "marcas", label: "Marcas parceiras", icon: Tags },
      { value: "regras", label: "Regras de preço", icon: CircleDollarSign },
      { value: "taxas", label: "Taxas", icon: CircleDollarSign },
      { value: "rodape", label: "Rodapé", icon: Settings },
    ],
  },
] as const;

const sectionCopy: Record<AdminSection, { title: string; description: string }> = {
  consignacao: { title: "Consignação", description: "Parceiros, remessas, estoque consignado, fechamentos e financeiro." },
  overview: { title: "Visão geral", description: "Acompanhe os números e acesse as tarefas mais usadas." },
  assistencia: { title: "Ordens de serviço", description: "Pré-atendimentos, recebimento, diagnóstico, garantia, orçamento e encerramento das O.S." },
  televendas: { title: "Nova venda", description: "Cadastre o cliente e monte um pedido ou um orçamento pelo atendimento." },
  orcamentos: { title: "Orçamentos", description: "Acompanhe a validade, aprove para gerar o pedido, recuse e imprima os orçamentos." },
  carrinhos: { title: "Carrinhos abandonados", description: "Veja quem montou carrinho e não finalizou, por onde entrou no site e de onde veio." },
  pedidos: { title: "Pedidos", description: "Acompanhe pedidos e atualize o andamento de cada venda." },
  separacao: {
    title: "Separação de pedidos",
    description: "Pegue um pedido, separe os produtos item por item e conclua. A venda fica no seu nome.",
  },
  nfe: { title: "Emissão de NF-e", description: "Emita e cancele notas fiscais dos pedidos." },
  produtos: { title: "Produtos", description: "Consulte, cadastre e edite os itens da loja." },
  estoque: { title: "Controle de estoque", description: "Localize produtos e ajuste quantidades rapidamente." },
  "entrada-nfe": { title: "Entrada por NF-e", description: "Importe notas e vincule os itens ao catálogo." },
  baixas: { title: "Baixa de estoque", description: "Retire itens do estoque por consumo ou avaria e registre o motivo / destino." },
  importar: { title: "Planilhas", description: "Importe, exporte e atualize produtos em massa." },
  fotos: { title: "Fotos dos produtos", description: "Encontre e vincule imagens aos itens do catálogo." },
  categorias: { title: "Categorias", description: "Organize categorias e subcategorias da loja." },
  membros: {
    title: "Clientes e membros",
    description: "Todo cadastro entra como cliente. Libere aqui quem vira membro.",
  },
  cursos: { title: "Cursos", description: "Publique cursos, aulas e materiais para membros." },
  modelos: { title: "Modelos de impressora", description: "Cadastre os modelos disponíveis para membros." },
  banners: { title: "Imagens do site", description: "Atualize logomarca, banners e fotos das páginas." },
  marcas: { title: "Marcas parceiras", description: "Cadastre e organize as marcas exibidas no site." },
  regras: { title: "Regras de preço", description: "Configure descontos e condições comerciais." },
  taxas: { title: "Taxas", description: "Defina os acréscimos aplicados ao parcelamento." },
  rodape: { title: "Rodapé", description: "Atualize contatos, links e dados institucionais." },
};

type FormState = {
  id: string | null;
  slug: string;
  name: string;
  brand: string;
  brandId: string;
  category: string;
  subcategory: string;
  subtitle: string;
  description: string;
  price: string;
  old_price: string;
  image_key: string;
  image_url: string | null;
  badge: string;
  stock: string;
  active: boolean;
  backorder: boolean;
  use_cases: string;
  specs: string;
  installments: string;
};

const emptyForm: FormState = {
  id: null,
  slug: "",
  name: "",
  brand: "",
  brandId: "",
  category: "impressoras",
  subcategory: "",
  subtitle: "",
  description: "",
  price: "0",
  old_price: "",
  image_key: "printer-1",
  image_url: null,
  badge: "",
  stock: "0",
  active: true,
  backorder: false,
  use_cases: "",
  specs: "",
  installments: "",
};

function slugifyPart(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildAutoSlug(name: string, brand: string) {
  return [slugifyPart(name), slugifyPart(brand)].filter(Boolean).join("-").slice(0, 120);
}

function toNumberBR(raw: string) {
  const cleaned = raw.replace(/[^\d,.-]/g, "").trim();
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(",") && cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(/,/g, "");
  return Number(normalized) || 0;
}

function parseInstallments(raw: string) {
  return raw
    .split("\n")
    .map((line) => line.split("|"))
    .filter((parts) => parts.length >= 2)
    .map((parts) => {
      const months = Math.round(toNumberBR(parts[0] ?? ""));
      const installment = toNumberBR(parts[1] ?? "");
      const total = parts[2] ? toNumberBR(parts[2]) : months * installment;
      return { months, installment, total };
    })
    .filter((p) => p.months >= 2 && p.months <= 48 && p.installment > 0);
}

function AdminPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [stockSearch, setStockSearch] = useState("");
  const [stockView, setStockView] = useState<"all" | "low" | "out">("all");
  const [form, setForm] = useState<FormState | null>(null);
  const [customerForm, setCustomerForm] = useState<CustomerForm | null>(null);
  const [memberForm, setMemberForm] = useState<MemberForm | null>(null);
  const [memberSearch, setMemberSearch] = useState("");
  const [customerStatus, setCustomerStatus] = useState<CustomerStatusFilter>(defaultCustomerStatusFilter);
  const [memberView, setMemberView] = useState<
    "all" | "clients" | "members" | "admins" | "sellers" | "telesales"
  >("all");
  const [sellerForm, setSellerForm] = useState<SellerForm | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [filters, setFilters] = useState({
    text: "",
    brand: "all",
    category: "all",
    subcategory: "all",
    status: "all",
    priceMin: "",
    priceMax: "",
    stockMin: "",
    stockMax: "",
  });

  const { categories: categoryList } = useCategories();
  const { all: subcategoryList } = useSubcategories();

  const backorderSource = (category: string, subcategory: string) => {
    if (categoryList.find((c) => c.slug === category)?.backorder) return `categoria ${categoryList.find((c) => c.slug === category)?.name}`;
    const sub = subcategoryList.find((s) => s.category_slug === category && s.slug === subcategory);
    if (sub?.backorder) return `subcategoria ${sub.name}`;
    return null;
  };

  const overview = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => adminOverview(),
    retry: false,
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  };

  const save = useMutation({
    mutationFn: (input: { id: string | null; values: unknown }) =>
      saveProduct({ data: input } as never),
    onSuccess: () => {
      toast.success("Produto salvo");
      setForm(null);
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao salvar", { description: e.message }),
  });

  const quick = useMutation({
    mutationFn: (input: { id: string; price?: number; stock?: number; active?: boolean; backorder?: boolean }) =>
      quickUpdateProduct({ data: input } as never),
    onSuccess: refresh,
    onError: (e: Error) => toast.error("Erro ao atualizar", { description: e.message }),
  });

  const removeProduct = useMutation({
    mutationFn: (input: { id: string }) => deleteProduct({ data: input } as never),
    onSuccess: () => {
      toast.success("Produto removido");
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao remover", { description: e.message }),
  });

  const [editingOrder, setEditingOrder] = useState<EditableOrder | null>(null);
  const [exportingOrder, setExportingOrder] = useState<ExportableOrder | null>(null);

  const orderStatus = useMutation({
    mutationFn: (input: { id: string; status: string }) =>
      updateOrderStatus({ data: input } as never),
    onSuccess: () => {
      toast.success("Status atualizado");
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao atualizar", { description: e.message }),
  });

  const membership = useMutation({
    mutationFn: (input: {
      userId: string;
      active: boolean;
      printerModelId?: string | null;
      printerModelIds?: string[];
    }) =>
      setMembership({ data: input } as never),
    onSuccess: () => {
      toast.success("Acesso atualizado");
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao atualizar acesso", { description: e.message }),
  });

  const memberAdmin = useMutation({
    mutationFn: (input: { userId: string; isAdmin: boolean }) =>
      setMemberAdmin({ data: input } as never),
    onSuccess: (_r, input) => {
      toast.success(input.isAdmin ? "Acesso de administrador concedido" : "Acesso de administrador removido");
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao alterar administrador", { description: e.message }),
  });

  const memberSeller = useMutation({
    mutationFn: (input: { userId: string; isSeller: boolean }) => setMemberSeller({ data: input }),
    onSuccess: (_r, input) => {
      toast.success(input.isSeller ? "Agora é vendedor (com acesso ao painel)" : "Removido dos vendedores");
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao alterar vendedor", { description: e.message }),
  });

  const newSeller = useMutation({
    mutationFn: (input: SellerForm) => createSeller({ data: input }),
    onSuccess: () => {
      toast.success("Vendedor criado", { description: "Ele já pode entrar com o e-mail e a senha." });
      setSellerForm(null);
      setMemberView("sellers");
      refresh();
    },
    onError: (e: Error) => toast.error("Não foi possível criar o vendedor", { description: e.message }),
  });

  const memberProfile = useMutation({
    mutationFn: (input: {
      userId: string;
      fullName: string;
      phone: string;
      email: string;
      notes: string;
    }) => updateMemberProfile({ data: input } as never),
    onSuccess: () => {
      toast.success("Cadastro do membro atualizado");
      setMemberForm(null);
      refresh();
    },
    onError: (e: Error) => toast.error("Erro ao salvar cadastro", { description: e.message }),
  });

  const memberPassword = useMutation({
    mutationFn: (input: { userId: string; password: string }) =>
      setMemberPassword({ data: input } as never),
    onSuccess: () => {
      toast.success("Nova senha definida");
      setMemberForm((prev) => (prev ? { ...prev, password: "" } : prev));
    },
    onError: (e: Error) => toast.error("Erro ao definir senha", { description: e.message }),
  });

  const memberReset = useMutation({
    mutationFn: (input: { email: string }) =>
      sendMemberPasswordReset({
        data: {
          email: input.email,
          redirectTo: typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined,
        },
      } as never),
    onSuccess: () => toast.success("E-mail de redefinição enviado"),
    onError: (e: Error) => toast.error("Erro ao enviar e-mail", { description: e.message }),
  });

  const siteImages = useQuery(siteImagesQueryOptions);
  const brandsQuery = useQuery({
    queryKey: ["admin-brands"],
    queryFn: () => adminListBrands(),
    retry: false,
  });
  const brandList = useMemo(
    () =>
      ((brandsQuery.data ?? []) as { id: string; name: string }[])
        .map((b) => ({ id: b.id, name: b.name }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [brandsQuery.data],
  );
  const printerModels = useQuery({
    queryKey: ["printer-models"],
    queryFn: () => listPrinterModels(),
    retry: false,
  });
  // Clientes cadastrados só pelo televendas (sem conta no site).
  const unifiedCustomers = useQuery({
    queryKey: ["admin-customers"],
    queryFn: () => listCustomers(),
    enabled: activeSection === "membros",
  });
  const visibleUnifiedCustomers = filterCustomersByStatus(unifiedCustomers.data ?? [], customerStatus);
  const teleOnlyCustomers = visibleUnifiedCustomers.filter((c) => c.source === "televendas");

  const customerStatusMutation = useMutation({
    mutationFn: (input: { customerId?: string | undefined; userId?: string | undefined; active: boolean; name: string }) =>
      setCustomerActive({
        data: { customerId: input.customerId, userId: input.userId, active: input.active },
      } as never),
    onSuccess: (_result, input) => {
      toast.success(input.active ? "Cliente reativado" : "Cliente inativado", {
        description: input.active
          ? `${input.name} voltou a aparecer entre os clientes ativos.`
          : `${input.name} ficou disponível no filtro de clientes inativos.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
      void queryClient.invalidateQueries({ queryKey: ["telesales-customers"] });
    },
    onError: (error: Error) => toast.error("Erro ao alterar a situação do cliente", { description: error.message }),
  });

  const toggleCustomerStatus = (customer: UnifiedCustomer) => {
    if (
      customer.active &&
      !window.confirm(`Inativar ${customer.name}? O cadastro e o histórico serão preservados.`)
    ) {
      return;
    }
    customerStatusMutation.mutate({
      customerId: customer.customerId ?? undefined,
      userId: customer.userId ?? undefined,
      active: !customer.active,
      name: customer.name,
    });
  };

  const banner = useMutation({
    mutationFn: (input: { key: string; url: string | null }) =>
      setSiteImage({ data: input } as never),
    onSuccess: () => {
      toast.success("Banner atualizado");
      void queryClient.invalidateQueries({ queryKey: ["site-images"] });
    },
    onError: (e: Error) => toast.error("Erro ao atualizar banner", { description: e.message }),
  });

  const data = overview.data;
  const totals = useMemo(() => {
    const orders = data?.orders ?? [];
    return {
      revenue: orders
        .filter((o) => o.status !== "cancelado")
        .reduce((s, o) => s + Number(o.total), 0),
      pending: orders.filter((o) => o.status === "pendente").length,
      lowStock: (data?.products ?? []).filter((p) => p.stock <= 3).length,
      members: (data?.memberships ?? []).filter((m) => m.active).length,
    };
  }, [data]);

  const allProducts = data?.products ?? [];

  // Filtros de vendas compartilhados entre Visão geral e Pedidos.
  const [salesFilters, setSalesFilters] = useState<SalesFilters>(defaultSalesFilters);
  const salesOrders = useMemo(() => (data?.orders ?? []) as unknown as SalesOrder[], [data]);
  const salesProducts = useMemo<ProductInfo[]>(
    () =>
      (data?.products ?? []).map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        category: p.category,
        subcategory: p.subcategory,
      })),
    [data],
  );
  const salesLookups = useMemo<SalesLookups>(
    () => ({
      sellers: (data?.profiles ?? [])
        .filter((profile) => (data?.sellerIds ?? []).includes(profile.id))
        .map((profile) => ({ id: profile.id, name: profile.full_name?.trim() || profile.email || "Vendedor" })),
      categories: categoryList.map((c) => ({ value: c.slug, label: c.name })),
      subcategories: subcategoryList.map((s) => ({
        value: s.slug,
        label: s.name,
        category: s.category_slug,
      })),
      categoryName: (slug) => categoryList.find((c) => c.slug === slug)?.name ?? slug,
      subcategoryName: (slug, category) =>
        subcategoryList.find((s) => s.slug === slug && s.category_slug === category)?.name ?? slug,
    }),
    [categoryList, subcategoryList, data],
  );
  const filteredSalesOrders = useMemo(
    () => filterOrders(salesOrders, salesProducts, salesFilters),
    [salesOrders, salesProducts, salesFilters],
  );
  // Pedidos only: orders with no sale recorded in Conta Azul yet.
  const [onlyNotSentToContaAzul, setOnlyNotSentToContaAzul] = useState(false);
  const contaAzulSyncs = useContaAzulOrderSyncs();
  const pedidosOrders = useMemo(
    () => onlyNotSentToContaAzul && contaAzulSyncs.data
      ? ordersNotSentToContaAzul(filteredSalesOrders, contaAzulSyncs.data)
      : filteredSalesOrders,
    [onlyNotSentToContaAzul, contaAzulSyncs.data, filteredSalesOrders],
  );

  const brandOptions = useMemo(
    () => Array.from(new Set(allProducts.map((p) => p.brand).filter(Boolean))).sort(),
    [allProducts],
  );

  const filteredProducts = useMemo(() => {
    const text = filters.text.trim().toLowerCase();
    const priceMin = filters.priceMin === "" ? null : Number(filters.priceMin);
    const priceMax = filters.priceMax === "" ? null : Number(filters.priceMax);
    const stockMin = filters.stockMin === "" ? null : Number(filters.stockMin);
    const stockMax = filters.stockMax === "" ? null : Number(filters.stockMax);

    return allProducts.filter((p) => {
      if (filters.brand !== "all" && p.brand !== filters.brand) return false;
      if (filters.category !== "all" && p.category !== filters.category) return false;
      if (filters.subcategory !== "all") {
        const wanted = filters.subcategory === "none" ? "" : filters.subcategory;
        if ((p.subcategory ?? "") !== wanted) return false;
      }
      if (filters.status === "active" && !p.active) return false;
      if (filters.status === "inactive" && p.active) return false;
      if (text) {
        const haystack = [p.name, p.slug, p.subtitle, p.description, p.brand, p.badge]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(text)) return false;
      }
      const price = Number(p.price);
      if (priceMin !== null && !Number.isNaN(priceMin) && price < priceMin) return false;
      if (priceMax !== null && !Number.isNaN(priceMax) && price > priceMax) return false;
      if (stockMin !== null && !Number.isNaN(stockMin) && p.stock < stockMin) return false;
      if (stockMax !== null && !Number.isNaN(stockMax) && p.stock > stockMax) return false;
      return true;
    });
  }, [allProducts, filters]);

  const stockProducts = useMemo(() => {
    const text = stockSearch.trim().toLowerCase();
    return allProducts.filter((product) => {
      if (stockView === "out" && product.stock !== 0) return false;
      if (stockView === "low" && (product.stock === 0 || product.stock > 3)) return false;
      if (!text) return true;
      return [product.name, product.brand, product.slug]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [allProducts, stockSearch, stockView]);


  const isCurrentSeller = Boolean(
    data?.currentUserId && (data?.sellerIds ?? []).includes(data.currentUserId),
  );
  const pickingQueue = useMemo(
    () =>
      ((data?.orders ?? []) as unknown as PickingOrderRow[]).filter(
        (o) =>
          (PICKABLE_ORDER_STATUSES as readonly string[]).includes(o.status) &&
          !o.picker_id &&
          o.picking_status !== "separado",
      ).length,
    [data],
  );
  // Vendedor abre o painel direto na tela de separação.
  const [sellerLanded, setSellerLanded] = useState(false);
  useEffect(() => {
    if (!sellerLanded && isCurrentSeller) {
      setSellerLanded(true);
      setActiveSection("separacao");
    }
  }, [isCurrentSeller, sellerLanded]);

  if (overview.isError) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="text-2xl font-bold">Acesso restrito</h1>
        <p className="mt-3 text-muted-foreground">
          Esta área é exclusiva para administradores da SOS.3D.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => navigate({ to: "/portal" })}>
          Voltar ao portal
        </Button>
      </div>
    );
  }

  if (overview.isLoading) {
    return <div className="container-page py-24 text-muted-foreground">Carregando painel…</div>;
  }

  function openEdit(p: NonNullable<typeof data>["products"][number]) {
    setSlugTouched(true);
    setForm({
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      brandId: p.brand_id ?? "",
      category: p.category as FormState["category"],
      subcategory: p.subcategory ?? "",
      subtitle: p.subtitle ?? "",
      description: p.description ?? "",
      price: String(p.price),
      old_price: p.old_price != null ? String(p.old_price) : "",
      image_key: p.image_key,
      image_url: p.image_url ?? null,
      badge: p.badge ?? "",
      stock: String(p.stock),
      active: p.active,
      backorder: Boolean((p as { backorder?: boolean }).backorder),
      use_cases: (p.use_cases ?? []).join(", "),
      specs: Array.isArray(p.specs)
        ? (p.specs as { label: string; value: string }[])
            .map((s) => `${s.label} | ${s.value}`)
            .join("\n")
        : "",
      installments: Array.isArray(p.installments)
        ? (p.installments as { months: number; installment: number; total: number }[])
            .map((i) => `${i.months} | ${i.installment} | ${i.total}`)
            .join("\n")
        : "",
    });
  }

  function submitForm() {
    if (!form) return;
    if (!form.brandId) {
      toast.error("Selecione a marca do produto");
      return;
    }
    save.mutate({
      id: form.id,
      values: {
        slug: form.slug.trim() || buildAutoSlug(form.name, form.brand),
        name: form.name.trim(),
        brand: form.brand.trim(),
        brand_id: form.brandId,
        category: form.category,
        subcategory: form.subcategory,
        subtitle: form.subtitle.trim(),
        description: form.description.trim(),
        price: Number(form.price) || 0,
        old_price: form.old_price ? Number(form.old_price) : null,
        image_key: form.image_key,
        image_url: form.image_url,
        badge: form.badge.trim() || null,
        stock: Number(form.stock) || 0,
        active: form.active,
        backorder: form.backorder,
        use_cases: form.use_cases
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        specs: form.specs
          .split("\n")
          .map((line) => line.split("|"))
          .filter((parts) => parts.length >= 2)
          .map((parts) => ({
            label: (parts[0] ?? "").trim(),
            value: parts.slice(1).join("|").trim(),
          })),
        installments: parseInstallments(form.installments),
      },
    });
  }

  function selectSection(section: AdminSection) {
    setActiveSection(section);
    setMobileMenuOpen(false);
  }

  function newProduct() {
    setSlugTouched(false);
    setForm({ ...emptyForm });
  }

  const menu = (
    <nav aria-label="Menu administrativo" className="space-y-5">
      {adminGroups.map((group) => (
        <div key={group.label}>
          <p className="mb-1 px-3 text-xs font-semibold uppercase text-muted-foreground">
            {group.label}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => (
              <Button
                key={item.value}
                type="button"
                variant="ghost"
                onClick={() => selectSection(item.value)}
                className={cn(
                  "h-10 w-full justify-start gap-3 px-3 font-medium",
                  activeSection === item.value && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                )}
              >
                <item.icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.value === "pedidos" && totals.pending > 0 && (
                  <Badge variant="secondary" className="ml-auto">{totals.pending}</Badge>
                )}
                {item.value === "separacao" && pickingQueue > 0 && (
                  <Badge variant="secondary" className="ml-auto">{pickingQueue}</Badge>
                )}
                {item.value === "estoque" && totals.lowStock > 0 && (
                  <Badge variant="secondary" className="ml-auto">{totals.lowStock}</Badge>
                )}
              </Button>
            ))}
          </div>
        </div>
      ))}
      <Button asChild variant="ghost" className="h-10 w-full justify-start gap-3 px-3"><Link to="/integracoes"><Settings className="size-4 shrink-0" />Integrações · Conta Azul</Link></Button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b border-border bg-background">
        <div className="flex h-14 w-full items-center justify-between gap-3 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-brand text-sm font-bold text-brand-foreground">3D</span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold">SOS.3D Admin</h1>
              <p className="hidden text-xs text-muted-foreground sm:block">Gestão da loja</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/">Ver loja</Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="hidden md:inline-flex">
              <Link to="/portal">Portal de membros</Link>
            </Button>
            <Button variant="cta" size="sm" onClick={newProduct}>
              <Plus /> <span className="hidden sm:inline">Novo produto</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="w-full px-4 py-5 md:px-6 md:py-6">
        <Tabs value={activeSection} onValueChange={(value) => setActiveSection(value as AdminSection)}>
        <TabsList className="sr-only">
          {Object.keys(sectionCopy).map((value) => (
            <TabsTrigger key={value} value={value}>{sectionCopy[value as AdminSection].title}</TabsTrigger>
          ))}
        </TabsList>

        <div className="grid min-w-0 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="hidden max-h-[calc(100vh-6.5rem)] self-start overflow-y-auto rounded-lg border border-border bg-card p-3 lg:sticky lg:top-5 lg:block">
            {menu}
          </aside>

          <main className="min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold">{sectionCopy[activeSection].title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{sectionCopy[activeSection].description}</p>
              </div>
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="lg:hidden" aria-label="Abrir menu administrativo">
                    <Menu className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="overflow-y-auto p-4">
                  <SheetHeader className="mb-5 border-b border-border pb-4">
                    <SheetTitle>Menu administrativo</SheetTitle>
                  </SheetHeader>
                  {menu}
                </SheetContent>
              </Sheet>
            </div>

            <TabsContent value="overview" className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={() => selectSection("televendas")}>
                  <ShoppingCart className="size-4 text-tech" /> Nova venda
                </Button>
                <Button variant="outline" size="sm" className="gap-2" onClick={newProduct}>
                  <Plus className="size-4 text-tech" /> Novo produto
                </Button>
                <Button variant="outline" size="sm" className="gap-2" onClick={() => selectSection("entrada-nfe")}>
                  <Truck className="size-4 text-tech" /> Entrada por NF-e
                </Button>
                <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setSalesFilters({ ...defaultSalesFilters, period: "all", status: "pendente" });
                      selectSection("pedidos");
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 hover:bg-secondary"
                  >
                    <ReceiptText className="size-4 text-tech" /> {totals.pending} pedido(s) pendente(s)
                  </button>
                  <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5">
                    <Boxes className="size-4 text-tech" /> {totals.lowStock} com estoque baixo
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5">
                    <Users className="size-4 text-tech" /> {totals.members} membros ativos
                  </span>
                </div>
              </div>
              <SalesFiltersBar
                filters={salesFilters}
                onChange={setSalesFilters}
                orders={salesOrders}
                products={salesProducts}
                lookups={salesLookups}
              />
              <SalesOverview
                orders={salesOrders}
                products={salesProducts}
                filters={salesFilters}
                onChange={setSalesFilters}
                lookups={salesLookups}
              />
              <div className="flex justify-end">
                <Button variant="tech" onClick={() => selectSection("pedidos")}>
                  <CircleDollarSign className="size-4" /> Ver {filteredSalesOrders.length} pedido(s) com esses filtros
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="produtos" className="mt-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="relative min-w-0">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="Buscar por nome, marca ou descrição"
                    value={filters.text}
                    onChange={(e) => setFilters((current) => ({ ...current, text: e.target.value }))}
                  />
                </div>
                <Button variant="outline" onClick={() => setFiltersOpen((open) => !open)}>
                  Filtros <ChevronDown className={cn("size-4 transition-transform", filtersOpen && "rotate-180")} />
                </Button>
                <Button variant="cta" onClick={newProduct}><Plus /> Adicionar produto</Button>
              </div>

              {filtersOpen && (
                <div className="rounded-lg border border-border bg-card p-4">
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <Label className="text-xs">Marca</Label>
                <Select
                  value={filters.brand}
                  onValueChange={(brand) => setFilters((f) => ({ ...f, brand }))}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as marcas</SelectItem>
                    {brandOptions.map((b) => (
                      <SelectItem key={b} value={b}>
                        {b}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Categoria</Label>
                <Select
                  value={filters.category}
                  onValueChange={(category) => setFilters((f) => ({ ...f, category }))}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as categorias</SelectItem>
                    {categoryList.map((c) => (
                      <SelectItem key={c.slug} value={c.slug}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Subcategoria</Label>
                <Select
                  value={filters.subcategory}
                  onValueChange={(subcategory) => setFilters((f) => ({ ...f, subcategory }))}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as subcategorias</SelectItem>
                    <SelectItem value="none">Sem subcategoria</SelectItem>
                    {subcategoryList
                      .filter(
                        (s) => filters.category === "all" || s.category_slug === filters.category,
                      )
                      .map((s) => (
                        <SelectItem key={s.id} value={s.slug}>
                          {s.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Preço mínimo (R$)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="mt-1 h-9"
                    value={filters.priceMin}
                    onChange={(e) => setFilters((f) => ({ ...f, priceMin: e.target.value }))}
                  />
                </div>
                <div>
                  <Label className="text-xs">Preço máximo (R$)</Label>
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    className="mt-1 h-9"
                    value={filters.priceMax}
                    onChange={(e) => setFilters((f) => ({ ...f, priceMax: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Estoque mín.</Label>
                  <Input
                    type="number"
                    min={0}
                    className="mt-1 h-9"
                    value={filters.stockMin}
                    onChange={(e) => setFilters((f) => ({ ...f, stockMin: e.target.value }))}
                  />
                </div>
                <div>
                  <Label className="text-xs">Estoque máx.</Label>
                  <Input
                    type="number"
                    min={0}
                    className="mt-1 h-9"
                    value={filters.stockMax}
                    onChange={(e) => setFilters((f) => ({ ...f, stockMax: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Situação</Label>
                <Select
                  value={filters.status}
                  onValueChange={(status) => setFilters((f) => ({ ...f, status }))}
                >
                  <SelectTrigger className="mt-1 h-9">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="active">Somente ativos</SelectItem>
                    <SelectItem value="inactive">Somente inativos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
                    <div className="flex items-end justify-between gap-3">
                      <p className="pb-2 text-xs text-muted-foreground">
                        {filteredProducts.length} de {allProducts.length} produtos
                      </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mb-1"
                  onClick={() =>
                    setFilters({
                      text: "",
                      brand: "all",
                      category: "all",
                      subcategory: "all",
                      status: "all",
                      priceMin: "",
                      priceMax: "",
                      stockMin: "",
                      stockMax: "",
                    })
                  }
                >
                  Limpar filtros
                </Button>
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-lg border border-border bg-card">
                <div className="hidden grid-cols-[minmax(260px,1fr)_140px_110px_100px_108px] gap-3 border-b border-border bg-muted/50 px-4 py-3 text-xs font-semibold uppercase text-muted-foreground xl:grid">
                  <span>Produto</span><span>Preço (R$)</span><span>Estoque</span><span>Situação</span><span className="text-right">Ações</span>
                </div>

                {filteredProducts.length === 0 && (
                  <p className="p-6 text-center text-sm text-muted-foreground">Nenhum produto encontrado com os filtros atuais.</p>
                )}

                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className="grid gap-4 border-b border-border p-4 last:border-b-0 xl:grid-cols-[minmax(260px,1fr)_140px_110px_100px_108px] xl:items-center"
                  >
                    <div className="grid min-w-0 grid-cols-[48px_minmax(0,1fr)] items-center gap-3">
                      <img
                        src={imageFor(product.image_key, product.image_url)}
                        alt=""
                        className="size-12 rounded-md border border-border bg-muted object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{product.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[product.brand, categoryList.find((category) => category.slug === product.category)?.name].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs xl:sr-only">Preço (R$)</Label>
                      <Input
                        aria-label={`Preço em reais de ${product.name}`}
                        type="number"
                        step="0.01"
                        min={0}
                        defaultValue={String(product.price)}
                        className="mt-1 h-9 xl:mt-0"
                        onBlur={(event) => {
                          const price = Number(event.target.value);
                          if (price !== Number(product.price)) quick.mutate({ id: product.id, price });
                        }}
                      />
                    </div>
                    <div>
                      <Label className="text-xs xl:sr-only">Estoque</Label>
                      <Input
                        aria-label={`Estoque de ${product.name}`}
                        type="number"
                        min={0}
                        defaultValue={String(product.stock)}
                        className={cn(
                          "mt-1 h-9 xl:mt-0",
                          product.stock === 0 && "border-destructive text-destructive",
                          product.stock > 0 && product.stock <= 3 && "border-warning text-warning",
                        )}
                        onBlur={(event) => {
                          const stock = Number(event.target.value);
                          if (stock !== product.stock) quick.mutate({ id: product.id, stock });
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={product.active} onCheckedChange={(active) => quick.mutate({ id: product.id, active })} />
                      <span className="text-xs text-muted-foreground">{product.active ? "Ativo" : "Inativo"}</span>
                    </div>
                    {(() => {
                      const own = Boolean((product as { backorder?: boolean }).backorder);
                      const inherited = backorderSource(product.category, (product as { subcategory?: string }).subcategory ?? "");
                      return (
                        <div className="flex flex-wrap items-center gap-2 xl:col-span-full">
                          <Switch
                            checked={own}
                            onCheckedChange={(backorder) => quick.mutate({ id: product.id, backorder })}
                            aria-label={`Venda por encomenda de ${product.name}`}
                          />
                          <span className="text-xs text-muted-foreground">Encomenda no produto</span>
                          <span className={cn("rounded-full border px-2 py-0.5 text-xs", own || inherited ? "border-tech text-tech" : "border-border text-muted-foreground")}>
                            {own ? "Valendo: produto" : inherited ? `Valendo: herdado da ${inherited}` : "Sem encomenda — some sem estoque"}
                          </span>
                        </div>
                      );
                    })()}
                    <div className="flex justify-end gap-1">
                      <Button variant="outline" size="icon" aria-label={`Editar ${product.name}`} onClick={() => openEdit(product)}><Pencil /></Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remover ${product.name}`}
                        onClick={() => {
                          if (window.confirm(`Remover ${product.name}?`)) removeProduct.mutate({ id: product.id });
                        }}
                      ><Trash2 /></Button>
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="estoque" className="mt-6 space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <Button type="button" variant="outline" onClick={() => setStockView("all")} className={cn("h-auto justify-start rounded-lg p-4 text-left", stockView === "all" && "border-primary bg-primary/5")}>
                  <span>
                  <p className="text-sm text-muted-foreground">Todos os produtos</p>
                  <p className="mt-1 text-2xl font-bold">{allProducts.length}</p>
                  </span>
                </Button>
                <Button type="button" variant="outline" onClick={() => setStockView("low")} className={cn("h-auto justify-start rounded-lg p-4 text-left", stockView === "low" && "border-warning bg-warning/5")}>
                  <span>
                  <p className="text-sm text-muted-foreground">Estoque baixo</p>
                  <p className="mt-1 text-2xl font-bold">{allProducts.filter((product) => product.stock > 0 && product.stock <= 3).length}</p>
                  </span>
                </Button>
                <Button type="button" variant="outline" onClick={() => setStockView("out")} className={cn("h-auto justify-start rounded-lg p-4 text-left", stockView === "out" && "border-destructive bg-destructive/5")}>
                  <span>
                  <p className="text-sm text-muted-foreground">Sem estoque</p>
                  <p className="mt-1 text-2xl font-bold">{allProducts.filter((product) => product.stock === 0).length}</p>
                  </span>
                </Button>
              </div>

              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <div className="relative min-w-0">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Buscar produto ou marca" value={stockSearch} onChange={(event) => setStockSearch(event.target.value)} />
                </div>
                <Button variant="outline" onClick={() => selectSection("entrada-nfe")}><Truck /> Entrada NF-e</Button>
                <Button variant="outline" onClick={() => selectSection("importar")}><FileSpreadsheet /> Planilha</Button>
              </div>

              <div className="overflow-hidden rounded-lg border border-border bg-card">
                <div className="hidden grid-cols-[minmax(260px,1fr)_120px_120px] gap-3 border-b border-border bg-muted/50 px-4 py-3 text-xs font-semibold uppercase text-muted-foreground md:grid">
                  <span>Produto</span><span>Situação</span><span>Quantidade</span>
                </div>
                {stockProducts.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Nenhum produto nesta situação.</p>}
                {stockProducts.map((product) => (
                  <div key={product.id} className="grid gap-3 border-b border-border p-4 last:border-b-0 md:grid-cols-[minmax(260px,1fr)_120px_120px] md:items-center">
                    <div className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)] items-center gap-3">
                      <img src={imageFor(product.image_key, product.image_url)} alt="" className="size-11 rounded-md border border-border bg-muted object-cover" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{product.name}</p>
                        <p className="truncate text-xs text-muted-foreground">{product.brand}</p>
                      </div>
                    </div>
                    <div>
                      {product.stock === 0 ? <Badge variant="destructive">Sem estoque</Badge> : product.stock <= 3 ? <Badge variant="secondary">Estoque baixo</Badge> : <Badge variant="outline">Disponível</Badge>}
                    </div>
                    <div>
                      <Label className="text-xs md:sr-only">Quantidade</Label>
                      <Input
                        aria-label={`Quantidade em estoque de ${product.name}`}
                        type="number"
                        min={0}
                        defaultValue={String(product.stock)}
                        className={cn("mt-1 h-9 md:mt-0", product.stock === 0 && "border-destructive", product.stock > 0 && product.stock <= 3 && "border-warning")}
                        onBlur={(event) => {
                          const stock = Number(event.target.value);
                          if (stock !== product.stock) quick.mutate({ id: product.id, stock });
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </TabsContent>

        <TabsContent value="fotos" className="mt-6">
          <ProductPhotosAdmin
            products={(data?.products ?? []) as never}
            onUpdated={refresh}
          />
        </TabsContent>

        <TabsContent value="categorias" className="mt-6">
          <CategoriesAdmin />
        </TabsContent>

        <TabsContent value="importar" className="mt-6">
          <ProductsImport products={(data?.products ?? []) as never} />
        </TabsContent>

        <TabsContent value="entrada-nfe" className="mt-6">
          <NfeImport
            products={(data?.products ?? []) as never}
            onImported={() => {
              queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
              queryClient.invalidateQueries({ queryKey: ["products"] });
            }}
          />
        </TabsContent>

        <TabsContent value="carrinhos" className="mt-6">
          <AbandonedCartsAdmin />
        </TabsContent>

        <TabsContent value="baixas" className="mt-6">
          <StockWithdrawalAdmin
            products={(data?.products ?? []).map((p) => ({
              id: p.id,
              slug: p.slug,
              name: p.name,
              brand: p.brand,
              stock: p.stock,
            }))}
            onSaved={() => {
              queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
              queryClient.invalidateQueries({ queryKey: ["products"] });
            }}
          />
        </TabsContent>

        <TabsContent value="assistencia" className="mt-6">
          <ServiceAdmin />
        </TabsContent>
        <TabsContent value="consignacao" className="mt-6">
          <ConsignmentAdmin />
        </TabsContent>
        <TabsContent value="orcamentos" className="mt-6">
          <QuotesAdmin onNewQuote={() => selectSection("televendas")} />
        </TabsContent>

        <TabsContent value="televendas" className="mt-6">
          <TeleSalesAdmin
            products={(data?.products ?? []).map((p) => ({
              slug: p.slug,
              name: p.name,
              brand: p.brand,
              brandId: p.brand_id,
              category: p.category,
              installments: Array.isArray(p.installments) ? p.installments as { months: number; installment: number; total: number }[] : [],
              price: Number(p.price),
              stock: p.stock,
              active: p.active,
            }))}
          />
        </TabsContent>

        <TabsContent value="nfe" className="mt-6">
          <NfeEmissao />
        </TabsContent>

        <TabsContent value="separacao" className="mt-6">
          <SellerPickingAdmin
            orders={(data?.orders ?? []) as unknown as PickingOrderRow[]}
            products={allProducts}
            currentUserId={data?.currentUserId ?? ""}
            isSeller={isCurrentSeller}
            isAdmin
            onChanged={refresh}
            onOpenMembers={() => {
              setMemberView("sellers");
              selectSection("membros");
            }}
          />
        </TabsContent>

        <TabsContent value="pedidos" className="mt-6 space-y-3">
          <SalesFiltersBar
            filters={salesFilters}
            onChange={setSalesFilters}
            orders={salesOrders}
            products={salesProducts}
            lookups={salesLookups}
          />
          <div className="flex min-h-9 items-center gap-2 rounded-lg border border-border bg-card px-4 py-2">
            <Checkbox
              id="orders-not-sent-conta-azul"
              checked={onlyNotSentToContaAzul}
              disabled={!contaAzulSyncs.data}
              onCheckedChange={(checked) => setOnlyNotSentToContaAzul(checked === true)}
            />
            <Label htmlFor="orders-not-sent-conta-azul">Somente não enviados à Conta Azul</Label>
            {contaAzulSyncs.isError && (
              <span className="text-xs text-destructive">Não foi possível ler os envios da Conta Azul.</span>
            )}
          </div>
          <OrdersSummary orders={pedidosOrders} itemFilter={hasItemFilter(salesFilters)} />
          {(data?.orders ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum pedido registrado ainda.</p>
          ) : (
            pedidosOrders.length === 0 && (
              <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                Nenhum pedido com esses filtros.{" "}
                <button
                  type="button"
                  className="text-tech underline-offset-4 hover:underline"
                  onClick={() => { setSalesFilters({ ...defaultSalesFilters, period: "all" }); setOnlyNotSentToContaAzul(false); }}
                >
                  Ver todos os pedidos
                </button>
              </div>
            )
          )}
          {pedidosOrders.map((o) => (
            <div key={o.id} className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {o.reference} — {o.customer_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {o.customer_email} • {new Date(o.created_at).toLocaleString("pt-BR")}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge variant="secondary">{paymentLabels[o.payment_method] ?? o.payment_method}</Badge>
                    <Badge variant="outline">{orderChannel(o) === "site" ? "Site" : "Televendas"}</Badge>
                    <Badge variant="outline">{orderDelivery(o) === "coleta" ? "Coleta" : "Envio"}</Badge>
                    {o.consignment_shipment_id && <Badge variant="secondary">Vinculado à consignação</Badge>}
                    {pickingBadge(o as unknown as PickingOrderRow)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-brand">{formatBRL(Number(o.total))}</span>
                  <OrderDocumentActions
                    order={{
                      ...o,
                      items: o.order_items.map((i) => ({
                        qty: i.qty,
                        product_name: i.product_name,
                        unit_price: i.unit_price,
                        detail: (data?.products ?? []).find((p) => p.slug === i.product_slug)?.brand ?? "",
                      })),
                    }}
                  />
                  <ContaAzulOrderButton orderId={o.id} reference={o.reference} cancelled={o.status === "cancelado"} />
                  {o.consignment_shipment_id ? (
                    <Button size="sm" variant="outline" onClick={() => selectSection("consignacao")}>
                      <Boxes className="mr-1.5 size-4" /> Ver consignação
                    </Button>
                  ) : o.status !== "cancelado" && (
                    <Button size="sm" variant="outline" onClick={() => setExportingOrder(o as unknown as ExportableOrder)}>
                      <Boxes className="mr-1.5 size-4" /> Exportar p/ consignação
                    </Button>
                  )}
                  <OrderSellerSelect
                    orderId={o.id}
                    reference={o.reference}
                    sellerId={o.seller_id}
                    sellerName={o.seller_name}
                    sellers={salesLookups.sellers}
                    onChanged={refresh}
                  />
                  {o.status === "pendente" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingOrder(o as unknown as EditableOrder)}
                    >
                      <Pencil className="mr-1.5 h-4 w-4" /> Editar itens
                    </Button>
                  )}
                  <Select
                    value={o.status}
                    onValueChange={(status) =>
                      orderStatus.mutate({
                        id: o.id,
                        status: status as (typeof statusOptions)[number],
                      })
                    }
                  >
                    <SelectTrigger className="h-9 w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((s) => (
                        <SelectItem key={s} value={s}>
                          {statusLabels[s] ?? s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <ul className="mt-3 text-sm text-muted-foreground">
                {o.order_items.map((i) => (
                  <li key={i.id}>
                    {i.qty}× {i.product_name} — {formatBRL(Number(i.unit_price))}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <OrderEditDialog
            order={editingOrder}
            products={(data?.products ?? []).map((p) => ({
              slug: p.slug,
              name: p.name,
              brand: p.brand,
              price: Number(p.price),
              stock: p.stock,
              active: p.active,
            }))}
            onClose={() => setEditingOrder(null)}
            onSaved={refresh}
          />
          <ExportOrderConsignmentDialog
            order={exportingOrder}
            onClose={() => setExportingOrder(null)}
            onChanged={refresh}
            onOpenConsignment={() => {
              setExportingOrder(null);
              selectSection("consignacao");
            }}
          />
        </TabsContent>

        <TabsContent value="membros" className="mt-6 space-y-3">
          <div className="flex flex-wrap justify-end gap-2"><Button variant="cta" onClick={() => setCustomerForm({ ...emptyCustomer })}><Plus className="size-4" />Novo cliente</Button><Button variant="outline" onClick={() => selectSection('consignacao')}><Boxes className="size-4" />Habilitar clientes para consignação</Button></div>
          {(() => {
            const profiles = (data?.profiles ?? []).filter((profile) => {
              const customer = (unifiedCustomers.data ?? []).find((c) => c.userId === profile.id);
              const active = customer?.active ?? true;
              return customerStatus === "all" || active === (customerStatus === "active");
            });
            const activeIds = new Set(
              (data?.memberships ?? []).filter((x) => x.active).map((x) => x.user_id),
            );
            const adminIds = new Set(data?.adminIds ?? []);
            const tele = teleOnlyCustomers.length;
            const counts = {
              all: profiles.length + tele,
              clients: profiles.filter((p) => !activeIds.has(p.id)).length + tele,
              members: profiles.filter((p) => activeIds.has(p.id)).length,
              admins: profiles.filter((p) => adminIds.has(p.id)).length,
              sellers: profiles.filter((p) => (data?.sellerIds ?? []).includes(p.id)).length,
            };
            const views: { key: typeof memberView; label: string; n: number }[] = [
              { key: "all", label: "Todos", n: counts.all },
              { key: "clients", label: "Clientes", n: counts.clients },
              { key: "members", label: "Membros", n: counts.members },
              { key: "admins", label: "Administradores", n: counts.admins },
              { key: "sellers", label: "Vendedores", n: counts.sellers },
              { key: "telesales", label: "Só televendas", n: tele },
            ];
            return (
              <div className="space-y-4 rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <p className="max-w-3xl text-sm text-muted-foreground">
                    Todo cadastro novo entra como <strong className="text-foreground">Cliente</strong>
                    : faz compras e acompanha pedidos. Só um administrador pode torná-lo{" "}
                    <strong className="text-foreground">Membro</strong>, liberando os cursos das
                    impressoras marcadas.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="cta"
                    onClick={() => setSellerForm({ fullName: "", email: "", phone: "", password: "" })}
                  >
                    <Plus className="size-4" /> Novo vendedor
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {views.map((v) => (
                    <Button
                      key={v.key}
                      type="button"
                      size="sm"
                      variant={memberView === v.key ? "tech" : "outline"}
                      className="rounded-full"
                      onClick={() => setMemberView(v.key)}
                    >
                      {v.label} ({v.n})
                    </Button>
                  ))}
                  <div className="w-full sm:w-52">
                    <Label htmlFor="customer-status-filter">Situação</Label>
                    <Select value={customerStatus} onValueChange={(value) => setCustomerStatus(value as CustomerStatusFilter)}>
                      <SelectTrigger id="customer-status-filter" aria-label="Filtrar clientes por situação" className="mt-1">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Somente ativos</SelectItem>
                        <SelectItem value="inactive">Somente inativos</SelectItem>
                        <SelectItem value="all">Ativos e inativos</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="relative ml-auto w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Buscar por nome, e-mail ou telefone"
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>
            );
          })()}
          {(data?.profiles ?? [])
            .filter((profile) => {
              const isMember = (data?.memberships ?? []).some(
                (x) => x.user_id === profile.id && x.active,
              );
              const isAdm = (data?.adminIds ?? []).includes(profile.id);
              const customer = (unifiedCustomers.data ?? []).find((c) => c.userId === profile.id);
              const customerIsActive = customer?.active ?? true;
              if (customerStatus !== "all" && customerIsActive !== (customerStatus === "active")) return false;
              if (memberView === "telesales") return false;
              if (memberView === "clients" && isMember) return false;
              if (memberView === "members" && !isMember) return false;
              if (memberView === "admins" && !isAdm) return false;
              if (memberView === "sellers" && !(data?.sellerIds ?? []).includes(profile.id)) return false;
              const q = memberSearch.trim().toLowerCase();
              if (!q) return true;
              return `${profile.full_name ?? ""} ${profile.email ?? ""} ${profile.phone ?? ""}`.toLowerCase().includes(q);
            })
            .map((profile) => {
            const m = (data?.memberships ?? []).find((x) => x.user_id === profile.id);
            const selectedIds = (data?.memberModels ?? [])
              .filter((x) => x.user_id === profile.id)
              .map((x) => x.printer_model_id);
            const isAdminUser = (data?.adminIds ?? []).includes(profile.id);
            const isSellerUser = (data?.sellerIds ?? []).includes(profile.id);
            const fiscalCustomer = (unifiedCustomers.data ?? []).find((c) => c.userId === profile.id);
            const isSelf = data?.currentUserId === profile.id;
            const toggleModel = (id: string, checked: boolean) => {
              const next = checked
                ? Array.from(new Set([...selectedIds, id]))
                : selectedIds.filter((x) => x !== id);
              membership.mutate({
                userId: profile.id,
                active: Boolean(m?.active),
                printerModelId: next[0] ?? null,
                printerModelIds: next,
              });
            };
            return (
              <div
                key={profile.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-4"
              >
                <div>
                  <p className="font-semibold">{profile.full_name || "Sem nome"}</p>
                  <p className="text-xs text-muted-foreground">{profile.email}</p>
                </div>
                <div className="flex flex-wrap items-start gap-4">
                  {m?.active ? (
                    <Badge className="bg-success text-primary-foreground">Membro</Badge>
                  ) : (
                    <Badge variant="secondary">Cliente</Badge>
                  )}
                  <Badge variant={fiscalCustomer?.requires_invoice ? "default" : "outline"}>
                    {fiscalCustomer?.requires_invoice ? "Precisa de nota fiscal" : "Não precisa de nota fiscal"}
                  </Badge>
                  {fiscalCustomer?.active === false && <Badge variant="destructive">Inativo</Badge>}
                  {isAdminUser && (
                    <Badge className="bg-tech text-primary-foreground">
                      <ShieldCheck className="mr-1 h-3 w-3" /> Administrador
                    </Badge>
                  )}
                  {isSellerUser && (
                    <Badge className="bg-accent text-accent-foreground">
                      <BadgeCheck className="mr-1 h-3 w-3" /> Vendedor
                    </Badge>
                  )}
                  <div className="max-w-md">
                    <Label className="text-xs">Impressoras compradas</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(printerModels.data ?? []).map((pm) => {
                        const checked = selectedIds.includes(pm.id);
                        return (
                          <Button
                            key={pm.id}
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => toggleModel(pm.id, !checked)}
                            className={cn("rounded-full text-xs", 
                              checked
                                ? "border-tech bg-tech text-primary-foreground hover:bg-tech/90"
                                : "text-muted-foreground",
                            )}
                          >
                            {pm.name}
                          </Button>
                        );
                      })}
                      {!(printerModels.data ?? []).length && (
                        <span className="text-xs text-muted-foreground">
                          Cadastre modelos na aba Modelos.
                        </span>
                      )}
                    </div>
                    {!selectedIds.length && (
                      <p className="mt-2 text-xs text-muted-foreground">Nenhum modelo definido.</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={Boolean(m?.active)}
                      disabled={membership.isPending}
                      onCheckedChange={(active) => {
                        const name = profile.full_name || profile.email || "este cliente";
                        const msg = active
                          ? `Tornar ${name} membro? Ele passa a ver os cursos das impressoras marcadas.`
                          : `Voltar ${name} para cliente? Ele perde o acesso aos cursos.`;
                        if (!window.confirm(msg)) return;
                        membership.mutate({
                          userId: profile.id,
                          active,
                          printerModelId: selectedIds[0] ?? null,
                          printerModelIds: selectedIds,
                        });
                      }}
                    />
                    <span className="text-xs text-muted-foreground">
                      Membro (libera cursos)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={isAdminUser}
                      disabled={memberAdmin.isPending || (isSelf && isAdminUser)}
                      onCheckedChange={(next) => {
                        const name = profile.full_name || profile.email || "este usuário";
                        const msg = next
                          ? `Tornar ${name} administrador? Ele terá acesso total ao painel.`
                          : `Remover o acesso de administrador de ${name}?`;
                        if (!window.confirm(msg)) return;
                        memberAdmin.mutate({ userId: profile.id, isAdmin: next });
                      }}
                    />
                    <span className="text-xs text-muted-foreground">
                      Administrador{isSelf ? " (você)" : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={isSellerUser}
                      disabled={memberSeller.isPending}
                      onCheckedChange={(next) => {
                        const name = profile.full_name || profile.email || "este usuário";
                        const msg = next
                          ? `Tornar ${name} vendedor? Ele também recebe acesso de administrador ao painel e pode pegar pedidos para separar.`
                          : `Remover ${name} dos vendedores? O acesso de administrador continua até você desligá-lo.`;
                        if (!window.confirm(msg)) return;
                        memberSeller.mutate({ userId: profile.id, isSeller: next });
                      }}
                    />
                    <span className="text-xs text-muted-foreground">Vendedor</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button variant="outline" size="sm" disabled={!fiscalCustomer} onClick={() => {
                      if (fiscalCustomer) setCustomerForm(customerToForm(fiscalCustomer));
                    }}><Pencil className="mr-2 size-4" /> Editar cadastro</Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!fiscalCustomer || customerStatusMutation.isPending}
                      onClick={() => fiscalCustomer && toggleCustomerStatus(fiscalCustomer)}
                    >
                      {fiscalCustomer?.active === false ? <UserCheck className="mr-2 size-4" /> : <UserX className="mr-2 size-4" />}
                      {fiscalCustomer?.active === false ? "Reativar cliente" : "Inativar cliente"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setMemberForm({
                          userId: profile.id,
                          fullName: profile.full_name ?? "",
                          phone: profile.phone ?? "",
                          email: profile.email ?? "",
                          notes: m?.notes ?? "",
                          password: "",
                        })
                      }
                    >
                      <Pencil className="mr-2 h-4 w-4" /> Conta e acesso
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!profile.email || memberReset.isPending}
                      onClick={() => memberReset.mutate({ email: profile.email ?? "" })}
                    >
                      Enviar redefinição de senha
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}

          {(memberView === "all" || memberView === "clients" || memberView === "telesales") &&
            teleOnlyCustomers
              .filter((c) => {
                const q = memberSearch.trim().toLowerCase();
                if (!q) return true;
                return `${c.name} ${c.email} ${c.phone} ${c.document}`.toLowerCase().includes(q);
              })
              .map((c) => (
                <div
                  key={c.key}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-4"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold">{c.name || "Sem nome"}</p>
                    <p className="text-xs text-muted-foreground">
                      {[c.email, c.phone, c.document].filter(Boolean).join(" · ") || "Sem contato"}
                    </p>
                    {(c.city || c.state) && (
                      <p className="text-xs text-muted-foreground">
                        {[c.city, c.state].filter(Boolean).join(" / ")}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-start gap-4">
                    <Badge variant="secondary">Cliente</Badge>
                    <Badge variant="outline">Televendas</Badge>
                    <Badge variant={c.requires_invoice ? "default" : "outline"}>
                      {c.requires_invoice ? "Precisa de nota fiscal" : "Não precisa de nota fiscal"}
                    </Badge>
                    {!c.active && <Badge variant="destructive">Inativo</Badge>}
                    <Button variant="outline" size="sm" onClick={() => setCustomerForm(customerToForm(c))}>
                      <Pencil className="mr-2 size-4" /> Editar cadastro
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={customerStatusMutation.isPending}
                      onClick={() => toggleCustomerStatus(c)}
                    >
                      {c.active ? <UserX className="mr-2 size-4" /> : <UserCheck className="mr-2 size-4" />}
                      {c.active ? "Inativar cliente" : "Reativar cliente"}
                    </Button>
                    <p className="max-w-xs text-xs text-muted-foreground">
                      Sem conta no site. Para virar membro, precisa criar a conta
                      {c.email ? " com este e-mail" : ""}.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveSection("televendas")}
                    >
                      <ShoppingCart className="mr-2 h-4 w-4" /> Abrir no televendas
                    </Button>
                  </div>
                </div>
              ))}
          {!unifiedCustomers.isLoading && customerStatus === "inactive" && visibleUnifiedCustomers.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Nenhum cliente inativo encontrado.
            </p>
          )}
          {unifiedCustomers.isLoading && (
            <p className="text-sm text-muted-foreground">Carregando clientes do televendas…</p>
          )}


          <CustomerRegistrationDialog form={customerForm} setForm={setCustomerForm} />
          <Dialog open={Boolean(sellerForm)} onOpenChange={(open) => !open && setSellerForm(null)}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Novo vendedor</DialogTitle>
              </DialogHeader>
              {sellerForm && (
                <form
                  className="space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    newSeller.mutate(sellerForm);
                  }}
                >
                  <p className="text-sm text-muted-foreground">
                    O vendedor entra no site com este e-mail e senha e tem acesso ao painel
                    administrativo, incluindo a tela de Separação de pedidos.
                  </p>
                  <div className="space-y-1.5">
                    <Label htmlFor="seller-name">Nome</Label>
                    <Input
                      id="seller-name"
                      required
                      value={sellerForm.fullName}
                      onChange={(e) => setSellerForm({ ...sellerForm, fullName: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="seller-email">E-mail (login)</Label>
                      <Input
                        id="seller-email"
                        type="email"
                        required
                        value={sellerForm.email}
                        onChange={(e) => setSellerForm({ ...sellerForm, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="seller-phone">Telefone</Label>
                      <Input
                        id="seller-phone"
                        value={sellerForm.phone}
                        onChange={(e) => setSellerForm({ ...sellerForm, phone: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="seller-password">Senha</Label>
                    <Input
                      id="seller-password"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={sellerForm.password}
                      onChange={(e) => setSellerForm({ ...sellerForm, password: e.target.value })}
                    />
                    <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres.</p>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={() => setSellerForm(null)}>
                      Cancelar
                    </Button>
                    <Button type="submit" variant="tech" disabled={newSeller.isPending}>
                      {newSeller.isPending ? "Criando…" : "Criar vendedor"}
                    </Button>
                  </div>
                </form>
              )}
            </DialogContent>
          </Dialog>

          <Dialog open={Boolean(memberForm)} onOpenChange={(open) => !open && setMemberForm(null)}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Cadastro do membro</DialogTitle>
              </DialogHeader>
              {memberForm && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs">Nome completo</Label>
                      <Input
                        value={memberForm.fullName}
                        onChange={(e) =>
                          setMemberForm({ ...memberForm, fullName: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Telefone</Label>
                      <Input
                        value={memberForm.phone}
                        onChange={(e) => setMemberForm({ ...memberForm, phone: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">E-mail de acesso</Label>
                    <Input
                      type="email"
                      value={memberForm.email}
                      onChange={(e) => setMemberForm({ ...memberForm, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Observações</Label>
                    <Textarea
                      rows={3}
                      value={memberForm.notes}
                      onChange={(e) => setMemberForm({ ...memberForm, notes: e.target.value })}
                    />
                  </div>
                  <div className="rounded-xl border border-border p-3">
                    <Label className="text-xs">Nova senha (mínimo 8 caracteres)</Label>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <Input
                        type="text"
                        placeholder="Digite a nova senha"
                        value={memberForm.password}
                        onChange={(e) =>
                          setMemberForm({ ...memberForm, password: e.target.value })
                        }
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={memberForm.password.trim().length < 8 || memberPassword.isPending}
                        onClick={() =>
                          memberPassword.mutate({
                            userId: memberForm.userId,
                            password: memberForm.password.trim(),
                          })
                        }
                      >
                        Definir senha
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mt-2 px-0"
                      disabled={!memberForm.email || memberReset.isPending}
                      onClick={() => memberReset.mutate({ email: memberForm.email })}
                    >
                      Prefiro enviar o e-mail de redefinição
                    </Button>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setMemberForm(null)}>
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      disabled={memberProfile.isPending}
                      onClick={() =>
                        memberProfile.mutate({
                          userId: memberForm.userId,
                          fullName: memberForm.fullName.trim(),
                          phone: memberForm.phone.trim(),
                          email: memberForm.email.trim(),
                          notes: memberForm.notes.trim(),
                        })
                      }
                    >
                      Salvar cadastro
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>

        <TabsContent value="modelos" className="mt-6">
          <PrinterModelsAdmin />
        </TabsContent>

        <TabsContent value="cursos" className="mt-6">
          <CoursesAdmin courses={(overview.data?.courses ?? []) as never} />
        </TabsContent>

        <TabsContent value="banners" className="mt-6 space-y-4">
          <p className="text-sm text-muted-foreground">
            Troque as fotos das páginas do site. A alteração aparece imediatamente para os
            visitantes.
          </p>

          {logoDefinitions.map((l) => (
            <div key={l.key} className="rounded-xl border border-border bg-card p-4">
              <p className="font-semibold">{l.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{l.hint}</p>
              <div className="mt-3">
                <ImageUploader
                  label="Enviar logomarca"
                  value={siteImages.data?.find((i) => i.key === l.key)?.url ?? null}
                  onChange={(url) => banner.mutate({ key: l.key, url })}
                />
              </div>
            </div>
          ))}
          {bannerDefinitions.map((b) => (
            <div key={b.key} className="rounded-xl border border-border bg-card p-4">
              <p className="font-semibold">{b.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{b.hint}</p>
              <div className="mt-3">
                <ImageUploader
                  label="Trocar foto"
                  value={siteImages.data?.find((i) => i.key === b.key)?.url ?? null}
                  fallback={b.fallback}
                  onChange={(url) => banner.mutate({ key: b.key, url })}
                />
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="marcas" className="mt-6">
          <BrandsAdmin />
        </TabsContent>

        <TabsContent value="regras" className="mt-6">
          <PricingAdmin products={overview.data?.products ?? []} />
        </TabsContent>

        <TabsContent value="taxas" className="mt-6">
          <FeesAdmin />
        </TabsContent>

        <TabsContent value="rodape" className="mt-6">
          <FooterAdmin />
        </TabsContent>
          </main>
        </div>
        </Tabs>
      </div>

      <Dialog
        open={form !== null}
        onOpenChange={(open) => {
          if (!open) {
            setForm(null);
            setSlugTouched(false);
          }
        }}
      >
        <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
          <DialogHeader className="border-b border-border px-5 py-4 pr-12">
            <DialogTitle>{form?.id ? "Editar produto" : "Novo produto"}</DialogTitle>
            <p className="text-sm text-muted-foreground">Preencha as informações principais e salve quando terminar.</p>
          </DialogHeader>
          {form && (
            <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h3 className="font-semibold">Informações do produto</h3>
                <p className="text-xs text-muted-foreground">Identificação e organização no catálogo.</p>
              </div>
              <div>
                <Label>Nome</Label>
                <Input
                  className="mt-1"
                  maxLength={180}
                  value={form.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setForm({
                      ...form,
                      name,
                      ...(slugTouched ? {} : { slug: buildAutoSlug(name, form.brand) }),
                    });
                  }}
                />
              </div>
              <div>
                <Label>Slug (URL)</Label>
                <Input
                  className="mt-1 bg-muted text-muted-foreground"
                  maxLength={120}
                  value={form.slug}
                  readOnly
                  aria-readonly="true"
                  tabIndex={-1}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {form.id
                    ? "Bloqueado para preservar o link do produto."
                    : "Gerado automaticamente a partir do nome e da marca."}
                </p>
              </div>
              <div>
                <Label>Marca</Label>
                <Select
                  value={form.brandId}
                  onValueChange={(brandId) => {
                    const brand = brandList.find((b) => b.id === brandId)?.name ?? "";
                    setForm({
                      ...form,
                      brandId,
                      brand,
                      ...(slugTouched ? {} : { slug: buildAutoSlug(form.name, brand) }),
                    });
                  }}
                >
                  <SelectTrigger className="mt-1" aria-label="Marca">
                    <SelectValue placeholder="Selecione a marca" />
                  </SelectTrigger>
                  <SelectContent>
                    {brandList.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1 text-xs text-muted-foreground">
                  {!form.brandId && form.brand
                    ? `Marca antiga sem vínculo: "${form.brand}". Escolha uma marca do cadastro.`
                    : "Marcas novas são criadas em Marcas parceiras."}
                </p>
              </div>
              <div>
                <Label>Categoria</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) =>
                    setForm({ ...form, category: v as FormState["category"], subcategory: "" })
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryList.map((c) => (
                      <SelectItem key={c.slug} value={c.slug}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Subcategoria</Label>
                <Select
                  value={form.subcategory === "" ? "none" : form.subcategory}
                  onValueChange={(v) => setForm({ ...form, subcategory: v === "none" ? "" : v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Sem subcategoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem subcategoria</SelectItem>
                    {subcategoryList
                      .filter((s) => s.category_slug === form.category)
                      .map((s) => (
                        <SelectItem key={s.id} value={s.slug}>
                          {s.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2 mt-2 border-t border-border pt-4">
                <h3 className="font-semibold">Preço e estoque</h3>
                <p className="text-xs text-muted-foreground">Valores de venda e quantidade disponível.</p>
              </div>
              <div>
                <Label>Preço (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  className="mt-1"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div>
                <Label>Preço antigo (R$ — opcional)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min={0}
                  className="mt-1"
                  value={form.old_price}
                  onChange={(e) => setForm({ ...form, old_price: e.target.value })}
                />
              </div>
              <div>
                <Label>Estoque</Label>
                <Input
                  type="number"
                  min={0}
                  className="mt-1"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
              <div>
                <Label>Selo (opcional)</Label>
                <Input
                  className="mt-1"
                  maxLength={40}
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2 mt-2 border-t border-border pt-4">
                <h3 className="font-semibold">Imagem e publicação</h3>
                <p className="text-xs text-muted-foreground">Foto principal e visibilidade do item na loja.</p>
              </div>
              <div className="sm:col-span-2">
                <Label>Imagem do produto</Label>
                <div className="mt-2">
                  <ImageUploader
                    value={form.image_url}
                    fallback={imageFor(form.image_key, form.image_url)}
                    onChange={(url) => setForm({ ...form, image_url: url })}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  JPG, PNG, WEBP ou AVIF até 6MB. Sem imagem enviada, usamos a foto padrão da loja.
                </p>
              </div>
              <div className="flex items-center gap-3 pt-7">
                <Switch
                  checked={form.active}
                  onCheckedChange={(active) => setForm({ ...form, active })}
                />
                <span className="text-sm">Publicado na loja</span>
              </div>
              <div className="flex items-start gap-3 sm:col-span-2">
                <Switch
                  checked={form.backorder}
                  onCheckedChange={(backorder) => setForm({ ...form, backorder })}
                />
                <div>
                  <span className="text-sm">Venda por encomenda</span>
                  <p className="text-xs text-muted-foreground">
                    Continua aparecendo na loja mesmo sem estoque. Também pode ser ativado na categoria ou subcategoria.
                  </p>
                  {(() => {
                    const inherited = backorderSource(form.category, form.subcategory);
                    return (
                      <p className={cn("mt-1 text-xs font-medium", form.backorder || inherited ? "text-tech" : "text-muted-foreground")}>
                        {form.backorder
                          ? "Valendo: ativado neste produto."
                          : inherited
                            ? `Valendo: herdado da ${inherited} (sem precisar ligar aqui).`
                            : "Não vale: o produto some da loja quando o estoque zerar."}
                      </p>
                    );
                  })()}
                </div>
              </div>
              <div className="sm:col-span-2 mt-2 border-t border-border pt-4">
                <h3 className="font-semibold">Descrição para o cliente</h3>
                <p className="text-xs text-muted-foreground">Textos exibidos na página do produto.</p>
              </div>
              <div className="sm:col-span-2">
                <Label>Resumo</Label>
                <Input
                  className="mt-1"
                  maxLength={300}
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Descrição</Label>
                <Textarea
                  className="mt-1"
                  rows={4}
                  maxLength={4000}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <Accordion type="single" collapsible className="sm:col-span-2 rounded-lg border border-border px-4">
                <AccordionItem value="advanced" className="border-0">
                  <AccordionTrigger>Detalhes avançados</AccordionTrigger>
                  <AccordionContent className="space-y-4">
                    <div>
                      <Label>Aplicações (separadas por vírgula)</Label>
                      <Input className="mt-1" value={form.use_cases} onChange={(e) => setForm({ ...form, use_cases: e.target.value })} />
                    </div>
                    <div>
                      <Label>Especificações (uma por linha: rótulo | valor)</Label>
                      <Textarea className="mt-1" rows={5} value={form.specs} onChange={(e) => setForm({ ...form, specs: e.target.value })} />
                    </div>
                    <div>
                      <Label>Parcelamento próprio (opcional)</Label>
                      <Textarea
                        className="mt-1 font-mono text-xs"
                        rows={5}
                        placeholder={"6 | 403,64 | 2421,84\n12 | 214,68 | 2576,16"}
                        value={form.installments}
                        onChange={(e) => setForm({ ...form, installments: e.target.value })}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">Deixe em branco para usar as taxas gerais da loja.</p>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
              <div className="sticky bottom-0 -mx-5 -mb-5 flex justify-end gap-2 border-t border-border bg-background px-5 py-4 sm:col-span-2">
                <Button variant="outline" onClick={() => setForm(null)}>
                  Cancelar
                </Button>
                <Button variant="cta" onClick={submitForm} disabled={save.isPending}>
                  Salvar produto
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
