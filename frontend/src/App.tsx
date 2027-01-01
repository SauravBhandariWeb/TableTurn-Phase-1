import { FormEvent, useEffect, useMemo, useState } from "react";
import { MenuItemModal } from "./components/MenuItemModal";
import type { MenuItemDTO, OrderPreviewResponse } from "./types/menu";
import {
  authApi,
  menuApi,
  orderApi,
  outletApi,
  type OutletDTO,
  type StaffInfo,
} from "./services/api";
import type { OrderDTO, OrderType } from "./types/order";

interface Session {
  token: string;
  expiresAt: string;
  staff: StaffInfo;
}

interface CartEntry {
  id: string;
  item: MenuItemDTO;
  portionCode: "FULL" | "HALF";
  quantity: number;
  choices: Array<{ groupName: string; optionNames: string[] }>;
}

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

const foodIcons: Record<string, string> = {
  BIRYANI: "🍚",
  HANDI: "🍲",
  KEBAB: "🍢",
  CURRY: "🥘",
  BREAD: "🫓",
  DESSERT: "🍮",
};

function readSession(): Session | null {
  try {
    const value = sessionStorage.getItem("tableturn.session");
    return value ? (JSON.parse(value) as Session) : null;
  } catch {
    sessionStorage.removeItem("tableturn.session");
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState<Session | null>(readSession);
  const [booting, setBooting] = useState(Boolean(readSession()));
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [companySlug, setCompanySlug] = useState("nawabi-dastarkhwan");
  const [loginLoading, setLoginLoading] = useState(false);

  const [outlets, setOutlets] = useState<OutletDTO[]>([]);
  const [selectedOutletCode, setSelectedOutletCode] = useState("");
  const [menuItems, setMenuItems] = useState<MenuItemDTO[]>([]);
  const [categories, setCategories] = useState<Array<{ code: string; name: string }>>([]);
  const [menuLoading, setMenuLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [selectedItem, setSelectedItem] = useState<MenuItemDTO | null>(null);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [preview, setPreview] = useState<OrderPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [orderType, setOrderType] = useState<OrderType>("DINE_IN");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return localStorage.getItem("tableturn.theme") === "dark" ? "dark" : "light";
  });

  useEffect(() => {
    localStorage.setItem("tableturn.theme", theme);
  }, [theme]);


  const selectedOutlet = outlets.find((outlet) => outlet.code === selectedOutletCode);

  useEffect(() => {
    const token = session?.token;
    if (!token) {
      setBooting(false);
      return;
    }

    let cancelled = false;
    setBooting(true);

    Promise.all([authApi.me(token), outletApi.list(token)])
      .then(([authResponse, outletResponse]) => {
        if (cancelled) return;

        const identity = authResponse.data;
        if (identity.companyId !== session?.staff.companyId) {
          throw new Error("Your session belongs to a different company.");
        }

        const activeOutlets = outletResponse.data.filter((outlet) => outlet.isActive);
        setOutlets(activeOutlets);

        const assignedOutlet = identity.outletId
          ? activeOutlets.find((outlet) => outlet.id === identity.outletId)
          : undefined;

        setSelectedOutletCode(
          assignedOutlet?.code ?? activeOutlets[0]?.code ?? "",
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        sessionStorage.removeItem("tableturn.session");
        setSession(null);
        setError(
          err instanceof Error
            ? err.message
            : "Your session expired. Please sign in again.",
        );
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token || !selectedOutletCode) {
      setMenuItems([]);
      return;
    }

    let cancelled = false;
    setMenuLoading(true);
    setError("");

    menuApi
      .list(session.token, selectedOutletCode)
      .then((result) => {
        if (cancelled) return;
        setMenuItems(result.items);
        setCategories(result.categories);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load menu.");
          setMenuItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setMenuLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.token, selectedOutletCode]);

  useEffect(() => {
    if (!session?.token || !selectedOutlet?.id) {
      setOrders([]);
      return;
    }

    let cancelled = false;
    setOrdersLoading(true);

    orderApi
      .list(session.token, 25)
      .then((result) => {
        if (cancelled) return;
        setOrders(
          result.orders.filter((order) => order.outletId === selectedOutlet.id),
        );
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setOrders([]);
          setError(
            err instanceof Error
              ? err.message
              : "Could not load recent orders.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setOrdersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.token, selectedOutlet?.id]);

  const filteredItems = useMemo(() => {
    const term = search.trim().toLowerCase();

    return menuItems.filter((item) => {
      const categoryMatches =
        activeCategory === "ALL" || item.categoryCode === activeCategory;

      const searchMatches =
        !term ||
        item.dishName.toLowerCase().includes(term) ||
        item.code.toLowerCase().includes(term) ||
        item.kitchenName.toLowerCase().includes(term);

      return categoryMatches && searchMatches;
    });
  }, [menuItems, search, activeCategory]);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoginLoading(true);

    try {
      const response = await authApi.login({ companySlug, loginId, password });
      const nextSession: Session = {
        token: response.data.token,
        expiresAt: response.data.expiresAt,
        staff: response.data.staff,
      };

      sessionStorage.setItem("tableturn.session", JSON.stringify(nextSession));
      setCart([]);
      setPreview(null);
      setOutlets([]);
      setSession(nextSession);
      setPassword("");
      setSuccess("Welcome to TableTurn.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    if (session) {
      try {
        await authApi.logout(session.token);
      } catch {
        // Clear the local session even when the server is unreachable.
      }
    }

    sessionStorage.removeItem("tableturn.session");
    setSession(null);
    setOutlets([]);
    setMenuItems([]);
    setCart([]);
    setPreview(null);
    setSelectedOutletCode("");
    setSuccess("");
    setError("");
  }

  function handleOutletChange(code: string) {
    setSelectedOutletCode(code);
    setActiveCategory("ALL");
    setSearch("");
    setCart([]);
    setPreview(null);
    setSuccess("");
  }

  function handleAdd(payload: {
    item: MenuItemDTO;
    portionCode: "FULL" | "HALF";
    quantity: number;
    choices: Array<{ groupName: string; optionNames: string[] }>;
  }) {
    const signature = JSON.stringify({
      code: payload.item.code,
      portion: payload.portionCode,
      choices: payload.choices,
    });

    setCart((current) => {
      const existing = current.find(
        (entry) =>
          JSON.stringify({
            code: entry.item.code,
            portion: entry.portionCode,
            choices: entry.choices,
          }) === signature,
      );

      if (existing) {
        return current.map((entry) =>
          entry.id === existing.id
            ? { ...entry, quantity: entry.quantity + payload.quantity }
            : entry,
        );
      }

      return [
        ...current,
        {
          id: `${payload.item.code}-${Date.now()}`,
          ...payload,
        },
      ];
    });

    setPreview(null);
    setSelectedItem(null);
    setSuccess(`${payload.item.dishName} added to your order.`);
  }

  function updateQuantity(id: string, change: number) {
    setCart((current) =>
      current
        .map((entry) =>
          entry.id === id
            ? { ...entry, quantity: entry.quantity + change }
            : entry,
        )
        .filter((entry) => entry.quantity > 0),
    );
    setPreview(null);
  }

  function removeItem(id: string) {
    setCart((current) => current.filter((entry) => entry.id !== id));
    setPreview(null);
  }

  async function calculatePreview() {
    if (!session || !selectedOutletCode || cart.length === 0) return;

    setPreviewLoading(true);
    setError("");
    setSuccess("");

    try {
      const result = await menuApi.preview(session.token, {
        outletCode: selectedOutletCode,
        items: cart.map((entry) => ({
          code: entry.item.code,
          portionCode: entry.portionCode,
          quantity: entry.quantity,
          choices: entry.choices,
        })),
      });

      setPreview(result.preview);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Could not calculate order.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handlePlaceOrder() {
    if (!session || !selectedOutletCode || cart.length === 0 || !preview) {
      return;
    }

    setPlacingOrder(true);
    setError("");
    setSuccess("");

    try {
      const result = await orderApi.create(session.token, {
        source: "COUNTER",
        orderType,
        outletCode: selectedOutletCode,
        items: cart.map((entry) => ({
          code: entry.item.code,
          portionCode: entry.portionCode,
          quantity: entry.quantity,
          choices: entry.choices,
        })),
      });

      setCart([]);
      setPreview(null);
      setSuccess(
        `Order placed successfully. Order ID: ${result.order.id}`,
      );

      try {
        const refreshed = await orderApi.list(session.token, 25);
        setOrders(
          refreshed.orders.filter(
            (order) => order.outletId === selectedOutlet?.id,
          ),
        );
      } catch {
        setError(
          "Order was placed successfully, but recent orders could not refresh. Use Refresh to try again.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not place order.",
      );
    } finally {
      setPlacingOrder(false);
    }
  }

  if (booting) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f2e9]">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#e6d6b9] border-t-[#9b542b]" />
          <p className="mt-4 text-sm font-medium text-stone-600">Preparing your restaurant workspace...</p>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main data-theme={theme} className={`login-shell ${theme === "dark" ? "login-shell-dark" : "login-shell-light"} flex min-h-screen items-center justify-center p-4 sm:p-8`}>
        <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] bg-white shadow-2xl lg:grid-cols-2">
          <section className="login-brand flex min-h-[280px] flex-col justify-between p-8 text-white sm:p-12 lg:min-h-[620px]">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c49a70]/50 bg-[#c49a70]/10 font-serif text-sm font-bold tracking-wider text-[#f0d0a8]">
                ND
              </div>
              <p className="mt-8 text-xs font-semibold uppercase tracking-[0.28em] text-[#e9c9a4]">
                Nawabi Dastarkhwan
              </p>
              <h1 className="mt-3 max-w-md font-serif text-4xl font-semibold leading-tight sm:text-5xl">
                The art of serving, made effortless.
              </h1>
              <p className="mt-5 max-w-sm text-sm leading-7 text-white/70">
                One thoughtful workspace for your team, your menu and every order that reaches the table.
              </p>
            </div>
            <div className="mt-10 border-t border-white/15 pt-5">
              <p className="font-serif text-lg italic text-[#e9c9a4]">A taste of Awadh. A rhythm of service.</p>
              <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-white/45">TableTurn · Restaurant Operations</p>
            </div>
          </section>

          <section className="login-form-panel flex items-center justify-center px-7 py-10 sm:px-12">
            <form onSubmit={handleLogin} className="w-full max-w-sm">
              <div className="mb-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
                  className="login-theme-toggle rounded-full border px-4 py-2 text-xs font-semibold transition"
                >
                  {theme === "light" ? "☾  Dark theme" : "☀  Light theme"}
                </button>
              </div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a05c32]">
                Team access
              </div>
              <h2 className="mt-3 font-serif text-3xl font-semibold text-stone-900">
                Welcome back
              </h2>
              <p className="mt-2 text-sm leading-6 text-stone-500">
                Sign in with your restaurant staff credentials.
              </p>

              <label className="mt-8 block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Company
                <input
                  value={companySlug}
                  onChange={(event) => setCompanySlug(event.target.value)}
                  required
                  autoComplete="organization"
                  className="form-field mt-2"
                  placeholder="Company slug"
                />
              </label>

              <label className="mt-5 block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Staff login ID
                <input
                  value={loginId}
                  onChange={(event) => setLoginId(event.target.value)}
                  required
                  autoComplete="username"
                  className="form-field mt-2"
                  placeholder="Enter your staff ID"
                />
              </label>

              <label className="mt-5 block text-xs font-semibold uppercase tracking-wider text-stone-600">
                Password
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  autoComplete="current-password"
                  className="form-field mt-2"
                  placeholder="Enter your password"
                />
              </label>

              {error && (
                <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <button
                disabled={loginLoading}
                className="mt-7 flex w-full items-center justify-center rounded-xl bg-[#34251e] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-stone-900/10 transition hover:bg-[#523627] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loginLoading ? "Signing in..." : "Enter workspace →"}
              </button>
              <p className="mt-6 text-center text-xs text-stone-400">
                Secure staff access · Company-scoped workspace
              </p>
            </form>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div data-theme={theme} className={`app-shell min-h-screen ${theme === "dark" ? "theme-dark" : "theme-light"}`}>
      <header className="sticky top-0 z-30 border-b border-[#e9e1d5] bg-[#fffdf9]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#38271f] font-serif text-xl text-[#f2d6ad]">
              T
            </div>
            <div className="min-w-0">
              <p className="truncate font-serif text-lg font-semibold leading-tight sm:text-xl">TableTurn</p>
              <p className="hidden text-[10px] font-semibold uppercase tracking-[0.19em] text-[#a16a42] sm:block">
                Nawabi Dastarkhwan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{session.staff.fullName}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                {session.staff.role.replaceAll("_", " ")}
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ead9c4] text-sm font-bold text-[#68432c]">
              {session.staff.fullName.charAt(0).toUpperCase()}
            </div>
            <button
              type="button"
              onClick={() => setTheme((current) => current === "light" ? "dark" : "light")}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              className="flex h-9 items-center gap-2 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-600 transition hover:bg-stone-100"
            >
              <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
              <span className="hidden sm:inline">{theme === "light" ? "Dark" : "Light"} mode</span>
            </button>
            <button onClick={handleLogout} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-600 transition hover:bg-stone-100">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-7 sm:py-9">
        <section className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#a5673d]">
              Restaurant service workspace
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#33251e] sm:text-4xl">
              Good to see you, {session.staff.fullName.split(" ")[0]}.
            </h1>
            <p className="mt-2 text-sm text-stone-500">
              Prepare an order with care. Your team and kitchen are on the same page.
            </p>
          </div>

          <div className="w-full rounded-2xl border border-[#e9dfd0] bg-white p-3 shadow-sm sm:max-w-xs">
            <label htmlFor="outlet" className="block px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-500">
              Service outlet
            </label>
            <select
              id="outlet"
              value={selectedOutletCode}
              onChange={(event) => handleOutletChange(event.target.value)}
              disabled={outlets.length <= 1}
              className="mt-1 w-full bg-transparent px-1 py-1.5 text-sm font-semibold text-[#3c2c23] outline-none disabled:opacity-80"
            >
              {outlets.map((outlet) => (
                <option key={outlet.id} value={outlet.code}>
                  {outlet.name} · {outlet.code}
                </option>
              ))}
            </select>
          </div>
        </section>

        {error && (
          <div role="alert" className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Dismiss error">✕</button>
          </div>
        )}

        {success && (
          <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {success}
          </div>
        )}

        <section className="mb-6 rounded-2xl border border-[#e9dfd0] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#a16a42]">
                Order history
              </p>
              <h2 className="mt-1 font-serif text-xl font-semibold text-[#382920]">
                Recent orders
              </h2>
            </div>
            <button
              type="button"
              disabled={ordersLoading}
              onClick={async () => {
                if (!session) return;
                setOrdersLoading(true);
                try {
                  const result = await orderApi.list(session.token, 25);
                  setOrders(
                    result.orders.filter(
                      (order) => order.outletId === selectedOutlet?.id,
                    ),
                  );
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "Could not refresh orders.",
                  );
                } finally {
                  setOrdersLoading(false);
                }
              }}
              className="rounded-lg border border-[#e9dfd0] px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-50"
            >
              {ordersLoading ? "Loading..." : "Refresh"}
            </button>
          </div>

          {ordersLoading && orders.length === 0 ? (
            <p className="py-5 text-center text-sm text-stone-500">
              Loading recent orders...
            </p>
          ) : orders.length === 0 ? (
            <p className="py-5 text-center text-sm text-stone-500">
              No saved orders for this outlet yet.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.slice(0, 5).map((order) => (
                <article
                  key={order.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#eee7dd] p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="break-all text-xs font-bold text-stone-800">
                      Order #{order.id}
                    </p>
                    <p className="mt-1 text-[11px] text-stone-500">
                      {order.orderType.replace("_", " ")} · {order.source}
                      {" · "}
                      {new Date(order.createdAt).toLocaleString("en-IN")}
                    </p>
                    <p className="mt-1 text-xs text-stone-600">
                      {order.items.reduce(
                        (sum, item) => sum + item.quantity,
                        0,
                      )}{" "}
                      items · {order.items.map((item) => item.itemName).join(", ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <span className="rounded-full bg-[#f4eee6] px-3 py-1 text-[10px] font-bold text-[#79472c]">
                      {order.status}
                    </span>
                    <span className="text-sm font-bold text-[#75452c]">
                      {money(order.total)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {!selectedOutlet && outlets.length === 0 ? (
          <div className="rounded-2xl border border-[#e9dfd0] bg-white p-8 text-center">
            <p className="font-serif text-xl">No active outlet available</p>
            <p className="mt-2 text-sm text-stone-500">Ask your company administrator to assign an active outlet.</p>
          </div>
        ) : (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_370px]">
            <section className="order-2 min-w-0 xl:order-1">
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-[#382920]">Explore the menu</h2>
                  <p className="mt-1 text-xs text-stone-500">
                    {selectedOutlet?.name} · {menuItems.length} menu items
                  </p>
                </div>
                <label className="search-box flex min-w-0 w-full items-center gap-3 rounded-xl border border-[#e7dfd4] bg-white px-3 sm:max-w-[280px]">
                  <span aria-hidden="true" className="flex h-10 w-5 shrink-0 items-center justify-center text-lg text-[#a16a42]">⌕</span>
                  <input
                    type="text"
                    aria-label="Search dishes or station"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search dishes or station..."
                    className="min-w-0 flex-1 border-0 bg-transparent py-3 pr-1 text-sm text-stone-800 outline-none placeholder:text-stone-400 focus:ring-0"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Clear search"
                      className="shrink-0 px-1 text-stone-400 hover:text-stone-700"
                    >
                      ✕
                    </button>
                  )}
                </label>
              </div>

              <div className="mb-5 flex gap-2 overflow-x-auto pb-2">
                <button
                  onClick={() => setActiveCategory("ALL")}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${activeCategory === "ALL" ? "bg-[#3b2a21] text-white" : "border border-[#e6ddcf] bg-white text-stone-600 hover:bg-[#f0e8dc]"}`}
                >
                  All dishes
                </button>
                {categories.map((category) => (
                  <button
                    key={category.code}
                    onClick={() => setActiveCategory(category.code)}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition ${activeCategory === category.code ? "bg-[#3b2a21] text-white" : "border border-[#e6ddcf] bg-white text-stone-600 hover:bg-[#f0e8dc]"}`}
                  >
                    {category.name}
                  </button>
                ))}
              </div>

              {menuLoading ? (
                <div className="grid min-h-64 place-items-center rounded-2xl border border-[#e9dfd0] bg-white">
                  <p className="text-sm text-stone-500">Preparing the menu...</p>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#d9c9b6] bg-white p-10 text-center">
                  <p className="text-3xl">🍽️</p>
                  <p className="mt-3 font-serif text-xl">No dishes found</p>
                  <p className="mt-1 text-sm text-stone-500">Try another category or search term.</p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                  {filteredItems.map((item) => (
                    <article key={`${item.outletCode}-${item.code}`} className="menu-card group flex min-h-[190px] flex-col rounded-2xl border border-[#e9e1d6] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#d9c2a9] hover:shadow-md">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5eee4] text-2xl">
                          {foodIcons[item.categoryCode] ?? "🍽️"}
                        </div>
                        <span className="rounded-full bg-[#f4eee6] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#95613a]">
                          {item.categoryName}
                        </span>
                      </div>
                      <div className="mt-4 flex-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          {item.code} · {item.kitchenName}
                        </p>
                        <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-[#382920]">
                          {item.dishName}
                        </h3>
                        <div className="mt-2 flex items-center gap-2 text-xs text-stone-500">
                          <span>{item.isAvailableForSlot ? "Available" : "Check time slot"}</span>
                          <span>·</span>
                          <span>{item.isHalfAvailable ? "Full & half" : "Full portion"}</span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-[#f0ebe4] pt-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-stone-400">Starting at</p>
                          <p className="text-base font-bold text-[#79472c]">{money(Math.min(item.effectiveFullPrice, item.effectiveHalfPrice ?? item.effectiveFullPrice))}</p>
                        </div>
                        <button
                          disabled={!item.isActive}
                          onClick={() => setSelectedItem(item)}
                          className="rounded-xl bg-[#3c2b22] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#69442e] disabled:opacity-40"
                        >
                          Customize +
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <aside className="order-1 overflow-hidden rounded-2xl border border-[#e6ddcf] bg-white shadow-sm xl:order-2 xl:sticky xl:top-24">
              <div className="border-b border-[#eee7dd] bg-[#fbf8f2] p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a36c42]">Current service</p>
                    <h2 className="mt-1 font-serif text-2xl font-semibold text-[#37271f]">Your order</h2>
                  </div>
                  <span className="flex h-9 min-w-9 items-center justify-center rounded-full bg-[#39291f] px-2 text-xs font-bold text-white">
                    {cartCount}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-500">{selectedOutlet?.name ?? "Choose an outlet"}</p>
              </div>

              <div className="max-h-[390px] space-y-3 overflow-y-auto p-4">
                {cart.length === 0 ? (
                  <div className="py-10 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f5eee4] text-2xl">🧾</div>
                    <p className="mt-3 font-serif text-lg text-stone-800">Your order is waiting</p>
                    <p className="mt-1 text-xs text-stone-500">Choose a dish from the menu to get started.</p>
                  </div>
                ) : (
                  cart.map((entry) => {
                    const portion = entry.item.portions.find((p) => p.code === entry.portionCode);
                    const price = entry.portionCode === "FULL"
                      ? entry.item.effectiveFullPrice
                      : entry.item.effectiveHalfPrice ?? portion?.price ?? 0;

                    return (
                      <div key={entry.id} className="rounded-xl border border-[#eee7dd] p-3">
                        <div className="flex justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-800">{entry.item.dishName}</p>
                            <p className="mt-0.5 text-[11px] text-stone-500">
                              {entry.portionCode} portion · {entry.item.kitchenName}
                            </p>
                            {entry.choices.map((choice) => (
                              <p key={choice.groupName} className="mt-1 text-[10px] leading-4 text-stone-500">
                                {choice.groupName}: {choice.optionNames.join(", ")}
                              </p>
                            ))}
                          </div>
                          <button onClick={() => removeItem(entry.id)} className="h-6 shrink-0 text-xs text-stone-400 hover:text-red-600" aria-label={`Remove ${entry.item.dishName}`}>✕</button>
                        </div>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button onClick={() => updateQuantity(entry.id, -1)} className="quantity-btn">−</button>
                            <span className="w-5 text-center text-xs font-bold">{entry.quantity}</span>
                            <button onClick={() => updateQuantity(entry.id, 1)} className="quantity-btn">+</button>
                          </div>
                          <span className="text-sm font-bold text-[#75452c]">{money(price * entry.quantity)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-[#eee7dd] p-4">
                <div className="mb-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">
                    Order type
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOrderType("DINE_IN")}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        orderType === "DINE_IN"
                          ? "border-[#6f4930] bg-[#f4eee6] text-[#593923]"
                          : "border-[#e9e1d6] text-stone-500 hover:bg-stone-50"
                      }`}
                    >
                      Dine in
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderType("TAKEAWAY")}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        orderType === "TAKEAWAY"
                          ? "border-[#6f4930] bg-[#f4eee6] text-[#593923]"
                          : "border-[#e9e1d6] text-stone-500 hover:bg-stone-50"
                      }`}
                    >
                      Takeaway
                    </button>
                  </div>
                </div>

                {preview ? (
                  <div className="mb-4 rounded-xl bg-[#f4f0e8] p-3">
                    <div className="mb-2 flex justify-between text-xs text-stone-600">
                      <span>Order Subtotal</span>
                      <strong>{money(preview.subtotal)}</strong>
                    </div>
                    <div className="flex justify-between text-xs text-stone-600">
                      <span>Batch plate deduction</span>
                      <strong>{preview.totalPlateDeduction}</strong>
                    </div>

                  </div>
                ) : (
                  <p className="mb-3 text-[11px] leading-5 text-stone-500">
                    Your final estimate will be calculated by the server using the outlet's live menu prices.
                  </p>
                )}

                <button
                  disabled={cart.length === 0 || previewLoading || menuLoading}
                  onClick={calculatePreview}
                  className="flex w-full items-center justify-center rounded-xl bg-[#3a2920] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-stone-900/10 transition hover:bg-[#67452f] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {previewLoading ? "Calculating..." : preview ? "Refresh order estimate" : "Review order →"}
                </button>
                <button
                  type="button"
                  disabled={
                    !preview ||
                    cart.length === 0 ||
                    placingOrder ||
                    previewLoading
                  }
                  onClick={handlePlaceOrder}
                  className="mt-2 flex w-full items-center justify-center rounded-xl bg-[#8a4e2d] px-4 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#6f3d25] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {placingOrder ? "Placing order..." : "Place order"}
                </button>

                <button
                  disabled={cart.length === 0}
                  onClick={() => { setCart([]); setPreview(null); setSuccess(""); }}
                  className="mt-2 w-full rounded-lg py-2 text-xs font-semibold text-stone-500 hover:bg-stone-50 disabled:opacity-30"
                >
                  Clear order
                </button>
                <p className="mt-2 text-center text-[10px] text-stone-400">
                  Server-priced · Saved orders persist in the database
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      {selectedItem && (
        <MenuItemModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onAdd={handleAdd}
        />
      )}

      <footer className="border-t border-[#e9e1d5] bg-[#fffdf9] px-4 py-5 text-center text-[10px] uppercase tracking-[0.16em] text-stone-400">
        TableTurn · Nawabi Dastarkhwan Foods Pvt. Ltd.
      </footer>
    </div>
  );
}
