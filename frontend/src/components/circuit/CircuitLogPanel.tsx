import { AlertCircle, Info, TriangleAlert, Trash2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";

export type CircuitLogLevel = "info" | "warning" | "error";

export interface CircuitLogEntry {
  id: string;
  level: CircuitLogLevel;
  message: string;
  timestamp: Date;
  source?: string;
}

interface CircuitLogPanelProps {
  title?: string;
  logs: CircuitLogEntry[];
  onClear?: () => void;
  className?: string;
}

function iconFor(level: CircuitLogLevel) {
  switch (level) {
    case "info":
      return <Info className="h-4 w-4 text-slate-400" />;
    case "warning":
      return <TriangleAlert className="h-4 w-4 text-amber-500" />;
    case "error":
      return <AlertCircle className="h-4 w-4 text-rose-500" />;
  }
}

function badgeClass(level: CircuitLogLevel) {
  switch (level) {
    case "info":
      return "bg-slate-100 text-slate-500";
    case "warning":
      return "bg-amber-50 text-amber-600";
    case "error":
      return "bg-rose-50 text-rose-600";
  }
}

export function CircuitLogPanel({
  title = "Circuit logs",
  logs,
  onClear,
  className,
}: CircuitLogPanelProps) {
  return (
    <section className={className} aria-label={title}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 py-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-700 truncate">{title}</h2>
          <p className="text-xs text-slate-500 truncate">
            {logs.length === 0 ? "No logs yet" : `${logs.length} entries`}
          </p>
        </div>
        {onClear && logs.length > 0 && (
          <Button variant="outline" size="sm" onClick={onClear} className="h-8 border-slate-200 text-slate-600 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600">
            <Trash2 className="h-4 w-4" />
            <span className="ml-2">Clear</span>
          </Button>
        )}
      </div>

      <ScrollArea className="h-64">
        <div className="p-3 space-y-2">
          {logs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              Run simulation or change properties to see validations here.
            </div>
          ) : (
            logs
              .slice()
              .reverse()
              .map((l) => (
                <div key={l.id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-white px-3 py-2 shadow-sm">
                  <div className="mt-0.5">{iconFor(l.level)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${badgeClass(l.level)}`}>
                        {l.level.toUpperCase()}
                      </span>
                      {l.source && (
                        <span className="text-[10px] text-slate-500 truncate">{l.source}</span>
                      )}
                      <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                        {l.timestamp.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1 break-words">{l.message}</p>
                  </div>
                </div>
              ))
          )}
        </div>
      </ScrollArea>
    </section>
  );
}

