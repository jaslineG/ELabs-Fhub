import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  FolderOpen, 
  Plus, 
  Globe, 
  Lock, 
  Users, 
  Clock,
  Trash2,
  ExternalLink,
  File,
  Folder,
  Settings
} from "lucide-react";
import { useProjects } from "@/hooks/useUserProfile";
import { Project, ProjectFile } from "@/types/user";
import { ProjectView } from "./ProjectView";
import { FileViewer } from "./FileViewer";
import { useToast } from "@/hooks/use-toast";

interface ProjectListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectProject: (project: Project, circuitData?: { components: any[]; wires: any[] }) => void;
  onNewProject: () => void;
}

export function ProjectListDialog({ 
  open, 
  onOpenChange, 
  onSelectProject,
  onNewProject 
}: ProjectListDialogProps) {
  const { projects, updateProject } = useProjects();
  const { toast } = useToast();
  const [selectedProjectForView, setSelectedProjectForView] = useState<Project | null>(null);
  const [projectViewOpen, setProjectViewOpen] = useState(false);
  const [fileViewerOpen, setFileViewerOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<ProjectFile | null>(null);

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  // Count files in project
  const getFileCount = (project: Project) => {
    return (project.files || []).filter(f => f.type === 'file').length;
  };

  // Count folders in project
  const getFolderCount = (project: Project) => {
    return (project.files || []).filter(f => f.type === 'folder').length;
  };

  // Handle opening a file from ProjectView
  const handleOpenFile = (file: ProjectFile) => {
    if (file.fileType === 'efhub') {
      // For .efhub files, parse the content and load into circuit editor
      try {
        if (!file.content) {
          toast({ title: "Error", description: "No circuit data in file", variant: "destructive" });
          return;
        }
        
        const efhubData = JSON.parse(file.content);
        
        // Validate the file format
        if (!efhubData.circuit || !efhubData.circuit.components) {
          toast({ title: "Error", description: "Invalid .efhub file format", variant: "destructive" });
          return;
        }
        
        setProjectViewOpen(false);
        onOpenChange(false);
        
        // Process wires to ensure isComplete is set
        const processedWires = (efhubData.circuit.wires || []).map((wire: any) => ({
          ...wire,
          isComplete: wire.isComplete !== undefined ? wire.isComplete : (wire.toComponentId !== null && wire.toTerminal !== null)
        }));
        
        // Pass the circuit data from the .efhub file
        if (selectedProjectForView) {
          onSelectProject(selectedProjectForView, {
            components: efhubData.circuit.components || [],
            wires: processedWires
          });
        }
        
        toast({ title: "Circuit Loaded", description: `Loaded "${efhubData.metadata?.name || file.name}"` });
      } catch (error) {
        console.error('Error parsing .efhub file:', error);
        toast({ title: "Error", description: "Failed to parse .efhub file", variant: "destructive" });
      }
    } else {
      // For other files, open in file viewer
      setSelectedFile(file);
      setFileViewerOpen(true);
    }
  };

  // Handle project update
  const handleUpdateProject = async (projectId: string, updates: Partial<Project>) => {
    await updateProject(projectId, updates);
    // Update selected project for view
    if (selectedProjectForView?.id === projectId) {
      setSelectedProjectForView(prev => prev ? { ...prev, ...updates } : null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
                <FolderOpen className="h-4 w-4 text-white" />
              </div>
              My Projects
            </DialogTitle>
            <DialogDescription>
              Select a project to view details or open in editor
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            {/* New Project Button */}
            <Button
              onClick={() => {
                onOpenChange(false);
                onNewProject();
              }}
              className="w-full mb-4 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
            >
              <Plus className="h-4 w-4 mr-2" />
              Create New Project
            </Button>

            {/* Projects List */}
            {projects.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-xl">
                <FolderOpen className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-600 font-medium">No projects yet</p>
                <p className="text-sm text-slate-500">Create your first circuit project!</p>
              </div>
            ) : (
              <ScrollArea className="h-[350px] pr-4">
                <div className="space-y-2">
                  {projects.map((project) => (
                    <div
                      key={project.id}
                      className="p-4 bg-slate-50 hover:bg-slate-100 rounded-xl cursor-pointer transition-colors border border-transparent hover:border-orange-200"
                      onClick={() => {
                        setSelectedProjectForView(project);
                        setProjectViewOpen(true);
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-slate-800 truncate">
                              {project.name}
                            </h3>
                            <Badge 
                              variant="outline" 
                              className={`text-xs shrink-0 ${
                                project.visibility === 'public' 
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                  : 'bg-slate-100 text-slate-600 border-slate-200'
                              }`}
                            >
                              {project.visibility === 'public' ? (
                                <><Globe className="h-2.5 w-2.5 mr-1" /> Public</>
                              ) : (
                                <><Lock className="h-2.5 w-2.5 mr-1" /> Private</>
                              )}
                            </Badge>
                          </div>
                          
                          {project.description && (
                            <p className="text-xs text-slate-500 mb-2 line-clamp-1">{project.description}</p>
                          )}
                          
                          <div className="flex items-center gap-3 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDate(project.updatedAt)}
                            </span>
                            {getFolderCount(project) > 0 && (
                              <span className="flex items-center gap-1">
                                <Folder className="h-3 w-3" />
                                {getFolderCount(project)}
                              </span>
                            )}
                            {getFileCount(project) > 0 && (
                              <span className="flex items-center gap-1">
                                <File className="h-3 w-3" />
                                {getFileCount(project)}
                              </span>
                            )}
                            {project.collaborators.length > 0 && (
                              <span className="flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {project.collaborators.length}
                              </span>
                            )}
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-slate-400 hover:text-slate-600 hover:bg-slate-200"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedProjectForView(project);
                              setProjectViewOpen(true);
                            }}
                          >
                            <Settings className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 shrink-0 text-slate-400 hover:text-orange-600 hover:bg-orange-50"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectProject(project);
                              onOpenChange(false);
                            }}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>

          <div className="flex justify-end pt-2 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Project View Dialog */}
      <ProjectView
        open={projectViewOpen}
        onOpenChange={setProjectViewOpen}
        project={selectedProjectForView}
        onUpdateProject={handleUpdateProject}
        onOpenFile={handleOpenFile}
      />

      {/* File Viewer Dialog */}
      <FileViewer
        open={fileViewerOpen}
        onOpenChange={setFileViewerOpen}
        file={selectedFile}
      />
    </>
  );
}
