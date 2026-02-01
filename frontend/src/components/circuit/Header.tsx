import { Zap, ChevronDown, Download, FileText, LogOut, Settings, Users, Bell, FolderOpen, FileCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { SettingsDialog } from "./SettingsDialog";
import { CollaborationDialog } from "./CollaborationDialog";
import { InvitationsDialog } from "./InvitationsDialog";
import { ProjectListDialog } from "./ProjectListDialog";
import { useUserProfile, useCollaborationInvites, useProjects } from "@/hooks/useUserProfile";
import { Project } from "@/types/user";

interface HeaderProps {
  projectName: string;
  projectId?: string;
  onProjectNameChange: (name: string) => void;
  onExportJPG?: () => void;
  onExportNotes?: () => void;
  onExportEfhub?: () => void;
  circuitData?: { components: any[]; wires: any[] };
  onOpenProject?: (project: Project, circuitData?: { components: any[]; wires: any[] }) => void;
  onNewProject?: () => void;
}

export function Header({ projectName, projectId = 'default_project', onProjectNameChange, onExportJPG, onExportNotes, onExportEfhub, circuitData, onOpenProject, onNewProject }: HeaderProps) {
  const { currentUser, logout } = useAuth();
  const { profile } = useUserProfile();
  const { pendingInvites } = useCollaborationInvites();
  const { projects } = useProjects();
  const navigate = useNavigate();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [collaborationOpen, setCollaborationOpen] = useState(false);
  const [invitationsOpen, setInvitationsOpen] = useState(false);
  const [projectListOpen, setProjectListOpen] = useState(false);

  const handleExportJPG = () => {
    if (onExportJPG) {
      onExportJPG();
    }
  };

  const handleExportNotes = () => {
    if (onExportNotes) {
      onExportNotes();
    }
  };

  const handleExportEfhub = () => {
    if (onExportEfhub) {
      onExportEfhub();
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const getInitials = (name: string) => {
    return name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U";
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 sticky top-0 z-50 shadow-sm">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg shadow-orange-500/25">
            <Zap className="h-5 w-5 text-white" />
          </div>
          <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">ELabs</span>
        </div>

        <div className="flex items-center gap-1 px-3 py-1 rounded-md hover:bg-slate-50 cursor-pointer border border-transparent hover:border-slate-100 transition-all">
          <input
            type="text"
            value={projectName}
            onChange={(e) => onProjectNameChange(e.target.value)}
            className="bg-transparent border-none outline-none font-semibold text-sm w-28 text-slate-700"
          />
        </div>

        <nav className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="text-slate-600 hover:text-orange-700 hover:bg-orange-50 font-medium rounded-xl">
                Export
                <ChevronDown className="h-3 w-3 ml-1" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-white border-slate-200 shadow-xl rounded-xl p-1">
              <DropdownMenuItem onClick={handleExportJPG} className="rounded-lg focus:bg-orange-50 cursor-pointer text-slate-700 hover:text-slate-900">
                <Download className="h-4 w-4 mr-2 text-cyan-500" />
                <span className="font-medium text-slate-700">Export as JPG</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportNotes} className="rounded-lg focus:bg-orange-50 cursor-pointer text-slate-700 hover:text-slate-900">
                <FileText className="h-4 w-4 mr-2 text-orange-500" />
                <span className="font-medium text-slate-700">Export as Notes</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportEfhub} className="rounded-lg focus:bg-orange-50 cursor-pointer text-slate-700 hover:text-slate-900">
                <FileCode className="h-4 w-4 mr-2 text-amber-500" />
                <span className="font-medium text-slate-700">Export as .efhub</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        {currentUser && (
          <>
            {/* Projects Button */}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setProjectListOpen(true)}
              className="border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-700 hover:border-orange-200 rounded-xl transition-all"
            >
              <FolderOpen className="h-4 w-4 mr-2" />
              Projects
              {projects.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs bg-orange-100 text-orange-700">
                  {projects.length}
                </Badge>
              )}
            </Button>

            {/* Collaboration Button */}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCollaborationOpen(true)}
              className="border-slate-200 text-slate-600 hover:bg-orange-50 hover:text-orange-700 hover:border-orange-200 rounded-xl transition-all"
            >
              <Users className="h-4 w-4 mr-2" />
              Share
            </Button>

            {/* Invitations Button */}
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setInvitationsOpen(true)}
              className="relative h-9 w-9 rounded-xl hover:bg-orange-50 hover:text-orange-700"
            >
              <Bell className="h-4 w-4" />
              {pendingInvites.length > 0 && (
                <span className="absolute -top-1 -right-1 h-5 w-5 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center">
                  {pendingInvites.length}
                </span>
              )}
            </Button>

            {/* Settings Button */}
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setSettingsOpen(true)}
              className="h-9 w-9 rounded-xl hover:bg-orange-50 hover:text-orange-700"
            >
              <Settings className="h-4 w-4" />
            </Button>

            {/* User Avatar & Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-9 px-2 rounded-xl hover:bg-orange-50">
                  <Avatar className="h-7 w-7 mr-2">
                    <AvatarImage src={profile?.photoURL || undefined} />
                    <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white text-xs">
                      {getInitials(profile?.displayName || currentUser.email || '')}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium text-slate-600 hidden md:block max-w-24 truncate">
                    {profile?.displayName || currentUser.email?.split('@')[0]}
                  </span>
                  <ChevronDown className="h-3 w-3 ml-1 text-slate-400" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="bg-white border-slate-200 shadow-xl rounded-xl p-1 w-48">
                <div className="px-3 py-2 border-b border-slate-100">
                  <p className="text-sm font-medium text-slate-700 truncate">
                    {profile?.displayName || 'User'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                </div>
                <DropdownMenuItem onClick={() => setSettingsOpen(true)} className="rounded-lg focus:bg-orange-50 cursor-pointer text-slate-700">
                  <Settings className="h-4 w-4 mr-2 text-slate-400" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout} className="rounded-lg focus:bg-rose-50 cursor-pointer text-rose-600">
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>

      {/* Dialogs */}
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <CollaborationDialog 
        open={collaborationOpen} 
        onOpenChange={setCollaborationOpen}
        projectId={projectId}
        projectName={projectName}
        circuitData={circuitData}
      />
      <InvitationsDialog open={invitationsOpen} onOpenChange={setInvitationsOpen} />
      <ProjectListDialog 
        open={projectListOpen} 
        onOpenChange={setProjectListOpen}
        onSelectProject={(project, circuitDataOverride) => onOpenProject?.(project, circuitDataOverride)}
        onNewProject={() => onNewProject?.()}
      />
    </header>
  );
}
