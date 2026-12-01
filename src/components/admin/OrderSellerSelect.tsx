import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { setOrderSeller } from "@/lib/picking.functions";
import type { RegisteredSeller } from "@/lib/sales-analytics";

type Props = {
  orderId: string;
  reference: string;
  sellerId: string | null;
  sellerName: string;
  sellers: RegisteredSeller[];
  onChanged: () => void;
};

/** Troca o vendedor de uma venda, em qualquer situação do pedido. */
export function OrderSellerSelect({ orderId, reference, sellerId, sellerName, sellers, onChanged }: Props) {
  const save = useServerFn(setOrderSeller);
  const change = useMutation({
    mutationFn: (id: string) => save({ data: { orderId, sellerId: id } }),
    onSuccess: (result) => {
      toast.success(`Vendedor de ${reference}: ${result.sellerName}`);
      onChanged();
    },
    onError: (e: Error) => toast.error("Não foi possível trocar o vendedor", { description: e.message }),
  });
  // Quem vendeu e não está mais marcado como vendedor continua aparecendo como atual.
  const former = sellerId && !sellers.some((s) => s.id === sellerId);
  return (
    <Select
      value={sellerId ?? ""}
      disabled={change.isPending}
      onValueChange={(id) => {
        if (id !== sellerId) change.mutate(id);
      }}
    >
      <SelectTrigger
        aria-label={`Vendedor do pedido ${reference}`}
        className={sellerId ? "h-9 w-48" : "h-9 w-48 border-destructive text-destructive"}
      >
        <UserRound className="size-4 shrink-0" />
        <SelectValue placeholder="Sem vendedor" />
      </SelectTrigger>
      <SelectContent>
        {former && (
          <SelectItem value={sellerId} disabled>
            {sellerName.trim() || "Vendedor anterior"}
          </SelectItem>
        )}
        {sellers.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
