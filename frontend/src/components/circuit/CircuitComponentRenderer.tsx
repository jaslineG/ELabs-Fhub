import { CircuitComponent, COMPONENT_TERMINALS, COMPONENT_SIZES, ComponentType, Wire } from "@/types/circuit";
import { Plus, Trash2 } from "lucide-react";

interface CircuitComponentRendererProps {
  component: CircuitComponent;
  isPowered: boolean;
  isSelected: boolean;
  onTerminalClick?: (componentId: string, terminalId: string, position: { x: number; y: number }) => void;
  activeTerminal: { componentId: string; terminalId: string } | null;
  onDelete?: (componentId: string) => void;
  onUpdateComponent?: (id: string, updates: Partial<CircuitComponent>) => void;
  connectedTerminals?: Set<string>; // Format: "componentId-terminalId"
  arduinoPinStates?: Record<number, boolean>;
}

export function CircuitComponentRenderer({
  component,
  isPowered,
  isSelected,
  onTerminalClick,
  activeTerminal,
  onDelete,
  onUpdateComponent,
  connectedTerminals = new Set(),
  state,
  arduinoPinStates = {},
}: CircuitComponentRendererProps & { state?: { powered: boolean; voltage?: number; current?: number } }) {
  const terminals = COMPONENT_TERMINALS[component.type] || [];
  const size = COMPONENT_SIZES[component.type];

  const voltage = state?.voltage;
  const current = state?.current;
  
  // Use state.powered for accurate simulation status (respects switch states)
  const isActuallyPowered = state?.powered ?? isPowered;
  
  // Calculate LED brightness based on current (typical LED: 10-20mA for full brightness)
  // brightness: 0 = off, 1 = full brightness
  const calculateLedBrightness = () => {
    if (!isActuallyPowered) return 0; // LED is OFF when not powered
    if (!current) return isActuallyPowered ? 0.8 : 0;
    // Typical LED needs ~20mA (0.02A) for full brightness
    // With resistor, current is reduced by Ohm's law: I = V/R
    const normalizedCurrent = Math.min(1, current / 0.02); // 20mA = full brightness
    return Math.max(0.1, normalizedCurrent); // Minimum 10% if powered
  };
  
  const ledBrightness = calculateLedBrightness();

  const isTerminalConnected = (terminalId: string) => {
    return connectedTerminals.has(`${component.id}-${terminalId}`);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete?.(component.id);
  };

  const handleTerminalClick = (e: React.MouseEvent, terminalId: string, relPos: { x: number; y: number }) => {
    e.stopPropagation();
    if (!onTerminalClick) return; // Don't process terminal clicks in view mode
    const absolutePos = {
      x: component.position.x + relPos.x,
      y: component.position.y + relPos.y,
    };
    onTerminalClick(component.id, terminalId, absolutePos);
  };

  const isTerminalActive = (terminalId: string) => {
    return activeTerminal?.componentId === component.id && activeTerminal?.terminalId === terminalId;
  };

  const renderComponent = () => {
    switch (component.type) {
      case "battery":
        return (
          <svg viewBox="0 0 60 80" className="w-full h-full">
            {/* Terminal connectors */}
            <circle cx="30" cy="5" r="4" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            <circle cx="30" cy="75" r="4" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {/* Battery body */}
            <rect x="18" y="8" width="24" height="8" rx="2" fill="#4B5563" />
            <rect x="12" y="16" width="36" height="54" rx="3" fill="#F59E0B" />
            <rect x="12" y="45" width="36" height="25" rx="3" fill="#374151" />
            <text x="30" y="38" textAnchor="middle" fontSize="11" fill="#1F2937" fontWeight="700">9V</text>
            {/* Polarity labels */}
            <text x="42" y="12" fontSize="10" fill="#22C55E" fontWeight="bold">+</text>
            <text x="42" y="72" fontSize="10" fill="#EF4444" fontWeight="bold">−</text>
          </svg>
        );

      case "led":
        // Calculate colors based on brightness
        const ledOuterColor = isActuallyPowered && ledBrightness > 0
          ? `rgba(252, 211, 77, ${ledBrightness})` // Yellow outer glow
          : "#64748B"; // Gray when off
        const ledInnerColor = isActuallyPowered && ledBrightness > 0
          ? `rgba(254, 240, 138, ${Math.min(1, ledBrightness + 0.2)})` // Brighter inner
          : "#94A3B8"; // Lighter gray when off
        const glowFilter = isActuallyPowered && ledBrightness > 0.5 ? "led-glow" : "";
        
        return (
          <svg viewBox="0 0 48 65" className={`w-full h-full ${glowFilter}`}>
            {/* Terminal connectors */}
            <circle cx="24" cy="4" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            <circle cx="24" cy="61" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {/* LED dome */}
            <ellipse 
              cx="24" 
              cy="22" 
              rx="16" 
              ry="18" 
              fill={ledOuterColor}
              opacity={isActuallyPowered && ledBrightness > 0 ? ledBrightness : 0.5}
            />
            <ellipse 
              cx="24" 
              cy="20" 
              rx="10" 
              ry="12" 
              fill={ledInnerColor}
              opacity={isActuallyPowered && ledBrightness > 0 ? Math.min(1, ledBrightness + 0.3) : 0.7}
            />
            {/* LED highlight */}
            <ellipse cx="18" cy="16" rx="4" ry="5" fill="white" opacity={isActuallyPowered && ledBrightness > 0 ? 0.4 * ledBrightness : 0.2} />
            {/* Legs */}
            <rect x="20" y="40" width="3" height="18" fill="#6B7280" />
            <rect x="25" y="40" width="3" height="22" fill="#6B7280" />
            {/* Labels */}
            <text x="10" y="50" fontSize="7" fill="#22C55E" fontWeight="bold">+</text>
            <text x="34" y="58" fontSize="7" fill="#EF4444" fontWeight="bold">−</text>
            {/* Show current if powered */}
            {isActuallyPowered && current !== undefined && current > 0 && (
              <text x="24" y="55" fontSize="5" fill="#9CA3AF" textAnchor="middle">
                {(current * 1000).toFixed(1)}mA
              </text>
            )}
            {/* Show OFF label when switch is open */}
            {!isActuallyPowered && isPowered === false && (
              <text x="24" y="55" fontSize="6" fill="#EF4444" textAnchor="middle" fontWeight="bold">
                OFF
              </text>
            )}
          </svg>
        );

      case "resistor":
        // Calculate voltage drop across resistor
        const resistance = Number(component.properties?.resistance || 220);
        const voltageDrop = current ? (current * resistance) : 0;
        
        return (
          <svg viewBox="0 0 80 50" className="w-full h-full">
            {/* Terminal connectors */}
            <circle cx="4" cy="20" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            <circle cx="76" cy="20" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {/* Wires */}
            <line x1="7" y1="20" x2="15" y2="20" stroke="#6B7280" strokeWidth="2.5" />
            <line x1="65" y1="20" x2="73" y2="20" stroke="#6B7280" strokeWidth="2.5" />
            {/* Resistor body - glow if current flowing */}
            <rect 
              x="15" y="8" width="50" height="24" rx="3" 
              fill={isActuallyPowered ? "#D4A574" : "#C9A86C"} 
              stroke={isActuallyPowered ? "#EF4444" : "none"}
              strokeWidth={isActuallyPowered ? "1" : "0"}
            />
            {/* Color bands */}
            <rect x="20" y="8" width="5" height="24" fill="#8B4513" />
            <rect x="30" y="8" width="5" height="24" fill="#1F2937" />
            <rect x="40" y="8" width="5" height="24" fill="#EF4444" />
            <rect x="50" y="8" width="5" height="24" fill="#F59E0B" />
            {/* Show voltage drop and current when powered */}
            {isActuallyPowered && current !== undefined && current > 0 && (
              <>
                <text x="40" y="42" fontSize="5" fill="#9CA3AF" textAnchor="middle">
                  {voltageDrop.toFixed(2)}V drop
                </text>
                <text x="40" y="48" fontSize="5" fill="#9CA3AF" textAnchor="middle">
                  {(current * 1000).toFixed(1)}mA
                </text>
              </>
            )}
          </svg>
        );

      case "switch":
        const isSwitchClosed = component.properties?.closed ?? false;
        
        const handleSwitchClick = (e: React.MouseEvent) => {
          e.stopPropagation();
          if (onUpdateComponent) {
            onUpdateComponent(component.id, {
              properties: {
                ...component.properties,
                closed: !isSwitchClosed
              }
            });
          }
        };
        
        return (
          <svg 
            viewBox="0 0 60 40" 
            className="w-full h-full cursor-pointer hover:opacity-80 transition-opacity"
            onClick={handleSwitchClick}
          >
            {/* Terminal connectors */}
            <circle cx="4" cy="25" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            <circle cx="56" cy="25" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {/* Switch contacts */}
            <circle cx="12" cy="25" r="5" fill={isSwitchClosed ? "#22C55E" : "#374151"} stroke="#6B7280" strokeWidth="2" />
            <circle cx="48" cy="25" r="5" fill={isSwitchClosed ? "#22C55E" : "#374151"} stroke="#6B7280" strokeWidth="2" />
            {/* Switch lever - animated */}
            <line 
              x1="12" 
              y1="25" 
              x2={isSwitchClosed ? "48" : "42"} 
              y2={isSwitchClosed ? "25" : "10"} 
              stroke={isSwitchClosed ? "#16A34A" : "#1F2937"}
              strokeWidth="4"
              strokeLinecap="round"
              style={{ transition: 'all 0.2s ease-in-out' }}
            />
            {/* ON/OFF label */}
            <text x="30" y="38" textAnchor="middle" fontSize="7" fill={isSwitchClosed ? "#22C55E" : "#EF4444"} fontWeight="bold">
              {isSwitchClosed ? "ON" : "OFF"}
            </text>
            {/* Click hint */}
            <text x="30" y="6" textAnchor="middle" fontSize="5" fill="#9CA3AF">
              click to toggle
            </text>
          </svg>
        );

      case "capacitor":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            {/* Terminal connectors */}
            <circle cx="4" cy="25" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            <circle cx="56" cy="25" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {/* Wires */}
            <line x1="7" y1="25" x2="22" y2="25" stroke={isPowered ? "#60A5FA" : "#6B7280"} strokeWidth="2" />
            <line x1="38" y1="25" x2="53" y2="25" stroke={isPowered ? "#60A5FA" : "#6B7280"} strokeWidth="2" />
            {/* Capacitor plates */}
            <line x1="22" y1="8" x2="22" y2="42" stroke={isPowered ? "#3B82F6" : "#374151"} strokeWidth="4" />
            <path d="M 38 8 Q 32 25 38 42" stroke={isPowered ? "#3B82F6" : "#374151"} strokeWidth="4" fill="none" />
            {isPowered && (
              <text x="30" y="48" textAnchor="middle" fontSize="8" fill="#3B82F6" className="font-mono">
                {component.properties.capacitance}µF
              </text>
            )}
          </svg>
        );

      case "buzzer":
        return (
          <svg viewBox="0 0 60 60" className="w-full h-full">
            {/* Terminal connectors */}
            <circle cx="20" cy="56" r="3" fill="#EF4444" stroke="#6B7280" strokeWidth="1" />
            <circle cx="40" cy="56" r="3" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {/* Buzzer body */}
            <circle cx="30" cy="28" r="24" fill="#1F2937" />
            <circle cx="30" cy="28" r="18" fill="#374151" />
            <circle cx="30" cy="28" r="8" fill={isActuallyPowered ? "#22C55E" : "#6B7280"}>
              {isActuallyPowered && (
                <animate attributeName="r" values="8;10;8" dur="0.3s" repeatCount="indefinite" />
              )}
            </circle>
            {/* Sound waves when powered - animated */}
            {isActuallyPowered && (
              <>
                <path d="M 52 20 Q 58 28 52 36" stroke="#22C55E" strokeWidth="2" fill="none">
                  <animate attributeName="opacity" values="0.6;0.2;0.6" dur="0.2s" repeatCount="indefinite" />
                </path>
                <path d="M 56 16 Q 64 28 56 40" stroke="#22C55E" strokeWidth="2" fill="none">
                  <animate attributeName="opacity" values="0.4;0.1;0.4" dur="0.25s" repeatCount="indefinite" />
                </path>
                <path d="M 60 12 Q 70 28 60 44" stroke="#22C55E" strokeWidth="2" fill="none">
                  <animate attributeName="opacity" values="0.3;0;0.3" dur="0.3s" repeatCount="indefinite" />
                </path>
              </>
            )}
            {/* Legs */}
            <line x1="20" y1="50" x2="20" y2="53" stroke="#EF4444" strokeWidth="2" />
            <line x1="40" y1="50" x2="40" y2="53" stroke="#1F2937" strokeWidth="2" />
            {/* Labels */}
            <text x="14" y="48" fontSize="6" fill="#EF4444" fontWeight="bold">+</text>
            <text x="44" y="48" fontSize="6" fill="#6B7280" fontWeight="bold">−</text>
          </svg>
        );

      case "breadboard":
        return (
          <svg viewBox="0 0 400 200" className="w-full h-full">
            {/* Main board */}
            <rect x="0" y="0" width="400" height="200" rx="4" fill="#E5E7EB" stroke="#9CA3AF" strokeWidth="2" />
            {/* Power rails */}
            <rect x="10" y="10" width="380" height="20" fill="#F3F4F6" stroke="#D1D5DB" />
            <rect x="10" y="170" width="380" height="20" fill="#F3F4F6" stroke="#D1D5DB" />
            {/* Power rail lines */}
            <line x1="15" y1="15" x2="385" y2="15" stroke="#EF4444" strokeWidth="2" />
            <line x1="15" y1="25" x2="385" y2="25" stroke="#3B82F6" strokeWidth="2" />
            <line x1="15" y1="175" x2="385" y2="175" stroke="#EF4444" strokeWidth="2" />
            <line x1="15" y1="185" x2="385" y2="185" stroke="#3B82F6" strokeWidth="2" />
            {/* Center divider */}
            <rect x="10" y="95" width="380" height="10" fill="#9CA3AF" />
            {/* Hole rows */}
            {[40, 55, 70, 85].map((y) => (
              <g key={`top-${y}`}>
                {Array.from({ length: 30 }).map((_, i) => (
                  <circle key={i} cx={20 + i * 12} cy={y} r="3" fill="#4B5563" />
                ))}
              </g>
            ))}
            {[115, 130, 145, 160].map((y) => (
              <g key={`bottom-${y}`}>
                {Array.from({ length: 30 }).map((_, i) => (
                  <circle key={i} cx={20 + i * 12} cy={y} r="3" fill="#4B5563" />
                ))}
              </g>
            ))}
          </svg>
        );

      case "potentiometer":
        return (
          <svg viewBox="0 0 60 60" className="w-full h-full">
            <rect x="10" y="25" width="40" height="10" fill="#C9A86C" rx="2" />
            <line x1="0" y1="30" x2="10" y2="30" stroke="#6B7280" strokeWidth="2" />
            <line x1="50" y1="30" x2="60" y2="30" stroke="#6B7280" strokeWidth="2" />
            <polygon 
              points="30,10 25,20 35,20" 
              fill="#374151" 
              transform={`rotate(${(component.properties.position || 0.5) * 180 - 90}, 30, 30)`}
            />
            <line x1="30" y1="20" x2="30" y2="25" stroke="#374151" strokeWidth="2" />
            <circle cx="30" cy="5" r="3" fill="#6B7280" />
            {isPowered && (
              <text x="30" y="55" textAnchor="middle" fontSize="8" fill="#3B82F6" className="font-mono">
                {voltage?.toFixed(1)}V
              </text>
            )}
          </svg>
        );

      case "inductor":
        return (
          <svg viewBox="0 0 70 40" className="w-full h-full">
            <line x1="0" y1="20" x2="10" y2="20" stroke={isPowered ? "#D97706" : "#B45309"} strokeWidth="2" />
            <path d="M 10 20 Q 15 8 20 20 Q 25 32 30 20 Q 35 8 40 20 Q 45 32 50 20 Q 55 8 60 20" 
              stroke={isPowered ? "#F59E0B" : "#B45309"} strokeWidth="2.5" fill="none" />
            <line x1="60" y1="20" x2="70" y2="20" stroke={isPowered ? "#D97706" : "#B45309"} strokeWidth="2" />
            {isPowered && (
              <text x="35" y="38" textAnchor="middle" fontSize="8" fill="#D97706" className="font-mono">
                {component.properties.inductance}mH
              </text>
            )}
          </svg>
        );

      case "diode":
        return (
          <svg viewBox="0 0 60 40" className="w-full h-full">
            <line x1="0" y1="20" x2="20" y2="20" stroke="#6B7280" strokeWidth="2" />
            <polygon points="20,10 20,30 35,20" fill="#374151" />
            <line x1="35" y1="10" x2="35" y2="30" stroke="#374151" strokeWidth="3" />
            <line x1="35" y1="20" x2="60" y2="20" stroke="#6B7280" strokeWidth="2" />
          </svg>
        );

      case "transistor-npn":
        return (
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
        );

      case "transistor-pnp":
        return (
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
        );

      case "relay":
        return (
          <svg viewBox="0 0 80 60" className="w-full h-full">
            <rect x="5" y="5" width="70" height="50" rx="3" fill="#374151" stroke="#6B7280" strokeWidth="1.5" />
            <circle cx="15" cy="30" r="8" stroke="#EF4444" strokeWidth="2" fill="none" />
            <path d="M 12 30 Q 15 25 18 30 Q 21 35 24 30" stroke="#EF4444" strokeWidth="2" fill="none" />
            <line x1="50" y1="30" x2="65" y2="15" stroke="#22C55E" strokeWidth="2" strokeLinecap="round" />
            <circle cx="50" cy="30" r="3" fill="#22C55E" />
            <circle cx="65" cy="15" r="3" fill="#6B7280" />
            <circle cx="65" cy="45" r="3" fill="#6B7280" />
          </svg>
        );

      case "transformer":
        return (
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
        );

      case "ic-555":
        return (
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
        );

      case "ic-opamp":
        return (
          <svg viewBox="0 0 60 70" className="w-full h-full">
            <path d="M 5 10 L 5 60 L 50 35 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <text x="15" y="28" fontSize="14" fill="#F59E0B" fontWeight="bold">+</text>
            <text x="15" y="45" fontSize="16" fill="#EF4444" fontWeight="bold">−</text>
            <circle cx="2" cy="25" r="2" fill="#6B7280" />
            <circle cx="2" cy="40" r="2" fill="#6B7280" />
            <circle cx="52" cy="35" r="2" fill="#6B7280" />
          </svg>
        );

      case "pulse-generator":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <rect x="5" y="10" width="50" height="30" rx="2" fill="#1F2937" stroke="#6B7280" strokeWidth="1.5" />
            <path d="M 12 30 L 12 20 L 22 20 L 22 30 L 32 30 L 32 20 L 42 20 L 42 30" 
              stroke="#22C55E" strokeWidth="2" fill="none" />
            <circle cx="50" cy="25" r="3" fill="#EF4444" />
          </svg>
        );

      case "gate-and":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <path d="M 5 10 L 25 10 Q 45 10 45 25 Q 45 40 25 40 L 5 40 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="18" x2="5" y2="18" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="32" x2="5" y2="32" stroke="#6B7280" strokeWidth="2" />
            <line x1="45" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
            <text x="18" y="28" fontSize="10" fill="#F59E0B" fontWeight="bold">&</text>
          </svg>
        );

      case "gate-or":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <path d="M 5 10 Q 15 25 5 40 L 25 40 Q 45 35 50 25 Q 45 15 25 10 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="18" x2="8" y2="18" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="32" x2="8" y2="32" stroke="#6B7280" strokeWidth="2" />
            <line x1="50" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
            <text x="20" y="28" fontSize="10" fill="#22C55E" fontWeight="bold">≥1</text>
          </svg>
        );

      case "gate-not":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <path d="M 5 10 L 5 40 L 40 25 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <circle cx="43" cy="25" r="3" fill="none" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="25" x2="5" y2="25" stroke="#6B7280" strokeWidth="2" />
            <line x1="46" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
            <text x="12" y="28" fontSize="10" fill="#EF4444" fontWeight="bold">1</text>
          </svg>
        );

      case "gate-nand":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <path d="M 5 10 L 25 10 Q 42 10 42 25 Q 42 40 25 40 L 5 40 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <circle cx="45" cy="25" r="3" fill="none" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="18" x2="5" y2="18" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="32" x2="5" y2="32" stroke="#6B7280" strokeWidth="2" />
            <line x1="48" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
          </svg>
        );

      case "gate-nor":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <path d="M 5 10 Q 15 25 5 40 L 25 40 Q 42 35 47 25 Q 42 15 25 10 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <circle cx="50" cy="25" r="3" fill="none" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="18" x2="8" y2="18" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="32" x2="8" y2="32" stroke="#6B7280" strokeWidth="2" />
            <line x1="53" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
          </svg>
        );

      case "gate-xor":
        return (
          <svg viewBox="0 0 60 50" className="w-full h-full">
            <path d="M 8 10 Q 18 25 8 40" fill="none" stroke="#6B7280" strokeWidth="2" />
            <path d="M 12 10 Q 22 25 12 40 L 32 40 Q 52 35 57 25 Q 52 15 32 10 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="18" x2="12" y2="18" stroke="#6B7280" strokeWidth="2" />
            <line x1="0" y1="32" x2="12" y2="32" stroke="#6B7280" strokeWidth="2" />
            <line x1="57" y1="25" x2="60" y2="25" stroke="#6B7280" strokeWidth="2" />
            <text x="28" y="28" fontSize="9" fill="#3B82F6" fontWeight="bold">=1</text>
          </svg>
        );

      case "voltmeter":
        return (
          <svg viewBox="0 0 100 60" className="w-full h-full">
            <rect x="10" y="5" width="80" height="50" rx="3" fill={isPowered ? "#1E3A8A" : "#1F2937"} stroke="#6B7280" strokeWidth="2" />
            <circle cx="50" cy="30" r="18" fill="#F3F4F6" stroke="#6B7280" strokeWidth="2" />
            <text x="50" y="38" textAnchor="middle" fontSize="20" fill="#1F2937" fontWeight="bold">V</text>
            {/* Terminal indicators */}
            <circle cx="50" cy="5" r="4" fill="#EF4444" stroke="#6B7280" strokeWidth="1" />
            <circle cx="50" cy="55" r="4" fill="#374151" stroke="#6B7280" strokeWidth="1" />
            {isPowered && (
              <text x="50" y="52" textAnchor="middle" fontSize="10" fill="#60A5FA" fontWeight="bold" className="font-mono">
                {voltage?.toFixed(2)}V
              </text>
            )}
          </svg>
        );

      case "ammeter":
        return (
          <svg viewBox="0 0 100 60" className="w-full h-full">
            <rect x="10" y="5" width="80" height="50" rx="3" fill={isPowered ? "#7F1D1D" : "#1F2937"} stroke="#6B7280" strokeWidth="2" />
            <circle cx="50" cy="30" r="18" fill="#F3F4F6" stroke="#6B7280" strokeWidth="2" />
            <text x="50" y="38" textAnchor="middle" fontSize="20" fill="#1F2937" fontWeight="bold">A</text>
            {/* Terminal indicators */}
            <circle cx="50" cy="5" r="4" fill="#6B7280" stroke="#4B5563" strokeWidth="1" />
            <circle cx="50" cy="55" r="4" fill="#6B7280" stroke="#4B5563" strokeWidth="1" />
            {isPowered && (
              <text x="50" y="52" textAnchor="middle" fontSize="10" fill="#F87171" fontWeight="bold" className="font-mono">
                {current?.toFixed(3)}A
              </text>
            )}
          </svg>
        );

      case "arduino-uno":
        // Get LED13 state from arduinoPinStates or component properties
        const led13State = arduinoPinStates[13] ?? component.properties?.led13 ?? false;
        
        return (
          <svg viewBox="0 0 180 270" className="w-full h-full">
            <defs>
              {/* Clean gradients */}
              <linearGradient id="pcbMain" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#00979D" />
                <stop offset="100%" stopColor="#007D82" />
              </linearGradient>
              <linearGradient id="metalShine" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#D0D0D0" />
                <stop offset="50%" stopColor="#A8A8A8" />
                <stop offset="100%" stopColor="#888888" />
              </linearGradient>
              <linearGradient id="chipBody" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#333" />
                <stop offset="100%" stopColor="#1a1a1a" />
              </linearGradient>
              <linearGradient id="goldPin" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFD700" />
                <stop offset="100%" stopColor="#B8860B" />
              </linearGradient>
              <filter id="ledGlow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="1.5" result="blur"/>
                <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
              <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="1" dy="2" stdDeviation="2" floodOpacity="0.3"/>
              </filter>
            </defs>
            
            {/* Main PCB Board */}
            <rect x="0" y="0" width="180" height="270" rx="3" fill="url(#pcbMain)" filter="url(#softShadow)" />
            <rect x="1" y="1" width="178" height="268" rx="2.5" fill="none" stroke="#00B5B5" strokeWidth="0.5" opacity="0.4" />
            
            {/* === USB Type-B Port === */}
            <g>
              <rect x="58" y="-3" width="36" height="24" rx="2" fill="url(#metalShine)" />
              <rect x="62" y="1" width="28" height="16" rx="1" fill="#252525" />
              <rect x="65" y="4" width="22" height="10" fill="#1a1a1a" />
            </g>
            
            {/* === DC Barrel Jack === */}
            <g>
              <rect x="128" y="-2" width="26" height="20" rx="2" fill="#1a1a1a" />
              <circle cx="141" cy="8" r="6" fill="#0a0a0a" />
              <circle cx="141" cy="8" r="3" fill="#1a1a1a" />
            </g>
            
            {/* === ATmega328P Microcontroller === */}
            <g>
              <rect x="48" y="100" width="84" height="45" rx="2" fill="url(#chipBody)" />
              <path d="M 55 100 A 4 4 0 0 0 55 108" fill="#252525" />
              <text x="90" y="118" textAnchor="middle" fontSize="6" fill="#aaa" fontFamily="Arial, sans-serif" fontWeight="500">ATmega328P</text>
              <text x="90" y="128" textAnchor="middle" fontSize="5" fill="#777" fontFamily="Arial, sans-serif">ARDUINO UNO</text>
              {/* Chip pins */}
              {Array.from({length: 14}, (_, i) => (
                <rect key={`chip-l-${i}`} x="45" y={103 + i * 3} width="4" height="1.5" fill="#888" rx="0.2" />
              ))}
              {Array.from({length: 14}, (_, i) => (
                <rect key={`chip-r-${i}`} x="131" y={103 + i * 3} width="4" height="1.5" fill="#888" rx="0.2" />
              ))}
            </g>
            
            {/* === Crystal Oscillator === */}
            <rect x="138" y="155" width="16" height="6" rx="1" fill="#B8B8B8" stroke="#999" strokeWidth="0.3" />
            
            {/* === Voltage Regulator === */}
            <g>
              <rect x="108" y="40" width="14" height="10" fill="#1a1a1a" />
              <rect x="110" y="38" width="10" height="3" fill="#666" rx="0.5" />
            </g>
            
            {/* === Status LEDs === */}
            <g>
              {/* Power LED - Green */}
              <circle cx="145" cy="75" r="2.5" fill={isPowered ? "#00FF00" : "#1a3a1a"} filter={isPowered ? "url(#ledGlow)" : "none"} />
              <text x="145" y="84" textAnchor="middle" fontSize="4" fill="#fff" fontWeight="500">ON</text>
              
              {/* Pin 13 LED - Orange */}
              <circle cx="158" cy="75" r="2.5" fill={led13State ? "#FF6600" : "#3a2a1a"} filter={led13State ? "url(#ledGlow)" : "none"} className={led13State ? "animate-pulse" : ""} />
              <text x="158" y="84" textAnchor="middle" fontSize="4" fill="#fff" fontWeight="500">L</text>
              
              {/* TX LED */}
              <circle cx="132" cy="75" r="2" fill={component.properties?.txActive ? "#00FF00" : "#1a2a1a"} />
              <text x="132" y="84" textAnchor="middle" fontSize="3.5" fill="#ccc">TX</text>
              
              {/* RX LED */}
              <circle cx="120" cy="75" r="2" fill={component.properties?.rxActive ? "#00FF00" : "#1a2a1a"} />
              <text x="120" y="84" textAnchor="middle" fontSize="3.5" fill="#ccc">RX</text>
            </g>
            
            {/* === Reset Button === */}
            <g>
              <rect x="22" y="60" width="12" height="8" rx="1" fill="#1a1a1a" />
              <rect x="24" y="62" width="8" height="4" rx="0.5" fill="#cc4444" />
            </g>
            <text x="28" y="75" textAnchor="middle" fontSize="4" fill="#fff">RESET</text>
            
            {/* === ICSP Header === */}
            <g>
              <rect x="85" y="170" width="12" height="9" rx="0.5" fill="#1a1a1a" />
              {[88, 93].map(x => [172, 176].map(y => (
                <rect key={`icsp-${x}-${y}`} x={x} y={y} width="2" height="2" fill="url(#goldPin)" rx="0.3" />
              )))}
            </g>
            <text x="91" y="168" textAnchor="middle" fontSize="3.5" fill="#ccc">ICSP</text>
            
            {/* === Left Header (Power + Analog) === */}
            <rect x="3" y="25" width="8" height="85" rx="0.5" fill="#1a1a1a" />
            <rect x="3" y="125" width="8" height="85" rx="0.5" fill="#1a1a1a" />
            
            {/* Power pins */}
            {[
              { y: 30, label: 'VIN' },
              { y: 45, label: 'GND' },
              { y: 60, label: 'GND' },
              { y: 75, label: '5V' },
              { y: 90, label: '3.3V' },
              { y: 105, label: 'RST' },
            ].map(({ y, label }) => (
              <g key={`pwr-${y}`}>
                <rect x="5" y={y - 2} width="4" height="4" fill="url(#goldPin)" rx="0.5" />
                <text x="14" y={y + 1.5} fontSize="4.5" fill="#fff" fontFamily="Arial, sans-serif">{label}</text>
              </g>
            ))}
            
            {/* Analog pins */}
            {[
              { y: 130, label: 'A0' },
              { y: 145, label: 'A1' },
              { y: 160, label: 'A2' },
              { y: 175, label: 'A3' },
              { y: 190, label: 'A4' },
              { y: 205, label: 'A5' },
            ].map(({ y, label }) => (
              <g key={`analog-${y}`}>
                <rect x="5" y={y - 2} width="4" height="4" fill="url(#goldPin)" rx="0.5" />
                <text x="14" y={y + 1.5} fontSize="4.5" fill="#fff" fontFamily="Arial, sans-serif">{label}</text>
              </g>
            ))}
            
            {/* === Right Header (Digital) === */}
            <rect x="169" y="25" width="8" height="235" rx="0.5" fill="#1a1a1a" />
            
            {/* Digital pins */}
            {[
              { y: 30, label: '0 RX' },
              { y: 45, label: '1 TX' },
              { y: 60, label: '2' },
              { y: 75, label: '~3' },
              { y: 90, label: '4' },
              { y: 105, label: '~5' },
              { y: 120, label: '~6' },
              { y: 135, label: '7' },
              { y: 150, label: '8' },
              { y: 165, label: '~9' },
              { y: 180, label: '~10' },
              { y: 195, label: '~11' },
              { y: 210, label: '12' },
              { y: 225, label: '13' },
              { y: 240, label: 'GND' },
              { y: 255, label: 'AREF' },
            ].map(({ y, label }) => (
              <g key={`digital-${y}`}>
                <rect x="171" y={y - 2} width="4" height="4" fill="url(#goldPin)" rx="0.5" />
                <text x="167" y={y + 1.5} fontSize="4.5" fill="#fff" fontFamily="Arial, sans-serif" textAnchor="end">{label}</text>
              </g>
            ))}
            
            {/* === Arduino Branding === */}
            <g>
              <text x="90" y="200" textAnchor="middle" fontSize="14" fill="#fff" fontWeight="bold" fontFamily="Arial, sans-serif">ARDUINO</text>
              <text x="90" y="215" textAnchor="middle" fontSize="10" fill="#e0e0e0" fontFamily="Arial, sans-serif">UNO</text>
            </g>
            
            {/* === Section Labels === */}
            <text x="7" y="22" fontSize="3.5" fill="#b0e0e0" fontFamily="Arial, sans-serif">POWER</text>
            <text x="7" y="122" fontSize="3.5" fill="#b0e0e0" fontFamily="Arial, sans-serif">ANALOG IN</text>
            <text x="173" y="22" fontSize="3.5" fill="#b0e0e0" fontFamily="Arial, sans-serif" textAnchor="end">DIGITAL</text>
            
            {/* === Mounting Holes === */}
            {[{x: 14, y: 14}, {x: 166, y: 14}, {x: 14, y: 256}, {x: 166, y: 256}].map((pos, i) => (
              <g key={`mount-${i}`}>
                <circle cx={pos.x} cy={pos.y} r="4" fill="#005858" />
                <circle cx={pos.x} cy={pos.y} r="2.5" fill="#003838" />
              </g>
            ))}
            
            {/* === Running Indicator === */}
            {isPowered && (
              <g>
                <rect x="60" y="230" width="60" height="14" rx="2" fill="rgba(0,40,40,0.9)" />
                <circle cx="72" cy="237" r="3" fill="#22C55E">
                  <animate attributeName="opacity" values="1;0.4;1" dur="1.5s" repeatCount="indefinite" />
                </circle>
                <text x="95" y="240" textAnchor="middle" fontSize="7" fill="#22C55E" fontFamily="Arial, sans-serif" fontWeight="500">Running</text>
              </g>
            )}
          </svg>
        );

      default:
        return null;
    }
  };

  return (
    <div 
      className="relative group" 
      style={{ 
        width: size.width, 
        height: size.height,
      }}
    >
      {/* Component SVG */}
      {renderComponent()}
      
      {/* Delete button - visible on hover or selection */}
      {onDelete && (
        <button
          onClick={handleDeleteClick}
          className={`absolute -top-2 -right-2 w-5 h-5 rounded-full bg-destructive text-destructive-foreground 
            flex items-center justify-center transition-all duration-200 z-20 shadow-md
            ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} hover:scale-110`}
          title="Delete component"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}
      
      {/* Terminal buttons */}
      {terminals.map((terminal) => {
        const connected = isTerminalConnected(terminal.id);
        const isBreadboardHole = component.type === "breadboard" && terminal.type === "hole";

        return (
          <button
            key={terminal.id}
            onClick={(e) => handleTerminalClick(e, terminal.id, terminal.position)}
            className={`absolute rounded-full flex items-center justify-center transition-all duration-150 z-10 shadow-sm
              ${isBreadboardHole
                ? `w-3 h-3 ${connected ? "bg-accent" : "bg-muted/40"} opacity-0 group-hover:opacity-100`
                : `w-5 h-5 ${
                    isTerminalActive(terminal.id)
                      ? "bg-accent scale-125 ring-2 ring-accent ring-offset-1"
                      : connected
                        ? "bg-accent hover:bg-accent/90 scale-100"
                        : "bg-primary/80 hover:bg-accent hover:scale-110"
                  }`
              }
            `}
            style={{
              left: terminal.position.x - (isBreadboardHole ? 6 : 10),
              top: terminal.position.y - (isBreadboardHole ? 6 : 10),
            }}
            title={connected ? `${terminal.name} (connected)` : `Connect ${terminal.name}`}
          >
            {!isBreadboardHole && <Plus className="w-3 h-3 text-primary-foreground" />}
          </button>
        );
      })}

      
      {/* Selection ring */}
      {isSelected && (
        <div className="absolute inset-0 ring-2 ring-accent ring-offset-2 ring-offset-background rounded-md pointer-events-none" />
      )}
    </div>
  );
}
