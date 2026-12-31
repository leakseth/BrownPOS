import { useEffect, useMemo, useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import Button from "../Button";
import ErrorMessage from "../ErrorMessage";
import Modal from "../Modal";
import { formatCurrency, formatKhrEquivalent } from "../../utils/format";

function ProductCustomizeModal({
  isOpen,
  product,
  modifierGroups = [],
  remainingStock = 0,
  currencyCode = "USD",
  exchangeRateKhr = 4100,
  onClose,
  onConfirm
}) {
  const [selectedByGroup, setSelectedByGroup] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [itemNote, setItemNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !product) {
      return;
    }
    const defaults = {};
    for (const group of modifierGroups) {
      const activeOptions = (group.options || []).filter(
        (opt) => String(opt.status || "ACTIVE").toUpperCase() === "ACTIVE"
      );
      if (group.selectionType === "SINGLE") {
        const defaultOpt = activeOptions.find((opt) => opt.isDefault) || (group.required ? activeOptions[0] : null);
        defaults[group.id] = defaultOpt ? [defaultOpt.id] : [];
      } else {
        defaults[group.id] = activeOptions.filter((opt) => opt.isDefault).map((opt) => opt.id);
      }
    }
    setSelectedByGroup(defaults);
    setQuantity(1);
    setItemNote("");
    setError("");
  }, [isOpen, product?.id, modifierGroups]);

  const selectedOptions = useMemo(() => {
    const result = [];
    for (const group of modifierGroups) {
      const chosenIds = new Set(selectedByGroup[group.id] || []);
      for (const option of group.options || []) {
        if (chosenIds.has(option.id)) {
          result.push(option);
        }
      }
    }
    return result;
  }, [modifierGroups, selectedByGroup]);

  const modifiersPriceDelta = useMemo(() => {
    return selectedOptions.reduce((sum, opt) => sum + Number(opt.priceDelta || 0), 0);
  }, [selectedOptions]);

  const basePrice = Number(product?.price || 0);
  const unitPrice = basePrice + modifiersPriceDelta;
  const totalPrice = unitPrice * quantity;
  const totalKhr = formatKhrEquivalent(totalPrice, exchangeRateKhr, currencyCode);

  const toggleOption = (group, optionId) => {
    setError("");
    setSelectedByGroup((prev) => {
      const current = prev[group.id] || [];
      if (group.selectionType === "SINGLE") {
        if (current.includes(optionId) && !group.required) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [optionId] };
      }
      if (current.includes(optionId)) {
        return { ...prev, [group.id]: current.filter((id) => id !== optionId) };
      }
      return { ...prev, [group.id]: [...current, optionId] };
    });
  };

  const handleConfirm = () => {
    if (!product) {
      return;
    }
    for (const group of modifierGroups) {
      const chosen = selectedByGroup[group.id] || [];
      if (group.required && chosen.length === 0) {
        setError(`Please select an option for "${group.name}".`);
        return;
      }
    }
    if (quantity > remainingStock) {
      setError(`Only ${remainingStock} remaining in stock for ${product.name}.`);
      return;
    }

    const summary = selectedOptions
      .map((opt) => {
        const delta = Number(opt.priceDelta || 0);
        return delta > 0
          ? `${opt.name} (+${formatCurrency(delta, currencyCode)})`
          : opt.name;
      })
      .join(", ");

    onConfirm?.({
      product,
      quantity,
      itemNote: itemNote.trim(),
      modifierOptionIds: selectedOptions.map((opt) => opt.id),
      modifiersSummary: summary,
      modifiersPriceDelta: Number(modifiersPriceDelta.toFixed(2)),
      effectiveUnitPrice: Number(unitPrice.toFixed(2))
    });
  };

  if (!product) {
    return null;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={product.name}
      subtitle={`Base price ${formatCurrency(basePrice, currencyCode)} · ${remainingStock} available`}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        <div className="max-h-[54vh] space-y-4 overflow-y-auto pr-1">
          {modifierGroups.map((group) => {
            const activeOptions = (group.options || []).filter(
              (opt) => String(opt.status || "ACTIVE").toUpperCase() === "ACTIVE"
            );
            const chosenIds = selectedByGroup[group.id] || [];

            return (
              <div key={group.id} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-ink">{group.name}</h4>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        group.required
                          ? "bg-brownpos-50 text-brownpos-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {group.required ? "Required" : "Optional"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {group.selectionType === "MULTIPLE" ? "Select any" : "Choose 1"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {activeOptions.map((option) => {
                    const selected = chosenIds.includes(option.id);
                    const delta = Number(option.priceDelta || 0);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleOption(group, option.id)}
                        className={`flex items-center justify-between gap-1.5 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                          selected
                            ? "border-brownpos-600 bg-brownpos-50 text-brownpos-900 ring-1 ring-brownpos-300"
                            : "border-slate-200 bg-white text-slate-700 hover:border-brownpos-300 hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-brownpos-700" />}
                          <span className="truncate">{option.name}</span>
                        </span>
                        {delta > 0 && (
                          <span className="shrink-0 text-[11px] font-bold text-brownpos-700">
                            +{formatCurrency(delta, currencyCode)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Special Note (Optional)
            </label>
            <input
              type="text"
              value={itemNote}
              onChange={(event) => setItemNote(event.target.value)}
              placeholder="e.g. Extra hot, no straw, separate ice"
              maxLength={255}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brownpos-500 focus:outline-none focus:ring-2 focus:ring-brownpos-200/70"
            />
          </div>
        </div>

        <ErrorMessage message={error} />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
              aria-label="Decrease quantity"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-base font-extrabold text-ink">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(Math.max(remainingStock, 1), q + 1))}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <Button size="lg" onClick={handleConfirm} className="flex-1">
            <ShoppingBag className="mr-2 h-4 w-4" />
            Add to Order · {formatCurrency(totalPrice, currencyCode)}
            {totalKhr ? ` (≈ ${totalKhr})` : ""}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default ProductCustomizeModal;
