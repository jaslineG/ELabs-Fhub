import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Plus,
  X,
  Zap,
  FileText,
  FolderOpen,
  FileSpreadsheet,
  Image as ImageIcon,
  Terminal,
  ChevronDown,
  Eye,
  File,
  GripVertical,
  Archive
} from "lucide-react";
import { Project, ProjectFile } from "@/types/user";

export interface EditorTab {
  id: string;
  name: string;
  type: 'circuit' | 'logs' | 'project' | 'file';
  icon?: React.ReactNode;
  file?: ProjectFile;
  isModified?: boolean;
}

interface EditorTabsHeaderProps {
  tabs: EditorTab[];
  activeTabId: string;
  onTabSelect: (tabId: string) => void;
  onTabClose: (tabId: string) => void;
  onAddTab: (type: EditorTab['type'], file?: ProjectFile) => void;
  onReorderTabs?: (tabs: EditorTab[]) => void;
  currentProject?: Project | null;
  isViewOnly?: boolean;
}

// Get icon for file type
const getFileIcon = (fileType?: string) => {
  switch (fileType) {
    case 'efhub':
      return <Zap className="h-3.5 w-3.5 text-orange-500" />;
    case 'arduino':
      return <Terminal className="h-3.5 w-3.5 text-cyan-500" />;
    case 'excel':
      return <FileSpreadsheet className="h-3.5 w-3.5 text-green-500" />;
    case 'image':
      return <ImageIcon className="h-3.5 w-3.5 text-purple-500" />;
    case 'pdf':
      return <FileText className="h-3.5 w-3.5 text-rose-500" />;
    case 'text':
      return <FileText className="h-3.5 w-3.5 text-slate-500" />;
    case 'zip':
      return <Archive className="h-3.5 w-3.5 text-amber-500" />;
    default:
      return <File className="h-3.5 w-3.5 text-slate-400" />;
  }
};

export function EditorTabsHeader({
  tabs,
  activeTabId,
  onTabSelect,
  onTabClose,
  onAddTab,
  onReorderTabs,
  currentProject,
  isViewOnly = false
}: EditorTabsHeaderProps) {
  const [draggedTab, setDraggedTab] = useState<string | null>(null);
  const [dragOverTab, setDragOverTab] = useState<string | null>(null);
  const dragCounter = useRef(0);

  const handleDragStart = (e: React.DragEvent, tabId: string) => {
    // Don't allow dragging the main circuit tab
    if (tabId === 'main-circuit') {
      e.preventDefault();
      return;
    }
    setDraggedTab(tabId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', tabId);
  };

  const handleDragEnd = () => {
    setDraggedTab(null);
    setDragOverTab(null);
    dragCounter.current = 0;
  };

  const handleDragEnter = (e: React.DragEvent, tabId: string) => {
    e.preventDefault();
    dragCounter.current++;
    if (tabId !== draggedTab) {
      setDragOverTab(tabId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragOverTab(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetTabId: string) => {
    e.preventDefault();
    setDragOverTab(null);
    dragCounter.current = 0;

    if (!draggedTab || draggedTab === targetTabId || !onReorderTabs) return;

    const newTabs = [...tabs];
    const draggedIndex = newTabs.findIndex(t => t.id === draggedTab);
    const targetIndex = newTabs.findIndex(t => t.id === targetTabId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Remove dragged tab and insert at target position
    const [removed] = newTabs.splice(draggedIndex, 1);
    newTabs.splice(targetIndex, 0, removed);

    onReorderTabs(newTabs);
    setDraggedTab(null);
  };

  return (
    <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-2 gap-1">
      {/* Tabs Container */}
      <ScrollArea className="flex-1">
        <div className="flex items-center gap-1">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              draggable={tab.id !== 'main-circuit'}
              onDragStart={(e) => handleDragStart(e, tab.id)}
              onDragEnd={handleDragEnd}
              onDragEnter={(e) => handleDragEnter(e, tab.id)}
              onDragLeave={handleDragLeave}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, tab.id)}
              className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-t-lg cursor-pointer transition-all min-w-max select-none ${
                activeTabId === tab.id
                  ? 'bg-white border-t border-l border-r border-slate-200 text-slate-800 shadow-sm -mb-px'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border border-transparent'
              } ${
                draggedTab === tab.id ? 'opacity-50' : ''
              } ${
                dragOverTab === tab.id ? 'border-l-2 border-l-orange-400' : ''
              }`}
              onClick={() => onTabSelect(tab.id)}
            >
              {/* Drag Handle (except for main circuit) */}
              {tab.id !== 'main-circuit' && (
                <GripVertical className="h-3 w-3 text-slate-300 opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing" />
              )}

              {/* Tab Icon */}
              {tab.type === 'circuit' && <Zap className="h-3.5 w-3.5 text-orange-500" />}
              {tab.type === 'logs' && <Terminal className="h-3.5 w-3.5 text-cyan-500" />}
              {tab.type === 'project' && <FolderOpen className="h-3.5 w-3.5 text-amber-500" />}
              {tab.type === 'file' && tab.file && getFileIcon(tab.file.fileType)}
              
              {/* Tab Name */}
              <span className="text-xs font-medium truncate max-w-28">{tab.name}</span>
              
              {/* Modified indicator */}
              {tab.isModified && (
                <span className="w-2 h-2 rounded-full bg-orange-400"></span>
              )}
              
              {/* Close Button (not for main circuit tab) */}
              {tab.id !== 'main-circuit' && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onTabClose(tab.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-slate-200 transition-opacity ml-1"
                  title="Close tab"
                >
                  <X className="h-3 w-3 text-slate-400 hover:text-slate-600" />
                </button>
              )}
            </div>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>

      {/* Add Tab Button */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-slate-500 hover:text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-4 w-4" />
            <ChevronDown className="h-3 w-3 ml-1" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => onAddTab('logs')} className="cursor-pointer">
            <Terminal className="h-4 w-4 mr-2 text-cyan-500" />
            Circuit Logs
          </DropdownMenuItem>
          {currentProject && (
            <DropdownMenuItem onClick={() => onAddTab('project')} className="cursor-pointer">
              <FolderOpen className="h-4 w-4 mr-2 text-amber-500" />
              Project Files
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <div className="px-2 py-1.5 text-xs font-medium text-slate-500">
            Project Files
          </div>
          {/* Show all files (including those in folders) */}
          {currentProject?.files?.filter(f => f.type === 'file').slice(0, 10).map((file) => (
            <DropdownMenuItem
              key={file.id}
              onClick={() => onAddTab('file', file as ProjectFile)}
              className="cursor-pointer"
            >
              {getFileIcon((file as ProjectFile).fileType)}
              <span className="ml-2 truncate">{file.name}</span>
            </DropdownMenuItem>
          ))}
          {(!currentProject?.files || currentProject.files.filter(f => f.type === 'file').length === 0) && (
            <div className="px-2 py-2 text-xs text-slate-400 text-center">
              {currentProject ? (
                <>
                  <p>No files in project</p>
                  <p className="text-xs mt-1 text-slate-300">
                    Open Project Files to add files
                  </p>
                </>
              ) : (
                <p>Select or create a project first</p>
              )}
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* View Mode Indicator */}
      {isViewOnly && (
        <Badge variant="secondary" className="ml-2 bg-blue-100 text-blue-700 text-xs">
          <Eye className="h-3 w-3 mr-1" />
          View Only
        </Badge>
      )}
    </div>
  );
}
