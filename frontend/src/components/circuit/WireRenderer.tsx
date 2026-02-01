import { Wire, WirePoint } from "@/types/circuit";
import { useState, useCallback } from "react";

interface WireRendererProps {
  wires: Wire[];
  currentWire: { points: WirePoint[]; color: string } | null;
  cursorPosition: WirePoint | null;
  onWireClick?: (wireId: string) => void;
  onWirePointDrag?: (wireId: string, pointIndex: number, newPosition: WirePoint) => void;
  onWirePointDragEnd?: (wireId: string, newPoints: WirePoint[]) => void;
}

export function WireRenderer({ 
  wires, 
  currentWire, 
  cursorPosition, 
  onWireClick,
  onWirePointDrag,
  onWirePointDragEnd 
}: WireRendererProps) {
  const [draggingWire, setDraggingWire] = useState<{ wireId: string; pointIndex: number } | null>(null);
  const [draggedPoints, setDraggedPoints] = useState<Map<string, WirePoint[]>>(new Map());

  const handlePointMouseDown = useCallback((e: React.MouseEvent, wireId: string, pointIndex: number, points: WirePoint[]) => {
    e.stopPropagation();
    e.preventDefault();
    setDraggingWire({ wireId, pointIndex });
    setDraggedPoints(new Map([[wireId, [...points]]]));
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!draggingWire) return;
    
    const svg = e.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setDraggedPoints(prev => {
      const newMap = new Map(prev);
      const points = newMap.get(draggingWire.wireId);
      if (points) {
        const newPoints = [...points];
        newPoints[draggingWire.pointIndex] = { x, y };
        newMap.set(draggingWire.wireId, newPoints);
        onWirePointDrag?.(draggingWire.wireId, draggingWire.pointIndex, { x, y });
      }
      return newMap;
    });
  }, [draggingWire, onWirePointDrag]);

  const handleMouseUp = useCallback(() => {
    if (draggingWire) {
      const points = draggedPoints.get(draggingWire.wireId);
      if (points) {
        onWirePointDragEnd?.(draggingWire.wireId, points);
      }
    }
    setDraggingWire(null);
    setDraggedPoints(new Map());
  }, [draggingWire, draggedPoints, onWirePointDragEnd]);

  const getWireColor = (color: string) => {
    switch (color) {
      case 'red': return '#DC2626';
      case 'black': return '#1F2937';
      case 'blue': return '#2563EB';
      case 'green': return '#16A34A';
      case 'yellow': return '#EAB308';
      case 'orange': return '#EA580C';
      default: return '#DC2626';
    }
  };

  const getWireGlow = (color: string) => {
    switch (color) {
      case 'red': return 'rgba(220, 38, 38, 0.4)';
      case 'black': return 'rgba(31, 41, 55, 0.3)';
      case 'blue': return 'rgba(37, 99, 235, 0.4)';
      case 'green': return 'rgba(22, 163, 74, 0.4)';
      case 'yellow': return 'rgba(234, 179, 8, 0.4)';
      case 'orange': return 'rgba(234, 88, 12, 0.4)';
      default: return 'rgba(220, 38, 38, 0.4)';
    }
  };

  // Build SVG path with smooth orthogonal routing
  const buildPath = (points: WirePoint[]) => {
    if (!points || !Array.isArray(points) || points.length < 2) return '';
    
    // Filter out any invalid points
    const validPoints = points.filter(p => p && typeof p.x === 'number' && typeof p.y === 'number' && !isNaN(p.x) && !isNaN(p.y));
    if (validPoints.length < 2) return '';
    
    // Build path with rounded corners for orthogonal segments
    let path = `M ${validPoints[0].x} ${validPoints[0].y}`;
    
    for (let i = 1; i < validPoints.length; i++) {
      const prev = validPoints[i - 1];
      const curr = validPoints[i];
      const next = validPoints[i + 1];
      
      if (next && i < validPoints.length - 1) {
        // Check if this is a corner (direction change)
        const isHorizontalThenVertical = 
          Math.abs(prev.y - curr.y) < 2 && Math.abs(curr.x - next.x) < 2;
        const isVerticalThenHorizontal = 
          Math.abs(prev.x - curr.x) < 2 && Math.abs(curr.y - next.y) < 2;
        
        if (isHorizontalThenVertical || isVerticalThenHorizontal) {
          // Add rounded corner with quadratic bezier
          const radius = Math.min(8, 
            Math.abs(curr.x - prev.x) / 2, 
            Math.abs(curr.y - prev.y) / 2,
            Math.abs(next.x - curr.x) / 2,
            Math.abs(next.y - curr.y) / 2
          );
          
          if (radius > 2) {
            // Calculate control points for rounded corner
            const dx1 = curr.x - prev.x;
            const dy1 = curr.y - prev.y;
            const dx2 = next.x - curr.x;
            const dy2 = next.y - curr.y;
            
            const len1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
            const len2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
            
            if (len1 > 0 && len2 > 0) {
              const startX = curr.x - (dx1 / len1) * radius;
              const startY = curr.y - (dy1 / len1) * radius;
              const endX = curr.x + (dx2 / len2) * radius;
              const endY = curr.y + (dy2 / len2) * radius;
              
              path += ` L ${startX} ${startY}`;
              path += ` Q ${curr.x} ${curr.y} ${endX} ${endY}`;
              continue;
            }
          }
        }
      }
      
      path += ` L ${curr.x} ${curr.y}`;
    }
    
    return path;
  };

  // Build simple line path for shadow (no curves)
  const buildSimplePath = (points: WirePoint[]) => {
    if (!points || !Array.isArray(points) || points.length < 2) return '';
    const validPoints = points.filter(p => p && typeof p.x === 'number' && typeof p.y === 'number' && !isNaN(p.x) && !isNaN(p.y));
    if (validPoints.length < 2) return '';
    return validPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  // Filter out wires with invalid or empty points
  const validWires = (wires || []).filter(w => w && w.points && Array.isArray(w.points) && w.points.length >= 2);

  // Get the points to render (either dragged or original)
  const getWirePoints = (wire: Wire) => {
    return draggedPoints.get(wire.id) || wire.points;
  };

  // Get bend points for visual indicators (excluding start and end)
  const getBendPoints = (points: WirePoint[]) => {
    if (!points || points.length <= 2) return [];
    return points.slice(1, -1);
  };

  // Get all points including endpoints for dragging
  const getAllDraggablePoints = (points: WirePoint[]) => {
    return points.map((point, index) => ({ point, index }));
  };

  return (
    <svg 
      className={`absolute inset-0 w-full h-full ${draggingWire ? 'pointer-events-auto cursor-grabbing' : 'pointer-events-none'}`} 
      style={{ zIndex: draggingWire ? 100 : 5 }}
      onMouseMove={draggingWire ? handleMouseMove : undefined}
      onMouseUp={draggingWire ? handleMouseUp : undefined}
      onMouseLeave={draggingWire ? handleMouseUp : undefined}
    >
      {/* Define filters for wire effects */}
      <defs>
        <filter id="wire-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="wire-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1" dy="2" stdDeviation="1.5" floodOpacity="0.3" />
        </filter>
      </defs>

      {/* Completed wires */}
      {validWires.filter(w => w.isComplete).map((wire) => {
        // Use dragged points if wire is being dragged, otherwise use original points
        const activePoints = draggedPoints.get(wire.id) || wire.points;
        const wireColor = getWireColor(wire.color);
        const glowColor = getWireGlow(wire.color);
        const pathData = buildPath(activePoints);
        const bendPoints = getBendPoints(activePoints);
        const isDragging = draggingWire?.wireId === wire.id;
        
        return (
          <g key={wire.id}>
            {/* Wire outer glow */}
            <path
              d={buildSimplePath(activePoints)}
              fill="none"
              stroke={glowColor}
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isDragging ? 0.5 : 0.3}
            />
            {/* Wire shadow */}
            <path
              d={buildSimplePath(activePoints)}
              fill="none"
              stroke="rgba(0,0,0,0.25)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transform: 'translate(1px, 2px)' }}
            />
            {/* Main wire body */}
            <path
              d={pathData}
              fill="none"
              stroke={wireColor}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-auto cursor-pointer transition-all"
              style={{ filter: 'url(#wire-shadow)' }}
              onClick={() => onWireClick?.(wire.id)}
            />
            {/* Wire highlight (3D effect) */}
            <path
              d={pathData}
              fill="none"
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ transform: 'translate(-0.5px, -0.5px)' }}
            />
            {/* Draggable handles at all points */}
            {activePoints.length > 0 && (
              <g>
                {activePoints.map((point, i) => {
                  const isEndpoint = i === 0 || i === activePoints.length - 1;
                  const isBeingDragged = isDragging && draggingWire.pointIndex === i;
                  return (
                    <g key={`handle-${i}`}>
                      {/* Invisible larger hit area for easier grabbing */}
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={isEndpoint ? 12 : 10}
                        fill="transparent"
                        className="pointer-events-auto cursor-grab"
                        style={{ cursor: isBeingDragged ? 'grabbing' : 'grab' }}
                        onMouseDown={(e) => handlePointMouseDown(e, wire.id, i, activePoints)}
                      />
                      {/* Visual handle */}
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={isEndpoint ? 6 : (isBeingDragged ? 5 : 3)}
                        fill={isBeingDragged ? '#fff' : wireColor}
                        stroke={isBeingDragged ? wireColor : '#fff'}
                        strokeWidth={isEndpoint ? 2 : 1}
                        opacity={isBeingDragged ? 1 : 0.8}
                        className="pointer-events-none transition-all"
                      />
                      {/* Inner highlight for endpoints */}
                      {isEndpoint && (
                        <circle
                          cx={point.x}
                          cy={point.y}
                          r="3"
                          fill="#fff"
                          opacity="0.6"
                          className="pointer-events-none"
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            )}
          </g>
        );
      })}

      {/* Wire currently being drawn */}
      {currentWire && currentWire.points.length > 0 && (
        <g>
          {/* Preview glow */}
          <path
            d={buildSimplePath(currentWire.points)}
            fill="none"
            stroke={getWireGlow(currentWire.color)}
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.3"
            className="animate-pulse"
          />
          {/* Drawn segments */}
          <path
            d={buildPath(currentWire.points)}
            fill="none"
            stroke={getWireColor(currentWire.color)}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="8 4"
            className="animate-pulse"
          />
          {/* Preview line to cursor - orthogonal preview */}
          {cursorPosition && (
            <>
              {/* Show orthogonal preview path */}
              {(() => {
                const lastPoint = currentWire.points[currentWire.points.length - 1];
                const midX = (lastPoint.x + cursorPosition.x) / 2;
                // Orthogonal preview: horizontal then vertical
                return (
                  <path
                    d={`M ${lastPoint.x} ${lastPoint.y} L ${midX} ${lastPoint.y} L ${midX} ${cursorPosition.y} L ${cursorPosition.x} ${cursorPosition.y}`}
                    fill="none"
                    stroke={getWireColor(currentWire.color)}
                    strokeWidth="3"
                    strokeDasharray="6 4"
                    opacity="0.5"
                  />
                );
              })()}
              {/* Cursor target indicator */}
              <circle
                cx={cursorPosition.x}
                cy={cursorPosition.y}
                r="8"
                fill="none"
                stroke={getWireColor(currentWire.color)}
                strokeWidth="2"
                strokeDasharray="4 2"
                opacity="0.6"
                className="animate-pulse"
              />
            </>
          )}
          {/* Points markers */}
          {currentWire.points.map((point, i) => (
            <g key={i}>
              <circle
                cx={point.x}
                cy={point.y}
                r={i === 0 ? 7 : 5}
                fill={getWireColor(currentWire.color)}
                stroke="#fff"
                strokeWidth="2"
              />
              {i === 0 && (
                <circle
                  cx={point.x}
                  cy={point.y}
                  r="3"
                  fill="#fff"
                  opacity="0.7"
                />
              )}
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}
