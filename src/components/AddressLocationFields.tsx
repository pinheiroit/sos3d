import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { BRAZIL_STATES, cepDigits, fetchCities, filterCities, lookupCep, matchCity, stateCode, type CepAddress } from "@/lib/brazil-locations";

export type CepStatus = "idle" | "loading" | "found" | "notfound" | "error";

/** Call `lookup` with the CEP as the user types; `apply` runs once per complete, known CEP. */
export function useCepLookup(apply: (address: CepAddress) => void) {
  const [status, setStatus] = useState<CepStatus>("idle");
  const last = useRef("");
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const lookup = useCallback((zip: string) => {
    const cep = cepDigits(zip);
    if (cep.length !== 8) { last.current = ""; setStatus("idle"); return; }
    if (cep === last.current) return;
    last.current = cep;
    setStatus("loading");
    lookupCep(cep)
      .then((address) => {
        if (last.current !== cep) return;
        if (!address) { setStatus("notfound"); return; }
        applyRef.current(address);
        setStatus("found");
      })
      .catch(() => { if (last.current === cep) setStatus("error"); });
  }, []);
  return { status, lookup };
}

export function CepStatusText({ status }: { status: CepStatus }) {
  if (status === "idle") return null;
  const message = {
    loading: "Buscando o CEP…",
    found: "Cidade e estado preenchidos pelo CEP.",
    notfound: "CEP não encontrado. Escolha o estado e a cidade.",
    error: "Não foi possível consultar o CEP agora. Escolha o estado e a cidade.",
  }[status];
  return (
    <p role="status" className={cn("mt-1 text-xs", status === "found" || status === "loading" ? "text-muted-foreground" : "text-destructive")}>
      {message}
    </p>
  );
}

export function StateSelect({ id, value, onChange, className }: {
  id?: string; value: string; onChange: (uf: string) => void; className?: string;
}) {
  const uf = stateCode(value) ?? "";
  // Older registrations hold the state name ("Acre"): store the code as soon as the form opens.
  useEffect(() => { if (uf && uf !== value) onChange(uf); }, [uf, value, onChange]);
  return (
    <Select value={uf} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label="Estado" className={className}>
        <SelectValue placeholder="Selecione o estado" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {BRAZIL_STATES.map(([code, name]) => (
          <SelectItem key={code} value={code}>{code} — {name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CitySelect({ id, state, value, onChange, className }: {
  id?: string; state: string; value: string; onChange: (city: string) => void; className?: string;
}) {
  const uf = stateCode(state) ?? "";
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const cities = useQuery({ queryKey: ["br-cities", uf], queryFn: () => fetchCities(uf), enabled: Boolean(uf), staleTime: Infinity, retry: 1 });
  const official = cities.data ? matchCity(cities.data, value) : null;
  // Rewrite an older spelling ("RIO BRANCO", "Cruzeiro do Sul - AC") to the official name.
  useEffect(() => { if (official && official !== value) onChange(official); }, [official, value, onChange]);

  if (uf && cities.isError) {
    return <Input id={id} aria-label="Cidade" className={className} value={value} placeholder="Digite a cidade" onChange={(e) => onChange(e.target.value)} />;
  }
  const options = filterCities(cities.data ?? [], search);
  return (
    <Popover modal open={open} onOpenChange={(next) => { setOpen(next); if (!next) setSearch(""); }}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-label="Cidade" disabled={!uf}
          className={cn("h-9 w-full justify-between px-3 font-normal", !value && "text-muted-foreground", className)}>
          <span className="truncate">{value || (uf ? "Selecione a cidade" : "Escolha o estado primeiro")}</span>
          {cities.isLoading ? <Loader2 className="size-4 shrink-0 animate-spin opacity-60" /> : <ChevronsUpDown className="size-4 shrink-0 opacity-50" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Pesquisar cidade" value={search} onValueChange={setSearch} />
          <CommandList className="max-h-60">
            <CommandEmpty>{cities.isLoading ? "Carregando cidades…" : "Nenhuma cidade encontrada."}</CommandEmpty>
            <CommandGroup>
              {options.map((city) => (
                <CommandItem key={city} value={city} onSelect={() => { onChange(city); setOpen(false); setSearch(""); }}>
                  <Check className={cn("size-4", city === value ? "opacity-100" : "opacity-0")} />
                  {city}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
