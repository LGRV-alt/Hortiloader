// Which colour each kind of order / status uses, in one place so every page
// agrees. The colour VALUES (light + dark) for the order-* and today-* names
// are CSS variables in src/index.css; the chip colours below are plain
// Tailwind classes - edit them here.
//
// Keep class names as complete literal strings (no string building) so
// Tailwind can find them when it builds the CSS.

// Order name text colour by customer type. Wholesale uses the normal text
// colour.
export const CUSTOMER_TYPE_TEXT = {
  wholesale: "",
  retail: "text-order-retail",
  other: "text-order-other",
  missed: "text-order-missed",
};

// Collect orders are coloured by that instead of their customer type.
export const COLLECT_TEXT = "text-order-collect";

/** Text colour class for an order's name. */
export function orderTextClass(order) {
  if (order?.other === "collect") return COLLECT_TEXT;
  return CUSTOMER_TYPE_TEXT[order?.customerType] ?? "";
}

// Background for orders added since the user last cleared the bell.
export const NEW_ORDER_BG = "bg-order-new-bg";

// Order status pills (View Task, Holding, Search). Missing/empty status = new.
export const STATUS_CHIP = {
  new: "bg-red-300 text-red-800 border-red-200",
  working: "bg-yellow-400 text-yellow-800 border-yellow-200",
  loaded: "bg-blue-100 text-blue-800 border-blue-200",
  pulled: "bg-emerald-100 text-emerald-800 border-emerald-200",
  missed: "bg-purple-100 text-purple-800 border-purple-200",
};

/** Chip classes for an order status (falls back to "new"). */
export const statusChipClass = (status) =>
  STATUS_CHIP[status] || STATUS_CHIP.new;

// Status icon colours on the board columns.
export const STATUS_ICON = {
  new: "",
  working: "",
  loaded: "text-green-600 dark:text-green-500",
  pulled: "text-green-600 dark:text-green-500",
  missed: "text-red-600 dark:text-red-500",
};

// Delivery run dispatch status pills (Delivery Runs page).
export const DISPATCH_CHIP = {
  new: "bg-red-300 text-red-800 border-red-200",
  processing: "bg-yellow-400 text-yellow-800 border-yellow-200",
  dispatched: "bg-emerald-100 text-emerald-800 border-emerald-200",
};
