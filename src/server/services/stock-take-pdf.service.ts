import PDFDocument from "pdfkit";
import { SITE_BRAND } from "@/lib/site";
import { STOCK_TAKE_GROUPS, STOCK_TAKE_PREFIXES, type StockTakeSelection } from "@/lib/stock-take";
import { formatUnit } from "@/server/serialize";

export type StockTakeProduct = {
  code: string;
  name: string;
  unit: string | null;
  unitDetail: string | null;
  stock: number;
  isActive: boolean;
};

export type StockTakePdfInput = {
  selection: StockTakeSelection;
  products: StockTakeProduct[];
  printedAt: string;
};

const MARGIN = 40;
const FOOTER_SPACE = 30;
const CELL_PADDING = 5;
const MIN_ROW_HEIGHT = 22;

const COLUMNS: { label: string; width: number; align: "left" | "right" }[] = [
  { label: "Code", width: 108, align: "left" },
  { label: "Product", width: 157, align: "left" },
  { label: "Unit", width: 90, align: "left" },
  { label: "System stock", width: 50, align: "right" },
  { label: "Counted", width: 55, align: "left" },
  { label: "Difference", width: 55, align: "left" },
];
const HEADER_CELLS = COLUMNS.map((c) => c.label);
const TABLE_WIDTH = COLUMNS.reduce((sum, c) => sum + c.width, 0);

type Section = { title: string; products: StockTakeProduct[] };

/** One section per product group. "ALL" also lists products outside the known groups, so none are missed. */
function buildSections(selection: StockTakeSelection, products: StockTakeProduct[]): Section[] {
  const prefixes = selection === "ALL" ? STOCK_TAKE_PREFIXES : [selection];
  const hasPrefix = (p: StockTakeProduct, prefix: string) => p.code.toUpperCase().startsWith(prefix);

  const sections: Section[] = prefixes.map((prefix) => ({
    title: `${STOCK_TAKE_GROUPS[prefix]} (${prefix})`,
    products: products.filter((p) => hasPrefix(p, prefix)),
  }));
  const other = products.filter((p) => !prefixes.some((prefix) => hasPrefix(p, prefix)));
  if (other.length > 0) sections.push({ title: "Other products", products: other });
  return sections;
}

/** Printable count sheet: system stock per product, with blank columns to fill in by hand. */
export function buildStockTakePdf({ selection, products, printedAt }: StockTakePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: MARGIN, size: "A4", bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const contentBottom = doc.page.height - MARGIN - FOOTER_SPACE;
    const pageTitles: string[] = [];

    buildSections(selection, products).forEach((section, index) => {
      const title = `Stock take: ${section.title}`;
      const totalUnits = section.products.reduce((sum, p) => sum + p.stock, 0);

      if (index > 0) doc.addPage();
      pageTitles.push(title);

      doc.font("Helvetica").fontSize(10).text(SITE_BRAND, MARGIN, MARGIN);
      doc.font("Helvetica-Bold").fontSize(16).text(title);
      doc.moveDown(0.3);
      doc.font("Helvetica").fontSize(10);
      doc.text(`Stock as of: ${printedAt}     Products: ${section.products.length}     Total units: ${totalUnits}`);

      let y = drawRow(doc, doc.y + 10, HEADER_CELLS, true);

      if (section.products.length === 0) {
        doc.font("Helvetica").fontSize(10).text("No products to count.", MARGIN, y + 10);
      }

      for (const p of section.products) {
        const cells = [
          p.code,
          p.isActive ? p.name : `${p.name} (inactive)`,
          p.unit ? formatUnit(p.unit, p.unitDetail) : "",
          String(p.stock),
          "",
          "",
        ];
        if (y + rowHeight(doc, cells, false) > contentBottom) {
          doc.addPage();
          pageTitles.push(title);
          y = drawRow(doc, MARGIN, HEADER_CELLS, true);
        }
        y = drawRow(doc, y, cells, false);
      }
    });

    // Must happen before doc.end(), which flushes the buffered pages.
    const { start, count } = doc.bufferedPageRange();
    for (let i = start; i < start + count; i++) {
      doc.switchToPage(i);
      // Writing inside the bottom margin would otherwise add a new page.
      doc.page.margins.bottom = 0;
      doc
        .font("Helvetica")
        .fontSize(8)
        .text(`${pageTitles[i - start]}  |  ${printedAt}  |  Page ${i - start + 1} of ${count}`, MARGIN, doc.page.height - MARGIN - 10, {
          width: TABLE_WIDTH,
          align: "center",
        });
    }

    doc.end();
  });
}

function setRowFont(doc: PDFKit.PDFDocument, isHeader: boolean): void {
  doc.font(isHeader ? "Helvetica-Bold" : "Helvetica").fontSize(9);
}

function rowHeight(doc: PDFKit.PDFDocument, cells: string[], isHeader: boolean): number {
  setRowFont(doc, isHeader);
  const heights = cells.map((text, i) => doc.heightOfString(text, { width: COLUMNS[i].width - CELL_PADDING * 2 }));
  return Math.max(MIN_ROW_HEIGHT, Math.max(...heights) + CELL_PADDING * 2);
}

/** Draws one bordered table row and returns the y position below it. */
function drawRow(doc: PDFKit.PDFDocument, y: number, cells: string[], isHeader: boolean): number {
  const height = rowHeight(doc, cells, isHeader);
  if (isHeader) doc.rect(MARGIN, y, TABLE_WIDTH, height).fill("#eeeeee");

  doc.lineWidth(0.5).strokeColor("#999999").fillColor("black");
  let x = MARGIN;
  cells.forEach((text, i) => {
    const { width, align } = COLUMNS[i];
    doc.rect(x, y, width, height).stroke();
    doc.text(text, x + CELL_PADDING, y + CELL_PADDING + 1, { width: width - CELL_PADDING * 2, align });
    x += width;
  });
  return y + height;
}
