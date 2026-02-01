import { CircuitComponent, Wire, COMPONENT_TERMINALS, COMPONENT_SIZES, ComponentType, WirePoint } from "@/types/circuit";

/**
 * Smart Circuit Layout Engine
 * Provides intelligent positioning and wire routing for circuit components
 */

// Grid settings for alignment
const GRID_SIZE = 20;
const COMPONENT_SPACING = 40;
const WIRE_MARGIN = 15;
const WIRE_SEPARATION = 12; // Spacing between parallel wires

// Snap to grid
export function snapToGrid(value: number): number {
  return Math.round(value / GRID_SIZE) * GRID_SIZE;
}

// Get terminal absolute position
export function getTerminalAbsolutePosition(
  component: CircuitComponent,
  terminalId: string
): { x: number; y: number } | null {
  const terminals = COMPONENT_TERMINALS[component.type];
  if (!terminals) return null;

  const normalizedTerminalId = terminalId.toLowerCase();
  const terminal = terminals.find(t => t.id.toLowerCase() === normalizedTerminalId);
  if (!terminal) return null;

  return {
    x: component.position.x + terminal.position.x,
    y: component.position.y + terminal.position.y,
  };
}

// Get component bounds
export function getComponentBounds(component: CircuitComponent): {
  left: number;
  top: number;
  right: number;
  bottom: number;
  centerX: number;
  centerY: number;
} {
  const size = COMPONENT_SIZES[component.type] || { width: 60, height: 60 };
  return {
    left: component.position.x,
    top: component.position.y,
    right: component.position.x + size.width,
    bottom: component.position.y + size.height,
    centerX: component.position.x + size.width / 2,
    centerY: component.position.y + size.height / 2,
  };
}

// Check if two rectangles overlap
function rectsOverlap(
  r1: { left: number; top: number; right: number; bottom: number },
  r2: { left: number; top: number; right: number; bottom: number },
  margin: number = COMPONENT_SPACING
): boolean {
  return !(
    r1.right + margin < r2.left ||
    r2.right + margin < r1.left ||
    r1.bottom + margin < r2.top ||
    r2.bottom + margin < r1.top
  );
}

/**
 * Auto-layout components in a readable circuit flow
 * Power sources on left, loads on right, controls in middle
 */
export function autoLayoutComponents(components: CircuitComponent[]): CircuitComponent[] {
  if (components.length === 0) return components;

  // Categorize components
  const powerSources: CircuitComponent[] = [];
  const controllers: CircuitComponent[] = [];
  const loads: CircuitComponent[] = [];
  const passthrough: CircuitComponent[] = [];

  components.forEach(c => {
    if (c.type === 'battery' || c.type === 'pulse-generator') {
      powerSources.push(c);
    } else if (c.type === 'arduino-uno') {
      controllers.push(c);
    } else if (['led', 'buzzer', 'voltmeter', 'ammeter'].includes(c.type)) {
      loads.push(c);
    } else {
      passthrough.push(c); // resistors, switches, capacitors, etc.
    }
  });

  const layouted: CircuitComponent[] = [];
  const CANVAS_PADDING = 60;
  let currentX = CANVAS_PADDING;

  // Layout power sources (left column)
  let powerY = CANVAS_PADDING;
  powerSources.forEach(comp => {
    const size = COMPONENT_SIZES[comp.type];
    layouted.push({
      ...comp,
      position: { x: snapToGrid(currentX), y: snapToGrid(powerY) }
    });
    powerY += size.height + COMPONENT_SPACING * 2;
  });

  // Layout controllers (Arduino - large, center-left)
  if (controllers.length > 0) {
    currentX = CANVAS_PADDING + 100;
    let controllerY = CANVAS_PADDING;
    controllers.forEach(comp => {
      const size = COMPONENT_SIZES[comp.type];
      layouted.push({
        ...comp,
        position: { x: snapToGrid(currentX), y: snapToGrid(controllerY) }
      });
      controllerY += size.height + COMPONENT_SPACING;
    });
  }

  // Layout passthrough components (resistors, switches - middle column)
  const arduino = controllers[0];
  const arduinoRight = arduino ? arduino.position.x + COMPONENT_SIZES['arduino-uno'].width + COMPONENT_SPACING * 2 : currentX + 200;
  
  currentX = snapToGrid(arduinoRight);
  const passthroughY = CANVAS_PADDING + 80;
  
  passthrough.forEach((comp, idx) => {
    const size = COMPONENT_SIZES[comp.type];
    layouted.push({
      ...comp,
      position: { x: snapToGrid(currentX), y: snapToGrid(passthroughY + idx * (size.height + COMPONENT_SPACING)) }
    });
  });

  // Layout loads (LEDs, buzzers - right column)
  const passthroughRight = passthrough.length > 0 
    ? currentX + Math.max(...passthrough.map(c => COMPONENT_SIZES[c.type].width)) + COMPONENT_SPACING * 2
    : currentX + 120;
    
  currentX = snapToGrid(passthroughRight);
  const loadY = CANVAS_PADDING + 60;
  
  loads.forEach((comp, idx) => {
    const size = COMPONENT_SIZES[comp.type];
    layouted.push({
      ...comp,
      position: { x: snapToGrid(currentX), y: snapToGrid(loadY + idx * (size.height + COMPONENT_SPACING)) }
    });
  });

  return layouted;
}

/**
 * Generate smart orthogonal wire path between two points
 * Creates clean right-angle paths that avoid overlapping
 */
export function generateOrthogonalWirePath(
  start: { x: number; y: number },
  end: { x: number; y: number },
  startDirection: 'left' | 'right' | 'up' | 'down' = 'right',
  endDirection: 'left' | 'right' | 'up' | 'down' = 'left',
  avoidBounds?: { left: number; top: number; right: number; bottom: number }[],
  wireIndex: number = 0 // Index for offsetting parallel wires
): WirePoint[] {
  const points: WirePoint[] = [{ x: start.x, y: start.y }];
  
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  
  // Wire offset to prevent overlap - alternate up/down based on index
  const wireOffset = (wireIndex % 2 === 0 ? 1 : -1) * Math.floor((wireIndex + 1) / 2) * WIRE_SEPARATION;
  
  // Determine routing strategy based on relative positions
  const LEAD_LENGTH = 25; // Length of wire coming out of terminal
  
  // Simple case: nearly horizontal or vertical
  if (Math.abs(dy) < 10) {
    // Horizontal connection - add slight vertical offset to avoid overlap
    if (wireIndex > 0) {
      points.push({ x: start.x + LEAD_LENGTH, y: start.y });
      points.push({ x: start.x + LEAD_LENGTH, y: start.y + wireOffset });
      points.push({ x: end.x - LEAD_LENGTH, y: start.y + wireOffset });
      points.push({ x: end.x - LEAD_LENGTH, y: end.y });
    }
    points.push({ x: end.x, y: end.y });
  } else if (Math.abs(dx) < 10) {
    // Vertical connection - add slight horizontal offset
    if (wireIndex > 0) {
      points.push({ x: start.x, y: start.y + LEAD_LENGTH });
      points.push({ x: start.x + wireOffset, y: start.y + LEAD_LENGTH });
      points.push({ x: start.x + wireOffset, y: end.y - LEAD_LENGTH });
      points.push({ x: end.x, y: end.y - LEAD_LENGTH });
    }
    points.push({ x: end.x, y: end.y });
  } else {
    // Need orthogonal routing
    
    // Strategy 1: Start horizontal, then go vertical, then horizontal to end
    if (startDirection === 'right' || startDirection === 'left') {
      const startLead = startDirection === 'right' ? start.x + LEAD_LENGTH : start.x - LEAD_LENGTH;
      const endLead = endDirection === 'left' ? end.x - LEAD_LENGTH : end.x + LEAD_LENGTH;
      
      // If target is to the right
      if (dx > 0) {
        const midX = snapToGrid((start.x + end.x) / 2) + wireOffset;
        
        // Check if we need to route around obstacles
        if (avoidBounds && avoidBounds.length > 0) {
          // Route around by going up or down first
          const goUp = start.y > 200;
          const routeY = goUp 
            ? Math.min(start.y, end.y) - 40 - Math.abs(wireOffset)
            : Math.max(start.y, end.y) + 40 + Math.abs(wireOffset);
          
          points.push({ x: snapToGrid(startLead), y: start.y });
          points.push({ x: snapToGrid(startLead), y: snapToGrid(routeY) });
          points.push({ x: snapToGrid(endLead), y: snapToGrid(routeY) });
          points.push({ x: snapToGrid(endLead), y: end.y });
        } else {
          // Simple L-route or Z-route with wire offset
          if (Math.abs(start.y - end.y) < 50) {
            // L-route
            points.push({ x: snapToGrid(midX), y: start.y });
            points.push({ x: snapToGrid(midX), y: end.y });
          } else {
            // Z-route with intermediate point, offset by wire index
            const midY = snapToGrid((start.y + end.y) / 2) + wireOffset;
            points.push({ x: snapToGrid(startLead + 20), y: start.y });
            points.push({ x: snapToGrid(startLead + 20), y: midY });
            points.push({ x: snapToGrid(endLead - 20), y: midY });
            points.push({ x: snapToGrid(endLead - 20), y: end.y });
          }
        }
      } else {
        // Target is to the left - need to go around
        const goUp = start.y > end.y;
        const routeY = goUp 
          ? Math.min(start.y, end.y) - 50 - Math.abs(wireOffset)
          : Math.max(start.y, end.y) + 50 + Math.abs(wireOffset);
        
        points.push({ x: snapToGrid(startLead), y: start.y });
        points.push({ x: snapToGrid(startLead), y: snapToGrid(routeY) });
        points.push({ x: snapToGrid(endLead), y: snapToGrid(routeY) });
        points.push({ x: snapToGrid(endLead), y: end.y });
      }
    } else {
      // Start vertical (up or down from terminal)
      const startLead = startDirection === 'down' ? start.y + LEAD_LENGTH : start.y - LEAD_LENGTH;
      const endLead = endDirection === 'up' ? end.y - LEAD_LENGTH : end.y + LEAD_LENGTH;
      
      const midX = snapToGrid((start.x + end.x) / 2) + wireOffset;
      
      points.push({ x: start.x, y: snapToGrid(startLead) });
      points.push({ x: midX, y: snapToGrid(startLead) });
      points.push({ x: midX, y: snapToGrid(endLead) });
      points.push({ x: end.x, y: snapToGrid(endLead) });
    }
  }
  
  points.push({ x: end.x, y: end.y });
  
  // Remove duplicate consecutive points
  return removeDuplicatePoints(points);
}

/**
 * Remove consecutive duplicate points from path
 */
function removeDuplicatePoints(points: WirePoint[]): WirePoint[] {
  if (points.length < 2) return points;
  
  const result: WirePoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    if (Math.abs(prev.x - curr.x) > 1 || Math.abs(prev.y - curr.y) > 1) {
      result.push(curr);
    }
  }
  return result;
}

/**
 * Simplify wire path by removing unnecessary intermediate points
 */
export function simplifyWirePath(points: WirePoint[]): WirePoint[] {
  if (points.length <= 2) return points;
  
  const result: WirePoint[] = [points[0]];
  
  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    const next = points[i + 1];
    
    // Check if current point is on a straight line between prev and next
    const onHorizontalLine = prev.y === curr.y && curr.y === next.y;
    const onVerticalLine = prev.x === curr.x && curr.x === next.x;
    
    if (!onHorizontalLine && !onVerticalLine) {
      result.push(curr);
    }
  }
  
  result.push(points[points.length - 1]);
  return result;
}

/**
 * Determine the direction a terminal faces based on component type and terminal position
 */
export function getTerminalDirection(
  componentType: ComponentType,
  terminalId: string
): 'left' | 'right' | 'up' | 'down' {
  const terminals = COMPONENT_TERMINALS[componentType];
  const size = COMPONENT_SIZES[componentType];
  if (!terminals || !size) return 'right';
  
  const terminal = terminals.find(t => t.id.toLowerCase() === terminalId.toLowerCase());
  if (!terminal) return 'right';
  
  const { x, y } = terminal.position;
  
  // Determine direction based on terminal position relative to component center
  const centerX = size.width / 2;
  const centerY = size.height / 2;
  
  // Check if on edge
  if (x <= 5) return 'left';
  if (x >= size.width - 5) return 'right';
  if (y <= 5) return 'up';
  if (y >= size.height - 5) return 'down';
  
  // Default based on offset from center
  if (x < centerX) return 'left';
  return 'right';
}

/**
 * Calculate wire paths for all wires based on component positions
 * Uses wire index to offset parallel wires and prevent overlap
 */
export function recalculateWirePaths(
  components: CircuitComponent[],
  wires: Wire[]
): Wire[] {
  const componentMap = new Map(components.map(c => [c.id, c]));
  
  // Group wires by their general direction/area to apply offsets
  // Wires going to similar locations need different offsets
  const wireGroups = new Map<string, number>();
  
  return wires.map((wire, index) => {
    const fromComp = componentMap.get(wire.fromComponentId);
    const toComp = wire.toComponentId ? componentMap.get(wire.toComponentId) : null;
    
    if (!fromComp || !toComp || !wire.fromTerminal || !wire.toTerminal) {
      return wire;
    }
    
    const startPos = getTerminalAbsolutePosition(fromComp, wire.fromTerminal);
    const endPos = getTerminalAbsolutePosition(toComp, wire.toTerminal);
    
    if (!startPos || !endPos) {
      return wire;
    }
    
    const startDir = getTerminalDirection(fromComp.type, wire.fromTerminal);
    const endDir = getTerminalDirection(toComp.type, wire.toTerminal);
    
    // Get component bounds for obstacle avoidance
    const bounds = components
      .filter(c => c.id !== wire.fromComponentId && c.id !== wire.toComponentId)
      .map(getComponentBounds);
    
    // Create a group key based on rough direction (to detect parallel wires)
    const groupKey = `${Math.round(startPos.y / 50)}-${Math.round(endPos.y / 50)}-${startDir}-${endDir}`;
    const wireIndexInGroup = wireGroups.get(groupKey) || 0;
    wireGroups.set(groupKey, wireIndexInGroup + 1);
    
    const newPoints = generateOrthogonalWirePath(startPos, endPos, startDir, endDir, bounds, wireIndexInGroup);
    
    return {
      ...wire,
      points: simplifyWirePath(newPoints),
    };
  });
}

/**
 * Smart layout for AI-generated circuits
 * Positions components in a logical flow and calculates wire paths
 */
export function smartLayoutCircuit(
  components: CircuitComponent[],
  wires: Wire[]
): { components: CircuitComponent[]; wires: Wire[] } {
  // First, auto-layout the components
  const layoutedComponents = autoLayoutComponents(components);
  
  // Then recalculate all wire paths
  const routedWires = recalculateWirePaths(layoutedComponents, wires);
  
  return {
    components: layoutedComponents,
    wires: routedWires,
  };
}

/**
 * Calculate positions for a standard Arduino LED circuit layout
 */
export function getStandardArduinoLedLayout(ledCount: number = 1): {
  arduino: { x: number; y: number };
  resistors: { x: number; y: number }[];
  leds: { x: number; y: number }[];
} {
  const ARDUINO_X = 60;
  const ARDUINO_Y = 60;
  const RESISTOR_START_X = 320;
  const LED_START_X = 460;
  const VERTICAL_SPACING = 80;
  const START_Y = 180;
  
  return {
    arduino: { x: ARDUINO_X, y: ARDUINO_Y },
    resistors: Array.from({ length: ledCount }, (_, i) => ({
      x: RESISTOR_START_X,
      y: START_Y + i * VERTICAL_SPACING,
    })),
    leds: Array.from({ length: ledCount }, (_, i) => ({
      x: LED_START_X,
      y: START_Y + i * VERTICAL_SPACING - 25,
    })),
  };
}
