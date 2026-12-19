import { describe, expect, it } from "vitest";
import {
  assertQuoteCanBeApproved,
  normalizeQuoteValidityDays,
  quoteSituation,
  quoteValidUntil,
  storeDate,
} from "./quotes";
import { normalizeRules } from "./pricing";

describe("validade do orçamento", () => {
  it("usa a quantidade de dias definida nos parâmetros, com padrão de 7 dias", () => {
    expect(normalizeRules({}).quoteValidityDays).toBe(7);
    expect(normalizeRules({ quoteValidityDays: 15 }).quoteValidityDays).toBe(15);
    expect(normalizeQuoteValidityDays(0)).toBe(7);
    expect(normalizeQuoteValidityDays(1000)).toBe(365);
  });

  it("vale até a data de emissão mais os dias de validade, no horário de Rio Branco", () => {
    expect(quoteValidUntil(new Date("2026-12-19T18:00:00Z"), 7)).toBe("2026-12-26");
    // 02:00 UTC ainda é o dia anterior em Rio Branco.
    expect(storeDate(new Date("2026-12-20T02:00:00Z"))).toBe("2026-12-19");
    expect(quoteValidUntil(new Date("2026-12-20T02:00:00Z"), 15)).toBe("2027-01-03");
  });

  it("fica vencido somente depois do último dia de validade", () => {
    const quote = { status: "aberto", valid_until: "2026-12-26" };
    expect(quoteSituation(quote, new Date("2026-12-27T04:59:00Z"))).toBe("aberto");
    expect(quoteSituation(quote, new Date("2026-12-27T05:00:00Z"))).toBe("vencido");
  });

  it("aprova apenas orçamento aberto e dentro da validade", () => {
    const now = new Date("2026-12-28T15:00:00Z");
    expect(() => assertQuoteCanBeApproved({ status: "aberto", valid_until: "2026-12-28" }, now)).not.toThrow();
    expect(() => assertQuoteCanBeApproved({ status: "aberto", valid_until: "2026-12-27" }, now)).toThrow(
      "Orçamento vencido. Renove a validade antes de aprovar.",
    );
    for (const status of ["aprovado", "recusado"]) {
      expect(() => assertQuoteCanBeApproved({ status, valid_until: "2026-12-31" }, now)).toThrow(
        "Este orçamento já foi aprovado ou recusado.",
      );
    }
  });
});
