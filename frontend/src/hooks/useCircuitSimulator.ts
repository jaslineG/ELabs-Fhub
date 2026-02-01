import { useState, useCallback, useRef, useEffect } from "react";
import {
  CircuitComponent,
  Wire,
  SimulationState,
  ComponentType,
  COMPONENT_TERMINALS,
} from "@/types/circuit";
import type { CircuitLogEntry, CircuitLogLevel } from "@/components/circuit/CircuitLogPanel";
import { ArduinoSimulator, createArduinoSimulator } from "@/lib/arduinoSimulator";
import { initializeAudio } from "@/lib/audioContext";

const generateId = () => Math.random().toString(36).substring(2, 11);

export function useCircuitSimulator() {
  const [components, setComponents] = useState<CircuitComponent[]>([]);
  const [wires, setWires] = useState<Wire[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationState, setSimulationState] = useState<SimulationState>({
    componentStates: {},
    circuitComplete: false,
  });
  const [arduinoPinStates, setArduinoPinStates] = useState<Record<number, boolean>>({});
  const arduinoSimulatorRef = useRef<ArduinoSimulator | null>(null);

  const [logs, setLogs] = useState<CircuitLogEntry[]>([]);

  const pushLog = useCallback((level: CircuitLogLevel, message: string, source?: string) => {
    const entry: CircuitLogEntry = {
      id: generateId(),
      level,
      message,
      source,
      timestamp: new Date(),
    };
    setLogs((prev) => [...prev, entry]);

    // Persist for the /logs page.
    try {
      const next = [...logs, entry];
      localStorage.setItem(
        "circuit_logs_v1",
        JSON.stringify(
          next.map((l) => ({
            ...l,
            timestamp: l.timestamp.toISOString(),
          }))
        )
      );
    } catch {
      // ignore
    }
  }, [logs]);

  const clearLogs = useCallback(() => {
    setLogs([]);
    try {
      localStorage.setItem("circuit_logs_v1", JSON.stringify([]));
    } catch {
      // ignore
    }
  }, []);

  // Check if a component has all terminals connected
  const isComponentFullyConnected = useCallback(
    (compId: string, compType: ComponentType, wireList: Wire[]): boolean => {
      const terminals = COMPONENT_TERMINALS[compType] || [];
      if (terminals.length === 0) return true; // Components like wire

      const connectedTerminals = new Set<string>();

      wireList
        .filter((w) => w.isComplete)
        .forEach((w) => {
          if (w.fromComponentId === compId) connectedTerminals.add(w.fromTerminal);
          if (w.toComponentId === compId) connectedTerminals.add(w.toTerminal || "");
        });

      // All terminals must be connected
      return terminals.every((t) => connectedTerminals.has(t.id));
    },
    []
  );

  // Check if circuit forms a complete loop from battery + to battery - OR from Arduino power pins
  // Note: For circuit validation (enabling Run button), we treat switches as if they could be closed
  // The actual simulation will respect the switch state
  const checkCircuitComplete = useCallback(
    (
      comps: CircuitComponent[],
      wireList: Wire[],
      treatSwitchesAsClosed: boolean = true  // For Run button validation, assume switches can be closed
    ): {
      complete: boolean;
      poweredComponents: Set<string>;
    } => {
      if (comps.length === 0 || wireList.length === 0) {
        return { complete: false, poweredComponents: new Set() };
      }

      // Find battery or Arduino
      const battery = comps.find((c) => c.type === "battery");
      const arduino = comps.find((c) => c.type === "arduino-uno");
      
      if (!battery && !arduino) {
        return { complete: false, poweredComponents: new Set() };
      }

      // Find all batteries and Arduinos (power sources)
      const batteries = comps.filter((c) => c.type === "battery");
      const arduinos = comps.filter((c) => c.type === "arduino-uno");
      // Voltage info for future use in detailed simulation
      // const totalBatteryVoltage = batteries.reduce((sum, b) => sum + Number(b.properties.voltage || 9), 0);
      // const totalArduinoVoltage = arduinos.length > 0 ? 5 : 0; // Arduino provides 5V

      if (batteries.length === 0 && arduinos.length === 0) {
        return { complete: false, poweredComponents: new Set() };
      }

      // Build terminal-level graph: "componentId-terminalId" -> Set of connected terminals
      const terminalGraph: Record<string, Set<string>> = {};

      comps.forEach((c) => {
        const terminals = COMPONENT_TERMINALS[c.type] || [];
        terminals.forEach((t) => {
          terminalGraph[`${c.id}-${t.id}`] = new Set();
        });
      });

      // Add battery terminals explicitly if missing
      batteries.forEach(b => {
        terminalGraph[`${b.id}-pos`] = terminalGraph[`${b.id}-pos`] || new Set();
        terminalGraph[`${b.id}-neg`] = terminalGraph[`${b.id}-neg`] || new Set();
      });

      // Add Arduino power terminals explicitly if missing
      arduinos.forEach(a => {
        terminalGraph[`${a.id}-5v`] = terminalGraph[`${a.id}-5v`] || new Set();
        terminalGraph[`${a.id}-3v3`] = terminalGraph[`${a.id}-3v3`] || new Set();
        terminalGraph[`${a.id}-gnd1`] = terminalGraph[`${a.id}-gnd1`] || new Set();
        terminalGraph[`${a.id}-gnd2`] = terminalGraph[`${a.id}-gnd2`] || new Set();
        terminalGraph[`${a.id}-gnd3`] = terminalGraph[`${a.id}-gnd3`] || new Set();
        // Add digital pins
        for (let i = 0; i <= 13; i++) {
          terminalGraph[`${a.id}-d${i}`] = terminalGraph[`${a.id}-d${i}`] || new Set();
        }
        // Add analog pins
        for (let i = 0; i <= 5; i++) {
          terminalGraph[`${a.id}-a${i}`] = terminalGraph[`${a.id}-a${i}`] || new Set();
        }
      });

      // Add wire connections between terminals
      wireList
        .filter((w) => w.isComplete && w.toComponentId && w.toTerminal)
        .forEach((w) => {
          const fromKey = `${w.fromComponentId}-${w.fromTerminal}`;
          const toKey = `${w.toComponentId}-${w.toTerminal}`;

          if (terminalGraph[fromKey]) terminalGraph[fromKey].add(toKey);
          if (terminalGraph[toKey]) terminalGraph[toKey].add(fromKey);
        });

      // Add internal component connections - current flows through these components
      comps.forEach((c) => {
        const terminals = COMPONENT_TERMINALS[c.type] || [];
        
        // Handle switches specially
        if (c.type === "switch") {
          if (terminals.length === 2) {
            const t1Key = `${c.id}-${terminals[0].id}`;
            const t2Key = `${c.id}-${terminals[1].id}`;
            if (terminalGraph[t1Key] && terminalGraph[t2Key]) {
              if (treatSwitchesAsClosed || c.properties?.closed) {
                terminalGraph[t1Key].add(t2Key);
                terminalGraph[t2Key].add(t1Key);
              }
            }
          }
          return;
        }
        
        // 2-terminal components: current flows from in to out
        // BUT NOT for power sources (battery) - they don't short circuit internally!
        if (terminals.length === 2) {
          // Skip batteries - they don't have internal connection between pos and neg
          if (c.type === 'battery') {
            return;
          }
          
          const t1Key = `${c.id}-${terminals[0].id}`;
          const t2Key = `${c.id}-${terminals[1].id}`;
          if (terminalGraph[t1Key] && terminalGraph[t2Key]) {
            // All 2-terminal passive components conduct current
            terminalGraph[t1Key].add(t2Key);
            terminalGraph[t2Key].add(t1Key);
          }
          return;
        }
        
        // 3-terminal components (potentiometer, transistors)
        if (c.type === "potentiometer") {
          // Potentiometer: in connects to wiper, wiper connects to out
          const inKey = `${c.id}-in`;
          const wiperKey = `${c.id}-wiper`;
          const outKey = `${c.id}-out`;
          if (terminalGraph[inKey] && terminalGraph[wiperKey]) {
            terminalGraph[inKey].add(wiperKey);
            terminalGraph[wiperKey].add(inKey);
          }
          if (terminalGraph[wiperKey] && terminalGraph[outKey]) {
            terminalGraph[wiperKey].add(outKey);
            terminalGraph[outKey].add(wiperKey);
          }
          return;
        }
        
        // Transistors: base controls collector-emitter current
        if (c.type === "transistor-npn" || c.type === "transistor-pnp") {
          const baseKey = `${c.id}-base`;
          const collectorKey = `${c.id}-collector`;
          const emitterKey = `${c.id}-emitter`;
          // For circuit completion: assume transistor is conducting
          if (terminalGraph[collectorKey] && terminalGraph[emitterKey]) {
            terminalGraph[collectorKey].add(emitterKey);
            terminalGraph[emitterKey].add(collectorKey);
          }
          return;
        }
        
        // Relay: coil circuit and contact circuit are separate
        if (c.type === "relay") {
          // Coil circuit
          const coil1Key = `${c.id}-coil1`;
          const coil2Key = `${c.id}-coil2`;
          if (terminalGraph[coil1Key] && terminalGraph[coil2Key]) {
            terminalGraph[coil1Key].add(coil2Key);
            terminalGraph[coil2Key].add(coil1Key);
          }
          // Contact circuit (COM to NO when energized, COM to NC normally)
          const comKey = `${c.id}-com`;
          const noKey = `${c.id}-no`;
          const ncKey = `${c.id}-nc`;
          // For completion check, allow both paths
          if (terminalGraph[comKey]) {
            if (terminalGraph[noKey]) {
              terminalGraph[comKey].add(noKey);
              terminalGraph[noKey].add(comKey);
            }
            if (terminalGraph[ncKey]) {
              terminalGraph[comKey].add(ncKey);
              terminalGraph[ncKey].add(comKey);
            }
          }
          return;
        }
        
        // Transformer: primary and secondary are isolated but both should conduct
        if (c.type === "transformer") {
          const pri1Key = `${c.id}-pri1`;
          const pri2Key = `${c.id}-pri2`;
          const sec1Key = `${c.id}-sec1`;
          const sec2Key = `${c.id}-sec2`;
          if (terminalGraph[pri1Key] && terminalGraph[pri2Key]) {
            terminalGraph[pri1Key].add(pri2Key);
            terminalGraph[pri2Key].add(pri1Key);
          }
          if (terminalGraph[sec1Key] && terminalGraph[sec2Key]) {
            terminalGraph[sec1Key].add(sec2Key);
            terminalGraph[sec2Key].add(sec1Key);
          }
          return;
        }
        
        // ICs and logic gates: don't add internal connections for these
        // They need proper power (VCC/GND) to operate
      });

      // BFS from all battery positive terminals and Arduino power/digital pins
      const visited = new Set<string>();
      const queue: string[] = [];
      const terminalValues: Record<string, boolean> = {};

      batteries.forEach(b => {
        const startKey = `${b.id}-pos`;
        queue.push(startKey);
        visited.add(startKey);
        terminalValues[startKey] = true;
      });

      // Add Arduino power pins as starting points (NOT digital pins - they need complete circuits)
      arduinos.forEach(a => {
        // Only 5V and 3.3V pins always provide power
        const powerPins = ['5v', '3v3'];
        powerPins.forEach(pin => {
          const startKey = `${a.id}-${pin}`;
          queue.push(startKey);
          visited.add(startKey);
          terminalValues[startKey] = true;
        });
        
        // Digital pins only provide power if explicitly set HIGH in pinStates
        // Don't automatically assume all connected pins are active
        if (a.properties?.pinStates) {
          Object.entries(a.properties.pinStates).forEach(([pin, state]) => {
            if (state) {
              const pinKey = `${a.id}-${pin}`;
              if (!visited.has(pinKey)) {
                queue.push(pinKey);
                visited.add(pinKey);
                terminalValues[pinKey] = true;
              }
            }
          });
        }
        
        // Add D13 if led13 is active (built-in LED simulation)
        if (a.properties?.led13) {
          const d13Key = `${a.id}-d13`;
          if (!visited.has(d13Key)) {
            queue.push(d13Key);
            visited.add(d13Key);
            terminalValues[d13Key] = true;
          }
        }
      });

      while (queue.length > 0) {
        const current = queue.shift()!;
        const neighbors = terminalGraph[current];

        if (neighbors) {
          for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
              visited.add(neighbor);
              terminalValues[neighbor] = true;
              queue.push(neighbor);
            }
          }
        }

        // Process logic gate outputs
        comps.forEach(c => {
          if (c.type.startsWith('gate-')) {
            const terminals = COMPONENT_TERMINALS[c.type] || [];
            const inputs = terminals.filter(t => t.type === 'input');
            const output = terminals.find(t => t.type === 'output');
            const vcc = terminals.find(t => t.type === 'vcc');
            const gnd = terminals.find(t => t.type === 'ground');

            // Gate must be powered to work
            const isGatePowered = !vcc || (terminalValues[`${c.id}-${vcc.id}`] && visited.has(`${c.id}-${gnd!.id}`));

            if (output && isGatePowered) {
              const inputValues = inputs.map(t => !!terminalValues[`${c.id}-${t.id}`]);
              let outValue = false;
              
              switch (c.type) {
                case 'gate-and': outValue = inputValues.length >= 2 && inputValues.every(v => v); break;
                case 'gate-or': outValue = inputValues.length >= 2 && inputValues.some(v => v); break;
                case 'gate-not': outValue = inputValues.length >= 1 && !inputValues[0]; break;
                case 'gate-nand': outValue = inputValues.length >= 2 && !inputValues.every(v => v); break;
                case 'gate-nor': outValue = inputValues.length >= 2 && !inputValues.some(v => v); break;
                case 'gate-xor': outValue = inputValues.length >= 2 && inputValues.filter(v => v).length % 2 === 1; break;
              }
              
              const outKey = `${c.id}-${output.id}`;
              if (terminalValues[outKey] !== outValue) {
                terminalValues[outKey] = outValue;
                if (outValue && !visited.has(outKey)) {
                  visited.add(outKey);
                  queue.push(outKey);
                }
              }
            }
          }
        });

        // Process measurement components
        comps.forEach(c => {
          if (c.type === 'voltmeter' || c.type === 'ammeter') {
            const terminals = COMPONENT_TERMINALS[c.type] || [];
            terminals.forEach(t => {
              const key = `${c.id}-${t.id}`;
              if (visited.has(key)) {
                terminalValues[key] = true;
              }
            });
          }
        });
      }

      // Circuit is complete if ALL battery negative terminals are reached OR Arduino GND is reached
      const batteryComplete = batteries.length === 0 || batteries.every(b => visited.has(`${b.id}-neg`));
      const arduinoComplete = arduinos.length === 0 || arduinos.some(a => 
        visited.has(`${a.id}-gnd1`) || visited.has(`${a.id}-gnd2`) || visited.has(`${a.id}-gnd3`)
      );
      
      // For Arduino, also check if any component is connected to a digital pin (simplified check)
      const arduinoHasConnections = arduinos.length > 0 && arduinos.some(a => {
        // Check if any digital pin is connected
        for (let i = 0; i <= 13; i++) {
          const pinKey = `${a.id}-d${i}`;
          if (terminalGraph[pinKey] && terminalGraph[pinKey].size > 0) {
            return true;
          }
        }
        return false;
      });
      
      const isComplete = (batteries.length > 0 && batteryComplete) || 
                         (arduinos.length > 0 && (arduinoComplete || arduinoHasConnections));

      // For proper parallel circuit handling, we need to check each component individually
      // A component is powered only if current can flow THROUGH it
      // This means: there's a path from power+ to one terminal AND from the other terminal to power-
      
      const poweredComponents = new Set<string>();
      
      // Power sources are always "powered"
      batteries.forEach(b => poweredComponents.add(b.id));
      arduinos.forEach(a => poweredComponents.add(a.id));
      
      // Helper function: can we reach targetTerminal from startTerminal WITHOUT going through excludeComponent?
      const canReachTerminal = (
        startTerminal: string, 
        targetTerminals: string[], 
        excludeComponentId: string
      ): boolean => {
        const localVisited = new Set<string>();
        const queue = [startTerminal];
        localVisited.add(startTerminal);
        
        while (queue.length > 0) {
          const current = queue.shift()!;
          
          // Check if we reached any target
          if (targetTerminals.includes(current)) {
            return true;
          }
          
          const neighbors = terminalGraph[current];
          if (neighbors) {
            for (const neighbor of neighbors) {
              if (localVisited.has(neighbor)) continue;
              
              // Don't traverse through the excluded component's internal connection
              const neighborCompId = neighbor.split('-')[0];
              const currentCompId = current.split('-')[0];
              
              // If both terminals belong to the excluded component, skip (don't go through it)
              if (neighborCompId === excludeComponentId && currentCompId === excludeComponentId) {
                continue;
              }
              
              localVisited.add(neighbor);
              queue.push(neighbor);
            }
          }
        }
        return false;
      };
      
      // Check each component for complete power path
      comps.forEach(c => {
        if (c.type === 'battery' || c.type === 'arduino-uno') return; // Already added
        
        const terminals = COMPONENT_TERMINALS[c.type] || [];
        if (terminals.length < 2) return;
        
        // Get power source terminals
        const powerPosTerminals = batteries.map(b => `${b.id}-pos`);
        const powerNegTerminals = batteries.map(b => `${b.id}-neg`);
        arduinos.forEach(a => {
          // 5V and 3.3V are always power sources
          powerPosTerminals.push(`${a.id}-5v`, `${a.id}-3v3`);
          powerNegTerminals.push(`${a.id}-gnd1`, `${a.id}-gnd2`, `${a.id}-gnd3`);
          
          // Add digital pins that are set HIGH as power sources
          if (a.properties?.pinStates) {
            Object.entries(a.properties.pinStates).forEach(([pin, state]) => {
              if (state) {
                powerPosTerminals.push(`${a.id}-${pin}`);
              }
            });
          }
          
          // D13 if led13 is active
          if (a.properties?.led13) {
            powerPosTerminals.push(`${a.id}-d13`);
          }
        });
        
        // For 2-terminal components: check if terminal1 can reach power+ and terminal2 can reach power-
        // (or vice versa), without going through the component itself
        if (terminals.length === 2) {
          const t1 = `${c.id}-${terminals[0].id}`;
          const t2 = `${c.id}-${terminals[1].id}`;
          
          // Check path: power+ -> t1 AND t2 -> power-
          const t1ReachesPower = canReachTerminal(t1, powerPosTerminals, c.id);
          const t2ReachesGround = canReachTerminal(t2, powerNegTerminals, c.id);
          
          // Or reverse: power+ -> t2 AND t1 -> power-
          const t2ReachesPower = canReachTerminal(t2, powerPosTerminals, c.id);
          const t1ReachesGround = canReachTerminal(t1, powerNegTerminals, c.id);
          
          if ((t1ReachesPower && t2ReachesGround) || (t2ReachesPower && t1ReachesGround)) {
            poweredComponents.add(c.id);
          }
        } else {
          // For multi-terminal components, use simpler check
          if (terminals.some(t => visited.has(`${c.id}-${t.id}`))) {
            poweredComponents.add(c.id);
          }
        }
      });

      // Add voltmeter and ammeter to powered components if they have connections
      comps.forEach(c => {
        if (c.type === 'voltmeter' || c.type === 'ammeter') {
          const terminals = COMPONENT_TERMINALS[c.type] || [];
          if (terminals.some(t => visited.has(`${c.id}-${t.id}`))) {
            poweredComponents.add(c.id);
          }
        }
      });

      return { complete: isComplete, poweredComponents };
    },
    []
  );

  const updateSimulationState = useCallback(
    (comps: CircuitComponent[], wireList: Wire[]) => {
      // For validation (Run button enable): treat switches as if they could be closed
      // For simulation: respect actual switch states
      const { complete: canBeComplete, poweredComponents: potentiallyPowered } = checkCircuitComplete(comps, wireList, true);
      
      // If not simulating, just update the circuitComplete status (for Run button)
      if (!isSimulating) {
        setSimulationState((prev) => ({
          ...prev,
          circuitComplete: canBeComplete,
        }));
        return;
      }
      
      // If simulating, check actual circuit state respecting switch positions
      const { complete: actuallyComplete, poweredComponents } = checkCircuitComplete(comps, wireList, false);
      
      // If simulating, run the full calculation
      const newComponentStates: SimulationState["componentStates"] = {};
      
      const batteries = comps.filter((c) => c.type === "battery");
      const arduinos = comps.filter((c) => c.type === "arduino-uno");
      
      const batteryVoltage = batteries.reduce((sum, b) => sum + Number(b.properties.voltage || 9), 0);
      const arduinoVoltage = arduinos.length > 0 ? 5 : 0;
      const totalVoltage = batteryVoltage || arduinoVoltage || 0;
      
      if (batteries.length === 0 && arduinos.length === 0) {
        setSimulationState((prev) => ({ ...prev, circuitComplete: false, componentStates: {} }));
        return;
      }
      
      // Check for open switches in the circuit
      const hasOpenSwitch = comps.some(c => c.type === 'switch' && !c.properties?.closed);
      
      // If there's any open switch, we need to determine which components are actually powered
      // based on the BFS traversal that respects switch states
      // Components NOT in poweredComponents (from the actuallyComplete check) are not powered
      
      // If circuit is completely broken (no complete path), turn off everything except power sources
      if (!actuallyComplete) {
        comps.forEach((c) => {
          if (c.type === 'battery' || c.type === 'arduino-uno') {
            newComponentStates[c.id] = {
              powered: true,
              voltage: c.type === 'battery' ? Number(c.properties.voltage || 9) : 5,
              current: 0,
            };
          } else {
            // Check if this component is in the powered set
            // (reachable from power source even with switch open)
            const isPoweredByPath = poweredComponents.has(c.id);
            newComponentStates[c.id] = {
              powered: isPoweredByPath,
              voltage: 0,
              current: 0,
            };
          }
        });
        
        setSimulationState({
          circuitComplete: canBeComplete, // Keep Run button enabled
          componentStates: newComponentStates,
        });
        return;
      }
      
      // Circuit is complete - calculate physics
      // Ohm's Law: V = IR, Power: P = IV = I²R = V²/R
      
      // Build a component order from battery positive to negative (circuit path)
      // This determines the order in which voltage drops occur
      const componentOrder: CircuitComponent[] = [];
      const orderedComponentIds = new Set<string>();
      
      // Start from battery positive terminal and trace the circuit path
      const battery = comps.find(c => c.type === 'battery');
      const arduino = comps.find(c => c.type === 'arduino-uno');
      const powerSource = battery || arduino;
      
      if (powerSource) {
        // BFS to determine component order in circuit
        const startTerminal = powerSource.type === 'battery' ? `${powerSource.id}-pos` : `${powerSource.id}-5v`;
        const endTerminal = powerSource.type === 'battery' ? `${powerSource.id}-neg` : `${powerSource.id}-gnd1`;
        
        const visitedTerminals = new Set<string>();
        const queue: { terminal: string; path: string[] }[] = [{ terminal: startTerminal, path: [] }];
        visitedTerminals.add(startTerminal);
        
        // Build terminal adjacency from wires
        const terminalAdj: Record<string, string[]> = {};
        wireList.filter(w => w.isComplete && w.toComponentId && w.toTerminal).forEach(w => {
          const from = `${w.fromComponentId}-${w.fromTerminal}`;
          const to = `${w.toComponentId}-${w.toTerminal}`;
          if (!terminalAdj[from]) terminalAdj[from] = [];
          if (!terminalAdj[to]) terminalAdj[to] = [];
          terminalAdj[from].push(to);
          terminalAdj[to].push(from);
        });
        
        // Add internal component connections (for 2-terminal components)
        comps.forEach(c => {
          const terminals = COMPONENT_TERMINALS[c.type] || [];
          if (terminals.length === 2) {
            // Skip batteries - they don't have internal connection
            if (c.type === 'battery') {
              return;
            }
            
            const t1 = `${c.id}-${terminals[0].id}`;
            const t2 = `${c.id}-${terminals[1].id}`;
            if (!terminalAdj[t1]) terminalAdj[t1] = [];
            if (!terminalAdj[t2]) terminalAdj[t2] = [];
            
            // Switches: only connect if closed
            if (c.type === 'switch' && !c.properties?.closed) {
              return; // Don't connect switch terminals if open
            }
            
            terminalAdj[t1].push(t2);
            terminalAdj[t2].push(t1);
          }
        });
        
        // BFS to find circuit path and order components
        while (queue.length > 0) {
          const { terminal, path } = queue.shift()!;
          const componentId = terminal.split('-')[0];
          
          // Add component to order if not already added (except power source at start)
          if (!orderedComponentIds.has(componentId) && componentId !== powerSource.id) {
            const comp = comps.find(c => c.id === componentId);
            if (comp && poweredComponents.has(componentId)) {
              componentOrder.push(comp);
              orderedComponentIds.add(componentId);
            }
          }
          
          const neighbors = terminalAdj[terminal] || [];
          for (const neighbor of neighbors) {
            if (!visitedTerminals.has(neighbor)) {
              visitedTerminals.add(neighbor);
              queue.push({ terminal: neighbor, path: [...path, terminal] });
            }
          }
        }
      }
      
      // Calculate total resistance in the circuit (using ordered components)
      let totalResistance = 0;
      componentOrder.forEach(c => {
        if (c.type === 'resistor') {
          totalResistance += Number(c.properties.resistance || 220);
        } else if (c.type === 'potentiometer') {
          const maxR = Number(c.properties.resistance || 10000);
          const position = Number(c.properties.position || 0.5);
          totalResistance += maxR * position;
        } else if (c.type === 'led') {
          // LED has forward resistance when conducting
          totalResistance += 50; // Typical LED forward resistance
        } else if (c.type === 'buzzer') {
          totalResistance += 100; // Typical buzzer impedance
        }
      });
      
      // Minimum resistance to prevent infinite current
      totalResistance = Math.max(totalResistance, 1);

      // Ohm's Law: I = V/R
      const totalCurrent = totalVoltage / totalResistance;
      
      // Calculate power: P = IV
      const totalPower = totalVoltage * totalCurrent;
      
      // Calculate voltage drops based on circuit order
      // Track voltage at each point in the circuit
      const voltageAtComponent: Record<string, number> = {};
      let currentVoltage = totalVoltage;
      
      // First pass: calculate voltage drops for all components in order
      componentOrder.forEach((c) => {
        // Store voltage BEFORE this component (for voltmeters)
        voltageAtComponent[c.id] = currentVoltage;
        
        // Calculate voltage drop for this component
        if (c.type === 'resistor') {
          const resistance = Number(c.properties.resistance || 220);
          const voltageDrop = totalCurrent * resistance;
          currentVoltage = Math.max(0, currentVoltage - voltageDrop);
        } else if (c.type === 'led') {
          const forwardVoltage = Number(c.properties.forwardVoltage || 2);
          currentVoltage = Math.max(0, currentVoltage - forwardVoltage);
        } else if (c.type === 'potentiometer') {
          const maxR = Number(c.properties.resistance || 10000);
          const position = Number(c.properties.position || 0.5);
          const effectiveR = maxR * position;
          const voltageDrop = totalCurrent * effectiveR;
          currentVoltage = Math.max(0, currentVoltage - voltageDrop);
        } else if (c.type === 'diode') {
          const forwardVoltage = 0.7;
          currentVoltage = Math.max(0, currentVoltage - forwardVoltage);
        }
        // Voltmeter, ammeter, switch, etc. have no significant voltage drop
      });
      
      comps.forEach((c) => {
        // Components not in the powered path
        if (!poweredComponents.has(c.id)) {
          newComponentStates[c.id] = {
            powered: false,
            voltage: 0,
            current: 0,
          };
          return;
        }
        
        const fullyConnected = isComponentFullyConnected(c.id, c.type, wireList);
        if (!fullyConnected) {
          newComponentStates[c.id] = {
            powered: false,
            voltage: 0,
            current: 0,
          };
          return;
        }

        let voltage = 0;
        let current = totalCurrent;
        let power = 0;
        
        // Get voltage at this component's position in the circuit
        const voltageAtThisPoint = voltageAtComponent[c.id] ?? totalVoltage;

        switch (c.type) {
          case "battery":
            voltage = Number(c.properties.voltage || 9);
            power = voltage * current;
            break;
            
          case "arduino-uno":
            voltage = 5;
            power = voltage * current;
            break;
            
          case "resistor": {
            // Voltage drop: V = IR
            const resistance = Number(c.properties.resistance || 220);
            const voltageDrop = current * resistance;
            voltage = voltageDrop;
            power = current * current * resistance; // P = I²R
            break;
          }
          
          case "led": {
            // LED forward voltage drop (typically 1.8-3.3V depending on color)
            const forwardVoltage = Number(c.properties.forwardVoltage || 2);
            voltage = forwardVoltage;
            power = forwardVoltage * current;
            break;
          }
          
          case "buzzer": {
            voltage = voltageAtThisPoint;
            power = voltage * current;
            break;
          }
          
          case "capacitor": {
            // Capacitor stores charge: Q = CV
            voltage = voltageAtThisPoint;
            break;
          }
          
          case "inductor": {
            // Inductor: V = L(dI/dt), in DC steady state V = 0
            voltage = 0; // In steady state DC
            break;
          }
          
          case "switch": {
            // Switch has no voltage drop when closed
            voltage = 0;
            break;
          }
          
          case "potentiometer": {
            const maxR = Number(c.properties.resistance || 10000);
            const position = Number(c.properties.position || 0.5);
            const effectiveR = maxR * position;
            const voltageDrop = current * effectiveR;
            voltage = voltageDrop;
            power = current * current * effectiveR;
            break;
          }
          
          case "diode": {
            // Forward voltage drop ~0.7V for silicon diode
            const forwardVoltage = 0.7;
            voltage = forwardVoltage;
            break;
          }
          
          case "voltmeter": {
            // Voltmeter measures voltage between its two terminals
            // Find what the voltmeter is connected to
            const vmPosTerminal = `${c.id}-pos`;
            const vmNegTerminal = `${c.id}-neg`;
            
            // Find what components/terminals the voltmeter is connected to
            let posVoltage = 0;
            let negVoltage = 0;
            
            wireList.forEach(w => {
              if (!w.isComplete) return;
              
              // Check pos terminal connections
              if ((w.fromComponentId === c.id && w.fromTerminal === 'pos') ||
                  (w.toComponentId === c.id && w.toTerminal === 'pos')) {
                const otherCompId = w.fromComponentId === c.id ? w.toComponentId : w.fromComponentId;
                const otherTerminal = w.fromComponentId === c.id ? w.toTerminal : w.fromTerminal;
                const otherComp = comps.find(comp => comp.id === otherCompId);
                
                if (otherComp?.type === 'battery' && otherTerminal === 'pos') {
                  posVoltage = totalVoltage;
                } else if (otherComp?.type === 'battery' && otherTerminal === 'neg') {
                  posVoltage = 0;
                } else if (voltageAtComponent[otherCompId!] !== undefined) {
                  posVoltage = voltageAtComponent[otherCompId!];
                } else {
                  posVoltage = totalVoltage; // Default to source voltage if can't determine
                }
              }
              
              // Check neg terminal connections  
              if ((w.fromComponentId === c.id && w.fromTerminal === 'neg') ||
                  (w.toComponentId === c.id && w.toTerminal === 'neg')) {
                const otherCompId = w.fromComponentId === c.id ? w.toComponentId : w.fromComponentId;
                const otherTerminal = w.fromComponentId === c.id ? w.toTerminal : w.fromTerminal;
                const otherComp = comps.find(comp => comp.id === otherCompId);
                
                if (otherComp?.type === 'battery' && otherTerminal === 'neg') {
                  negVoltage = 0;
                } else if (otherComp?.type === 'battery' && otherTerminal === 'pos') {
                  negVoltage = totalVoltage;
                } else if (voltageAtComponent[otherCompId!] !== undefined) {
                  negVoltage = voltageAtComponent[otherCompId!];
                } else {
                  negVoltage = 0; // Default to ground if can't determine
                }
              }
            });
            
            // Voltage reading is the difference between pos and neg terminals
            voltage = Math.abs(posVoltage - negVoltage);
            if (voltage === 0 && poweredComponents.has(c.id)) {
              // If voltmeter is in series in circuit, show remaining voltage
              voltage = voltageAtThisPoint;
            }
            current = 0.0001; // Very small current (high impedance)
            break;
          }
          
          case "ammeter": {
            // Ammeter measures current flowing through the circuit
            // Current is the same everywhere in a series circuit
            voltage = 0; // Ammeter has essentially zero resistance
            // current remains as totalCurrent
            break;
          }
          
          default:
            voltage = voltageAtThisPoint;
        }

        newComponentStates[c.id] = {
          powered: true,
          voltage,
          current,
          power,
        };
      });

      setSimulationState({
        circuitComplete: canBeComplete, // Keep true while simulating
        componentStates: newComponentStates,
        totalVoltage,
        totalCurrent,
        totalResistance,
        totalPower,
      });
    },
    [checkCircuitComplete, isSimulating, isComponentFullyConnected]
  );

  const addComponent = useCallback(
    (type: ComponentType, position: { x: number; y: number }) => {
      const newComponent: CircuitComponent = {
        id: generateId(),
        type,
        position,
        rotation: 0,
        properties: getDefaultProperties(type),
        connections: [],
      };
      setComponents((prev) => {
        const updated = [...prev, newComponent];
        updateSimulationState(updated, wires);
        return updated;
      });
      return newComponent.id;
    },
    [wires, updateSimulationState]
  );

  const moveComponent = useCallback(
    (id: string, position: { x: number; y: number }) => {
      setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, position } : c)));

      // Update wire endpoints that connect to this component
      setWires((prev) =>
        prev.map((wire) => {
          const comp = components.find((c) => c.id === id);
          if (!comp) return wire;

          const terminals = COMPONENT_TERMINALS[comp.type] || [];
          const updatedPoints = [...wire.points];

          if (wire.fromComponentId === id) {
            const terminal = terminals.find((t) => t.id === wire.fromTerminal);
            if (terminal && updatedPoints.length > 0) {
              updatedPoints[0] = {
                x: position.x + terminal.position.x,
                y: position.y + terminal.position.y,
              };
            }
          }

          if (wire.toComponentId === id) {
            const terminal = terminals.find((t) => t.id === wire.toTerminal);
            if (terminal && updatedPoints.length > 0) {
              updatedPoints[updatedPoints.length - 1] = {
                x: position.x + terminal.position.x,
                y: position.y + terminal.position.y,
              };
            }
          }

          return { ...wire, points: updatedPoints };
        })
      );
    },
    [components]
  );

  const removeComponent = useCallback(
    (id: string) => {
      setComponents((prev) => {
        const updated = prev.filter((c) => c.id !== id);
        updateSimulationState(
          updated,
          wires.filter((w) => w.fromComponentId !== id && w.toComponentId !== id)
        );
        return updated;
      });
      setWires((prev) => prev.filter((w) => w.fromComponentId !== id && w.toComponentId !== id));
    },
    [wires, updateSimulationState]
  );

  const addWire = useCallback(
    (wire: Wire) => {
      setWires((prev) => {
        const updated = [...prev, wire];
        updateSimulationState(components, updated);
        return updated;
      });
    },
    [components, updateSimulationState]
  );

  const deleteWire = useCallback(
    (wireId: string) => {
      setWires((prev) => {
        const updated = prev.filter((w) => w.id !== wireId);
        updateSimulationState(components, updated);
        return updated;
      });
    },
    [components, updateSimulationState]
  );

  const updateWirePoints = useCallback(
    (wireId: string, newPoints: { x: number; y: number }[]) => {
      setWires((prev) => {
        const updated = prev.map((w) => 
          w.id === wireId ? { ...w, points: newPoints } : w
        );
        return updated;
      });
    },
    []
  );

  const updateComponentProperties = useCallback((id: string, properties: Record<string, any>) => {
    setComponents((prev) => prev.map((c) => (c.id === id ? { ...c, properties: { ...c.properties, ...properties } } : c)));
  }, []);

  // Update any part of a component (for switch toggling, etc.)
  const updateComponent = useCallback((id: string, updates: Partial<CircuitComponent>) => {
    setComponents((prev) => {
      const updated = prev.map((c) => {
        if (c.id !== id) return c;
        return {
          ...c,
          ...updates,
          properties: updates.properties ? { ...c.properties, ...updates.properties } : c.properties
        };
      });
      // Immediately update simulation state when component changes during simulation
      if (isSimulating) {
        // Schedule update after state change
        setTimeout(() => updateSimulationState(updated, wires), 0);
      }
      return updated;
    });
  }, [isSimulating, wires, updateSimulationState]);

  // Real-time sync: Re-run simulation when components change during simulation (e.g., switch toggle)
  useEffect(() => {
    if (isSimulating) {
      updateSimulationState(components, wires);
    }
  }, [components, isSimulating]); // Intentionally not including updateSimulationState and wires to avoid loops

  const validatePoweredComponents = useCallback(
    (batteryVoltage: number, comps: CircuitComponent[], poweredIds: Set<string>, circuitWires: Wire[]) => {
      // Check if LED is protected by a resistor in the same circuit path
      const disallowed = new Set<string>();

      // Find all resistors in the circuit
      const hasResistor = comps.some(c => c.type === 'resistor' && poweredIds.has(c.id));

      comps.forEach((c) => {
        if (!poweredIds.has(c.id)) return;

        if (c.type === "led") {
          const maxVoltage = Number(c.properties.maxVoltage ?? 3);
          
          // If there's a resistor in the powered circuit, assume it's protecting the LED
          // The resistor drops voltage and limits current
          if (hasResistor) {
            // LED is protected by resistor - no error
            return;
          }
          
          // No resistor protection - check if voltage exceeds LED rating
          if (batteryVoltage > maxVoltage) {
            disallowed.add(c.id);
            pushLog(
              "error",
              `Overvoltage: battery ${batteryVoltage}V exceeds LED max ${maxVoltage}V. Add a resistor to limit current.`,
              `LED ${c.id}`
            );
          }
        }
      });

      return disallowed;
    },
    [pushLog]
  );

  const toggleSimulation = useCallback(() => {
    setIsSimulating((prev) => {
      const newState = !prev;

      if (newState) {
        clearLogs();
        pushLog("info", "Starting simulation", "Simulator");
        
        // Initialize audio only if there's a buzzer in the circuit
        const hasBuzzer = components.some(c => c.type === 'buzzer');
        if (hasBuzzer) {
          initializeAudio().then(success => {
            if (success) {
              pushLog("info", "Audio initialized for buzzer sounds", "Simulator");
            }
          });
        }

        const { complete, poweredComponents } = checkCircuitComplete(components, wires, false);  // Respect actual switch states during simulation
        const newComponentStates: SimulationState["componentStates"] = {};
        
        const batteries = components.filter((c) => c.type === "battery");
        const arduinos = components.filter((c) => c.type === "arduino-uno");
        
        // Calculate voltage: batteries provide their voltage, Arduino provides 5V
        const batteryVoltage = batteries.reduce((sum, b) => sum + Number(b.properties.voltage || 9), 0);
        const arduinoVoltage = arduinos.length > 0 ? 5 : 0;
        const totalVoltage = batteryVoltage || arduinoVoltage || 0;

        if (batteries.length === 0 && arduinos.length === 0) {
          pushLog("error", "No power source found. Add a battery or Arduino to simulate.", "Simulator");
          setSimulationState((prev) => ({ ...prev, circuitComplete: false, componentStates: {} }));
          return newState;
        }
        
        // Arduino circuits don't need strict battery check
        if (arduinos.length > 0) {
          pushLog("info", "Arduino detected - using 5V power", "Simulator");
        }

        // Calculate total resistance
        const totalResistance = components
          .filter(c => poweredComponents.has(c.id))
          .reduce((sum, c) => {
            if (c.type === 'resistor') return sum + Number(c.properties.resistance || 220);
            if (c.type === 'potentiometer') return sum + Number(c.properties.resistance || 10000) * Number(c.properties.position || 0.5);
            if (c.type === 'led') return sum + 10; // Nominal LED resistance
            if (c.type === 'voltmeter') return sum + 10000000; // Voltmeter has very high resistance
            return sum;
          }, 0) || 1; // Prevent div by zero

        const totalCurrent = totalVoltage / totalResistance;

        // Check if any switches are open - warn user
        const openSwitches = components.filter(c => c.type === 'switch' && !c.properties?.closed);
        if (openSwitches.length > 0 && !complete) {
          pushLog("warning", `Switch${openSwitches.length > 1 ? 'es are' : ' is'} OFF. Click the switch to turn it ON before simulating.`, "Simulator");
        }

        // For Arduino circuits, allow simulation even without strict closed loop
        // as long as components are connected to digital pins
        if (!complete && arduinos.length === 0) {
          pushLog("warning", "Circuit is not a closed loop (+ to −).", "Simulator");
          setSimulationState((prev) => ({ ...prev, circuitComplete: false, componentStates: {} }));
          return newState;
        }
        
        if (!complete && arduinos.length > 0) {
          pushLog("info", "Arduino circuit detected - running in microcontroller mode", "Simulator");
        }

        // Only power components that are on the loop AND have all terminals connected.
        const candidates = new Set<string>();
        components.forEach((c) => {
          const fullyConnected = isComponentFullyConnected(c.id, c.type, wires);
          if (poweredComponents.has(c.id) && fullyConnected) candidates.add(c.id);
        });

        // rating validation - pass wires to check for resistor protection
        const blocked = validatePoweredComponents(totalVoltage, components, candidates, wires);

        // Basic physics simulation:
        // In this simple model, we assume components are in series if powered.
        // We'll calculate voltage drops across resistors and LEDs.
        let currentVoltage = totalVoltage;
        
        // Sort components by some heuristic or just process them? 
        // For a simple series circuit, we'll just apply drops.
        
        components.forEach((c) => {
          if (!candidates.has(c.id)) return;
          if (blocked.has(c.id)) return;

          let voltage = currentVoltage;
          let current = totalCurrent;

          if (c.type === "battery") {
            voltage = Number(c.properties.voltage || 9);
          } else if (c.type === "resistor") {
            const resistance = Number(c.properties.resistance || 220);
            const drop = totalCurrent * resistance;
            currentVoltage = Math.max(0, currentVoltage - drop);
            voltage = currentVoltage;
          } else if (c.type === "voltmeter") {
            voltage = currentVoltage; // Measures node voltage
          } else if (c.type === "ammeter") {
            current = totalCurrent;
          } else if (c.type === "led") {
            const drop = Number(c.properties.forwardVoltage || 2);
            currentVoltage = Math.max(0, currentVoltage - drop);
            voltage = currentVoltage;
          }

          newComponentStates[c.id] = {
            powered: true,
            voltage,
            current,
          };
        });

        const anyLoadPowered = Object.keys(newComponentStates).some((id) => {
          const comp = components.find((c) => c.id === id);
          return comp && comp.type !== "battery";
        });

        if (!anyLoadPowered) {
          pushLog("warning", "Nothing was powered (check connections/ratings).", "Simulator");
        } else {
          pushLog("info", `Simulation OK at ${totalVoltage}V, ${totalCurrent.toFixed(3)}A`, "Simulator");
        }

        // Start Arduino simulation if Arduino is present
        if (arduinos.length > 0) {
          const arduino = arduinos[0];
          const code = arduino.properties?.code || '';
          
          if (code) {
            pushLog("info", "Starting Arduino code execution...", "Arduino");
            
            // Helper function to find all components in path from a pin
            const findConnectedComponents = (startCompId: string, startTerminal: string, visited: Set<string> = new Set()): string[] => {
              const key = `${startCompId}-${startTerminal}`;
              if (visited.has(key)) return [];
              visited.add(key);
              
              const result: string[] = [];
              
              // Find wires connected to this terminal
              const connectedWires = wires.filter(w => 
                w.isComplete && (
                  (w.fromComponentId === startCompId && w.fromTerminal === startTerminal) ||
                  (w.toComponentId === startCompId && w.toTerminal === startTerminal)
                )
              );
              
              for (const wire of connectedWires) {
                const nextCompId = wire.fromComponentId === startCompId ? wire.toComponentId : wire.fromComponentId;
                const nextTerminal = wire.fromComponentId === startCompId ? wire.toTerminal : wire.fromTerminal;
                if (!nextCompId || !nextTerminal) continue;
                
                const nextComp = components.find(c => c.id === nextCompId);
                if (!nextComp) continue;
                
                result.push(nextCompId);
                
                // For components that pass through (resistor, switch, etc.), trace to the other terminal
                if (['resistor', 'inductor', 'capacitor'].includes(nextComp.type)) {
                  const terminals = COMPONENT_TERMINALS[nextComp.type] || [];
                  const otherTerminal = terminals.find(t => t.id !== nextTerminal);
                  if (otherTerminal) {
                    result.push(...findConnectedComponents(nextCompId, otherTerminal.id, visited));
                  }
                }
                // For switch, only pass through if it's closed
                if (nextComp.type === 'switch' && nextComp.properties?.closed) {
                  const terminals = COMPONENT_TERMINALS[nextComp.type] || [];
                  const otherTerminal = terminals.find(t => t.id !== nextTerminal);
                  if (otherTerminal) {
                    result.push(...findConnectedComponents(nextCompId, otherTerminal.id, visited));
                  }
                }
              }
              
              return result;
            };
            
            // Create Arduino simulator with callbacks
            arduinoSimulatorRef.current = createArduinoSimulator({
              onPinChange: (pin, value) => {
                setArduinoPinStates(prev => ({ ...prev, [pin]: value }));
                
                // Find ALL components in the path from this pin
                const pinTerminal = `d${pin}`;
                const connectedComponents = findConnectedComponents(arduino.id, pinTerminal);
                
                // Update all connected components
                setSimulationState(prev => {
                  const newStates = { ...prev.componentStates };
                  
                  connectedComponents.forEach(compId => {
                    const comp = components.find(c => c.id === compId);
                    if (comp && comp.type !== 'resistor') { // Don't change resistor state, just LEDs etc
                      newStates[compId] = {
                        ...newStates[compId],
                        powered: value,
                        voltage: value ? 5 : 0,
                      };
                    }
                  });
                  
                  return {
                    ...prev,
                    componentStates: newStates,
                  };
                });
              },
              onSerialPrint: (message) => {
                pushLog("info", `Serial: ${message}`, "Arduino");
              },
              onAnalogChange: (pin, value) => {
                // Handle PWM output
                pushLog("info", `PWM pin ${pin}: ${value}`, "Arduino");
              },
              onTone: (pin, frequency, duration) => {
                pushLog("info", `🔊 Tone: ${frequency}Hz${duration ? ` for ${duration}ms` : ''}`, "Arduino");
              },
              onNoTone: (pin) => {
                pushLog("info", `🔇 Tone stopped on pin ${pin}`, "Arduino");
              }
            });
            
            arduinoSimulatorRef.current.start(code);
          } else {
            pushLog("warning", "Arduino has no code. Double-click to add code.", "Arduino");
          }
        }

        setSimulationState((prev) => ({
          ...prev,
          circuitComplete: true,
          componentStates: newComponentStates,
          totalVoltage: totalVoltage,
          totalCurrent: totalCurrent,
        }));
      } else {
        pushLog("info", "Stopping simulation", "Simulator");
        
        // Stop Arduino simulation
        if (arduinoSimulatorRef.current) {
          arduinoSimulatorRef.current.stop();
          arduinoSimulatorRef.current = null;
        }
        setArduinoPinStates({});
        
        setSimulationState((prev) => ({
          ...prev,
          componentStates: {},
          totalVoltage: undefined,
          totalCurrent: undefined,
        }));
      }

      return newState;
    });
  }, [
    components,
    wires,
    checkCircuitComplete,
    isComponentFullyConnected,
    validatePoweredComponents,
    clearLogs,
    pushLog,
  ]);

  // Function to restart Arduino simulation with new code
  const restartArduinoSimulation = useCallback(async (arduinoId: string, code: string) => {
    const arduino = components.find(c => c.id === arduinoId);
    if (!arduino || arduino.type !== 'arduino-uno') return;
    
    // Initialize audio for buzzer sounds - must await to ensure it's ready
    console.log('[Simulator] Initializing audio before running code...');
    await initializeAudio();
    console.log('[Simulator] Audio initialized, starting Arduino code...');
    
    // Stop existing simulation
    if (arduinoSimulatorRef.current) {
      arduinoSimulatorRef.current.stop();
    }
    setArduinoPinStates({});
    
    if (!code) {
      pushLog("info", "No code to run. Add code to the Arduino.", "Arduino");
      return;
    }
    
    pushLog("info", "Starting Arduino code execution...", "Arduino");
    
    // Helper function to find all components in path from a pin
    const findConnectedComponents = (startCompId: string, startTerminal: string, visited: Set<string> = new Set()): string[] => {
      const key = `${startCompId}-${startTerminal}`;
      if (visited.has(key)) return [];
      visited.add(key);
      
      const result: string[] = [];
      
      const connectedWires = wires.filter(w => 
        w.isComplete && (
          (w.fromComponentId === startCompId && w.fromTerminal === startTerminal) ||
          (w.toComponentId === startCompId && w.toTerminal === startTerminal)
        )
      );
      
      for (const wire of connectedWires) {
        const nextCompId = wire.fromComponentId === startCompId ? wire.toComponentId : wire.fromComponentId;
        const nextTerminal = wire.fromComponentId === startCompId ? wire.toTerminal : wire.fromTerminal;
        if (!nextCompId || !nextTerminal) continue;
        
        const nextComp = components.find(c => c.id === nextCompId);
        if (!nextComp) continue;
        
        result.push(nextCompId);
        
        if (['resistor', 'switch', 'inductor', 'capacitor'].includes(nextComp.type)) {
          const terminals = COMPONENT_TERMINALS[nextComp.type] || [];
          const otherTerminal = terminals.find(t => t.id !== nextTerminal);
          if (otherTerminal) {
            result.push(...findConnectedComponents(nextCompId, otherTerminal.id, visited));
          }
        }
      }
      
      return result;
    };
    
    // Create new Arduino simulator with callbacks
    arduinoSimulatorRef.current = createArduinoSimulator({
      onPinChange: (pin, value) => {
        setArduinoPinStates(prev => ({ ...prev, [pin]: value }));
        
        const pinTerminal = `d${pin}`;
        const connectedComponents = findConnectedComponents(arduino.id, pinTerminal);
        
        setSimulationState(prev => {
          const newStates = { ...prev.componentStates };
          
          connectedComponents.forEach(compId => {
            const comp = components.find(c => c.id === compId);
            if (comp && comp.type !== 'resistor') {
              newStates[compId] = {
                ...newStates[compId],
                powered: value,
                voltage: value ? 5 : 0,
              };
            }
          });
          
          return {
            ...prev,
            componentStates: newStates,
          };
        });
      },
      onSerialPrint: (message) => {
        pushLog("info", `Serial: ${message}`, "Arduino");
      },
      onAnalogChange: (pin, value) => {
        // Handle PWM output
      },
      onTone: (pin, frequency, duration) => {
        pushLog("info", `Tone: ${frequency}Hz${duration ? ` for ${duration}ms` : ''}`, "Arduino");
      },
      onNoTone: (pin) => {
        pushLog("info", `Tone stopped on pin ${pin}`, "Arduino");
      }
    });
    
    arduinoSimulatorRef.current.start(code);
    pushLog("info", "Arduino code running!", "Arduino");
  }, [components, wires, isSimulating, pushLog]);

  // Cleanup Arduino simulator on unmount
  useEffect(() => {
    return () => {
      if (arduinoSimulatorRef.current) {
        arduinoSimulatorRef.current.stop();
      }
    };
  }, []);

  const clearCircuit = useCallback(() => {
    if (arduinoSimulatorRef.current) {
      arduinoSimulatorRef.current.stop();
      arduinoSimulatorRef.current = null;
    }
    setArduinoPinStates({});
    setComponents([]);
    setWires([]);
    setIsSimulating(false);
    clearLogs();
    setSimulationState({
      componentStates: {},
      circuitComplete: false,
    });
  }, [clearLogs]);

  const loadCircuit = useCallback(
    (newComponents: CircuitComponent[], newWires: Wire[]) => {
      setComponents(newComponents);
      setWires(newWires);
      setIsSimulating(false);
      updateSimulationState(newComponents, newWires);
      clearLogs();
      pushLog("info", "Loaded circuit from AI", "Simulator");
    },
    [updateSimulationState, clearLogs, pushLog]
  );

  return {
    components,
    wires,
    isSimulating,
    simulationState,
    arduinoPinStates,
    logs,
    pushLog,
    clearLogs,
    addComponent,
    moveComponent,
    removeComponent,
    updateComponentProperties,
    updateComponent,
    addWire,
    deleteWire,
    updateWirePoints,
    toggleSimulation,
    clearCircuit,
    loadCircuit,
    restartArduinoSimulation,
  };
}

export function getDefaultProperties(type: ComponentType): Record<string, any> {
  switch (type) {
    case "battery":
      return { voltage: 9 };
    case "led":
      // Treat "LED" as bulb for now; user can set rating.
      return { color: "yellow", forwardVoltage: 2, maxVoltage: 3 };
    case "resistor":
      return { resistance: 220 };
    case "capacitor":
      return { capacitance: 100 };
    case "switch":
      return { closed: false };
    case "buzzer":
      return { frequency: 440 };
    case "breadboard":
      return { rows: 30, columns: 10 };
    case "transistor-npn":
    case "transistor-pnp":
      return { gain: 100 };
    case "diode":
      return { forwardVoltage: 0.7 };
    case "relay":
      return { coilResistance: 100, isClosed: false };
    case "transformer":
      return { ratio: 1 };
    case "pulse-generator":
      return { frequency: 1000, amplitude: 5 };
    case "ic-555":
      return { mode: "astable" };
    case "ic-opamp":
      return { gain: 100000 };
    case "potentiometer":
      return { resistance: 10000, position: 0.5 };
    case "inductor":
      return { inductance: 10 };
    case "voltmeter":
      return { internalResistance: 10000000 };
    case "ammeter":
      return { internalResistance: 0.1 };
    case "arduino-uno":
      return { 
        code: `// Arduino Uno Sketch
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}`,
        isRunning: false,
        led13: false,
        txActive: false,
        rxActive: false,
        pinStates: {},
        serialOutput: [],
      };
    default:
      return {};
  }
}

