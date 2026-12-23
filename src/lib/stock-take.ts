/** Product groups that can be printed for a stock take, keyed by product code prefix. */
export const STOCK_TAKE_GROUPS = {
  V: "Vertical blinds",
  R: "Roller blinds",
  W: "Wood venetian blinds",
} as const;

export type StockTakePrefix = keyof typeof STOCK_TAKE_GROUPS;

export const STOCK_TAKE_PREFIXES = Object.keys(STOCK_TAKE_GROUPS) as StockTakePrefix[];

/** One product group, or every product in a single document. */
export type StockTakeSelection = StockTakePrefix | "ALL";

export function isStockTakeSelection(value: string | null): value is StockTakeSelection {
  return value !== null && (value === "ALL" || Object.hasOwn(STOCK_TAKE_GROUPS, value));
}
