import { useState, useCallback, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Folder,
  File,
  FileCode,
  FileSpreadsheet,
  Image as ImageIcon,
  Archive,
  FileText,
  ChevronRight,
  ChevronDown,
  Plus,
  Upload,
  Trash2,
  Settings,
  GitPullRequest,
  Users,
  FolderPlus,
  FilePlus,
  Play,
  X,
  Check,
  Clock,
  AlertCircle,
  Zap,
  Download
} from "lucide-react";
import { Project, ProjectItem, ProjectFile, ProjectFolder, PullRequest, ProjectSettings } from "@/types/user";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import JSZip from "jszip";

interface ProjectViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project | null;
  onUpdateProject: (projectId: string, updates: Partial<Project>) => Promise<void>;
  onOpenFile: (file: ProjectFile) => void;
  isInline?: boolean; // When true, render without Dialog wrapper
}

// Helper to get file icon based on type
const getFileIcon = (fileType: ProjectFile['fileType']) => {
  switch (fileType) {
    case 'efhub':
      return <Zap className="h-4 w-4 text-orange-500" />;
    case 'arduino':
      return <FileCode className="h-4 w-4 text-cyan-500" />;
    case 'excel':
      return <FileSpreadsheet className="h-4 w-4 text-green-500" />;
    case 'image':
      return <ImageIcon className="h-4 w-4 text-purple-500" />;
    case 'zip':
      return <Archive className="h-4 w-4 text-amber-500" />;
    case 'pdf':
      return <FileText className="h-4 w-4 text-rose-500" />;
    case 'text':
      return <FileText className="h-4 w-4 text-slate-500" />;
    default:
      return <File className="h-4 w-4 text-slate-400" />;
  }
};

// Determine file type from extension
const getFileType = (filename: string): ProjectFile['fileType'] => {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'efhub':
      return 'efhub';
    case 'ino':
    case 'cpp':
    case 'h':
    case 'c':
      return 'arduino';
    case 'xlsx':
    case 'xls':
    case 'csv':
      return 'excel';
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'webp':
    case 'svg':
    case 'bmp':
    case 'ico':
      return 'image';
    case 'zip':
    case 'rar':
    case '7z':
      return 'zip';
    case 'pdf':
      return 'pdf';
    case 'txt':
    case 'md':
    case 'json':
    case 'xml':
    case 'yaml':
    case 'yml':
    case 'log':
    case 'readme':
    case 'js':
    case 'ts':
    case 'jsx':
    case 'tsx':
    case 'css':
    case 'scss':
    case 'html':
    case 'py':
    case 'java':
    case 'sh':
    case 'bat':
    case 'ini':
    case 'cfg':
    case 'conf':
      return 'text';
    default:
      return 'other';
  }
};

export function ProjectView({ open, onOpenChange, project, onUpdateProject, onOpenFile, isInline = false }: ProjectViewProps) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [activeTab, setActiveTab] = useState('files');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [selectedItem, setSelectedItem] = useState<ProjectItem | null>(null);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  
  // Settings state
  const [settings, setSettings] = useState<ProjectSettings>(project?.settings || {
    allowPublicView: false,
    allowPublicEdit: false,
    requireApprovalForChanges: false,
    autoSave: true,
    defaultBranch: 'main'
  });

  // Sync settings when project changes
  useEffect(() => {
    if (project?.settings) {
      setSettings(project.settings);
    } else if (project) {
      // Set based on project visibility
      setSettings({
        allowPublicView: project.visibility === 'public',
        allowPublicEdit: false,
        requireApprovalForChanges: false,
        autoSave: true,
        defaultBranch: 'main'
      });
    }
  }, [project]);

  const files = project?.files || [];
  const pullRequests = project?.pullRequests || [];

  // Toggle folder expansion
  const toggleFolder = (folderId: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  // Get items in a folder
  const getItemsInFolder = (parentId: string | null): ProjectItem[] => {
    return files.filter(f => f.parentId === parentId);
  };

  // Create new folder
  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || !project) return;
    
    const newFolder: ProjectFolder = {
      id: `folder_${Date.now()}`,
      name: newFolderName.trim(),
      type: 'folder',
      parentId: currentFolderId,
      createdAt: new Date()
    };
    
    await onUpdateProject(project.id, {
      files: [...files, newFolder]
    });
    
    setNewFolderName('');
    setCreatingFolder(false);
    toast({ title: "Folder created", description: `Created folder "${newFolder.name}"` });
  };

  // Handle file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files;
    if (!uploadedFiles || !project) return;
    
    const newFiles: ProjectFile[] = [];
    const MAX_BINARY_SIZE = 50000; // 50KB limit for binary files
    const oversizedFiles: string[] = [];
    
    for (let i = 0; i < uploadedFiles.length; i++) {
      const file = uploadedFiles[i];
      const fileType = getFileType(file.name);
      
      // Read file content
      const content = await readFileContent(file, fileType);
      
      // Binary file types store in binaryData, text types in content
      const isBinaryType = fileType === 'image' || fileType === 'zip' || fileType === 'pdf' || fileType === 'excel';
      
      // Check if binary file exceeds limit
      if (isBinaryType && content && content.length > MAX_BINARY_SIZE) {
        oversizedFiles.push(`${file.name} (${Math.round(content.length / 1024)}KB)`);
        continue; // Skip this file
      }
      
      const newFile: ProjectFile = {
        id: `file_${Date.now()}_${i}`,
        name: file.name,
        type: 'file',
        fileType,
        content: !isBinaryType ? content : undefined,
        binaryData: isBinaryType ? content : undefined,
        size: file.size,
        mimeType: file.type,
        parentId: currentFolderId,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      newFiles.push(newFile);
    }
    
    // Show warning for oversized files
    if (oversizedFiles.length > 0) {
      toast({ 
        title: "File size limit exceeded", 
        description: `The following files exceed 50KB limit and were not uploaded: ${oversizedFiles.join(', ')}`,
        variant: "destructive"
      });
    }
    
    if (newFiles.length > 0) {
      await onUpdateProject(project.id, {
        files: [...files, ...newFiles]
      });
      
      toast({ title: "Files uploaded", description: `Uploaded ${newFiles.length} file(s)` });
    }
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Read file content based on type
  const readFileContent = (file: File, fileType: ProjectFile['fileType']): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = () => {
        resolve(reader.result as string);
      };
      
      reader.onerror = reject;
      
      // Binary files: image, zip, pdf, excel
      if (fileType === 'image' || fileType === 'zip' || fileType === 'pdf' || fileType === 'excel') {
        reader.readAsDataURL(file);
      } else {
        reader.readAsText(file);
      }
    });
  };

  // Handle zip extraction
  const handleExtractZip = async (zipFile: ProjectFile) => {
    if (!zipFile.binaryData || !project) return;
    
    try {
      // Remove data URL prefix
      const base64Data = zipFile.binaryData.split(',')[1];
      const binaryData = atob(base64Data);
      const bytes = new Uint8Array(binaryData.length);
      for (let i = 0; i < binaryData.length; i++) {
        bytes[i] = binaryData.charCodeAt(i);
      }
      
      const zip = await JSZip.loadAsync(bytes);
      const extractedFiles: ProjectFile[] = [];
      
      // Create a folder for extracted content
      const extractFolder: ProjectFolder = {
        id: `folder_${Date.now()}`,
        name: zipFile.name.replace(/\.[^/.]+$/, ''), // Remove extension
        type: 'folder',
        parentId: zipFile.parentId,
        createdAt: new Date()
      };
      
      // Process each file in zip
      const zipEntries = Object.entries(zip.files);
      for (const [path, zipEntry] of zipEntries) {
        if (!zipEntry.dir) {
          const content = await zipEntry.async('base64');
          const fileType = getFileType(path);
          const fileName = path.split('/').pop() || path;
          
          // Get uncompressed size from blob
          const blob = await zipEntry.async('blob');
          
          extractedFiles.push({
            id: `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: fileName,
            type: 'file',
            fileType,
            content: fileType !== 'image' ? atob(content) : undefined,
            binaryData: fileType === 'image' ? `data:image/*;base64,${content}` : undefined,
            size: blob.size,
            parentId: extractFolder.id,
            createdAt: new Date(),
            updatedAt: new Date()
          });
        }
      }
      
      await onUpdateProject(project.id, {
        files: [...files, extractFolder, ...extractedFiles]
      });
      
      toast({ title: "Zip extracted", description: `Extracted ${extractedFiles.length} files` });
    } catch (error) {
      console.error('Error extracting zip:', error);
      toast({ title: "Error", description: "Failed to extract zip file", variant: "destructive" });
    }
  };

  // Delete item
  const handleDeleteItem = async (item: ProjectItem) => {
    if (!project) return;
    
    // If folder, also delete all children
    let idsToDelete = [item.id];
    if (item.type === 'folder') {
      const collectChildIds = (parentId: string): string[] => {
        const children = files.filter(f => f.parentId === parentId);
        let ids: string[] = [];
        for (const child of children) {
          ids.push(child.id);
          if (child.type === 'folder') {
            ids = [...ids, ...collectChildIds(child.id)];
          }
        }
        return ids;
      };
      idsToDelete = [...idsToDelete, ...collectChildIds(item.id)];
    }
    
    await onUpdateProject(project.id, {
      files: files.filter(f => !idsToDelete.includes(f.id))
    });
    
    setSelectedItem(null);
    toast({ title: "Deleted", description: `Deleted "${item.name}"` });
  };

  // Handle file click
  const handleFileClick = (file: ProjectFile) => {
    if (file.fileType === 'efhub') {
      // Open in development mode
      onOpenFile(file);
      onOpenChange(false);
    } else if (file.fileType === 'zip') {
      // Offer to extract
      handleExtractZip(file);
    } else {
      setSelectedItem(file);
    }
  };

  // Save settings
  const handleSaveSettings = async () => {
    if (!project) return;
    
    // Update both settings and visibility based on allowPublicView
    await onUpdateProject(project.id, { 
      settings,
      visibility: settings.allowPublicView ? 'public' : 'private'
    });
    toast({ title: "Settings saved", description: "Project settings have been updated" });
  };

  // Render file tree recursively
  const renderFileTree = (parentId: string | null, depth: number = 0) => {
    const items = getItemsInFolder(parentId);
    const folders = items.filter(i => i.type === 'folder') as ProjectFolder[];
    const fileItems = items.filter(i => i.type === 'file') as ProjectFile[];
    
    return (
      <>
        {folders.map(folder => (
          <div key={folder.id}>
            <div
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                selectedItem?.id === folder.id ? 'bg-orange-100' : 'hover:bg-slate-100'
              } ${currentFolderId === folder.id ? 'ring-2 ring-orange-300' : ''}`}
              style={{ paddingLeft: `${depth * 16 + 8}px` }}
              onClick={() => {
                toggleFolder(folder.id);
                setSelectedItem(folder);
                // Set current folder for creating files/subfolders inside
                setCurrentFolderId(folder.id);
              }}
              onDoubleClick={() => {
                // Double-click to go into folder
                setCurrentFolderId(folder.id);
                if (!expandedFolders.has(folder.id)) {
                  toggleFolder(folder.id);
                }
              }}
            >
              {expandedFolders.has(folder.id) ? (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-400" />
              )}
              <Folder className="h-4 w-4 text-amber-500" />
              <span className="text-sm text-slate-700 truncate">{folder.name}</span>
            </div>
            {expandedFolders.has(folder.id) && renderFileTree(folder.id, depth + 1)}
          </div>
        ))}
        {fileItems.map(file => (
          <div
            key={file.id}
            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
              selectedItem?.id === file.id ? 'bg-orange-100' : 'hover:bg-slate-100'
            }`}
            style={{ paddingLeft: `${depth * 16 + 28}px` }}
            onClick={() => handleFileClick(file)}
          >
            {getFileIcon(file.fileType)}
            <span className="text-sm text-slate-700 truncate flex-1">{file.name}</span>
            {file.fileType === 'efhub' && (
              <Badge variant="outline" className="text-xs bg-orange-50 text-orange-600 border-orange-200">
                Circuit
              </Badge>
            )}
          </div>
        ))}
      </>
    );
  };

  if (!project) return null;

  const isOwner = project.ownerId === currentUser?.uid;

  // Inner content for both inline and dialog modes
  const content = (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
      <TabsList className="w-full grid grid-cols-4 mb-4">
        <TabsTrigger value="files" className="text-xs">
          <Folder className="h-3 w-3 mr-1" />
          Files
        </TabsTrigger>
        <TabsTrigger value="collaborators" className="text-xs">
          <Users className="h-3 w-3 mr-1" />
          Team
        </TabsTrigger>
        <TabsTrigger value="pullrequests" className="text-xs">
          <GitPullRequest className="h-3 w-3 mr-1" />
          PRs ({pullRequests.filter(pr => pr.status === 'open').length})
        </TabsTrigger>
        <TabsTrigger value="settings" className="text-xs">
          <Settings className="h-3 w-3 mr-1" />
          Settings
        </TabsTrigger>
      </TabsList>

      {/* Files Tab */}
      <TabsContent value="files" className="flex-1 flex flex-col overflow-hidden space-y-3">
        {/* Current folder path */}
        <div className="flex items-center gap-1 text-sm">
          <button
            onClick={() => setCurrentFolderId(null)}
                className={`px-2 py-1 rounded hover:bg-slate-100 ${currentFolderId === null ? 'font-semibold text-orange-600' : 'text-slate-600'}`}
              >
                📁 Root
              </button>
              {currentFolderId && (() => {
                // Build breadcrumb path
                const path: ProjectFolder[] = [];
                let folderId: string | null = currentFolderId;
                while (folderId) {
                  const folder = files.find(f => f.id === folderId && f.type === 'folder') as ProjectFolder | undefined;
                  if (folder) {
                    path.unshift(folder);
                    folderId = folder.parentId;
                  } else {
                    break;
                  }
                }
                return path.map((folder, idx) => (
                  <span key={folder.id} className="flex items-center">
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                    <button
                      onClick={() => setCurrentFolderId(folder.id)}
                      className={`px-2 py-1 rounded hover:bg-slate-100 ${idx === path.length - 1 ? 'font-semibold text-orange-600' : 'text-slate-600'}`}
                    >
                      {folder.name}
                    </button>
                  </span>
                ));
              })()}
            </div>

            {/* Toolbar */}
            <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCreatingFolder(true)}
                title={currentFolderId ? `Create subfolder in current folder` : 'Create folder in root'}
              >
                <FolderPlus className="h-4 w-4 mr-1" />
                New Folder
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                title={currentFolderId ? `Upload to current folder` : 'Upload to root'}
              >
                <Upload className="h-4 w-4 mr-1" />
                Upload Files
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={handleFileUpload}
                accept=".efhub,.ino,.cpp,.h,.c,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.gif,.webp,.svg,.bmp,.zip,.txt,.md,.json,.xml,.yaml,.yml,.pdf,.js,.ts,.jsx,.tsx,.css,.scss,.html,.py"
              />
              {selectedItem && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-rose-600 hover:bg-rose-50"
                  onClick={() => handleDeleteItem(selectedItem)}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete
                </Button>
              )}
            </div>

            {/* New folder input */}
            {creatingFolder && (
              <div className="flex items-center gap-2 p-2 bg-amber-50 rounded-lg">
                <Input
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Folder name..."
                  className="flex-1"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateFolder();
                    if (e.key === 'Escape') {
                      setCreatingFolder(false);
                      setNewFolderName('');
                    }
                  }}
                />
                <Button size="sm" onClick={handleCreateFolder}>
                  <Check className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => {
                  setCreatingFolder(false);
                  setNewFolderName('');
                }}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}

            {/* File tree */}
            <ScrollArea className="flex-1 border rounded-lg p-2">
              {files.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-slate-400">
                  <Folder className="h-12 w-12 mb-2" />
                  <p className="text-sm font-medium">No files yet</p>
                  <p className="text-xs">Upload files or create folders to get started</p>
                </div>
              ) : (
                renderFileTree(null)
              )}
            </ScrollArea>

            {/* File preview */}
            {selectedItem && selectedItem.type === 'file' && (
              <div className="border rounded-lg p-3 bg-slate-50">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {getFileIcon((selectedItem as ProjectFile).fileType)}
                    <span className="font-medium text-slate-700">{selectedItem.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {(selectedItem as ProjectFile).fileType === 'efhub' && (
                      <Button size="sm" onClick={() => onOpenFile(selectedItem as ProjectFile)} className="bg-gradient-to-r from-orange-500 to-amber-500">
                        <Play className="h-4 w-4 mr-1" />
                        Open in Editor
                      </Button>
                    )}
                    {(selectedItem as ProjectFile).fileType === 'zip' && (
                      <Button size="sm" variant="outline" onClick={() => handleExtractZip(selectedItem as ProjectFile)}>
                        <Archive className="h-4 w-4 mr-1" />
                        Extract
                      </Button>
                    )}
                  </div>
                </div>
                
                {/* Preview content based on type */}
                {(selectedItem as ProjectFile).fileType === 'image' && (selectedItem as ProjectFile).binaryData && (
                  <img 
                    src={(selectedItem as ProjectFile).binaryData} 
                    alt={selectedItem.name}
                    className="max-h-48 rounded-lg mx-auto"
                  />
                )}
                {((selectedItem as ProjectFile).fileType === 'text' || 
                  (selectedItem as ProjectFile).fileType === 'arduino') && 
                  (selectedItem as ProjectFile).content && (
                  <pre className="text-xs bg-white p-2 rounded border overflow-auto max-h-32">
                    {(selectedItem as ProjectFile).content?.substring(0, 500)}
                    {((selectedItem as ProjectFile).content?.length || 0) > 500 && '...'}
                  </pre>
                )}
              </div>
            )}
          </TabsContent>

          {/* Collaborators Tab */}
          <TabsContent value="collaborators" className="flex-1 overflow-auto space-y-4">
            <div className="space-y-3">
              <Label className="text-sm font-medium text-slate-700">
                Project Collaborators ({project.collaborators.length})
              </Label>
              
              {project.collaborators.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-xl">
                  <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">No collaborators yet</p>
                  <p className="text-xs text-slate-400">Invite team members from the Share & Collaborate dialog</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {project.collaborators.map((collab, index) => (
                    <div key={index} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={collab.photoURL || undefined} />
                        <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white text-sm">
                          {collab.odisplayName.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-slate-700">{collab.odisplayName}</p>
                        <p className="text-xs text-slate-500">{collab.email}</p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {collab.role}
                      </Badge>
                      <Badge className={`text-xs ${
                        collab.status === 'accepted' ? 'bg-emerald-100 text-emerald-700' :
                        collab.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                        'bg-rose-100 text-rose-700'
                      }`}>
                        {collab.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Pull Requests Tab */}
          <TabsContent value="pullrequests" className="flex-1 overflow-auto space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium text-slate-700">
                  Pull Requests
                </Label>
                <Button size="sm" variant="outline">
                  <Plus className="h-4 w-4 mr-1" />
                  New PR
                </Button>
              </div>
              
              {pullRequests.length === 0 ? (
                <div className="p-6 text-center bg-slate-50 rounded-xl">
                  <GitPullRequest className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">No pull requests</p>
                  <p className="text-xs text-slate-400">Create a pull request to propose changes</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pullRequests.map((pr) => (
                    <div key={pr.id} className="p-3 bg-slate-50 rounded-xl hover:bg-slate-100 cursor-pointer">
                      <div className="flex items-center gap-2 mb-1">
                        <GitPullRequest className={`h-4 w-4 ${
                          pr.status === 'open' ? 'text-emerald-500' :
                          pr.status === 'merged' ? 'text-purple-500' :
                          'text-rose-500'
                        }`} />
                        <span className="font-medium text-slate-700">{pr.title}</span>
                        <Badge variant="outline" className="text-xs ml-auto">
                          {pr.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 line-clamp-1">{pr.description}</p>
                      <div className="flex items-center gap-2 mt-2 text-xs text-slate-400">
                        <span>by {pr.authorName}</span>
                        <span>•</span>
                        <span>{new Date(pr.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="flex-1 overflow-auto space-y-6">
            {!isOwner ? (
              <div className="p-6 text-center bg-amber-50 rounded-xl">
                <AlertCircle className="h-8 w-8 text-amber-400 mx-auto mb-2" />
                <p className="text-sm text-amber-700 font-medium">Only the project owner can modify settings</p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <h3 className="text-sm font-medium text-slate-700">Access Settings</h3>
                  
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div>
                      <Label className="text-sm font-medium">Allow Public View</Label>
                      <p className="text-xs text-slate-500">Anyone can view this project</p>
                    </div>
                    <Switch
                      checked={settings.allowPublicView}
                      onCheckedChange={(checked) => setSettings(s => ({ ...s, allowPublicView: checked }))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div>
                      <Label className="text-sm font-medium">Allow Public Edit</Label>
                      <p className="text-xs text-slate-500">Anyone can edit this project</p>
                    </div>
                    <Switch
                      checked={settings.allowPublicEdit}
                      onCheckedChange={(checked) => setSettings(s => ({ ...s, allowPublicEdit: checked }))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div>
                      <Label className="text-sm font-medium">Require Approval</Label>
                      <p className="text-xs text-slate-500">Changes require approval via pull request</p>
                    </div>
                    <Switch
                      checked={settings.requireApprovalForChanges}
                      onCheckedChange={(checked) => setSettings(s => ({ ...s, requireApprovalForChanges: checked }))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                    <div>
                      <Label className="text-sm font-medium">Auto Save</Label>
                      <p className="text-xs text-slate-500">Automatically save changes</p>
                    </div>
                    <Switch
                      checked={settings.autoSave}
                      onCheckedChange={(checked) => setSettings(s => ({ ...s, autoSave: checked }))}
                    />
                  </div>
                </div>
                
                <Button onClick={handleSaveSettings} className="w-full bg-gradient-to-r from-orange-500 to-amber-500">
                  Save Settings
                </Button>
              </>
            )}
          </TabsContent>
        </Tabs>
  );

  // Inline mode - render without Dialog wrapper
  if (isInline) {
    return (
      <div className="flex-1 flex flex-col h-full bg-white rounded-lg border border-slate-200 overflow-hidden">
        {/* Header for inline mode */}
        <div className="flex items-center gap-3 p-4 border-b bg-gradient-to-r from-slate-50 to-orange-50">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
            <Folder className="h-5 w-5 text-white" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-slate-800">{project.name}</h2>
            <p className="text-sm text-slate-500">{project.description || 'Manage project files, settings, and collaboration'}</p>
          </div>
        </div>
        <div className="flex-1 p-4 overflow-hidden flex flex-col">
          {content}
        </div>
      </div>
    );
  }

  // Dialog mode - render with Dialog wrapper
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <Folder className="h-4 w-4 text-white" />
            </div>
            {project.name}
          </DialogTitle>
          <DialogDescription>
            {project.description || 'Manage project files, settings, and collaboration'}
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
