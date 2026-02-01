import { 
  ZoomIn, 
  ZoomOut, 
  Grid3X3, 
  Activity, 
  RotateCcw, 
  Trash2,
  Play,
  Square,
  Info,
  Save,
  History
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ToolbarProps {
  isSimulating: boolean;
  onToggleSimulation: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onClear: () => void;
  circuitComplete: boolean;
  onSaveVersion?: () => void;
  onOpenHistory?: () => void;
}

export function Toolbar({
  isSimulating,
  onToggleSimulation,
  onZoomIn,
  onZoomOut,
  onReset,
  onClear,
  circuitComplete,
  onSaveVersion,
  onOpenHistory,
}: ToolbarProps) {
  const tools = [
    { icon: Save, label: "Save Version", onClick: onSaveVersion, color: "text-emerald-500 hover:text-emerald-600 hover:bg-emerald-50" },
    { icon: History, label: "Version History", onClick: onOpenHistory, color: "text-orange-500 hover:text-orange-600 hover:bg-orange-50" },
    { icon: ZoomOut, label: "Zoom Out", onClick: onZoomOut },
    { icon: ZoomIn, label: "Zoom In", onClick: onZoomIn },
    { icon: Grid3X3, label: "Toggle Grid", onClick: () => {} },
    { icon: Activity, label: "Analyze Circuit", onClick: () => {} },
    { icon: RotateCcw, label: "Reset View", onClick: onReset },
    { icon: Trash2, label: "Clear All", onClick: onClear, variant: "destructive" as const },
  ];

  return (
    <div className="w-14 bg-white border-l border-slate-200 flex flex-col items-center py-4 gap-2 shadow-sm">
      {/* Simulation control */}
      <div className="relative">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isSimulating ? "destructive" : "default"}
              size="icon"
              onClick={onToggleSimulation}
              disabled={!circuitComplete && !isSimulating}
              className={`mb-2 w-10 h-10 rounded-xl shadow-lg ${
                isSimulating 
                  ? "bg-rose-500 hover:bg-rose-600 shadow-rose-500/25" 
                  : circuitComplete 
                    ? "bg-gradient-to-br from-emerald-400 to-green-500 hover:from-emerald-500 hover:to-green-600 shadow-emerald-500/25" 
                    : "bg-slate-200"
              }`}
            >
              {isSimulating ? (
                <Square className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">
            {isSimulating 
              ? "Stop Simulation" 
              : circuitComplete 
                ? "Run Simulation"
                : "Connect circuit to simulate"}
          </TooltipContent>
        </Tooltip>
        
        {/* Circuit status indicator */}
        <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
          isSimulating 
            ? 'bg-emerald-400 animate-pulse' 
            : circuitComplete 
              ? 'bg-emerald-400' 
              : 'bg-amber-400'
        }`} />
      </div>

      {/* Circuit status */}
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${
            circuitComplete ? 'bg-emerald-50 text-emerald-500' : 'bg-amber-50 text-amber-500'
          }`}>
            <Info className="h-4 w-4" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-[200px]">
          {circuitComplete 
            ? "Circuit complete! Ready to simulate." 
            : "Circuit incomplete. Connect all components to form a complete circuit."}
        </TooltipContent>
      </Tooltip>

      {/* Divider */}
      <div className="w-8 h-px bg-slate-200 my-2" />

      {/* Tools */}
      {tools.map((tool, index) => (
        <Tooltip key={index}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={tool.onClick}
              className={`w-9 h-9 rounded-xl transition-all ${
                tool.color 
                  ? tool.color
                  : tool.variant === 'destructive' 
                    ? 'text-rose-500 hover:text-rose-600 hover:bg-rose-50' 
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
              }`}
            >
              <tool.icon className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">{tool.label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}
