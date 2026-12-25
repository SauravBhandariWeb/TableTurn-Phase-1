import { useState } from "react";

interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const apiBase = import.meta.env.VITE_API_BASE_URL ?? "";

  async function checkBackendHealth() {
    setLoading(true);
    setError(null);
    setHealth(null);
    try {
      const response = await fetch(`${apiBase}/api/v1/health`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data: HealthResponse = await response.json();
      setHealth(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach backend");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Nawabi Dastarkhwan Foods Pvt. Ltd.
        </p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">
          TableTurn Phase 1
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Starter workspace ready for development (React 18 + TypeScript + Vite
          + Tailwind CSS). Feature screens will be built after the Day 7 Design
          Document is approved.
        </p>

        <button
          type="button"
          onClick={checkBackendHealth}
          disabled={loading}
          className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {loading ? "Checking backend..." : "Check Backend Health"}
        </button>

        {health && (
          <pre className="mt-4 overflow-x-auto rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            {JSON.stringify(health, null, 2)}
          </pre>
        )}

        {error && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Backend not reachable ({error}). Start the backend server to verify{" "}
            <code>/api/v1/health</code>.
          </p>
        )}
      </div>
    </main>
  );
}
