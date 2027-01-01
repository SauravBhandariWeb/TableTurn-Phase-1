import { useState } from "react";
import { MenuItemDTO } from "../types/menu";

interface MenuItemModalProps {
  item: MenuItemDTO;
  onClose: () => void;
  onAdd: (payload: {
    item: MenuItemDTO;
    portionCode: "FULL" | "HALF";
    quantity: number;
    choices: Array<{ groupName: string; optionNames: string[] }>;
  }) => void;
}

export function MenuItemModal({ item, onClose, onAdd }: MenuItemModalProps) {
  const [portionCode, setPortionCode] = useState<"FULL" | "HALF">("FULL");
  const [quantity, setQuantity] = useState(1);

  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string[]>>(() => {
    const initial: Record<string, string[]> = {};
    for (const group of item.choiceGroups) {
      const defaults = group.options.filter((o) => o.isDefault && o.isAvailable).map((o) => o.name);
      if (defaults.length > 0) {
        initial[group.name] = defaults.slice(0, group.maxSelect);
      } else if (group.isRequired && group.options.length > 0) {
        initial[group.name] = [group.options[0].name];
      } else {
        initial[group.name] = [];
      }
    }
    return initial;
  });

  function toggleOption(groupName: string, optionName: string, maxSelect: number) {
    setSelectedByGroup((prev) => {
      const current = prev[groupName] ?? [];
      if (maxSelect === 1) {
        return { ...prev, [groupName]: [optionName] };
      }
      if (current.includes(optionName)) {
        return { ...prev, [groupName]: current.filter((n) => n !== optionName) };
      }
      if (current.length >= maxSelect) {
        return { ...prev, [groupName]: [...current.slice(1), optionName] };
      }
      return { ...prev, [groupName]: [...current, optionName] };
    });
  }

  const activePortion = item.portions.find((p) => p.code === portionCode) ?? item.portions[0];
  const unitPrice =
    portionCode === "FULL"
      ? item.effectiveFullPrice
      : (item.effectiveHalfPrice ?? activePortion.price);

  function handleConfirm() {
    const choices = Object.entries(selectedByGroup)
      .filter(([, optionNames]) => optionNames.length > 0)
      .map(([groupName, optionNames]) => ({ groupName, optionNames }));
    onAdd({ item, portionCode, quantity, choices });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="menu-modal-panel max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {item.code}
              </span>
              <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                {item.categoryName}
              </span>
              <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-900">
                Station: {item.kitchenName}
              </span>
            </div>
            <h2 className="mt-2 text-xl font-bold text-slate-900">{item.dishName}</h2>
            <p className="text-xs text-slate-500">Outlet: {item.outletName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg px-2.5 py-1 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Available Time Slots
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {item.timeSlots.map((slot) => (
              <span
                key={slot.code}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  slot.isAvailable
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600 line-through"
                }`}
              >
                {slot.label}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <p className="text-sm font-semibold text-slate-800">Portion Size</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {item.portions.map((portion) => {
              const price =
                portion.code === "FULL"
                  ? item.effectiveFullPrice
                  : (item.effectiveHalfPrice ?? portion.price);
              const selected = portionCode === portion.code;
              return (
                <button
                  key={portion.code}
                  type="button"
                  onClick={() => setPortionCode(portion.code)}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-800 hover:border-slate-400"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{portion.label}</span>
                    <span className="text-sm font-bold">₹{price}</span>
                  </div>
                  <p className={`mt-1 text-xs ${selected ? "text-slate-300" : "text-slate-500"}`}>
                    Batch deduction: {portion.plateDeduction} plate(s)
                    {portion.code === "HALF" && item.isHalfInferred ? " • 60% rule" : ""}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {item.choiceGroups.length > 0 && (
          <div className="mt-4 space-y-4">
            {item.choiceGroups.map((group) => {
              const selected = selectedByGroup[group.name] ?? [];
              return (
                <div key={group.name}>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-slate-800">{group.name}</p>
                    <span className="text-xs text-slate-500">
                      {group.isRequired ? "Required" : `Optional (up to ${group.maxSelect})`}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {group.options.map((opt) => {
                      const isChosen = selected.includes(opt.name);
                      return (
                        <button
                          key={opt.name}
                          type="button"
                          disabled={!opt.isAvailable}
                          onClick={() => toggleOption(group.name, opt.name, group.maxSelect)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                            isChosen
                              ? "border-amber-700 bg-amber-600 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                          } ${!opt.isAvailable ? "cursor-not-allowed opacity-40" : "cursor-pointer"}`}
                        >
                          {opt.name}
                          {opt.priceDelta > 0 ? ` (+₹${opt.priceDelta})` : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="cursor-pointer h-8 w-8 rounded-lg border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              -
            </button>
            <span className="w-8 text-center text-sm font-semibold text-slate-900">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="cursor-pointer h-8 w-8 rounded-lg border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-100"
            >
              +
            </button>
          </div>

          <button
            type="button"
            disabled={!item.isAvailableForSlot}
            onClick={handleConfirm}
            className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {item.isAvailableForSlot
              ? `Add to Order • ₹${unitPrice * quantity}`
              : "Unavailable in Selected Slot"}
          </button>
        </div>
      </div>
    </div>
  );
}
