import { CheckCircle2, Circle, Loader2, XCircle, AlertCircle } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

export interface AILogEntry {
  id: string;
  step: string;
  status: 'pending' | 'running' | 'success' | 'error' | 'warning';
  message?: string;
  timestamp: Date;
}

interface AIProgressLogProps {
  logs: AILogEntry[];
  isVisible: boolean;
}

export function AIProgressLog({ logs, isVisible }: AIProgressLogProps) {
  if (!isVisible || logs.length === 0) return null;

  const getIcon = (status: AILogEntry['status']) => {
    switch (status) {
      case 'pending':
        return <Circle className="w-4 h-4 text-slate-400" />;
      case 'running':
        return <Loader2 className="w-4 h-4 text-orange-500 animate-spin" />;
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-rose-500" />;
      case 'warning':
        return <AlertCircle className="w-4 h-4 text-amber-500" />;
    }
  };

  const getStatusColor = (status: AILogEntry['status']) => {
    switch (status) {
      case 'pending':
        return 'text-slate-500';
      case 'running':
        return 'text-orange-600';
      case 'success':
        return 'text-emerald-600';
      case 'error':
        return 'text-rose-600';
      case 'warning':
        return 'text-amber-600';
    }
  };

  return (
    <div className="absolute bottom-24 left-1/2 -translate-x-1/2 w-96 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
      <div className="px-4 py-2 border-b border-slate-100 bg-gradient-to-r from-orange-50 to-amber-50">
        <h3 className="text-sm font-medium flex items-center gap-2 text-slate-700">
          <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
          AI Circuit Generator
        </h3>
      </div>
      <ScrollArea className="h-48">
        <div className="p-3 space-y-2">
          {logs.map((log) => (
            <div key={log.id} className="flex items-start gap-3">
              <div className="mt-0.5">{getIcon(log.status)}</div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${getStatusColor(log.status)}`}>
                  {log.step}
                </p>
                {log.message && (
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {log.message}
                  </p>
                )}
              </div>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {log.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
