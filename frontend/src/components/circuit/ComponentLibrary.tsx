import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { ComponentType } from "@/types/circuit";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ComponentItem {
  type: ComponentType;
  name: string;
  icon: React.ReactNode;
  category: 'basic' | 'semiconductor' | 'ics' | 'logic' | 'measurement' | 'microcontroller';
}

const components: ComponentItem[] = [
  // BASIC COMPONENTS
  {
    type: 'battery',
    name: '9V Battery',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 60 80" className="w-full h-full">
        <rect x="18" y="5" width="24" height="8" rx="2" fill="#4B5563" />
        <rect x="12" y="13" width="36" height="54" rx="3" fill="#F59E0B" />
        <rect x="12" y="42" width="36" height="25" rx="3" fill="#374151" />
        <text x="30" y="35" textAnchor="middle" fontSize="10" fill="#1F2937" fontWeight="600">9V</text>
      </svg>
    ),
  },
  {
    type: 'led',
    name: 'LED',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 48 65" className="w-full h-full">
        <ellipse cx="24" cy="20" rx="14" ry="16" fill="#0EA5E9" opacity="0.8" />
        <ellipse cx="24" cy="18" rx="8" ry="10" fill="#38BDF8" />
        <ellipse cx="20" cy="14" rx="3" ry="4" fill="white" opacity="0.4" />
        <rect x="20" y="36" width="3" height="18" fill="#6B7280" />
        <rect x="25" y="36" width="3" height="22" fill="#6B7280" />
      </svg>
    ),
  },
  {
    type: 'resistor',
    name: 'Resistor',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 80 40" className="w-full h-full">
        <line x1="0" y1="20" x2="15" y2="20" stroke="#6B7280" strokeWidth="2" />
        <rect x="15" y="8" width="50" height="24" rx="2" fill="#C9A86C" />
        <rect x="20" y="8" width="5" height="24" fill="#8B4513" />
        <rect x="30" y="8" width="5" height="24" fill="#1F2937" />
        <rect x="40" y="8" width="5" height="24" fill="#EF4444" />
        <rect x="50" y="8" width="5" height="24" fill="#F59E0B" />
        <line x1="65" y1="20" x2="80" y2="20" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'capacitor',
    name: 'Capacitor',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <line x1="5" y1="25" x2="22" y2="25" stroke="#6B7280" strokeWidth="2" />
        <line x1="22" y1="8" x2="22" y2="42" stroke="#374151" strokeWidth="3" />
        <path d="M 38 8 Q 32 25 38 42" stroke="#374151" strokeWidth="3" fill="none" />
        <line x1="38" y1="25" x2="55" y2="25" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'inductor',
    name: 'Inductor',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 70 40" className="w-full h-full">
        <line x1="0" y1="20" x2="10" y2="20" stroke="#B45309" strokeWidth="2" />
        <path d="M 10 20 Q 15 8 20 20 Q 25 32 30 20 Q 35 8 40 20 Q 45 32 50 20 Q 55 8 60 20" 
          stroke="#B45309" strokeWidth="2.5" fill="none" />
        <line x1="60" y1="20" x2="70" y2="20" stroke="#B45309" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'potentiometer',
    name: 'Potentiometer',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 60 60" className="w-full h-full">
        <rect x="10" y="25" width="40" height="10" fill="#C9A86C" rx="2" />
        <line x1="0" y1="30" x2="10" y2="30" stroke="#6B7280" strokeWidth="2" />
        <line x1="50" y1="30" x2="60" y2="30" stroke="#6B7280" strokeWidth="2" />
        <polygon points="30,10 25,20 35,20" fill="#374151" />
        <line x1="30" y1="20" x2="30" y2="25" stroke="#374151" strokeWidth="2" />
        <circle cx="30" cy="5" r="3" fill="#6B7280" />
      </svg>
    ),
  },
  {
    type: 'switch',
    name: 'Switch',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 60 40" className="w-full h-full">
        <circle cx="12" cy="25" r="5" fill="#374151" stroke="#6B7280" strokeWidth="2" />
        <circle cx="48" cy="25" r="5" fill="#374151" stroke="#6B7280" strokeWidth="2" />
        <line x1="12" y1="25" x2="42" y2="10" stroke="#1F2937" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    type: 'transformer',
    name: 'Transformer',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 70 60" className="w-full h-full">
        <path d="M 10 15 Q 8 30 10 45" stroke="#B45309" strokeWidth="3" fill="none" />
        <path d="M 15 15 Q 13 30 15 45" stroke="#B45309" strokeWidth="3" fill="none" />
        <path d="M 55 15 Q 57 30 55 45" stroke="#B45309" strokeWidth="3" fill="none" />
        <path d="M 60 15 Q 62 30 60 45" stroke="#B45309" strokeWidth="3" fill="none" />
        <rect x="28" y="10" width="14" height="40" fill="#4B5563" rx="2" />
        <line x1="0" y1="15" x2="8" y2="15" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="45" x2="8" y2="45" stroke="#6B7280" strokeWidth="2" />
        <line x1="62" y1="15" x2="70" y2="15" stroke="#6B7280" strokeWidth="2" />
        <line x1="62" y1="45" x2="70" y2="45" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'buzzer',
    name: 'Buzzer',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 60 60" className="w-full h-full">
        <circle cx="30" cy="28" r="22" fill="#1F2937" />
        <circle cx="30" cy="28" r="16" fill="#374151" />
        <circle cx="30" cy="28" r="6" fill="#6B7280" />
        <line x1="22" y1="50" x2="22" y2="56" stroke="#EF4444" strokeWidth="2" />
        <line x1="38" y1="50" x2="38" y2="56" stroke="#1F2937" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'breadboard',
    name: 'Breadboard',
    category: 'basic',
    icon: (
      <svg viewBox="0 0 80 50" className="w-full h-full">
        <rect x="2" y="2" width="76" height="46" rx="2" fill="#E5E7EB" stroke="#9CA3AF" strokeWidth="1" />
        <line x1="6" y1="8" x2="74" y2="8" stroke="#EF4444" strokeWidth="1.5" />
        <line x1="6" y1="12" x2="74" y2="12" stroke="#3B82F6" strokeWidth="1.5" />
        <rect x="6" y="22" width="68" height="6" fill="#9CA3AF" />
        <line x1="6" y1="38" x2="74" y2="38" stroke="#EF4444" strokeWidth="1.5" />
        <line x1="6" y1="42" x2="74" y2="42" stroke="#3B82F6" strokeWidth="1.5" />
        {[16, 18, 32, 34].map(y => (
          <g key={y}>
            {[10, 20, 30, 40, 50, 60, 70].map(x => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill="#4B5563" />
            ))}
          </g>
        ))}
      </svg>
    ),
  },

  // SEMICONDUCTOR COMPONENTS
  {
    type: 'diode',
    name: 'Diode',
    category: 'semiconductor',
    icon: (
      <svg viewBox="0 0 60 40" className="w-full h-full">
        <line x1="0" y1="20" x2="20" y2="20" stroke="#6B7280" strokeWidth="2" />
        <polygon points="20,10 20,30 35,20" fill="#374151" />
        <line x1="35" y1="10" x2="35" y2="30" stroke="#374151" strokeWidth="3" />
        <line x1="35" y1="20" x2="60" y2="20" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'transistor-npn',
    name: 'NPN Transistor',
    category: 'semiconductor',
    icon: (
      <svg viewBox="0 0 60 60" className="w-full h-full">
        <line x1="25" y1="15" x2="25" y2="45" stroke="#374151" strokeWidth="3" />
        <line x1="0" y1="30" x2="25" y2="30" stroke="#6B7280" strokeWidth="2" />
        <line x1="25" y1="20" x2="40" y2="5" stroke="#6B7280" strokeWidth="2" />
        <line x1="25" y1="40" x2="40" y2="55" stroke="#6B7280" strokeWidth="2" />
        <polygon points="35,50 40,55 38,45" fill="#6B7280" />
        <circle cx="40" cy="5" r="3" fill="#374151" />
        <circle cx="40" cy="55" r="3" fill="#374151" />
        <text x="45" y="8" fontSize="8" fill="#6B7280">C</text>
        <text x="5" y="28" fontSize="8" fill="#6B7280">B</text>
        <text x="45" y="58" fontSize="8" fill="#6B7280">E</text>
      </svg>
    ),
  },
  {
    type: 'transistor-pnp',
    name: 'PNP Transistor',
    category: 'semiconductor',
    icon: (
      <svg viewBox="0 0 60 60" className="w-full h-full">
        <line x1="25" y1="15" x2="25" y2="45" stroke="#374151" strokeWidth="3" />
        <line x1="0" y1="30" x2="25" y2="30" stroke="#6B7280" strokeWidth="2" />
        <line x1="25" y1="20" x2="40" y2="5" stroke="#6B7280" strokeWidth="2" />
        <line x1="25" y1="40" x2="40" y2="55" stroke="#6B7280" strokeWidth="2" />
        <polygon points="25,15 30,20 25,25" fill="#6B7280" />
        <circle cx="40" cy="55" r="3" fill="#374151" />
        <circle cx="40" cy="5" r="3" fill="#374151" />
        <text x="45" y="58" fontSize="8" fill="#6B7280">C</text>
        <text x="5" y="28" fontSize="8" fill="#6B7280">B</text>
        <text x="45" y="8" fontSize="8" fill="#6B7280">E</text>
      </svg>
    ),
  },
  {
    type: 'relay',
    name: 'Relay',
    category: 'semiconductor',
    icon: (
      <svg viewBox="0 0 80 60" className="w-full h-full">
        <rect x="5" y="5" width="70" height="50" rx="3" fill="#374151" stroke="#6B7280" strokeWidth="1.5" />
        <circle cx="15" cy="30" r="8" stroke="#EF4444" strokeWidth="2" fill="none" />
        <path d="M 12 30 Q 15 25 18 30 Q 21 35 24 30" stroke="#EF4444" strokeWidth="2" fill="none" />
        <line x1="50" y1="30" x2="65" y2="15" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" />
        <circle cx="50" cy="30" r="3" fill="#22C55E" />
        <circle cx="65" cy="15" r="3" fill="#6B7280" />
        <circle cx="65" cy="45" r="3" fill="#6B7280" />
      </svg>
    ),
  },

  // ICs
  {
    type: 'ic-555',
    name: '555 Timer',
    category: 'ics',
    icon: (
      <svg viewBox="0 0 60 80" className="w-full h-full">
        <rect x="5" y="5" width="50" height="70" rx="3" fill="#1F2937" stroke="#6B7280" strokeWidth="1.5" />
        <circle cx="30" cy="25" r="8" fill="#374151" />
        <text x="30" y="30" textAnchor="middle" fontSize="12" fill="#F59E0B" fontWeight="bold">555</text>
        <circle cx="2" cy="15" r="2" fill="#6B7280" />
        <circle cx="2" cy="30" r="2" fill="#6B7280" />
        <circle cx="2" cy="45" r="2" fill="#6B7280" />
        <circle cx="2" cy="60" r="2" fill="#6B7280" />
        <circle cx="58" cy="15" r="2" fill="#6B7280" />
        <circle cx="58" cy="30" r="2" fill="#6B7280" />
        <circle cx="58" cy="45" r="2" fill="#6B7280" />
        <circle cx="58" cy="60" r="2" fill="#6B7280" />
      </svg>
    ),
  },
  {
    type: 'ic-opamp',
    name: 'Op-Amp',
    category: 'ics',
    icon: (
      <svg viewBox="0 0 60 70" className="w-full h-full">
        <path d="M 5 10 L 5 60 L 50 35 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <text x="15" y="28" fontSize="14" fill="#F59E0B" fontWeight="bold">+</text>
        <text x="15" y="45" fontSize="16" fill="#EF4444" fontWeight="bold">−</text>
        <circle cx="2" cy="25" r="2" fill="#6B7280" />
        <circle cx="2" cy="40" r="2" fill="#6B7280" />
        <circle cx="52" cy="35" r="2" fill="#6B7280" />
      </svg>
    ),
  },
  {
    type: 'pulse-generator',
    name: 'Pulse Gen',
    category: 'ics',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <rect x="5" y="10" width="50" height="30" rx="2" fill="#1F2937" stroke="#6B7280" strokeWidth="1.5" />
        <path d="M 12 30 L 12 20 L 22 20 L 22 30 L 32 30 L 32 20 L 42 20 L 42 30" 
          stroke="#22C55E" strokeWidth="2" fill="none" />
        <circle cx="50" cy="25" r="3" fill="#EF4444" />
      </svg>
    ),
  },

  // MICROCONTROLLERS
  {
    type: 'arduino-uno',
    name: 'Arduino Uno',
    category: 'microcontroller',
    icon: (
      <svg viewBox="0 0 80 100" className="w-full h-full">
        {/* PCB Board */}
        <rect x="5" y="5" width="70" height="90" rx="4" fill="#00979D" />
        <rect x="8" y="8" width="64" height="84" rx="3" fill="#008B8B" />
        
        {/* USB Port */}
        <rect x="25" y="3" width="16" height="12" rx="1" fill="#A0A0A0" />
        <rect x="28" y="6" width="10" height="6" fill="#303030" />
        
        {/* DC Jack */}
        <rect x="55" y="3" width="12" height="10" rx="2" fill="#1F1F1F" />
        
        {/* Main Chip */}
        <rect x="22" y="35" width="36" height="25" rx="1" fill="#1F1F1F" />
        <text x="40" y="50" textAnchor="middle" fontSize="6" fill="#E5E5E5">ATMEGA</text>
        
        {/* Reset Button */}
        <rect x="10" y="22" width="8" height="5" rx="1" fill="#FF6B6B" />
        
        {/* LEDs */}
        <circle cx="58" cy="28" r="2" fill="#00FF00" />
        <circle cx="66" cy="28" r="2" fill="#FF0000" />
        
        {/* Pin headers */}
        <rect x="8" y="65" width="2" height="20" fill="#FFD700" />
        <rect x="12" y="65" width="2" height="20" fill="#FFD700" />
        <rect x="16" y="65" width="2" height="20" fill="#FFD700" />
        <rect x="62" y="65" width="2" height="20" fill="#FFD700" />
        <rect x="66" y="65" width="2" height="20" fill="#FFD700" />
        <rect x="70" y="65" width="2" height="20" fill="#FFD700" />
        
        {/* Arduino text */}
        <text x="40" y="62" textAnchor="middle" fontSize="5" fill="#FFF" fontWeight="bold">ARDUINO</text>
      </svg>
    ),
  },

  // LOGIC GATES
  {
    type: 'gate-and',
    name: 'AND Gate',
    category: 'logic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <path d="M 5 10 L 25 10 Q 45 10 45 25 Q 45 40 25 40 L 5 40 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="18" x2="5" y2="18" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="32" x2="5" y2="32" stroke="#6B7280" strokeWidth="2" />
        <line x1="45" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
        <text x="18" y="28" fontSize="10" fill="#F59E0B" fontWeight="bold">&</text>
      </svg>
    ),
  },
  {
    type: 'gate-or',
    name: 'OR Gate',
    category: 'logic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <path d="M 5 10 Q 15 25 5 40 L 25 40 Q 45 35 50 25 Q 45 15 25 10 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="18" x2="8" y2="18" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="32" x2="8" y2="32" stroke="#6B7280" strokeWidth="2" />
        <line x1="50" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
        <text x="20" y="28" fontSize="10" fill="#22C55E" fontWeight="bold">≥1</text>
      </svg>
    ),
  },
  {
    type: 'gate-not',
    name: 'NOT Gate',
    category: 'logic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <path d="M 5 10 L 5 40 L 40 25 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <circle cx="43" cy="25" r="3" fill="none" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="25" x2="5" y2="25" stroke="#6B7280" strokeWidth="2" />
        <line x1="46" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
        <text x="12" y="28" fontSize="10" fill="#EF4444" fontWeight="bold">1</text>
      </svg>
    ),
  },
  {
    type: 'gate-nand',
    name: 'NAND Gate',
    category: 'logic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <path d="M 5 10 L 25 10 Q 42 10 42 25 Q 42 40 25 40 L 5 40 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <circle cx="45" cy="25" r="3" fill="none" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="18" x2="5" y2="18" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="32" x2="5" y2="32" stroke="#6B7280" strokeWidth="2" />
        <line x1="48" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'gate-nor',
    name: 'NOR Gate',
    category: 'logic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <path d="M 5 10 Q 15 25 5 40 L 25 40 Q 42 35 47 25 Q 42 15 25 10 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <circle cx="50" cy="25" r="3" fill="none" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="18" x2="8" y2="18" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="32" x2="8" y2="32" stroke="#6B7280" strokeWidth="2" />
        <line x1="53" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'gate-xor',
    name: 'XOR Gate',
    category: 'logic',
    icon: (
      <svg viewBox="0 0 60 50" className="w-full h-full">
        <path d="M 8 10 Q 18 25 8 40" fill="none" stroke="#6B7280" strokeWidth="2" />
        <path d="M 12 10 Q 22 25 12 40 L 32 40 Q 52 35 57 25 Q 52 15 32 10 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="18" x2="12" y2="18" stroke="#6B7280" strokeWidth="2" />
        <line x1="0" y1="32" x2="12" y2="32" stroke="#6B7280" strokeWidth="2" />
        <line x1="57" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
        <text x="28" y="28" fontSize="9" fill="#3B82F6" fontWeight="bold">=1</text>
      </svg>
    ),
  },

  // MEASUREMENT
  {
    type: 'voltmeter',
    name: 'Voltmeter',
    category: 'measurement',
    icon: (
      <svg viewBox="0 0 100 60" className="w-full h-full">
        <rect x="10" y="5" width="80" height="50" rx="3" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <circle cx="50" cy="30" r="18" fill="#F3F4F6" stroke="#6B7280" strokeWidth="2" />
        <text x="50" y="38" textAnchor="middle" fontSize="20" fill="#1F2937" fontWeight="bold">V</text>
        <line x1="50" y1="5" x2="50" y2="0" stroke="#EF4444" strokeWidth="2" />
        <line x1="50" y1="55" x2="50" y2="60" stroke="#1F2937" strokeWidth="2" />
      </svg>
    ),
  },
  {
    type: 'ammeter',
    name: 'Ammeter',
    category: 'measurement',
    icon: (
      <svg viewBox="0 0 100 60" className="w-full h-full">
        <rect x="10" y="5" width="80" height="50" rx="3" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
        <circle cx="50" cy="30" r="18" fill="#F3F4F6" stroke="#6B7280" strokeWidth="2" />
        <text x="50" y="38" textAnchor="middle" fontSize="20" fill="#1F2937" fontWeight="bold">A</text>
        <line x1="50" y1="5" x2="50" y2="0" stroke="#6B7280" strokeWidth="2" />
        <line x1="50" y1="55" x2="50" y2="60" stroke="#6B7280" strokeWidth="2" />
      </svg>
    ),
  },
];

interface ComponentLibraryProps {
  onDragStart: (type: ComponentType) => void;
}

export function ComponentLibrary({ onDragStart }: ComponentLibraryProps) {
  const [search, setSearch] = useState("");

  const filteredComponents = components.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const componentsByCategory = {
    basic: filteredComponents.filter(c => c.category === 'basic'),
    semiconductor: filteredComponents.filter(c => c.category === 'semiconductor'),
    ics: filteredComponents.filter(c => c.category === 'ics'),
    logic: filteredComponents.filter(c => c.category === 'logic'),
    measurement: filteredComponents.filter(c => c.category === 'measurement'),
    microcontroller: filteredComponents.filter(c => c.category === 'microcontroller'),
  };

  const handleDragStart = (e: React.DragEvent, type: ComponentType) => {
    e.dataTransfer.setData("componentType", type);
    e.dataTransfer.effectAllowed = 'copy';
    onDragStart(type);
  };

  const renderComponentGrid = (comps: ComponentItem[]) => (
    <div className="grid grid-cols-2 gap-2">
      {comps.map((component) => (
        <div
          key={component.type}
          draggable
          onDragStart={(e) => handleDragStart(e, component.type)}
          className="component-card flex flex-col items-center justify-center p-3 gap-2"
          title={component.name}
        >
          <div className={`${
            component.type === 'breadboard' ? 'w-16 h-10' : 
            component.type.includes('meter') ? 'w-14 h-8' : 
            component.type === 'arduino-uno' ? 'w-14 h-16' :
            'w-12 h-12'
          }`}>
            {component.icon}
          </div>
          <span className="text-xs text-muted-foreground font-medium text-center">{component.name}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="w-64 bg-white border-r border-slate-200 flex flex-col h-full shadow-sm">
      <div className="p-3 border-b border-slate-100">
        <h2 className="font-semibold text-sm mb-2 text-slate-800">Components</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9 bg-slate-50 border-slate-200 text-sm rounded-xl focus:border-orange-300 focus:ring-orange-200"
          />
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto">
        {search ? (
          <div className="p-3">
            {renderComponentGrid(filteredComponents)}
          </div>
        ) : (
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="w-full grid grid-cols-3 gap-1 p-1 h-auto bg-slate-100/50">
              <TabsTrigger value="basic" className="text-xs py-1.5 rounded-lg data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">Basic</TabsTrigger>
              <TabsTrigger value="semiconductor" className="text-xs py-1.5 rounded-lg data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">Semi</TabsTrigger>
              <TabsTrigger value="logic" className="text-xs py-1.5 rounded-lg data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">Logic</TabsTrigger>
            </TabsList>
            <TabsList className="w-full grid grid-cols-3 gap-1 p-1 h-auto mt-1 bg-slate-100/50">
              <TabsTrigger value="ics" className="text-xs py-1.5 rounded-lg data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">ICs</TabsTrigger>
              <TabsTrigger value="microcontroller" className="text-xs py-1.5 rounded-lg data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">MCU</TabsTrigger>
              <TabsTrigger value="measurement" className="text-xs py-1.5 rounded-lg data-[state=active]:bg-white data-[state=active]:text-orange-600 data-[state=active]:shadow-sm">Measure</TabsTrigger>
            </TabsList>
            
            <TabsContent value="basic" className="p-3 mt-0">
              {renderComponentGrid(componentsByCategory.basic)}
            </TabsContent>
            <TabsContent value="semiconductor" className="p-3 mt-0">
              {renderComponentGrid(componentsByCategory.semiconductor)}
            </TabsContent>
            <TabsContent value="ics" className="p-3 mt-0">
              {renderComponentGrid(componentsByCategory.ics)}
            </TabsContent>
            <TabsContent value="logic" className="p-3 mt-0">
              {renderComponentGrid(componentsByCategory.logic)}
            </TabsContent>
            <TabsContent value="microcontroller" className="p-3 mt-0">
              {renderComponentGrid(componentsByCategory.microcontroller)}
            </TabsContent>
            <TabsContent value="measurement" className="p-3 mt-0">
              {renderComponentGrid(componentsByCategory.measurement)}
            </TabsContent>
          </Tabs>
        )}
      </div>
      
      {/* Instructions */}
      <div className="p-3 border-t border-slate-100 bg-gradient-to-r from-orange-50 to-cyan-50">
        <p className="text-xs text-slate-600 leading-relaxed">
          <strong className="text-orange-600">Drag</strong> components to canvas<br/>
          Click <strong className="text-cyan-600">+</strong> buttons to connect wires
        </p>
      </div>
    </div>
  );
}
