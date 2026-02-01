import { CircuitComponent, Wire, SimulationState, ComponentType, WirePoint, COMPONENT_TERMINALS } from "@/types/circuit";
import { useRef, useState, useCallback, useMemo, forwardRef, useImperativeHandle, useEffect } from "react";
import { CircuitComponentRenderer } from "./CircuitComponentRenderer";
import { WireRenderer } from "./WireRenderer";
import { ZoomIn, ZoomOut, Maximize2, Move, Hand } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface CircuitCanvasProps {
  components: CircuitComponent[];
  wires: Wire[];
  simulationState: SimulationState;
  arduinoPinStates?: Record<number, boolean>;
  onDrop: (type: ComponentType, position: { x: number; y: number }) => void;
  onComponentMove: (id: string, position: { x: number; y: number }) => void;
  selectedComponent: string | null;
  onSelectComponent: (id: string | null) => void;
  onAddWire: (wire: Wire) => void;
  onDeleteWire: (wireId: string) => void;
  onDeleteComponent: (id: string) => void;
  onDoubleClickComponent: (component: CircuitComponent) => void;
  onUpdateComponent?: (id: string, updates: Partial<CircuitComponent>) => void;
  onUpdateWirePoints?: (wireId: string, newPoints: WirePoint[]) => void;
  wireColor: 'red' | 'black' | 'blue' | 'green' | 'yellow';
  isViewOnly?: boolean;
}

export interface CircuitCanvasHandle {
  getCanvasElement: () => HTMLDivElement | null;
}

export const CircuitCanvas = forwardRef<CircuitCanvasHandle, CircuitCanvasProps>(({
  components,
  wires,
  simulationState,
  arduinoPinStates = {},
  onDrop,
  onComponentMove,
  selectedComponent,
  onSelectComponent,
  onAddWire,
  onDeleteWire,
  onDeleteComponent,
  onDoubleClickComponent,
  onUpdateComponent,
  onUpdateWirePoints,
  wireColor,
  isViewOnly = false,
}, ref) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [draggingComponent, setDraggingComponent] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  // Pan and Zoom state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [panMode, setPanMode] = useState(false); // Toggle pan mode
  // Helper function to trace if a component is powered by an Arduino pin through the circuit
  const isComponentPoweredByArduino = useCallback((componentId: string, visited: Set<string> = new Set()): boolean => {
    if (visited.has(componentId)) return false;
    visited.add(componentId);

    // Find all wires connected to this component
    const connectedWires = wires.filter(w => 
      w.isComplete && (w.fromComponentId === componentId || w.toComponentId === componentId)
    );

    for (const wire of connectedWires) {
      const otherCompId = wire.fromComponentId === componentId ? wire.toComponentId : wire.fromComponentId;
      const otherTerminal = wire.fromComponentId === componentId ? wire.toTerminal : wire.fromTerminal;
      if (!otherCompId) continue;

      const otherComp = components.find(c => c.id === otherCompId);
      if (!otherComp) continue;

      // Check if connected to Arduino digital pin that's HIGH
      if (otherComp.type === 'arduino-uno') {
        const pinMatch = otherTerminal?.match(/d(\d+)/);
        if (pinMatch) {
          const pinNum = parseInt(pinMatch[1], 10);
          if (arduinoPinStates[pinNum]) {
            return true;
          }
        }
      }

      // Trace through other components (resistors, etc.)
      if (otherComp.type === 'resistor' || otherComp.type === 'switch') {
        // For switch, check if it's closed
        if (otherComp.type === 'switch' && !otherComp.properties?.closed) continue;
        if (isComponentPoweredByArduino(otherCompId, visited)) {
          return true;
        }
      }
    }

    return false;
  }, [wires, components, arduinoPinStates]);

  // Check if component has a complete path to GND
  const hasGroundConnection = useCallback((componentId: string, visited: Set<string> = new Set()): boolean => {
    if (visited.has(componentId)) return false;
    visited.add(componentId);

    const connectedWires = wires.filter(w => 
      w.isComplete && (w.fromComponentId === componentId || w.toComponentId === componentId)
    );

    for (const wire of connectedWires) {
      const otherCompId = wire.fromComponentId === componentId ? wire.toComponentId : wire.fromComponentId;
      const otherTerminal = wire.fromComponentId === componentId ? wire.toTerminal : wire.fromTerminal;
      if (!otherCompId) continue;

      const otherComp = components.find(c => c.id === otherCompId);
      if (!otherComp) continue;

      // Check if connected to Arduino GND
      if (otherComp.type === 'arduino-uno' && otherTerminal?.startsWith('gnd')) {
        return true;
      }

      // Check if connected to battery negative
      if (otherComp.type === 'battery' && otherTerminal === 'neg') {
        return true;
      }

      // Trace through passthrough components (resistors, switches, etc.)
      if (['resistor', 'switch', 'inductor', 'capacitor', 'led'].includes(otherComp.type)) {
        // For switch, check if it's closed
        if (otherComp.type === 'switch' && !otherComp.properties?.closed) continue;
        if (hasGroundConnection(otherCompId, visited)) {
          return true;
        }
      }
    }

    return false;
  }, [wires, components]);  
  // Expose canvas element to parent via ref
  useImperativeHandle(ref, () => ({
    getCanvasElement: () => canvasRef.current,
  }));
  
  // Wire drawing state
  const [isDrawingWire, setIsDrawingWire] = useState(false);
  const [currentWirePoints, setCurrentWirePoints] = useState<WirePoint[]>([]);
  const [wireStartTerminal, setWireStartTerminal] = useState<{ componentId: string; terminalId: string } | null>(null);
  const [cursorPosition, setCursorPosition] = useState<WirePoint | null>(null);
  const [activeTerminal, setActiveTerminal] = useState<{ componentId: string; terminalId: string } | null>(null);

  // Build set of connected terminals for visual feedback
  const connectedTerminals = useMemo(() => {
    const set = new Set<string>();
    wires.filter(w => w.isComplete).forEach(w => {
      set.add(`${w.fromComponentId}-${w.fromTerminal}`);
      if (w.toComponentId && w.toTerminal) {
        set.add(`${w.toComponentId}-${w.toTerminal}`);
      }
    });
    return set;
  }, [wires]);

  // Convert screen coordinates to canvas coordinates (accounting for pan/zoom)
  const screenToCanvas = useCallback((screenX: number, screenY: number) => {
    return {
      x: (screenX - pan.x) / zoom,
      y: (screenY - pan.y) / zoom,
    };
  }, [pan, zoom]);

  // Handle drag over for external drops
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (isViewOnly) return; // Prevent drop in view mode
    const type = e.dataTransfer.getData("componentType") as ComponentType;
    if (!type || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - 30;
    const y = e.clientY - rect.top - 30;

    onDrop(type, { x: Math.max(0, x), y: Math.max(0, y) });
  };

  // Component dragging
  const handleComponentMouseDown = (e: React.MouseEvent, componentId: string) => {
    if (isViewOnly || isDrawingWire || panMode) return; // Prevent move in view mode
    e.stopPropagation();
    
    const component = components.find((c) => c.id === componentId);
    if (!component || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const canvasPos = screenToCanvas(e.clientX - rect.left, e.clientY - rect.top);
    setDraggingComponent(componentId);
    setDragOffset({
      x: canvasPos.x - component.position.x,
      y: canvasPos.y - component.position.y,
    });
    onSelectComponent(componentId);
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(screenX, screenY);

    // Update cursor position for wire preview (use canvas coordinates)
    if (isDrawingWire) {
      setCursorPosition(canvasPos);
    }

    // Handle component dragging
    if (draggingComponent) {
      const newX = Math.max(0, canvasPos.x - dragOffset.x);
      const newY = Math.max(0, canvasPos.y - dragOffset.y);
      onComponentMove(draggingComponent, { x: newX, y: newY });
    }
  }, [isDrawingWire, draggingComponent, dragOffset, onComponentMove, screenToCanvas]);

  const handleMouseUp = () => {
    setDraggingComponent(null);
  };

  // Terminal click handler for wire drawing
  const handleTerminalClick = (componentId: string, terminalId: string, position: { x: number; y: number }) => {
    if (isViewOnly) return; // Prevent wire drawing in view mode
    if (!isDrawingWire) {
      // Start drawing a wire
      setIsDrawingWire(true);
      setCurrentWirePoints([{ x: position.x, y: position.y }]);
      setWireStartTerminal({ componentId, terminalId });
      setActiveTerminal({ componentId, terminalId });
    } else {
      // Finish drawing the wire
      if (wireStartTerminal && (wireStartTerminal.componentId !== componentId || wireStartTerminal.terminalId !== terminalId)) {
        const newWire: Wire = {
          id: Math.random().toString(36).substring(2, 11),
          fromComponentId: wireStartTerminal.componentId,
          fromTerminal: wireStartTerminal.terminalId,
          toComponentId: componentId,
          toTerminal: terminalId,
          color: wireColor,
          points: [...currentWirePoints, { x: position.x, y: position.y }],
          isComplete: true,
        };
        onAddWire(newWire);
      }
      // Reset wire drawing state
      setIsDrawingWire(false);
      setCurrentWirePoints([]);
      setWireStartTerminal(null);
      setActiveTerminal(null);
      setCursorPosition(null);
    }
  };

  // Canvas click for adding wire bend points
  const handleCanvasClick = (e: React.MouseEvent) => {
    if (!canvasRef.current) return;
    
    if (isDrawingWire) {
      const rect = canvasRef.current.getBoundingClientRect();
      const canvasPos = screenToCanvas(e.clientX - rect.left, e.clientY - rect.top);
      setCurrentWirePoints(prev => [...prev, canvasPos]);
    } else if (!panMode) {
      onSelectComponent(null);
    }
  };

  // Cancel wire drawing with Escape
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && isDrawingWire) {
      setIsDrawingWire(false);
      setCurrentWirePoints([]);
      setWireStartTerminal(null);
      setActiveTerminal(null);
      setCursorPosition(null);
    }
  };

  // Zoom functions
  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev + 0.25, 3));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev - 0.25, 0.25));
  };

  const handleCenterView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Mouse wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom(prev => Math.max(0.25, Math.min(3, prev + delta)));
    }
  }, []);

  // Pan handlers
  const handlePanStart = (e: React.MouseEvent) => {
    if (panMode || e.button === 1 || (e.button === 0 && e.shiftKey)) {
      e.preventDefault();
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handlePanMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  }, [isPanning, panStart]);

  const handlePanEnd = () => {
    setIsPanning(false);
  };

  return (
    <div
      ref={canvasRef}
      className={`flex-1 circuit-canvas relative overflow-hidden ${isDrawingWire ? 'cursor-crosshair' : panMode ? 'cursor-grab' : ''} ${isPanning ? 'cursor-grabbing' : ''}`}
      onDragOver={handleDragOver}
      onDrop={(e) => {
        e.preventDefault();
        const type = e.dataTransfer.getData("componentType") as ComponentType;
        if (!type || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const canvasPos = screenToCanvas(e.clientX - rect.left, e.clientY - rect.top);
        onDrop(type, { x: Math.max(0, canvasPos.x - 30), y: Math.max(0, canvasPos.y - 30) });
      }}
      onMouseMove={(e) => {
        handleMouseMove(e);
        handlePanMove(e);
      }}
      onMouseUp={() => {
        handleMouseUp();
        handlePanEnd();
      }}
      onMouseLeave={() => {
        handleMouseUp();
        handlePanEnd();
      }}
      onMouseDown={handlePanStart}
      onClick={handleCanvasClick}
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      tabIndex={0}
    >
      {/* Zoom/Pan Controls */}
      <TooltipProvider>
        <div className="absolute bottom-4 left-4 flex flex-col gap-2 z-50 bg-white/90 backdrop-blur-sm rounded-xl p-2 shadow-lg border border-slate-200">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={handleZoomIn} className="h-8 w-8 rounded-lg hover:bg-orange-50 hover:text-orange-600">
                <ZoomIn className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Zoom In (Ctrl+Scroll)</TooltipContent>
          </Tooltip>
          
          <div className="text-xs text-center text-slate-500 font-mono">
            {Math.round(zoom * 100)}%
          </div>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={handleZoomOut} className="h-8 w-8 rounded-lg hover:bg-orange-50 hover:text-orange-600">
                <ZoomOut className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Zoom Out (Ctrl+Scroll)</TooltipContent>
          </Tooltip>
          
          <div className="h-px bg-slate-200 my-1" />
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={handleCenterView} className="h-8 w-8 rounded-lg hover:bg-orange-50 hover:text-orange-600">
                <Maximize2 className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Center View (Reset)</TooltipContent>
          </Tooltip>
          
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant={panMode ? "default" : "ghost"} 
                size="icon"
                onClick={() => setPanMode(!panMode)} 
                className={`h-8 w-8 rounded-lg ${panMode ? 'bg-orange-500 text-white hover:bg-orange-600' : 'hover:bg-orange-50 hover:text-orange-600'}`}
              >
                <Hand className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Pan Mode (Shift+Drag)</TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>

      {/* Drawing mode indicator */}
      {isDrawingWire && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-cyan-500 to-orange-500 text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg z-50">
          Click to add bend points • Click a terminal to connect • Press ESC to cancel
        </div>
      )}
      
      {/* Pan mode indicator */}
      {panMode && !isDrawingWire && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 to-amber-500 text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg z-50">
          Pan Mode: Drag to move canvas • Click Hand button to exit
        </div>
      )}

      {/* Transformable canvas content */}
      <div 
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {/* Grid background (infinite) */}
        <div 
          className="absolute pointer-events-none"
          style={{
            width: '10000px',
            height: '10000px',
            left: '-5000px',
            top: '-5000px',
            backgroundImage: `
              linear-gradient(to right, rgba(100,100,100,0.1) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(100,100,100,0.1) 1px, transparent 1px)
            `,
            backgroundSize: '20px 20px',
          }}
        />

        {/* Wire rendering layer */}
        <WireRenderer
          wires={wires}
          currentWire={isDrawingWire ? { points: currentWirePoints, color: wireColor } : null}
          cursorPosition={cursorPosition}
          onWireClick={isViewOnly ? undefined : onDeleteWire}
          onWirePointDragEnd={isViewOnly ? undefined : onUpdateWirePoints}
        />

        {/* Render components */}
        {components.map((component) => {
          const state = simulationState.componentStates[component.id];
          let isPowered = state?.powered ?? false;
          const isSelected = selectedComponent === component.id;

          // Check if component is powered by Arduino digital pin through the circuit path
          if (!isPowered && Object.keys(arduinoPinStates).length > 0) {
            // For LEDs, check if they have both power (from Arduino pin) and ground connection
            if (component.type === 'led') {
              const hasPower = isComponentPoweredByArduino(component.id);
              const hasGnd = hasGroundConnection(component.id);
              isPowered = hasPower && hasGnd;
            } else {
              // For other components, just check if they're in the powered path
              isPowered = isComponentPoweredByArduino(component.id);
            }
          }

          return (
            <div
              key={component.id}
              className={`absolute transition-transform ${!isDrawingWire && !isViewOnly ? 'cursor-move' : isViewOnly ? 'cursor-default' : ''}`}
              style={{
                left: component.position.x,
                top: component.position.y,
                transform: `rotate(${component.rotation}deg)`,
                zIndex: isSelected ? 20 : 10,
              }}
              onMouseDown={(e) => handleComponentMouseDown(e, component.id)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (!isViewOnly) onDoubleClickComponent(component);
              }}
            >
              <CircuitComponentRenderer
                component={component}
                isPowered={isPowered}
                isSelected={isSelected}
                onTerminalClick={isViewOnly ? undefined : handleTerminalClick}
                activeTerminal={activeTerminal}
                onDelete={isViewOnly ? undefined : onDeleteComponent}
                onUpdateComponent={isViewOnly ? undefined : onUpdateComponent}
                connectedTerminals={connectedTerminals}
                state={state}
                arduinoPinStates={arduinoPinStates}
              />
            </div>
          );
        })}

        {/* Empty state */}
        {components.length === 0 && !isDrawingWire && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center bg-white/90 backdrop-blur-sm rounded-xl p-8 shadow-lg border border-slate-200">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-orange-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-orange-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v6m0 8v6M2 12h6m8 0h6" />
                </svg>
              </div>
              <p className="text-lg font-medium mb-2 text-slate-700">Drag components here</p>
              <p className="text-sm text-slate-500">Or use AI to generate a circuit</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
