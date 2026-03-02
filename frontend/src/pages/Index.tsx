import { useState, useCallback, useEffect, useRef } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/circuit/Header";
import { EditorTabsHeader, EditorTab } from "@/components/circuit/EditorTabsHeader";
import { ComponentLibrary } from "@/components/circuit/ComponentLibrary";
import { CircuitCanvas, CircuitCanvasHandle } from "@/components/circuit/CircuitCanvas";
import { Toolbar } from "@/components/circuit/Toolbar";
import { AIPromptInput } from "@/components/circuit/AIPromptInput";
import { AIProgressLog, AILogEntry } from "@/components/circuit/AIProgressLog";
import { ComponentPropertiesDialog } from "@/components/circuit/ComponentPropertiesDialog";
import { CircuitLogPanel } from "@/components/circuit/CircuitLogPanel";
import { ArduinoCodeEditor } from "@/components/circuit/ArduinoCodeEditor";
import { CircuitErrorBoundary } from "@/components/circuit/CircuitErrorBoundary";
import { VersionControlPanel } from "@/components/circuit/VersionControlPanel";
import { ProfileSetupDialog } from "@/components/circuit/ProfileSetupDialog";
import { ProjectSetupDialog } from "@/components/circuit/ProjectSetupDialog";
import { ProjectView } from "@/components/circuit/ProjectView";
import { FileViewer } from "@/components/circuit/FileViewer";
import { InlineFileViewer } from "@/components/circuit/InlineFileViewer";
import { useCircuitSimulator, getDefaultProperties } from "@/hooks/useCircuitSimulator";
import { useUserProfile, useProjects, getSharedCircuit } from "@/hooks/useUserProfile";
import { ComponentType, Wire, CircuitComponent, COMPONENT_TERMINALS, COMPONENT_SIZES } from "@/types/circuit";
import { ProjectFile } from "@/types/user";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import html2canvas from "html2canvas";
import { 
  getTerminalAbsolutePosition, 
  generateOrthogonalWirePath, 
  simplifyWirePath,
  getTerminalDirection,
  snapToGrid,
  getStandardArduinoLedLayout
} from "@/lib/circuitLayout";

const Index = () => {
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectId, setProjectId] = useState(() => `project_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`);
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [wireColor, setWireColor] = useState<'red' | 'black' | 'blue' | 'green' | 'yellow'>('red');
  const [aiLogs, setAiLogs] = useState<AILogEntry[]>([]);
  const [showAiLogs, setShowAiLogs] = useState(false);
  const [showCircuitLogs, setShowCircuitLogs] = useState(true);
  const circuitCanvasRef = useRef<CircuitCanvasHandle>(null);
  
  // Profile and project setup state
  const { profile, loading: profileLoading } = useUserProfile();
  const { projects, createProject, currentProject, setCurrentProject, updateProject } = useProjects();
  const [profileSetupOpen, setProfileSetupOpen] = useState(false);
  const [projectSetupOpen, setProjectSetupOpen] = useState(false);
  const profileDialogShownRef = useRef(false);

  // Editor tabs state
  const [tabs, setTabs] = useState<EditorTab[]>([
    { id: 'main-circuit', name: 'Circuit', type: 'circuit' }
  ]);
  const [activeTabId, setActiveTabId] = useState('main-circuit');
  
  // Project view dialog
  const [projectViewOpen, setProjectViewOpen] = useState(false);
  
  // File viewer state
  const [viewingFile, setViewingFile] = useState<ProjectFile | null>(null);
  const [fileViewerOpen, setFileViewerOpen] = useState(false);

  // Properties dialog state
  const [editingComponent, setEditingComponent] = useState<CircuitComponent | null>(null);
  const [isPropertiesOpen, setIsPropertiesOpen] = useState(false);

  // Arduino code editor state
  const [arduinoEditorOpen, setArduinoEditorOpen] = useState(false);
  const [editingArduino, setEditingArduino] = useState<CircuitComponent | null>(null);

  const {
    components,
    wires,
    isSimulating,
    simulationState,
    arduinoPinStates,
    logs,
    clearLogs,
    addComponent,
    moveComponent,
    removeComponent,
    updateComponentProperties,
    updateComponent,
    addWire,
    deleteWire,
    toggleSimulation,
    clearCircuit,
    loadCircuit,
    restartArduinoSimulation,
    updateWirePoints,
  } = useCircuitSimulator();

  // Load shared circuit or direct circuit from URL
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [isViewOnly, setIsViewOnly] = useState(false);
  const [isSharedProject, setIsSharedProject] = useState(false);
  const landingProjectLoadedRef = useRef(false);
  // Load circuit from ?circuit=... param if present
  useEffect(() => {
    const circuitParam = searchParams.get('circuit');
    if (circuitParam) {
      try {
        const decoded = decodeURIComponent(circuitParam);
        const data = JSON.parse(decoded);
        if (data.components && data.wires) {
          loadCircuit(data.components, data.wires);
          toast.success('Loaded circuit from URL');
        }
      } catch (e) {
        toast.error('Invalid circuit data in URL');
      }
      // Remove circuit param from URL after loading
      searchParams.delete('circuit');
      navigate({ pathname: '/editor', search: searchParams.toString() }, { replace: true });
    }
  }, []); // Only run on mount

  // Handle project passed from Landing page search
  useEffect(() => {
    const state = location.state as { openProject?: any } | null;
    if (state?.openProject && !landingProjectLoadedRef.current) {
      landingProjectLoadedRef.current = true;
      const project = state.openProject;
      setProjectName(project.name || 'Untitled');
      setProjectDescription(project.description || '');
      setProjectId(project.id);
      setCurrentProject(project);
      
      // Load circuit data if available
      if (project.circuitData) {
        loadCircuit(project.circuitData.components || [], project.circuitData.wires || []);
      }
      
      // Check if user can edit (owner or public edit allowed)
      const canEdit = profile?.id === project.ownerId || project.settings?.allowPublicEdit;
      setIsViewOnly(!canEdit);
      
      toast.success(`Opened "${project.name}"`);
      
      // Clear location state to prevent reloading on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]); // Reduced dependencies

  // Track if shared circuit has been loaded
  const sharedCircuitLoadedRef = useRef(false);

  // Load shared circuit from Firebase
  useEffect(() => {
    const loadSharedData = async () => {
      const sharedToken = searchParams.get('shared');
      const mode = searchParams.get('mode');
      
      // Only load once
      if (sharedToken && !sharedCircuitLoadedRef.current) {
        sharedCircuitLoadedRef.current = true;
        setIsSharedProject(true);
        
        try {
          // Load circuit data from Firebase
          const sharedData = await getSharedCircuit(sharedToken);
          
          if (sharedData && sharedData.circuitData) {
            setProjectName(sharedData.projectInfo?.projectName || 'Shared Circuit');
            setProjectId(sharedData.projectInfo?.projectId || `shared_${Date.now()}`);
            
            // Load the circuit with proper wire processing
            const processedWires = (sharedData.circuitData.wires || []).map((wire: any) => ({
              ...wire,
              isComplete: wire.isComplete !== undefined ? wire.isComplete : (wire.toComponentId !== null && wire.toTerminal !== null)
            }));
            
            loadCircuit(sharedData.circuitData.components || [], processedWires);
            
            if (mode === 'view') {
              setIsViewOnly(true);
            }
            
            toast.success(`Loaded shared circuit: ${sharedData.projectInfo?.projectName || 'Shared Circuit'}`);
          } else {
            toast.error('Shared circuit not found or expired');
          }
        } catch (error) {
          console.error('Error loading shared circuit:', error);
          toast.error('Failed to load shared circuit');
        }
      }
    };
    
    loadSharedData();
  }, [searchParams]); // Only depend on searchParams

  // Get Arduino code for version control
  const getArduinoCode = useCallback(() => {
    const arduino = components.find(c => c.type === 'arduino-uno');
    return arduino?.properties?.code || '';
  }, [components]);

  // Check if profile setup is needed for new users - only show once per session
  useEffect(() => {
    if (!profileLoading && profile && !profile.isProfileComplete && !profileDialogShownRef.current) {
      profileDialogShownRef.current = true;
      setProfileSetupOpen(true);
    }
  }, [profile, profileLoading]);

  // Project setup dialog is now only opened via button click, NOT automatically
  // Removed auto-open on refresh behavior

  // Handle project creation
  const handleProjectCreate = useCallback(async (projectData: { name: string; description: string; visibility: 'private' | 'public' }) => {
    const project = await createProject(projectData.name, projectData.visibility, projectData.description);
    if (project) {
      setProjectName(projectData.name);
      setProjectDescription(projectData.description);
      setProjectId(project.id);
      setCurrentProject(project);
      toast.success(`Project "${projectData.name}" created!`);
    } else {
      toast.error('Failed to create project');
    }
  }, [createProject, setCurrentProject]);

  // Handle opening an existing project (with optional circuit data from .efhub file)
  const handleOpenProject = useCallback(async (project: any, circuitDataOverride?: { components: any[]; wires: any[] }) => {
    // Set the current project first
    setCurrentProject(project);
    
    // If circuit data is provided directly (from .efhub file), use that
    if (circuitDataOverride) {
      loadCircuit(circuitDataOverride.components || [], circuitDataOverride.wires || []);
    } else if (project.circuitData) {
      // Load circuit data from project if available
      loadCircuit(project.circuitData.components || [], project.circuitData.wires || []);
    } else {
      // Clear circuit for fresh start
      clearCircuit();
    }
    
    setProjectName(project.name);
    setProjectId(project.id);
    toast.success(`Opened project "${project.name}"`);
  }, [loadCircuit, clearCircuit, setCurrentProject]);

  // Handle new project from header
  const handleNewProject = useCallback(() => {
    setProjectSetupOpen(true);
  }, []);

  // Tab management
  const handleTabSelect = useCallback((tabId: string) => {
    setActiveTabId(tabId);
  }, []);

  const handleTabClose = useCallback((tabId: string) => {
    setTabs(prev => prev.filter(t => t.id !== tabId));
    // If closing active tab, switch to main circuit
    if (activeTabId === tabId) {
      setActiveTabId('main-circuit');
    }
    // Close file viewer if the closed tab was a file
    const closedTab = tabs.find(t => t.id === tabId);
    if (closedTab?.type === 'file') {
      setFileViewerOpen(false);
      setViewingFile(null);
    }
  }, [activeTabId, tabs]);

  const handleAddTab = useCallback((type: EditorTab['type'], file?: ProjectFile) => {
    const existingTab = tabs.find(t => {
      if (type === 'logs') return t.type === 'logs';
      if (type === 'project') return t.type === 'project';
      if (type === 'file' && file) return t.file?.id === file.id;
      return false;
    });

    if (existingTab) {
      setActiveTabId(existingTab.id);
      return;
    }

    const newTab: EditorTab = {
      id: `${type}-${Date.now()}`,
      name: type === 'logs' ? 'Circuit Logs' : type === 'project' ? 'Project Files' : file?.name || 'File',
      type,
      file
    };

    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);

    // For project view type, just switch to the tab - content renders inline now
    // For file type, content also renders inline
    // No need to open dialogs anymore since everything is inline
  }, [tabs]);

  // Handle opening file from project view
  const handleOpenFile = useCallback((file: ProjectFile) => {
    handleAddTab('file', file);
  }, [handleAddTab]);

  // Persist logs so /logs page can show them.
  useEffect(() => {
    try {
      localStorage.setItem(
        "circuit_logs_v1",
        JSON.stringify(logs.map((l) => ({ ...l, timestamp: l.timestamp.toISOString() })))
      );
    } catch {
      // ignore
    }
  }, [logs]);

  const addAiLog = useCallback((step: string, status: AILogEntry['status'], message?: string) => {
    const newLog: AILogEntry = {
      id: Math.random().toString(36).substring(2, 11),
      step,
      status,
      message,
      timestamp: new Date(),
    };
    setAiLogs(prev => [...prev, newLog]);
    return newLog.id;
  }, []);

  const updateAiLog = useCallback((id: string, updates: Partial<AILogEntry>) => {
    setAiLogs(prev => prev.map(log => log.id === id ? { ...log, ...updates } : log));
  }, []);

  const handleDragStart = (type: ComponentType) => {
    // Component being dragged
  };

  const handleDrop = (type: ComponentType, position: { x: number; y: number }) => {
    addComponent(type, position);
    toast.success(`Added ${type} to canvas`);
  };

  const handleAddWire = (wire: Wire) => {
    addWire(wire);
    toast.success("Wire connected!");
  };

  const handleDeleteWire = (wireId: string) => {
    deleteWire(wireId);
    toast.info("Wire removed");
  };

  const handleDeleteComponent = (componentId: string) => {
    removeComponent(componentId);
    toast.info("Component deleted");
    if (selectedComponent === componentId) {
      setSelectedComponent(null);
    }
  };

  const handleDoubleClickComponent = (component: CircuitComponent) => {
    // Open Arduino code editor for Arduino components
    if (component.type === 'arduino-uno') {
      setEditingArduino(component);
      setArduinoEditorOpen(true);
    } else {
      setEditingComponent(component);
      setIsPropertiesOpen(true);
    }
  };

  const handleArduinoCodeChange = (code: string) => {
    if (editingArduino) {
      updateComponentProperties(editingArduino.id, { code });
      // Update the local state to reflect the change
      setEditingArduino(prev => prev ? { ...prev, properties: { ...prev.properties, code } } : null);
    }
  };

  const handleArduinoRunCode = (code: string) => {
    if (!editingArduino) return;
    
    // Update the code in component properties
    updateComponentProperties(editingArduino.id, { 
      code,
      isRunning: true,
    });

    // Restart the Arduino simulation with the new code
    restartArduinoSimulation(editingArduino.id, code);

    toast.success("Arduino code is running!");
  };

  // Get components connected to Arduino
  const getArduinoConnectedComponents = useCallback(() => {
    if (!editingArduino) return [];
    
    const connected: { id: string; type: string; pin: string }[] = [];
    
    wires.forEach(wire => {
      if (wire.fromComponentId === editingArduino.id) {
        const comp = components.find(c => c.id === wire.toComponentId);
        if (comp) {
          connected.push({
            id: comp.id,
            type: comp.type,
            pin: wire.fromTerminal,
          });
        }
      } else if (wire.toComponentId === editingArduino.id) {
        const comp = components.find(c => c.id === wire.fromComponentId);
        if (comp) {
          connected.push({
            id: comp.id,
            type: comp.type,
            pin: wire.toTerminal || '',
          });
        }
      }
    });
    
    return connected;
  }, [editingArduino, wires, components]);

  const handleSaveProperties = (id: string, properties: Record<string, any>) => {
    updateComponentProperties(id, properties);
    toast.success("Properties updated");
  };

  const handleDeleteFromDialog = (id: string) => {
    handleDeleteComponent(id);
  };

  const handleExportJPG = useCallback(async () => {
    const canvasElement = circuitCanvasRef.current?.getCanvasElement();
    if (!canvasElement) {
      toast.error("Unable to export - canvas not found");
      return;
    }
    
    try {
      toast.info("Generating image...");
      const canvas = await html2canvas(canvasElement, {
        backgroundColor: '#1a1a2e',
        scale: 2,
      });
      
      const link = document.createElement('a');
      link.download = `${projectName || 'circuit'}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 0.95);
      link.click();
      toast.success("Circuit exported as JPG!");
    } catch (error) {
      console.error('Export failed:', error);
      toast.error("Failed to export circuit");
    }
  }, [projectName]);

  const handleExportNotes = useCallback(() => {
    if (components.length === 0) {
      toast.error("No components to export");
      return;
    }

    const timestamp = new Date().toLocaleString();
    let notes = `╔══════════════════════════════════════════════════════════════╗
║                    CIRCUIT DOCUMENTATION                       ║
╚══════════════════════════════════════════════════════════════╝

Project: ${projectName || 'Untitled Circuit'}
Generated: ${timestamp}
Total Components: ${components.length}
Total Wires: ${wires.length}

${'═'.repeat(64)}
                         COMPONENT LIST
${'═'.repeat(64)}\n\n`;

    // Group components by type
    const componentsByType: Record<string, CircuitComponent[]> = {};
    components.forEach(comp => {
      if (!componentsByType[comp.type]) {
        componentsByType[comp.type] = [];
      }
      componentsByType[comp.type].push(comp);
    });

    // List components by type
    Object.entries(componentsByType).forEach(([type, comps]) => {
      const typeName = type.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      notes += `┌─ ${typeName} (${comps.length}) ─────────────────────────────\n`;
      
      comps.forEach((comp, idx) => {
        notes += `│\n│  [${idx + 1}] ID: ${comp.id}\n`;
        notes += `│      Position: (${Math.round(comp.position.x)}, ${Math.round(comp.position.y)})\n`;
        notes += `│      Rotation: ${comp.rotation}°\n`;
        
        // Properties
        if (Object.keys(comp.properties).length > 0) {
          notes += `│      Properties:\n`;
          Object.entries(comp.properties).forEach(([key, value]) => {
            if (key === 'code') {
              // For Arduino code, show a truncated version
              const codePreview = String(value).substring(0, 50).replace(/\n/g, ' ');
              notes += `│        - ${key}: "${codePreview}..."\n`;
            } else {
              notes += `│        - ${key}: ${value}\n`;
            }
          });
        }
        
        // Get terminals for this component type
        const terminals = COMPONENT_TERMINALS[comp.type] || [];
        if (terminals.length > 0) {
          notes += `│      Terminals: ${terminals.map(t => t.name || t.id).join(', ')}\n`;
        }
      });
      notes += `└${'─'.repeat(50)}\n\n`;
    });

    notes += `${'═'.repeat(64)}
                         WIRE CONNECTIONS
${'═'.repeat(64)}\n\n`;

    if (wires.length === 0) {
      notes += `No wire connections.\n\n`;
    } else {
      // Create a connection map for easy lookup
      const getComponentLabel = (id: string) => {
        const comp = components.find(c => c.id === id);
        if (!comp) return id;
        const typeName = comp.type.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        const sameTypeComps = components.filter(c => c.type === comp.type);
        const index = sameTypeComps.findIndex(c => c.id === id) + 1;
        return `${typeName} #${index}`;
      };

      wires.forEach((wire, idx) => {
        const fromLabel = getComponentLabel(wire.fromComponentId);
        const toLabel = wire.toComponentId ? getComponentLabel(wire.toComponentId) : 'Unconnected';
        
        notes += `Wire ${idx + 1} [${wire.color.toUpperCase()}]:\n`;
        notes += `  ├─ FROM: ${fromLabel}\n`;
        notes += `  │        Terminal: ${wire.fromTerminal}\n`;
        notes += `  │\n`;
        notes += `  └─ TO:   ${toLabel}\n`;
        if (wire.toTerminal) {
          notes += `           Terminal: ${wire.toTerminal}\n`;
        }
        notes += `\n`;
      });
    }

    // Connection summary by component
    notes += `${'═'.repeat(64)}
                    CONNECTION SUMMARY BY COMPONENT
${'═'.repeat(64)}\n\n`;

    components.forEach(comp => {
      const typeName = comp.type.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      const sameTypeComps = components.filter(c => c.type === comp.type);
      const index = sameTypeComps.findIndex(c => c.id === comp.id) + 1;
      const label = `${typeName} #${index}`;
      
      const connectedWires = wires.filter(
        w => w.fromComponentId === comp.id || w.toComponentId === comp.id
      );

      notes += `┌─ ${label} ─────────────────────────────\n`;
      notes += `│  ID: ${comp.id}\n`;
      
      if (connectedWires.length === 0) {
        notes += `│  ⚠ No connections\n`;
      } else {
        notes += `│  Connections (${connectedWires.length}):\n`;
        connectedWires.forEach(wire => {
          const isFrom = wire.fromComponentId === comp.id;
          const otherCompId = isFrom ? wire.toComponentId : wire.fromComponentId;
          const myTerminal = isFrom ? wire.fromTerminal : wire.toTerminal;
          const otherTerminal = isFrom ? wire.toTerminal : wire.fromTerminal;
          
          if (otherCompId) {
            const otherComp = components.find(c => c.id === otherCompId);
            if (otherComp) {
              const otherTypeName = otherComp.type.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
              const otherSameType = components.filter(c => c.type === otherComp.type);
              const otherIndex = otherSameType.findIndex(c => c.id === otherCompId) + 1;
              notes += `│    • ${myTerminal} ──[${wire.color}]──> ${otherTypeName} #${otherIndex} (${otherTerminal})\n`;
            }
          }
        });
      }
      
      // Special info for Arduino
      if (comp.type === 'arduino-uno') {
        notes += `│\n│  Digital Pins: D0-D13\n`;
        notes += `│  Analog Pins: A0-A5\n`;
        notes += `│  PWM Pins: D3, D5, D6, D9, D10, D11\n`;
        notes += `│  Power: 5V, 3.3V, GND, VIN\n`;
        if (comp.properties.code) {
          notes += `│\n│  ✓ Has custom Arduino code\n`;
        }
      }
      
      notes += `└${'─'.repeat(50)}\n\n`;
    });

    // Footer
    notes += `${'═'.repeat(64)}
                              NOTES
${'═'.repeat(64)}\n\n`;
    notes += `• This document was auto-generated by ELabs Circuit Designer\n`;
    notes += `• Wire colors: RED (power), BLACK (ground), BLUE/GREEN/YELLOW (signal)\n`;
    notes += `• Terminal names correspond to physical pin labels on components\n`;
    notes += `• For Arduino: D = Digital, A = Analog, PWM pins support analogWrite()\n\n`;
    notes += `${'═'.repeat(64)}\n`;
    notes += `                         END OF DOCUMENT\n`;
    notes += `${'═'.repeat(64)}\n`;

    // Download the file
    const blob = new Blob([notes], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${projectName || 'circuit'}_notes.txt`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast.success("Circuit notes exported!");
  }, [projectName, components, wires]);

  // Export circuit as .efhub file
  const handleExportEfhub = useCallback(() => {
    if (components.length === 0) {
      toast.error("No components to export");
      return;
    }

    const efhubData = {
      version: "1.0",
      type: "efhub-circuit",
      metadata: {
        name: projectName || 'Untitled Circuit',
        description: projectDescription || '',
        createdAt: new Date().toISOString(),
        exportedAt: new Date().toISOString(),
        componentCount: components.length,
        wireCount: wires.length
      },
      circuit: {
        components: components.map(comp => ({
          id: comp.id,
          type: comp.type,
          position: comp.position,
          rotation: comp.rotation,
          properties: comp.properties
        })),
        wires: wires.map(wire => ({
          id: wire.id,
          fromComponentId: wire.fromComponentId,
          fromTerminal: wire.fromTerminal,
          toComponentId: wire.toComponentId,
          toTerminal: wire.toTerminal,
          color: wire.color,
          points: wire.points,
          isComplete: wire.isComplete
        }))
      }
    };

    // Create and download the file
    const jsonString = JSON.stringify(efhubData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${projectName || 'circuit'}.efhub`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast.success("Circuit exported as .efhub!");
  }, [projectName, projectDescription, components, wires]);

  // Local circuit templates for fallback when edge function fails
  const getLocalCircuitTemplate = (prompt: string) => {
    const lowerPrompt = prompt.toLowerCase();
    
    // LED blink circuit with Arduino
    if ((lowerPrompt.includes('led') || lowerPrompt.includes('blink')) && lowerPrompt.includes('arduino')) {
      return {
        components: [
          { id: 'arduino1', type: 'arduino-uno', position: { x: 50, y: 50 }, rotation: 0, properties: { code: 'void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}', isRunning: false }, connections: [] },
          { id: 'r1', type: 'resistor', position: { x: 280, y: 255 }, rotation: 0, properties: { resistance: 220 }, connections: [] },
          { id: 'led1', type: 'led', position: { x: 400, y: 210 }, rotation: 0, properties: { color: 'red' }, connections: [] }
        ],
        wires: [
          { id: 'w1', fromComponentId: 'arduino1', fromTerminal: 'd13', toComponentId: 'r1', toTerminal: 'in', color: 'yellow', points: [{ x: 230, y: 275 }, { x: 280, y: 275 }], isComplete: true },
          { id: 'w2', fromComponentId: 'r1', fromTerminal: 'out', toComponentId: 'led1', toTerminal: 'anode', color: 'yellow', points: [{ x: 360, y: 275 }, { x: 424, y: 210 }], isComplete: true },
          { id: 'w3', fromComponentId: 'led1', fromTerminal: 'cathode', toComponentId: 'arduino1', toTerminal: 'gnd3', color: 'black', points: [{ x: 424, y: 275 }, { x: 230, y: 290 }], isComplete: true }
        ],
        explanation: 'Arduino blinks LED on pin 13. The 220 ohm resistor limits current to protect the LED.'
      };
    }
    
    // Simple LED circuit with battery
    if (lowerPrompt.includes('led') && (lowerPrompt.includes('battery') || lowerPrompt.includes('simple'))) {
      return {
        components: [
          { id: 'bat1', type: 'battery', position: { x: 50, y: 100 }, rotation: 0, properties: { voltage: 9 }, connections: [] },
          { id: 'r1', type: 'resistor', position: { x: 150, y: 80 }, rotation: 0, properties: { resistance: 330 }, connections: [] },
          { id: 'led1', type: 'led', position: { x: 280, y: 55 }, rotation: 0, properties: { color: 'red' }, connections: [] }
        ],
        wires: [
          { id: 'w1', fromComponentId: 'bat1', fromTerminal: 'pos', toComponentId: 'r1', toTerminal: 'in', color: 'red', points: [{ x: 80, y: 100 }, { x: 150, y: 100 }], isComplete: true },
          { id: 'w2', fromComponentId: 'r1', fromTerminal: 'out', toComponentId: 'led1', toTerminal: 'anode', color: 'red', points: [{ x: 230, y: 100 }, { x: 304, y: 55 }], isComplete: true },
          { id: 'w3', fromComponentId: 'led1', fromTerminal: 'cathode', toComponentId: 'bat1', toTerminal: 'neg', color: 'black', points: [{ x: 304, y: 120 }, { x: 80, y: 180 }], isComplete: true }
        ],
        explanation: 'Simple LED circuit with 9V battery and 330 ohm resistor for current limiting.'
      };
    }
    
    // Buzzer circuit with Arduino
    if (lowerPrompt.includes('buzzer') && lowerPrompt.includes('arduino')) {
      return {
        components: [
          { id: 'arduino1', type: 'arduino-uno', position: { x: 50, y: 50 }, rotation: 0, properties: { code: 'void setup() {\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  tone(8, 1000, 500);\n  delay(1000);\n}', isRunning: false }, connections: [] },
          { id: 'buzzer1', type: 'buzzer', position: { x: 300, y: 150 }, rotation: 0, properties: { frequency: 1000 }, connections: [] }
        ],
        wires: [
          { id: 'w1', fromComponentId: 'arduino1', fromTerminal: 'd8', toComponentId: 'buzzer1', toTerminal: 'pos', color: 'yellow', points: [{ x: 230, y: 170 }, { x: 320, y: 205 }], isComplete: true },
          { id: 'w2', fromComponentId: 'buzzer1', fromTerminal: 'neg', toComponentId: 'arduino1', toTerminal: 'gnd3', color: 'black', points: [{ x: 340, y: 205 }, { x: 230, y: 290 }], isComplete: true }
        ],
        explanation: 'Arduino plays 1000Hz tone on buzzer connected to pin 8.'
      };
    }
    
    // Traffic light circuit
    if (lowerPrompt.includes('traffic') && lowerPrompt.includes('light')) {
      return {
        components: [
          { id: 'arduino1', type: 'arduino-uno', position: { x: 50, y: 50 }, rotation: 0, properties: { code: 'int red = 13;\nint yellow = 12;\nint green = 11;\n\nvoid setup() {\n  pinMode(red, OUTPUT);\n  pinMode(yellow, OUTPUT);\n  pinMode(green, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(red, HIGH);\n  delay(3000);\n  digitalWrite(red, LOW);\n  digitalWrite(green, HIGH);\n  delay(3000);\n  digitalWrite(green, LOW);\n  digitalWrite(yellow, HIGH);\n  delay(1000);\n  digitalWrite(yellow, LOW);\n}', isRunning: false }, connections: [] },
          { id: 'r1', type: 'resistor', position: { x: 280, y: 200 }, rotation: 0, properties: { resistance: 220 }, connections: [] },
          { id: 'r2', type: 'resistor', position: { x: 280, y: 280 }, rotation: 0, properties: { resistance: 220 }, connections: [] },
          { id: 'r3', type: 'resistor', position: { x: 280, y: 360 }, rotation: 0, properties: { resistance: 220 }, connections: [] },
          { id: 'led1', type: 'led', position: { x: 400, y: 175 }, rotation: 0, properties: { color: 'red' }, connections: [] },
          { id: 'led2', type: 'led', position: { x: 400, y: 255 }, rotation: 0, properties: { color: 'yellow' }, connections: [] },
          { id: 'led3', type: 'led', position: { x: 400, y: 335 }, rotation: 0, properties: { color: 'green' }, connections: [] }
        ],
        wires: [
          { id: 'w1', fromComponentId: 'arduino1', fromTerminal: 'd13', toComponentId: 'r1', toTerminal: 'in', color: 'red', points: [{ x: 230, y: 275 }, { x: 280, y: 220 }], isComplete: true },
          { id: 'w2', fromComponentId: 'r1', fromTerminal: 'out', toComponentId: 'led1', toTerminal: 'anode', color: 'red', points: [{ x: 360, y: 220 }, { x: 424, y: 175 }], isComplete: true },
          { id: 'w3', fromComponentId: 'arduino1', fromTerminal: 'd12', toComponentId: 'r2', toTerminal: 'in', color: 'yellow', points: [{ x: 230, y: 260 }, { x: 280, y: 300 }], isComplete: true },
          { id: 'w4', fromComponentId: 'r2', fromTerminal: 'out', toComponentId: 'led2', toTerminal: 'anode', color: 'yellow', points: [{ x: 360, y: 300 }, { x: 424, y: 255 }], isComplete: true },
          { id: 'w5', fromComponentId: 'arduino1', fromTerminal: 'd11', toComponentId: 'r3', toTerminal: 'in', color: 'green', points: [{ x: 230, y: 245 }, { x: 280, y: 380 }], isComplete: true },
          { id: 'w6', fromComponentId: 'r3', fromTerminal: 'out', toComponentId: 'led3', toTerminal: 'anode', color: 'green', points: [{ x: 360, y: 380 }, { x: 424, y: 335 }], isComplete: true },
          { id: 'w7', fromComponentId: 'led1', fromTerminal: 'cathode', toComponentId: 'arduino1', toTerminal: 'gnd3', color: 'black', points: [{ x: 424, y: 240 }, { x: 230, y: 290 }], isComplete: true },
          { id: 'w8', fromComponentId: 'led2', fromTerminal: 'cathode', toComponentId: 'arduino1', toTerminal: 'gnd3', color: 'black', points: [{ x: 424, y: 320 }, { x: 230, y: 290 }], isComplete: true },
          { id: 'w9', fromComponentId: 'led3', fromTerminal: 'cathode', toComponentId: 'arduino1', toTerminal: 'gnd3', color: 'black', points: [{ x: 424, y: 400 }, { x: 230, y: 290 }], isComplete: true }
        ],
        explanation: 'Traffic light with Red, Yellow, Green LEDs controlled by Arduino pins 13, 12, 11.'
      };
    }
    
    // Switch-controlled LED
    if (lowerPrompt.includes('switch') && lowerPrompt.includes('led')) {
      return {
        components: [
          { id: 'bat1', type: 'battery', position: { x: 50, y: 100 }, rotation: 0, properties: { voltage: 9 }, connections: [] },
          { id: 'sw1', type: 'switch', position: { x: 150, y: 80 }, rotation: 0, properties: { closed: false }, connections: [] },
          { id: 'r1', type: 'resistor', position: { x: 250, y: 80 }, rotation: 0, properties: { resistance: 330 }, connections: [] },
          { id: 'led1', type: 'led', position: { x: 380, y: 55 }, rotation: 0, properties: { color: 'red' }, connections: [] }
        ],
        wires: [
          { id: 'w1', fromComponentId: 'bat1', fromTerminal: 'pos', toComponentId: 'sw1', toTerminal: 'in', color: 'red', points: [{ x: 80, y: 100 }, { x: 150, y: 100 }], isComplete: true },
          { id: 'w2', fromComponentId: 'sw1', fromTerminal: 'out', toComponentId: 'r1', toTerminal: 'in', color: 'red', points: [{ x: 210, y: 100 }, { x: 250, y: 100 }], isComplete: true },
          { id: 'w3', fromComponentId: 'r1', fromTerminal: 'out', toComponentId: 'led1', toTerminal: 'anode', color: 'red', points: [{ x: 330, y: 100 }, { x: 404, y: 55 }], isComplete: true },
          { id: 'w4', fromComponentId: 'led1', fromTerminal: 'cathode', toComponentId: 'bat1', toTerminal: 'neg', color: 'black', points: [{ x: 404, y: 120 }, { x: 80, y: 180 }], isComplete: true }
        ],
        explanation: 'LED circuit with switch control. Click the switch to turn the LED on/off.'
      };
    }
    
    // Default: Simple LED blink with Arduino
    return {
      components: [
        { id: 'arduino1', type: 'arduino-uno', position: { x: 50, y: 50 }, rotation: 0, properties: { code: 'void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}', isRunning: false }, connections: [] },
        { id: 'r1', type: 'resistor', position: { x: 280, y: 255 }, rotation: 0, properties: { resistance: 220 }, connections: [] },
        { id: 'led1', type: 'led', position: { x: 400, y: 210 }, rotation: 0, properties: { color: 'red' }, connections: [] }
      ],
      wires: [
        { id: 'w1', fromComponentId: 'arduino1', fromTerminal: 'd13', toComponentId: 'r1', toTerminal: 'in', color: 'yellow', points: [{ x: 230, y: 275 }, { x: 280, y: 275 }], isComplete: true },
        { id: 'w2', fromComponentId: 'r1', fromTerminal: 'out', toComponentId: 'led1', toTerminal: 'anode', color: 'yellow', points: [{ x: 360, y: 275 }, { x: 424, y: 210 }], isComplete: true },
        { id: 'w3', fromComponentId: 'led1', fromTerminal: 'cathode', toComponentId: 'arduino1', toTerminal: 'gnd3', color: 'black', points: [{ x: 424, y: 275 }, { x: 230, y: 290 }], isComplete: true }
      ],
      explanation: 'Default: Arduino LED blink circuit. Customize by describing your circuit needs.'
    };
  };

  const handleAIGenerate = async (prompt: string) => {
    setIsGenerating(true);
    setShowAiLogs(true);
    setAiLogs([]);

    const readingLogId = addAiLog("Reading prompt", "running", `"${prompt.substring(0, 50)}..."`);

    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      updateAiLog(readingLogId, { status: 'success' });

      const analyzeLogId = addAiLog("Analyzing circuit requirements", "running");
      await new Promise(resolve => setTimeout(resolve, 200));

      const generateLogId = addAiLog("Generating circuit design", "running", "Calling AI model...");

      let data;
      let usedFallback = false;
      let usedLocalBackend = false;

      // Try local backend first (Python + Groq)
      try {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000';
        const response = await fetch(`${backendUrl}/api/generate-circuit`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ prompt }),
        });

        if (!response.ok) {
          throw new Error(`Backend returned ${response.status}`);
        }
        
        data = await response.json();
        
        if (data.error) {
          throw new Error(data.error);
        }
        
        usedLocalBackend = true;
      } catch (backendError) {
        console.warn('Local backend failed, trying Supabase:', backendError);
        
        // Try Supabase edge function as fallback
        try {
          const response = await supabase.functions.invoke('generate-circuit', {
            body: { prompt }
          });

          if (response.error || response.data?.error) {
            throw new Error(response.error?.message || response.data?.error || 'Edge function failed');
          }
          
          data = response.data;
        } catch (edgeFunctionError) {
          console.warn('Edge function failed, using local template:', edgeFunctionError);
          updateAiLog(generateLogId, { status: 'running', message: 'Using local templates...' });
          await new Promise(resolve => setTimeout(resolve, 300));
          data = getLocalCircuitTemplate(prompt);
          usedFallback = true;
        }
      }

      updateAiLog(analyzeLogId, { status: 'success' });
      updateAiLog(generateLogId, { 
        status: 'success', 
        message: usedFallback 
          ? `Local template: ${data.components?.length || 0} components` 
          : usedLocalBackend
            ? `AI generated: ${data.components?.length || 0} components`
            : `${data.components?.length || 0} components` 
      });

      if (usedFallback) {
        addAiLog("Using local template", "success", "AI unavailable, loaded matching template");
      } else if (usedLocalBackend) {
        addAiLog("Local AI Backend", "success", "Generated via Groq AI");
      }

      const arrangeLogId = addAiLog("Arranging nodes on canvas", "running");
      await new Promise(resolve => setTimeout(resolve, 200));

      if (data.components && Array.isArray(data.components)) {
        // List of valid component types
        const validTypes = [
          'battery', 'led', 'resistor', 'switch', 'capacitor', 'buzzer',
          'transistor-npn', 'transistor-pnp', 'diode', 'relay', 'transformer',
          'pulse-generator', 'ic-555', 'ic-opamp', 'gate-and', 'gate-or',
          'gate-not', 'gate-nand', 'gate-nor', 'gate-xor', 'potentiometer',
          'inductor', 'voltmeter', 'ammeter', 'arduino-uno', 'breadboard'
        ];

        // First, transform and position components
        const transformedComponents: CircuitComponent[] = (data.components || [])
          .filter((c: any) => c && c.type)
          .map((c: any) => {
            let normalizedType = c.type;
            if (c.type && c.type.toLowerCase().includes('arduino')) {
              normalizedType = 'arduino-uno';
            }
            if (normalizedType && normalizedType.includes('_')) {
              normalizedType = normalizedType.replace(/_/g, '-');
            }
            
            return {
              ...c,
              type: normalizedType,
              id: c.id || Math.random().toString(36).substring(2, 11),
              properties: { ...getDefaultProperties(normalizedType as ComponentType), ...(c.properties || {}) },
              position: c.position ? { x: snapToGrid(c.position.x), y: snapToGrid(c.position.y) } : { x: 100, y: 100 },
              rotation: c.rotation || 0,
              connections: c.connections || [],
            };
          })
          .filter((c: any) => validTypes.includes(c.type));

        // Build component map for wire calculations
        const componentMap = new Map<string, CircuitComponent>();
        transformedComponents.forEach((c: CircuitComponent) => {
          componentMap.set(c.id, c);
        });

        // Track wire indices for parallel wire offset calculation
        const wireIndexMap = new Map<string, number>();

        // Smart wire path generation using the new layout utilities
        const generateSmartWirePath = (
          fromComp: CircuitComponent, 
          fromTerminal: string, 
          toComp: CircuitComponent, 
          toTerminal: string,
          wireIndex: number = 0
        ) => {
          const startPos = getTerminalAbsolutePosition(fromComp, fromTerminal);
          const endPos = getTerminalAbsolutePosition(toComp, toTerminal);
          
          if (!startPos || !endPos) {
            console.warn(`Could not get terminal positions for wire: ${fromComp.id}:${fromTerminal} -> ${toComp.id}:${toTerminal}`);
            console.warn(`fromComp type: ${fromComp.type}, toComp type: ${toComp.type}`);
            
            // Fallback: create a simple line from component centers
            const fromSize = COMPONENT_SIZES[fromComp.type] || { width: 60, height: 60 };
            const toSize = COMPONENT_SIZES[toComp.type] || { width: 60, height: 60 };
            const fallbackStart = { 
              x: fromComp.position.x + fromSize.width / 2, 
              y: fromComp.position.y + fromSize.height / 2 
            };
            const fallbackEnd = { 
              x: toComp.position.x + toSize.width / 2, 
              y: toComp.position.y + toSize.height / 2 
            };
            return [fallbackStart, fallbackEnd];
          }
          
          const startDir = getTerminalDirection(fromComp.type, fromTerminal);
          const endDir = getTerminalDirection(toComp.type, toTerminal);
          
          return simplifyWirePath(generateOrthogonalWirePath(startPos, endPos, startDir, endDir, undefined, wireIndex));
        };

        // Transform wires with smart routing
        const transformedWires: Wire[] = (data.wires || []).map((w: any, index: number) => {
          const fromComponentId = w.from?.componentId || w.fromComponentId;
          const fromTerminal = (w.from?.terminal || w.fromTerminal || '').toLowerCase();
          const toComponentId = w.to?.componentId || w.toComponentId;
          const toTerminal = (w.to?.terminal || w.toTerminal || '').toLowerCase();
          
          const fromComp = componentMap.get(fromComponentId);
          const toComp = toComponentId ? componentMap.get(toComponentId) : null;
          
          let points = w.path || w.points || [];
          
          // Calculate wire group index for parallel wire offset
          // Group wires by their approximate Y position range to detect parallel wires
          const groupKey = `${Math.round((fromComp?.position.y || 0) / 50)}-${Math.round((toComp?.position.y || 0) / 50)}`;
          const wireIndexInGroup = wireIndexMap.get(groupKey) || 0;
          wireIndexMap.set(groupKey, wireIndexInGroup + 1);
          
          // Always recalculate wire paths for proper alignment
          if (fromComp && toComp && fromTerminal && toTerminal) {
            const newPoints = generateSmartWirePath(fromComp, fromTerminal, toComp, toTerminal, wireIndexInGroup);
            if (newPoints.length >= 2) {
              points = newPoints;
            }
          }
          
          // Validate and clean points
          points = (points || []).filter((p: any) => 
            p && typeof p.x === 'number' && typeof p.y === 'number' && !isNaN(p.x) && !isNaN(p.y)
          );
          
          return {
            id: w.id || Math.random().toString(36).substring(2, 11),
            fromComponentId,
            fromTerminal,
            toComponentId,
            toTerminal,
            color: w.color || 'red',
            points,
            isComplete: true,
          };
        }).filter((w: Wire) => w.fromComponentId && w.toComponentId && w.points.length >= 2);

        loadCircuit(transformedComponents, transformedWires);
        updateAiLog(arrangeLogId, { status: 'success', message: `${transformedWires.length} wires connected` });

        const verifyLogId = addAiLog("Verifying circuit connections", "running");
        await new Promise(resolve => setTimeout(resolve, 300));

        const hasBattery = data.components.some((c: any) => c.type === 'battery');
        const hasArduino = data.components.some((c: any) => 
          c.type === 'arduino-uno' || (c.type && c.type.toLowerCase().includes('arduino'))
        );
        const hasWires = transformedWires.length > 0;
        const hasPowerSource = hasBattery || hasArduino;

        if (hasPowerSource && hasWires) {
          updateAiLog(verifyLogId, { status: 'success', message: "Circuit ready to simulate" });
          addAiLog("Circuit generation complete!", "success", data.explanation);
          toast.success(data.explanation || "Circuit generated! Click Run to simulate.");
          if (hasArduino) {
            toast.info("Double-click the Arduino to edit code!");
          }
        } else if (hasPowerSource) {
          updateAiLog(verifyLogId, { status: 'warning', message: "Circuit may need wiring" });
          addAiLog("Done with warnings", "warning", "Connect components with wires");
          toast.warning("Circuit generated - add wires to connect components");
        } else {
          updateAiLog(verifyLogId, { status: 'warning', message: "Circuit may be incomplete" });
          addAiLog("Done with warnings", "warning", "Connect remaining terminals manually");
          toast.warning("Circuit generated but may need manual connections");
        }
      } else {
        updateAiLog(arrangeLogId, { status: 'error' });
        throw new Error('Invalid circuit data received');
      }
    } catch (error) {
      console.error('Error generating circuit:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate circuit';
      addAiLog("Error", "error", message);
      toast.error(message);
    } finally {
      setIsGenerating(false);
      setTimeout(() => setShowAiLogs(false), 5000);
    }
  };

  // State for version control dialogs
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);

  return (
    <div className="h-screen flex flex-col bg-white overflow-hidden">
      <Header 
        projectName={projectName || "Untitled Project"} 
        onProjectNameChange={setProjectName} 
        onExportJPG={handleExportJPG} 
        onExportNotes={handleExportNotes}
        onExportEfhub={handleExportEfhub}
        projectId={projectId}
        circuitData={{ components, wires }}
        onOpenProject={handleOpenProject}
        onNewProject={handleNewProject}
      />

      {/* Editor Tabs Header */}
      <EditorTabsHeader
        tabs={tabs}
        activeTabId={activeTabId}
        onTabSelect={handleTabSelect}
        onTabClose={handleTabClose}
        onAddTab={handleAddTab}
        onReorderTabs={setTabs}
        currentProject={currentProject}
        isViewOnly={isViewOnly}
      />

      {/* View Only Banner */}
      {isViewOnly && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-sm text-amber-700">
          <strong>View Only Mode:</strong> You're viewing a shared circuit. You cannot make changes.
        </div>
      )}

      {/* Profile Setup Dialog for new users */}
      <ProfileSetupDialog 
        open={profileSetupOpen} 
        onOpenChange={setProfileSetupOpen} 
      />

      {/* Project Setup Dialog for new projects */}
      <ProjectSetupDialog
        open={projectSetupOpen}
        onOpenChange={setProjectSetupOpen}
        onProjectCreate={handleProjectCreate}
      />

      {/* Project View Dialog */}
      <ProjectView
        open={projectViewOpen}
        onOpenChange={(open) => {
          setProjectViewOpen(open);
          if (!open) {
            // Remove project tab when closing
            setTabs(prev => prev.filter(t => t.type !== 'project'));
            if (activeTabId.includes('project')) {
              setActiveTabId('main-circuit');
            }
          }
        }}
        project={currentProject}
        onUpdateProject={async (projectId, updates) => {
          await updateProject(projectId, updates);
        }}
        onOpenFile={handleOpenFile}
      />

      {/* File Viewer Dialog */}
      <FileViewer
        open={fileViewerOpen}
        onOpenChange={(open) => {
          setFileViewerOpen(open);
          if (!open) {
            // Remove file tabs when closing viewer
            const fileTabId = tabs.find(t => t.file?.id === viewingFile?.id)?.id;
            if (fileTabId) {
              setTabs(prev => prev.filter(t => t.id !== fileTabId));
              if (activeTabId === fileTabId) {
                setActiveTabId('main-circuit');
              }
            }
            setViewingFile(null);
          }
        }}
        file={viewingFile}
        onSaveFile={async (file, newContent) => {
          if (currentProject && file) {
            const updatedFiles = (currentProject.files || []).map(f => 
              f.id === file.id ? { ...f, content: newContent, updatedAt: new Date() } : f
            );
            await updateProject(currentProject.id, { files: updatedFiles });
            setViewingFile({ ...file, content: newContent });
            toast.success('File saved');
          }
        }}
      />

      <div className="flex-1 flex overflow-hidden">
        <ComponentLibrary onDragStart={handleDragStart} />

        <div className="flex-1 flex flex-col relative">
          {/* Show circuit canvas when Circuit or Logs tab is active */}
          {(activeTabId === 'main-circuit' || tabs.find(t => t.id === activeTabId)?.type === 'logs') && (
            <>
              <CircuitErrorBoundary onReset={clearCircuit}>
                <CircuitCanvas
                  ref={circuitCanvasRef}
                  components={components}
                  wires={wires}
                  simulationState={simulationState}
                  arduinoPinStates={arduinoPinStates}
                  onDrop={handleDrop}
                  onComponentMove={moveComponent}
                  selectedComponent={selectedComponent}
                  onSelectComponent={setSelectedComponent}
                  onAddWire={handleAddWire}
                  onDeleteWire={handleDeleteWire}
                  onDeleteComponent={handleDeleteComponent}
                  onDoubleClickComponent={handleDoubleClickComponent}
                  onUpdateComponent={updateComponent}
                  onUpdateWirePoints={updateWirePoints}
                  wireColor={wireColor}
                  isViewOnly={isViewOnly}
                />
              </CircuitErrorBoundary>

              {/* AI Progress Log Overlay */}
              <AIProgressLog logs={aiLogs} isVisible={showAiLogs} />

              {/* Circuit logs container - show when logs tab is active or when showCircuitLogs is true */}
              {(showCircuitLogs || tabs.find(t => t.id === activeTabId)?.type === 'logs') && (
                <div className="absolute right-4 top-4 w-[420px] max-w-[calc(100%-2rem)] rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-sm shadow-xl overflow-hidden z-40">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 bg-gradient-to-r from-orange-50 to-cyan-50">
                    <div className="text-sm font-semibold text-slate-700">Logs</div>
                    <div className="flex items-center gap-2">
                      <Button asChild variant="outline" size="sm" className="h-8 rounded-lg border-slate-200 hover:bg-orange-50 hover:border-orange-200">
                        <Link to="/logs">Open page</Link>
                      </Button>
                      {tabs.find(t => t.id === activeTabId)?.type !== 'logs' && (
                        <Button variant="outline" size="sm" className="h-8 rounded-lg border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600" onClick={() => setShowCircuitLogs(false)}>
                          Hide
                        </Button>
                      )}
                    </div>
                  </div>
                  <CircuitLogPanel logs={logs} onClear={clearLogs} />
                </div>
              )}

              {!showCircuitLogs && tabs.find(t => t.id === activeTabId)?.type !== 'logs' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="absolute right-4 top-4 z-40 rounded-xl border-slate-200 bg-white hover:bg-orange-50 hover:border-orange-200 hover:text-orange-600"
                  onClick={() => setShowCircuitLogs(true)}
                >
                  Show logs
                </Button>
              )}

              <AIPromptInput
                onGenerate={handleAIGenerate}
                isGenerating={isGenerating}
                wireColor={wireColor}
                onWireColorChange={setWireColor}
              />
            </>
          )}

          {/* Show inline file viewer when a file tab is active */}
          {tabs.find(t => t.id === activeTabId)?.type === 'file' && (
            <InlineFileViewer
              file={tabs.find(t => t.id === activeTabId)?.file || null}
              onSaveFile={async (file, newContent) => {
                if (currentProject && file) {
                  const updatedFiles = (currentProject.files || []).map(f => 
                    f.id === file.id ? { ...f, content: newContent, updatedAt: new Date() } : f
                  );
                  await updateProject(currentProject.id, { files: updatedFiles });
                  // Update the tab's file reference
                  setTabs(prev => prev.map(tab => 
                    tab.id === activeTabId && tab.file?.id === file.id 
                      ? { ...tab, file: { ...file, content: newContent } }
                      : tab
                  ));
                  toast.success('File saved');
                }
              }}
              onLoadEfhub={(circuitData) => {
                // Load the circuit from .efhub file into the editor
                loadCircuit(circuitData.components, circuitData.wires);
                // Switch to circuit tab
                setActiveTabId('main-circuit');
                toast.success('Circuit loaded from file!');
              }}
            />
          )}

          {/* Show project view inline when project tab is active */}
          {tabs.find(t => t.id === activeTabId)?.type === 'project' && currentProject && (
            <div className="flex-1 overflow-auto bg-slate-50 p-4">
              <ProjectView
                open={true}
                onOpenChange={() => {}}
                project={currentProject}
                onUpdateProject={async (projectId, updates) => {
                  await updateProject(projectId, updates);
                }}
                onOpenFile={(file) => handleAddTab('file', file)}
                isInline={true}
              />
            </div>
          )}
        </div>

        <Toolbar
          isSimulating={isSimulating}
          onToggleSimulation={toggleSimulation}
          onZoomIn={() => {}}
          onZoomOut={() => {}}
          onReset={() => {}}
          onClear={clearCircuit}
          circuitComplete={simulationState.circuitComplete}
          onSaveVersion={() => setSaveDialogOpen(true)}
          onOpenHistory={() => setHistoryDialogOpen(true)}
        />
      </div>

      {/* Version Control Panel (Save/History dialogs) */}
      <VersionControlPanel
        components={components}
        wires={wires}
        arduinoCode={getArduinoCode()}
        onLoadVersion={(loadedComponents, loadedWires, loadedCode) => {
          loadCircuit(loadedComponents, loadedWires);
          if (loadedCode) {
            const arduino = loadedComponents.find(c => c.type === 'arduino-uno');
            if (arduino) {
              updateComponentProperties(arduino.id, { code: loadedCode });
            }
          }
        }}
        saveDialogOpen={saveDialogOpen}
        setSaveDialogOpen={setSaveDialogOpen}
        historyDialogOpen={historyDialogOpen}
        setHistoryDialogOpen={setHistoryDialogOpen}
      />

      <ComponentPropertiesDialog
        component={editingComponent}
        open={isPropertiesOpen}
        onClose={() => {
          setIsPropertiesOpen(false);
          setEditingComponent(null);
        }}
        onSave={handleSaveProperties}
        onDelete={handleDeleteFromDialog}
      />

      {/* Arduino Code Editor Dialog */}
      <ArduinoCodeEditor
        open={arduinoEditorOpen}
        onClose={() => {
          setArduinoEditorOpen(false);
          setEditingArduino(null);
        }}
        componentId={editingArduino?.id || ''}
        initialCode={editingArduino?.properties?.code}
        onCodeChange={handleArduinoCodeChange}
        onRunCode={handleArduinoRunCode}
        connectedComponents={getArduinoConnectedComponents()}
      />
    </div>
  );
};

export default Index;

