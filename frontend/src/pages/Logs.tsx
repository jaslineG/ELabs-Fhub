import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CircuitLogPanel, CircuitLogEntry } from "@/components/circuit/CircuitLogPanel";

// Lightweight page: expects logs passed via location state OR stored in localStorage.
// We keep it minimal and resilient.

function readStoredLogs(): CircuitLogEntry[] {
  try {
    const raw = localStorage.getItem("circuit_logs_v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<any>;
    return parsed.map((l) => ({
      ...l,
      timestamp: new Date(l.timestamp),
    }));
  } catch {
    return [];
  }
}

export default function Logs() {
  const logs = readStoredLogs();

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-slate-800">Circuit Logs</h1>
            <p className="text-sm text-slate-500">
              Errors and validation messages from your latest simulation.
            </p>
          </div>
          <Button asChild variant="outline" className="border-slate-300 text-slate-700 hover:bg-orange-50 hover:border-orange-300">
            <Link to="/">Back to Circuit</Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-6">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CircuitLogPanel logs={logs} title="Latest run" />
        </div>
      </section>
    </main>
  );
}
