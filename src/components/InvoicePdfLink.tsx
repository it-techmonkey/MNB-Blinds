"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { downloadPdf } from "@/lib/download-pdf";

type Variant = "table" | "button";

export function InvoicePdfLink({
  invoiceId,
  className,
  variant = "table",
  children = "PDF",
}: {
  invoiceId: string;
  className?: string;
  variant?: Variant;
  children?: ReactNode;
}) {
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function download(e: React.MouseEvent) {
    e.preventDefault();
    setState("loading");
    try {
      await downloadPdf(`/api/invoices/${invoiceId}/pdf`, `invoice-${invoiceId.slice(0, 8)}.pdf`);
      setState("idle");
    } catch (err) {
      console.error("[invoice-pdf]", err);
      setState("error");
    }
  }

  const base =
    variant === "button"
      ? "btn-ink shrink-0 text-sm disabled:opacity-60"
      : "inline-flex h-9 items-center justify-center rounded-[12px] px-3 text-sm font-medium text-primary transition-colors hover:bg-primary/5 disabled:opacity-60";

  return (
    <button type="button" className={className ?? base} onClick={download} disabled={state === "loading"}>
      {state === "loading" ? "Preparing…" : state === "error" ? "Retry PDF" : children}
    </button>
  );
}
