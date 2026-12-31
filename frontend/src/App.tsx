import { useEffect, useMemo, useState } from "react";
import { MenuItemModal } from "./components/MenuItemModal";
import {
  CategoryInfo,
  MenuItemDTO,
  OrderPreviewResponse,
  OutletCode,
  OutletInfo,
} from "./types/menu";

interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

interface CartEntry {
  key: string;
  code: string;
  portionCode: "FULL" | "HALF";
  quantity: number;
  choices: Array<{ groupName: string; optionNames: string[] }>;
}

const TIME_PRESETS = [
  { id: "ALL", label: "All Slots", day: "", time: "" },
  { id: "FRI_MORNING", label: "Fri 09:00 (Morning)", day: "FRI", time: "09:00" },
  { id: "SUN_MORNING", label: "Sun 09:00 (Morning)", day: "SUN", time: "09:00" },
  { id: "MON_MORNING", label: "Mon 09:00 (Morning)", day: "MON", time: "09:00" },
  { id: "FRI_LUNCH", label: "Fri 13:00 (Lunch)", day: "FRI", time: "13:00" },
  { id: "SAT_DINNER", label: "Sat 20:30 (Dinner)", day: "SAT", time: "20:30" },
];

export default function App() {
  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "";

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [outlets, setOutlets] = useState<OutletInfo[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [selectedOutlet, setSelectedOutlet] = useState<OutletCode>("AMINABAD");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedStation, setSelectedStation] = useState<string>("ALL");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showOnlyAvailable, setShowOnlyAvailable] = useState(false);

  const [menuItems, setMenuItems] = useState<MenuItemDTO[]>([]);
  const [dataSource, setDataSource] = useState<string>("");
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [activeModalItem, setActiveModalItem] = useState<MenuItemDTO | null>(null);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [preview, setPreview] = useState<OrderPreviewResponse | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const activePreset = TIME_PRESETS.find((p) => p.id === selectedPresetId) ?? TIME_PRESETS[0];

  useEffect(() => {
    async function loadMeta() {
      try {
        const [healthRes, outletsRes] = await Promise.all([
          fetch(`${apiBase}/api/v1/health`),
          fetch(`${apiBase}/api/v1/outlets`),
        ]);
        if (healthRes.ok) {
          setHealth(await healthRes.json());
        }
        if (outletsRes.ok) {
          const data = await outletsRes.json();
          setOutlets(data.outlets ?? []);
          setCategories(data.categories ?? []);
        }
      } catch (err) {
        setMenuError(err instanceof Error ? err.message : "Could not connect to backend API");
      }
    }
    loadMeta();
  }, [apiBase]);

  useEffect(() => {
    async function loadMenu() {
      setLoadingMenu(true);
      setMenuError(null);
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== "ALL") params.set("category", selectedCategory);
        if (selectedStation !== "ALL") params.set("station", selectedStation);
        if (activePreset.day) params.set("day", activePreset.day);
        if (activePreset.time) params.set("time", activePreset.time);
        if (search.trim()) params.set("search", search.trim());
        params.set("includeUnavailable", showOnlyAvailable ? "false" : "true");

        const res = await fetch(`${apiBase}/api/v1/outlets/${selectedOutlet}/menu?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? `HTTP ${res.status}`);
        }
        setMenuItems(data.items ?? []);
        setDataSource(data.source ?? "");
      } catch (err) {
        setMenuError(err instanceof Error ? err.message : "Failed to load menu");
      } finally {
        setLoadingMenu(false);
      }
    }
    loadMenu();
  }, [apiBase, selectedOutlet, selectedCategory, selectedStation, activePreset.day, activePreset.time, search, showOnlyAvailable]);

  useEffect(() => {
    async function calculatePreview() {
      if (cart.length === 0) {
        setPreview(null);
        setPreviewError(null);
        return;
      }
      setPreviewError(null);
      try {
        const res = await fetch(`${apiBase}/api/v1/orders/preview`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            outletCode: selectedOutlet,
            day: activePreset.day || undefined,
            time: activePreset.time || undefined,
            items: cart.map(({ code, portionCode, quantity, choices }) => ({
              code,
              portionCode,
              quantity,
              choices,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "Could not calculate order preview");
        }
        setPreview(data.preview);
      } catch (err) {
        setPreview(null);
        setPreviewError(err instanceof Error ? err.message : "Order preview error");
      }
    }
    calculatePreview();
  }, [apiBase, cart, selectedOutlet, activePreset.day, activePreset.time]);

  const currentOutletObj = outlets.find((o) => o.code === selectedOutlet);

  const groupedByStation = useMemo(() => {
    if (!preview) return [];
    const map = new Map<string, typeof preview.lines>();
    for (const line of preview.lines) {
      const existing = map.get(line.kitchenName) ?? [];
      existing.push(line);
      map.set(line.kitchenName, existing);
    }
    return Array.from(map.entries());
  }, [preview]);

  function handleOutletChange(code: OutletCode) {
    setSelectedOutlet(code);
    setCart([]);
    setPreview(null);
  }

  function handleAddToCart(payload: {
    item: MenuItemDTO;
    portionCode: "FULL" | "HALF";
    quantity: number;
    choices: Array<{ groupName: string; optionNames: string[] }>;
  }) {
    const choiceKey = JSON.stringify(payload.choices);
    const key = `${payload.item.code}:${payload.portionCode}:${choiceKey}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key ? { ...c, quantity: c.quantity + payload.quantity } : c,
        );
      }
      return [
        ...prev,
        {
          key,
          code: payload.item.code,
          portionCode: payload.portionCode,
          quantity: payload.quantity,
          choices: payload.choices,
        },
      ];
    });
    setActiveModalItem(null);
  }

  return (
    <div className="min-h-screen bg-slate-950/65 px-4 py-6 text-slate-900 backdrop-blur-[2px] md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-white/20 bg-white/95 p-5 shadow-lg md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
              Nawabi Dastarkhwan Foods Pvt. Ltd. • TableTurn Phase 1
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Core Ordering &amp; Outlet Menu
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Outlet-specific pricing, time slots, portions, customisations &amp; kitchen station routing
              {dataSource ? ` • Source: ${dataSource}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {outlets.map((outlet) => (
              <button
                key={outlet.code}
                type="button"
                onClick={() => handleOutletChange(outlet.code)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  selectedOutlet === outlet.code
                    ? "bg-slate-900 text-white shadow"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {outlet.name}
              </button>
            ))}
            <span
              className={`ml-1 rounded-full px-3 py-1 text-xs font-medium ${
                health?.status === "success"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {health?.status === "success" ? "API Online" : "API Offline"}
            </span>
          </div>
        </header>

        {/* Filters */}
        <section className="rounded-2xl border border-white/20 bg-white/95 p-4 shadow-md">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Search Dish or Code
              </label>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="e.g. Mutton Korma or ND523"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Service Time Slot
              </label>
              <select
                value={selectedPresetId}
                onChange={(e) => setSelectedPresetId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                {TIME_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Kitchen Station
              </label>
              <select
                value={selectedStation}
                onChange={(e) => setSelectedStation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              >
                <option value="ALL">All Stations</option>
                {(currentOutletObj?.stations ?? []).map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name} ({st.screenCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={showOnlyAvailable}
                  onChange={(e) => setShowOnlyAvailable(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Available in selected slot only
              </label>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                selectedCategory === "ALL"
                  ? "bg-amber-600 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              All Sections
            </button>
            {categories.map((cat) => (
              <button
                key={cat.code}
                type="button"
                onClick={() => setSelectedCategory(cat.code)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  selectedCategory === cat.code
                    ? "bg-amber-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </section>

        {/* Main Content: Menu Grid + Order Ticket */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2">
            {menuError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                {menuError}
              </div>
            )}

            {loadingMenu ? (
              <div className="rounded-2xl bg-white/95 p-8 text-center text-sm text-slate-500">
                Loading {currentOutletObj?.name ?? selectedOutlet} menu...
              </div>
            ) : menuItems.length === 0 ? (
              <div className="rounded-2xl bg-white/95 p-8 text-center text-sm text-slate-500">
                No menu items match the selected outlet, station, or time slot filters.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {menuItems.map((item) => (
                  <article
                    key={item.code}
                    className={`flex flex-col justify-between rounded-2xl border bg-white/95 p-4 shadow-sm transition ${
                      item.isAvailableForSlot
                        ? "border-slate-200 hover:border-slate-400 hover:shadow-md"
                        : "border-slate-200/70 opacity-65"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                          {item.code}
                        </span>
                        <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-800">
                          {item.kitchenName} Station
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-bold text-slate-900">{item.dishName}</h3>
                      <p className="text-xs text-slate-500">{item.categoryName}</p>

                      <div className="mt-3 flex flex-wrap items-baseline gap-3">
                        <div>
                          <span className="text-xs text-slate-500">Full: </span>
                          <span className="text-base font-bold text-slate-900">
                            ₹{item.effectiveFullPrice}
                          </span>
                        </div>
                        {item.isHalfAvailable && item.effectiveHalfPrice !== null && (
                          <div>
                            <span className="text-xs text-slate-500">Half: </span>
                            <span className="text-sm font-semibold text-slate-800">
                              ₹{item.effectiveHalfPrice}
                            </span>
                            {item.isHalfInferred && (
                              <span className="ml-1 text-[10px] text-amber-700">(60% rule)</span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.timeSlots.map((slot) => (
                          <span
                            key={slot.code}
                            className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                          >
                            {slot.label}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span
                        className={`text-xs font-semibold ${
                          item.isAvailableForSlot ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {item.isAvailableForSlot ? "Available" : "Unavailable in slot"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveModalItem(item)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Customize &amp; Add
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Order Ticket & Kitchen Routing */}
          <aside className="rounded-2xl border border-white/20 bg-white/95 p-5 shadow-lg lg:sticky lg:top-6 lg:h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Order Ticket</h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Outlet: <span className="font-semibold text-slate-800">{currentOutletObj?.name}</span>
              {activePreset.day ? ` • ${activePreset.label}` : ""}
            </p>

            {previewError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {previewError}
              </div>
            )}

            {cart.length === 0 ? (
              <p className="mt-6 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                Select any dish to choose portion size, spice/accompaniment preferences, and preview
                kitchen station routing.
              </p>
            ) : preview ? (
              <div className="mt-4 space-y-4">
                <div className="space-y-2.5">
                  {preview.lines.map((line, index) => (
                    <div
                      key={`${line.code}-${line.portionCode}-${index}`}
                      className="rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">
                            {line.quantity}× {line.dishName} ({line.portionLabel})
                          </p>
                          <p className="text-slate-500">
                            {line.code} • Station: <span className="font-semibold">{line.kitchenName}</span>
                          </p>
                          {line.selectedChoices.length > 0 && (
                            <p className="mt-1 text-slate-600">
                              {line.selectedChoices
                                .map((c) => `${c.groupName}: ${c.optionNames.join(", ")}`)
                                .join(" • ")}
                            </p>
                          )}
                        </div>
                        <span className="font-bold text-slate-900">₹{line.lineTotal}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-slate-50 p-3 text-xs">
                  <p className="font-semibold uppercase tracking-wide text-slate-500">
                    Kitchen Station Routing
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {groupedByStation.map(([stationName, lines]) => (
                      <div key={stationName} className="flex items-center justify-between">
                        <span className="font-semibold text-indigo-900">{stationName} Station</span>
                        <span className="text-slate-700">
                          {lines.reduce((acc, l) => acc + l.quantity, 0)} item(s)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Total Batch Plate Equivalent</span>
                    <span>{preview.totalPlateDeduction} plates</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-base font-bold text-slate-900">
                    <span>Server-Computed Subtotal</span>
                    <span>₹{preview.subtotal}</span>
                  </div>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </div>

      {activeModalItem && (
        <MenuItemModal
          item={activeModalItem}
          onClose={() => setActiveModalItem(null)}
          onAdd={handleAddToCart}
        />
      )}
    </div>
  );
}
