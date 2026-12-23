/** Fetches a PDF from an API route and saves it in the browser. Throws if the response is not a PDF. */
export async function downloadPdf(url: string, fallbackFilename: string): Promise<void> {
  const res = await fetch(url, { method: "GET", credentials: "same-origin", cache: "no-store" });
  const contentType = res.headers.get("Content-Type") ?? "";
  if (!res.ok) {
    const body = contentType.includes("application/json") ? ((await res.json()) as { error?: string }) : null;
    throw new Error(body?.error ?? `${res.status} ${res.statusText}`);
  }
  if (!contentType.includes("application/pdf")) {
    throw new Error(`Unexpected content type: ${contentType}`);
  }

  const objectUrl = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = parseFilename(res.headers.get("Content-Disposition")) ?? fallbackFilename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

function parseFilename(disposition: string | null): string | null {
  if (!disposition) return null;
  const m = /filename\*=UTF-8''([^;]+)|filename="([^"]+)"/i.exec(disposition);
  const raw = m?.[1] ?? m?.[2];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw.replace(/\+/g, " "));
  } catch {
    return raw;
  }
}
