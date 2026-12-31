import { useState } from "react";
import { Coffee, Cookie, Croissant, CupSoda, Package, Plus, Search, Utensils, X } from "lucide-react";
import Button from "../Button";
import EmptyState from "../EmptyState";
import StatusBadge from "../StatusBadge";
import { formatCurrency } from "../../utils/format";

function resolveProductVisual(categoryName = "") {
  const lower = String(categoryName || "").toLowerCase();
  if (lower.includes("coffee")) {
    return { Icon: Coffee, bg: "from-amber-100 to-orange-50 text-brownpos-700" };
  }
  if (lower.includes("tea") || lower.includes("drink")) {
    return { Icon: CupSoda, bg: "from-teal-100 to-emerald-50 text-teal-700" };
  }
  if (lower.includes("bakery") || lower.includes("cake")) {
    return { Icon: Croissant, bg: "from-rose-100 to-amber-50 text-rose-700" };
  }
  if (lower.includes("food") || lower.includes("meal")) {
    return { Icon: Utensils, bg: "from-orange-100 to-yellow-50 text-orange-700" };
  }
  if (lower.includes("snack")) {
    return { Icon: Cookie, bg: "from-yellow-100 to-amber-50 text-amber-700" };
  }
  return { Icon: Package, bg: "from-brownpos-100 to-brownpos-50 text-brownpos-700" };
}

function ProductCatalogPanel({
  products,
  categories,
  categoryFilter,
  productKeyword,
  loadingProducts,
  hasMoreProducts,
  cartQuantityByProductId,
  currencyCode,
  onKeywordChange,
  onClearSearch,
  onCategorySelect,
  onQuickAddMatch,
  onAddProduct,
  onLoadMore
}) {
  const [failedImages, setFailedImages] = useState(() => new Set());

  const markImageFailed = (productId) => {
    setFailedImages((prev) => {
      if (prev.has(productId)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(productId);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-brownpos-200/80 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={productKeyword}
              onChange={(event) => onKeywordChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onQuickAddMatch();
                }
              }}
              placeholder="Search products or scan SKU... (Enter to quick-add)"
              aria-label="Search products by name or SKU"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brownpos-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brownpos-200"
            />
            {productKeyword && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <span className="shrink-0 rounded-full bg-brownpos-50 px-3 py-1.5 text-xs font-semibold text-brownpos-700">
            {loadingProducts ? "Searching..." : `${products.length} items`}
          </span>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onCategorySelect("")}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              categoryFilter === ""
                ? "bg-brownpos-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-brownpos-300 hover:bg-brownpos-50 hover:text-brownpos-700"
            }`}
          >
            All Items
          </button>
          {categories.map((category) => {
            const isSelected = String(category.id) === String(categoryFilter);
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onCategorySelect(String(category.id))}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? "bg-brownpos-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-brownpos-300 hover:bg-brownpos-50 hover:text-brownpos-700"
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-brownpos-200/80 bg-white p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3">
          {products.map((product) => {
            const stock = Number(product.stockQuantity || 0);
            const reorderLevel = Number(product.reorderLevel ?? 5);
            const lowStock = stock > 0 && stock <= reorderLevel;
            const outOfStock = stock <= 0;
            const inCartQty = cartQuantityByProductId.get(product.id) || 0;
            const visual = resolveProductVisual(product.categoryName);
            const VisualIcon = visual.Icon;

            return (
              <button
                key={product.id}
                type="button"
                disabled={outOfStock}
                onClick={() => onAddProduct(product)}
                className={`group relative flex flex-col rounded-2xl border p-2.5 text-left transition duration-150 focus:outline-none focus:ring-2 focus:ring-brownpos-400 sm:p-3 ${
                  outOfStock
                    ? "cursor-not-allowed border-slate-200 bg-slate-50/80 opacity-60"
                    : inCartQty > 0
                      ? "border-brownpos-400 bg-brownpos-50/60 hover:border-brownpos-500"
                      : "border-slate-200 bg-white hover:border-brownpos-300"
                }`}
              >
                {inCartQty > 0 && (
                  <span className="absolute right-2 top-2 z-10 flex h-6 min-w-6 items-center justify-center rounded-full bg-brownpos-600 px-1.5 text-[11px] font-bold text-white sm:right-2.5 sm:top-2.5">
                    {inCartQty}x
                  </span>
                )}

                <div
                  className={`mb-2.5 flex h-24 w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br sm:mb-3 sm:h-32 ${visual.bg}`}
                >
                  {product.imageUrl && !failedImages.has(product.id) ? (
                    <img
                      src={product.imageUrl}
                      alt={product.name}
                      loading="lazy"
                      onError={() => markImageFailed(product.id)}
                      className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                    />
                  ) : (
                    <VisualIcon className="h-9 w-9 opacity-85 transition duration-200 group-hover:scale-110" />
                  )}
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{product.name}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {product.sku}
                      {product.categoryName ? ` · ${product.categoryName}` : ""}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                  <div>
                    <p className="text-base font-extrabold text-brownpos-700">
                      {formatCurrency(product.price, currencyCode)}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-500">Stock: {stock}</span>
                      {lowStock && <StatusBadge value="LOW_STOCK" size="sm" />}
                    </div>
                  </div>

                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                      outOfStock
                        ? "bg-slate-200 text-slate-400"
                        : "bg-brownpos-600 text-white group-hover:bg-brownpos-700"
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {!products.length && !loadingProducts && (
          <EmptyState
            className="mt-4"
            title="No products found"
            description="Try a different keyword or select another category."
          />
        )}

        {hasMoreProducts && (
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" onClick={onLoadMore} disabled={loadingProducts}>
              {loadingProducts ? "Loading..." : "Load More Products"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ProductCatalogPanel;
