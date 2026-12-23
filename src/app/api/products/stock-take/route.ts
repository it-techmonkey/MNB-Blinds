import { NextRequest, NextResponse } from "next/server";
import { listStockTakeProducts } from "@/server/services/product.service";
import { buildStockTakePdf } from "@/server/services/stock-take-pdf.service";
import { requireAuth } from "@/lib/auth/api";
import { jsonError } from "@/lib/http";
import { isStockTakeSelection } from "@/lib/stock-take";
import { AppError } from "@/server/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function localDateTime(now: Date, timeZone: string | null): { date: string; time: string } {
  const format = (zone: string) => {
    // sv-SE formats as "YYYY-MM-DD HH:mm".
    const [date, time] = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "short", timeZone: zone })
      .format(now)
      .split(" ");
    return { date, time };
  };
  try {
    return format(timeZone || "UTC");
  } catch {
    return format("UTC");
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireAuth(request);
    const { searchParams } = request.nextUrl;
    const prefix = searchParams.get("prefix");
    if (!isStockTakeSelection(prefix)) return jsonError("Prefix must be V, R, W or ALL", 400);

    const products = await listStockTakeProducts(prefix === "ALL" ? undefined : prefix);
    const { date, time } = localDateTime(new Date(), searchParams.get("timeZone"));
    const body = new Uint8Array(await buildStockTakePdf({ selection: prefix, products, printedAt: `${date} ${time}` }));
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="stock-take-${prefix}-${date}.pdf"`,
        "Content-Length": String(body.byteLength),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof AppError) {
      return jsonError(e.message, e.statusCode);
    }
    console.error("[stock-take-pdf]", e);
    return jsonError("Internal server error", 500);
  }
}
