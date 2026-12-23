"use client";

import { useState } from "react";
import { downloadPdf } from "@/lib/download-pdf";
import { STOCK_TAKE_GROUPS, STOCK_TAKE_PREFIXES, type StockTakeSelection } from "@/lib/stock-take";

export function StockTakeButtons() {
  return (
    <>
      {STOCK_TAKE_PREFIXES.map((prefix) => (
        <StockTakeButton key={prefix} prefix={prefix} label={`Print stock ${prefix}`} description={STOCK_TAKE_GROUPS[prefix].toLowerCase()} />
      ))}
      <StockTakeButton prefix="ALL" label="Print all stock" description="complete" />
    </>
  );
}

function StockTakeButton({ prefix, label, description }: { prefix: StockTakeSelection; label: string; description: string }) {
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function download() {
    setState("loading");
    try {
      // The sheet is dated in the user's timezone, not the server's.
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const query = new URLSearchParams({ prefix, timeZone });
      await downloadPdf(`/api/products/stock-take?${query}`, `stock-take-${prefix}.pdf`);
      setState("idle");
    } catch (err) {
      console.error("[stock-take-pdf]", err);
      setState("error");
    }
  }

  return (
    <button
      type="button"
      className="btn-secondary w-full lg:w-auto"
      onClick={download}
      disabled={state === "loading"}
      title={`Download the ${description} stock list as a PDF`}
    >
      {state === "loading" ? "Preparing…" : state === "error" ? `Failed, retry ${prefix === "ALL" ? "all" : prefix}` : label}
    </button>
  );
}
