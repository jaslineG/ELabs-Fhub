export type ComponentType = 
  | 'battery' 
  | 'led' 
  | 'resistor' 
  | 'switch' 
  | 'wire' 
  | 'capacitor'
  | 'transistor-npn'
  | 'transistor-pnp'
  | 'buzzer'
  | 'breadboard'
  | 'diode'
  | 'relay'
  | 'transformer'
  | 'pulse-generator'
  | 'ic-555'
  | 'ic-opamp'
  | 'gate-and'
  | 'gate-or'
  | 'gate-not'
  | 'gate-nand'
  | 'gate-nor'
  | 'gate-xor'
  | 'potentiometer'
  | 'inductor'
  | 'voltmeter'
  | 'ammeter'
  | 'arduino-uno';

export interface Position {
  x: number;
  y: number;
}

export interface Terminal {
  id: string;
  name: string;
  position: Position; // Relative to component
  type: 'positive' | 'negative' | 'input' | 'output' | 'anode' | 'cathode' | 'base' | 'collector' | 'emitter' | 'hole' | 'ground' | 'vcc' | 'trigger' | 'threshold' | 'control' | 'reset' | 'discharge' | 'primary' | 'secondary' | 'coil' | 'common' | 'normally-open' | 'normally-closed' | 'digital' | 'analog' | 'pwm' | 'tx' | 'rx' | 'vin' | '3v3' | '5v' | 'gnd';
}

export interface CircuitComponent {
  id: string;
  type: ComponentType;
  position: Position;
  rotation: number;
  properties: Record<string, any>;
  connections: string[];
}

export interface WirePoint {
  x: number;
  y: number;
}

export interface Wire {
  id: string;
  fromComponentId: string;
  fromTerminal: string;
  toComponentId: string | null;
  toTerminal: string | null;
  color: 'red' | 'black' | 'blue' | 'green' | 'yellow';
  points: WirePoint[];
  isComplete: boolean;
}

export interface Circuit {
  id: string;
  name: string;
  components: CircuitComponent[];
  wires: Wire[];
  isRunning: boolean;
}

export interface SimulationState {
  componentStates: Record<string, {
    powered: boolean;
    current?: number;
    voltage?: number;
    power?: number;
  }>;
  circuitComplete: boolean;
  totalCurrent?: number;
  totalVoltage?: number;
  totalResistance?: number;
  totalPower?: number;
}

export interface ComponentDefinition {
  type: ComponentType;
  name: string;
  terminals: Terminal[];
  defaultProperties: Record<string, any>;
  width: number;
  height: number;
}

function createBreadboardTerminals(): Terminal[] {
  const rowYs = [40, 55, 70, 85, 115, 130, 145, 160];
  const cols = 30;
  const terminals: Terminal[] = [];

  for (let r = 0; r < rowYs.length; r++) {
    for (let c = 0; c < cols; c++) {
      const x = 20 + c * 12;
      const y = rowYs[r];
      terminals.push({
        id: `h_${r}_${c}`,
        name: `H${r + 1}-${c + 1}`,
        position: { x, y },
        type: 'hole',
      });
    }
  }

  terminals.push(
    { id: 'rail_top_red', name: '+ rail', position: { x: 20, y: 15 }, type: 'hole' },
    { id: 'rail_top_blue', name: '- rail', position: { x: 20, y: 25 }, type: 'hole' },
    { id: 'rail_bot_red', name: '+ rail', position: { x: 20, y: 175 }, type: 'hole' },
    { id: 'rail_bot_blue', name: '- rail', position: { x: 20, y: 185 }, type: 'hole' },
  );

  return terminals;
}

// Terminal definitions for each component type
export const COMPONENT_TERMINALS: Record<ComponentType, Terminal[]> = {
  battery: [
    { id: 'pos', name: '+', position: { x: 30, y: 0 }, type: 'positive' },
    { id: 'neg', name: '-', position: { x: 30, y: 80 }, type: 'negative' },
  ],
  led: [
    { id: 'anode', name: '+', position: { x: 24, y: 0 }, type: 'anode' },
    { id: 'cathode', name: '-', position: { x: 24, y: 65 }, type: 'cathode' },
  ],
  resistor: [
    { id: 'in', name: 'In', position: { x: 0, y: 20 }, type: 'input' },
    { id: 'out', name: 'Out', position: { x: 80, y: 20 }, type: 'output' },
  ],
  switch: [
    { id: 'in', name: 'In', position: { x: 0, y: 20 }, type: 'input' },
    { id: 'out', name: 'Out', position: { x: 60, y: 20 }, type: 'output' },
  ],
  capacitor: [
    { id: 'in', name: 'In', position: { x: 0, y: 25 }, type: 'input' },
    { id: 'out', name: 'Out', position: { x: 60, y: 25 }, type: 'output' },
  ],
  buzzer: [
    { id: 'pos', name: '+', position: { x: 20, y: 55 }, type: 'positive' },
    { id: 'neg', name: '-', position: { x: 40, y: 55 }, type: 'negative' },
  ],
  'transistor-npn': [
    { id: 'base', name: 'B', position: { x: 0, y: 30 }, type: 'base' },
    { id: 'collector', name: 'C', position: { x: 30, y: 0 }, type: 'collector' },
    { id: 'emitter', name: 'E', position: { x: 30, y: 60 }, type: 'emitter' },
  ],
  'transistor-pnp': [
    { id: 'base', name: 'B', position: { x: 0, y: 30 }, type: 'base' },
    { id: 'collector', name: 'C', position: { x: 30, y: 60 }, type: 'collector' },
    { id: 'emitter', name: 'E', position: { x: 30, y: 0 }, type: 'emitter' },
  ],
  diode: [
    { id: 'anode', name: 'A', position: { x: 0, y: 20 }, type: 'anode' },
    { id: 'cathode', name: 'K', position: { x: 60, y: 20 }, type: 'cathode' },
  ],
  relay: [
    { id: 'coil1', name: 'Coil+', position: { x: 10, y: 0 }, type: 'coil' },
    { id: 'coil2', name: 'Coil-', position: { x: 10, y: 60 }, type: 'coil' },
    { id: 'com', name: 'COM', position: { x: 50, y: 30 }, type: 'common' },
    { id: 'no', name: 'NO', position: { x: 70, y: 10 }, type: 'normally-open' },
    { id: 'nc', name: 'NC', position: { x: 70, y: 50 }, type: 'normally-closed' },
  ],
  transformer: [
    { id: 'pri1', name: 'P1', position: { x: 0, y: 15 }, type: 'primary' },
    { id: 'pri2', name: 'P2', position: { x: 0, y: 45 }, type: 'primary' },
    { id: 'sec1', name: 'S1', position: { x: 70, y: 15 }, type: 'secondary' },
    { id: 'sec2', name: 'S2', position: { x: 70, y: 45 }, type: 'secondary' },
  ],
  'pulse-generator': [
    { id: 'out', name: 'Out', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  'ic-555': [
    { id: 'gnd', name: 'GND', position: { x: 0, y: 70 }, type: 'ground' },
    { id: 'trigger', name: 'TRG', position: { x: 0, y: 50 }, type: 'trigger' },
    { id: 'output', name: 'OUT', position: { x: 0, y: 30 }, type: 'output' },
    { id: 'reset', name: 'RST', position: { x: 0, y: 10 }, type: 'reset' },
    { id: 'vcc', name: 'VCC', position: { x: 60, y: 10 }, type: 'vcc' },
    { id: 'discharge', name: 'DIS', position: { x: 60, y: 30 }, type: 'discharge' },
    { id: 'threshold', name: 'THR', position: { x: 60, y: 50 }, type: 'threshold' },
    { id: 'control', name: 'CTL', position: { x: 60, y: 70 }, type: 'control' },
  ],
  'ic-opamp': [
    { id: 'v-', name: 'V-', position: { x: 10, y: 70 }, type: 'negative' },
    { id: 'in-', name: 'IN-', position: { x: 0, y: 40 }, type: 'input' },
    { id: 'in+', name: 'IN+', position: { x: 0, y: 25 }, type: 'input' },
    { id: 'v+', name: 'V+', position: { x: 10, y: 0 }, type: 'positive' },
    { id: 'out', name: 'OUT', position: { x: 60, y: 32 }, type: 'output' },
  ],
  'gate-and': [
    { id: 'in1', name: 'A', position: { x: 0, y: 15 }, type: 'input' },
    { id: 'in2', name: 'B', position: { x: 0, y: 35 }, type: 'input' },
    { id: 'out', name: 'Y', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'vcc', name: 'VCC', position: { x: 30, y: 0 }, type: 'vcc' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  'gate-or': [
    { id: 'in1', name: 'A', position: { x: 0, y: 15 }, type: 'input' },
    { id: 'in2', name: 'B', position: { x: 0, y: 35 }, type: 'input' },
    { id: 'out', name: 'Y', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'vcc', name: 'VCC', position: { x: 30, y: 0 }, type: 'vcc' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  'gate-not': [
    { id: 'in', name: 'A', position: { x: 0, y: 25 }, type: 'input' },
    { id: 'out', name: 'Y', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'vcc', name: 'VCC', position: { x: 30, y: 0 }, type: 'vcc' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  'gate-nand': [
    { id: 'in1', name: 'A', position: { x: 0, y: 15 }, type: 'input' },
    { id: 'in2', name: 'B', position: { x: 0, y: 35 }, type: 'input' },
    { id: 'out', name: 'Y', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'vcc', name: 'VCC', position: { x: 30, y: 0 }, type: 'vcc' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  'gate-nor': [
    { id: 'in1', name: 'A', position: { x: 0, y: 15 }, type: 'input' },
    { id: 'in2', name: 'B', position: { x: 0, y: 35 }, type: 'input' },
    { id: 'out', name: 'Y', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'vcc', name: 'VCC', position: { x: 30, y: 0 }, type: 'vcc' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  'gate-xor': [
    { id: 'in1', name: 'A', position: { x: 0, y: 15 }, type: 'input' },
    { id: 'in2', name: 'B', position: { x: 0, y: 35 }, type: 'input' },
    { id: 'out', name: 'Y', position: { x: 60, y: 25 }, type: 'output' },
    { id: 'vcc', name: 'VCC', position: { x: 30, y: 0 }, type: 'vcc' },
    { id: 'gnd', name: 'GND', position: { x: 30, y: 50 }, type: 'ground' },
  ],
  potentiometer: [
    { id: 'in', name: 'In', position: { x: 0, y: 30 }, type: 'input' },
    { id: 'wiper', name: 'W', position: { x: 30, y: 0 }, type: 'output' },
    { id: 'out', name: 'Out', position: { x: 60, y: 30 }, type: 'output' },
  ],
  inductor: [
    { id: 'in', name: 'In', position: { x: 0, y: 20 }, type: 'input' },
    { id: 'out', name: 'Out', position: { x: 70, y: 20 }, type: 'output' },
  ],
  voltmeter: [
    { id: 'pos', name: '+', position: { x: 50, y: 0 }, type: 'positive' },
    { id: 'neg', name: '-', position: { x: 50, y: 60 }, type: 'negative' },
  ],
  ammeter: [
    { id: 'in', name: 'In', position: { x: 50, y: 0 }, type: 'input' },
    { id: 'out', name: 'Out', position: { x: 50, y: 60 }, type: 'output' },
  ],
  'arduino-uno': [
    // Power pins (left side)
    { id: 'vin', name: 'VIN', position: { x: 0, y: 30 }, type: 'vin' },
    { id: 'gnd1', name: 'GND', position: { x: 0, y: 45 }, type: 'gnd' },
    { id: 'gnd2', name: 'GND', position: { x: 0, y: 60 }, type: 'gnd' },
    { id: '5v', name: '5V', position: { x: 0, y: 75 }, type: '5v' },
    { id: '3v3', name: '3.3V', position: { x: 0, y: 90 }, type: '3v3' },
    { id: 'reset', name: 'RST', position: { x: 0, y: 105 }, type: 'reset' },
    // Analog pins (left side)
    { id: 'a0', name: 'A0', position: { x: 0, y: 130 }, type: 'analog' },
    { id: 'a1', name: 'A1', position: { x: 0, y: 145 }, type: 'analog' },
    { id: 'a2', name: 'A2', position: { x: 0, y: 160 }, type: 'analog' },
    { id: 'a3', name: 'A3', position: { x: 0, y: 175 }, type: 'analog' },
    { id: 'a4', name: 'A4', position: { x: 0, y: 190 }, type: 'analog' },
    { id: 'a5', name: 'A5', position: { x: 0, y: 205 }, type: 'analog' },
    // Digital pins (right side)
    { id: 'd0', name: 'D0/RX', position: { x: 180, y: 30 }, type: 'rx' },
    { id: 'd1', name: 'D1/TX', position: { x: 180, y: 45 }, type: 'tx' },
    { id: 'd2', name: 'D2', position: { x: 180, y: 60 }, type: 'digital' },
    { id: 'd3', name: 'D3~', position: { x: 180, y: 75 }, type: 'pwm' },
    { id: 'd4', name: 'D4', position: { x: 180, y: 90 }, type: 'digital' },
    { id: 'd5', name: 'D5~', position: { x: 180, y: 105 }, type: 'pwm' },
    { id: 'd6', name: 'D6~', position: { x: 180, y: 120 }, type: 'pwm' },
    { id: 'd7', name: 'D7', position: { x: 180, y: 135 }, type: 'digital' },
    { id: 'd8', name: 'D8', position: { x: 180, y: 150 }, type: 'digital' },
    { id: 'd9', name: 'D9~', position: { x: 180, y: 165 }, type: 'pwm' },
    { id: 'd10', name: 'D10~', position: { x: 180, y: 180 }, type: 'pwm' },
    { id: 'd11', name: 'D11~', position: { x: 180, y: 195 }, type: 'pwm' },
    { id: 'd12', name: 'D12', position: { x: 180, y: 210 }, type: 'digital' },
    { id: 'd13', name: 'D13', position: { x: 180, y: 225 }, type: 'digital' },
    { id: 'gnd3', name: 'GND', position: { x: 180, y: 240 }, type: 'gnd' },
    { id: 'aref', name: 'AREF', position: { x: 180, y: 255 }, type: 'analog' },
  ],
  wire: [],
  breadboard: createBreadboardTerminals(),
};

export const COMPONENT_SIZES: Record<ComponentType, { width: number; height: number }> = {
  battery: { width: 60, height: 80 },
  led: { width: 48, height: 65 },
  resistor: { width: 80, height: 40 },
  switch: { width: 60, height: 40 },
  capacitor: { width: 60, height: 50 },
  buzzer: { width: 60, height: 60 },
  'transistor-npn': { width: 60, height: 60 },
  'transistor-pnp': { width: 60, height: 60 },
  diode: { width: 60, height: 40 },
  relay: { width: 80, height: 60 },
  transformer: { width: 70, height: 60 },
  'pulse-generator': { width: 60, height: 50 },
  'ic-555': { width: 60, height: 80 },
  'ic-opamp': { width: 60, height: 70 },
  'gate-and': { width: 60, height: 50 },
  'gate-or': { width: 60, height: 50 },
  'gate-not': { width: 60, height: 50 },
  'gate-nand': { width: 60, height: 50 },
  'gate-nor': { width: 60, height: 50 },
  'gate-xor': { width: 60, height: 50 },
  potentiometer: { width: 60, height: 60 },
  inductor: { width: 70, height: 40 },
  voltmeter: { width: 100, height: 60 },
  ammeter: { width: 100, height: 60 },
  'arduino-uno': { width: 180, height: 270 },
  wire: { width: 0, height: 0 },
  breadboard: { width: 400, height: 200 },
};
