import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, 
  Link as LinkIcon, 
  Globe, 
  Lock, 
  Copy, 
  Check, 
  UserPlus, 
  Eye, 
  Edit3,
  Send,
  X,
  Clock,
  AlertCircle,
  Loader2
} from "lucide-react";
import { useUserProfile, useProjects, useCollaborationInvites, storeSharedCircuit } from "@/hooks/useUserProfile";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { CircuitComponent, Wire } from "@/types/circuit";
import { UserProfile } from "@/types/user";

interface CollaborationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  projectName: string;
  circuitData?: { components: CircuitComponent[]; wires: Wire[] };
}

export function CollaborationDialog({ open, onOpenChange, projectId, projectName, circuitData }: CollaborationDialogProps) {
  const { currentUser } = useAuth();
  const { profile, getProfileByName, getAllUsers } = useUserProfile();
  const { projects, updateProject, generateShareLink, createProject } = useProjects();
  const { sendInvite } = useCollaborationInvites();
  const { toast } = useToast();

  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [inviteUsername, setInviteUsername] = useState("");
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('viewer');
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [shareLinks, setShareLinks] = useState<{ view?: string; edit?: string }>({});
  const [showUserList, setShowUserList] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);

  // Load available users only once when dialog opens (for filtering)
  useEffect(() => {
    const loadUsers = async () => {
      if (open && availableUsers.length === 0) {
        setLoadingUsers(true);
        try {
          const users = await getAllUsers();
          setAvailableUsers(users.filter(u => u.id !== currentUser?.uid));
        } catch (error) {
          console.error('Error loading users:', error);
        } finally {
          setLoadingUsers(false);
        }
      }
    };
    loadUsers();
  }, [open, getAllUsers, currentUser?.uid, availableUsers.length]);

  // Filter users based on search input - only show when typing
  useEffect(() => {
    if (inviteUsername.trim().length > 0) {
      const filtered = availableUsers.filter(u => 
        u.displayName.toLowerCase().includes(inviteUsername.toLowerCase()) ||
        u.email.toLowerCase().includes(inviteUsername.toLowerCase())
      );
      setFilteredUsers(filtered);
      setShowUserList(true);
    } else {
      setFilteredUsers([]);
      setShowUserList(false);
    }
  }, [inviteUsername, availableUsers]);

  // Find or create project when dialog opens
  let currentProject = projects.find(p => p.id === projectId);
  
  // Auto-create project if it doesn't exist yet
  const ensureProject = async () => {
    if (!currentProject && projectName) {
      currentProject = await createProject(projectName, 'private');
    }
    return currentProject;
  };

  const handleVisibilityChange = async (newVisibility: 'private' | 'public') => {
    await ensureProject();
    setVisibility(newVisibility);
    await updateProject(projectId, { visibility: newVisibility });
    toast({
      title: `Project ${newVisibility === 'public' ? 'Public' : 'Private'}`,
      description: newVisibility === 'public' 
        ? "Anyone with the link can view this project" 
        : "Only you and collaborators can access",
    });
  };

  const saveCircuitData = async (token: string) => {
    if (!circuitData) return;
    
    // Save circuit data to Firebase
    await storeSharedCircuit(token, circuitData, {
      projectId,
      projectName,
      savedAt: new Date().toISOString()
    });
  };

  const handleGenerateLink = async (mode: 'view' | 'edit') => {
    setGeneratingLink(true);
    try {
      await ensureProject();
      const link = await generateShareLink(projectId, mode);
      if (!link) {
        toast({
          title: "Error",
          description: "Failed to generate share link",
          variant: "destructive"
        });
        return '';
      }
      const fullUrl = `${window.location.origin}/shared/${link.token}`;
      
      // Save circuit data with this token
      await saveCircuitData(link.token);
      
      setShareLinks(prev => ({ ...prev, [mode]: fullUrl }));
      return fullUrl;
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleCopyLink = async (mode: 'view' | 'edit') => {
    let url = shareLinks[mode];
    if (!url) {
      url = await handleGenerateLink(mode);
    }
    
    if (url) {
      await navigator.clipboard.writeText(url);
      setCopiedLink(mode);
      setTimeout(() => setCopiedLink(null), 2000);
      
      toast({
        title: "Link Copied",
        description: `${mode === 'view' ? 'View' : 'Edit'} link copied to clipboard`,
      });
    }
  };

  const handleInviteUser = async () => {
    await ensureProject();
    setInviteError(null);
    setInviting(true);
    
    try {
      if (!inviteUsername.trim()) {
        setInviteError("Please enter a username");
        return;
      }

      // Find user by display name (now async)
      const targetUser = await getProfileByName(inviteUsername.trim());
      
      if (!targetUser) {
        setInviteError("User not found. Make sure you entered the correct display name.");
        return;
      }

      if (targetUser.id === currentUser?.uid) {
        setInviteError("You cannot invite yourself");
        return;
      }

      // Check if already invited
      const alreadyInvited = currentProject?.collaborators.some(
        c => c.odisplayName.toLowerCase() === inviteUsername.toLowerCase()
      );
      
      if (alreadyInvited) {
        setInviteError("This user has already been invited");
        return;
      }

      // Send invite (now async)
      await sendInvite({
        projectId,
        projectName,
        inviterId: currentUser!.uid,
        inviterName: profile?.displayName || 'Unknown',
        inviterEmail: currentUser!.email || '',
        inviteeId: targetUser.id,
        role: inviteRole,
        status: 'pending'
      });

      // Update project collaborators (now async)
      await updateProject(projectId, {
        collaborators: [
          ...(currentProject?.collaborators || []),
          {
            id: targetUser.id,
            userId: targetUser.id, // Add userId for Firebase queries
            odisplayName: targetUser.displayName,
            email: targetUser.email,
            photoURL: targetUser.photoURL,
            role: inviteRole,
            status: 'pending',
            invitedAt: new Date()
          }
        ]
      });

      toast({
        title: "Invitation Sent",
        description: `Invited ${inviteUsername} as ${inviteRole}`,
      });

      setInviteUsername("");
    } finally {
      setInviting(false);
    }
  };

  const getInitials = (name: string) => {
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U";
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-amber-100 text-amber-700';
      case 'accepted': return 'bg-emerald-100 text-emerald-700';
      case 'rejected': return 'bg-rose-100 text-rose-700';
      default: return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <Users className="h-4 w-4 text-white" />
            </div>
            Share & Collaborate
          </DialogTitle>
          <DialogDescription>
            Share "{projectName}" with others or invite collaborators
          </DialogDescription>
        </DialogHeader>

        {/* Your Profile Info - Show to users how others can find them */}
        {profile && (
          <div className="p-3 bg-gradient-to-r from-orange-50 to-amber-50 rounded-xl border border-orange-100 mb-2">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10 border-2 border-orange-200">
                <AvatarImage src={profile.photoURL || undefined} />
                <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white">
                  {getInitials(profile.displayName || '')}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="text-xs text-slate-500">Your Profile Name</p>
                <p className="font-semibold text-slate-800">{profile.displayName || 'Not set'}</p>
              </div>
              <Badge variant="outline" className="text-xs bg-white">
                Share this name with collaborators
              </Badge>
            </div>
          </div>
        )}

        <Tabs defaultValue="share" className="w-full">
          <TabsList className="w-full grid grid-cols-2 mb-4 bg-white border border-slate-200 shadow-sm">
            <TabsTrigger value="share" className="text-xs data-[state=active]:bg-orange-50 data-[state=active]:text-orange-700">
              <LinkIcon className="h-3 w-3 mr-1" />
              Share Link
            </TabsTrigger>
            <TabsTrigger value="collaborate" className="text-xs data-[state=active]:bg-orange-50 data-[state=active]:text-orange-700">
              <UserPlus className="h-3 w-3 mr-1" />
              Collaborators
            </TabsTrigger>
          </TabsList>

          <TabsContent value="share" className="space-y-4">
            {/* Visibility Toggle */}
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <Label className="text-sm font-medium text-slate-700 mb-3 block">
                Project Visibility
              </Label>
              <div className="flex gap-2">
                <Button
                  variant={visibility === 'private' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handleVisibilityChange('private')}
                  className={visibility === 'private' ? 'bg-gradient-to-r from-orange-500 to-amber-500' : ''}
                >
                  <Lock className="h-3 w-3 mr-1" />
                  Private
                </Button>
                <Button
                  variant={visibility === 'public' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handleVisibilityChange('public')}
                  className={visibility === 'public' ? 'bg-gradient-to-r from-orange-500 to-amber-500' : ''}
                >
                  <Globe className="h-3 w-3 mr-1" />
                  Public
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                {visibility === 'public' 
                  ? "Anyone with the link can view this project"
                  : "Only you and collaborators can access this project"}
              </p>
            </div>

            {/* Share Links */}
            <div className="space-y-3">
              <Label className="text-sm font-medium text-slate-700">
                Generate Share Link
              </Label>
              
              {/* View Link */}
              <div className="flex items-center gap-2 p-3 bg-white rounded-xl border border-slate-200 shadow-sm">
                <div className="w-8 h-8 rounded-lg bg-cyan-100 flex items-center justify-center">
                  <Eye className="h-4 w-4 text-cyan-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">View Only</p>
                  <p className="text-xs text-slate-500">Recipients can only view the circuit</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopyLink('view')}
                  className="shrink-0"
                >
                  {copiedLink === 'view' ? (
                    <>
                      <Check className="h-3 w-3 mr-1 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 mr-1" />
                      Copy Link
                    </>
                  )}
                </Button>
              </div>

              {/* Edit Link */}
              <div className="flex items-center gap-2 p-3 bg-white rounded-xl border border-slate-200 shadow-sm">
                <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                  <Edit3 className="h-4 w-4 text-orange-600" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-slate-700">Edit Access</p>
                  <p className="text-xs text-slate-500">Recipients can view and edit</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopyLink('edit')}
                  className="shrink-0"
                >
                  {copiedLink === 'edit' ? (
                    <>
                      <Check className="h-3 w-3 mr-1 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 mr-1" />
                      Copy Link
                    </>
                  )}
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="collaborate" className="space-y-4">
            {/* Invite User - Search First */}
            <div className="space-y-3">
              <Label className="text-sm font-medium text-slate-700">
                Invite by Profile Name
              </Label>
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Input
                    value={inviteUsername}
                    onChange={(e) => {
                      setInviteUsername(e.target.value);
                      setInviteError(null);
                    }}
                    placeholder="Start typing to search users..."
                    className={inviteError ? 'border-rose-300' : ''}
                  />
                  {/* User suggestions dropdown - only shows when typing */}
                  {showUserList && filteredUsers.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-40 overflow-y-auto">
                      {filteredUsers.map((user) => (
                        <div
                          key={user.id}
                          className="flex items-center gap-2 p-2 hover:bg-orange-50 cursor-pointer transition-colors"
                          onClick={() => {
                            setInviteUsername(user.displayName);
                            setShowUserList(false);
                            setInviteError(null);
                          }}
                        >
                          <Avatar className="h-6 w-6">
                            <AvatarImage src={user.photoURL || undefined} />
                            <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white text-xs">
                              {user.displayName?.slice(0, 2).toUpperCase() || 'U'}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-700 truncate">{user.displayName}</p>
                            <p className="text-xs text-slate-500 truncate">{user.email}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {showUserList && filteredUsers.length === 0 && inviteUsername.trim().length > 0 && !loadingUsers && (
                    <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg p-3 text-center">
                      <p className="text-sm text-slate-500">No users found matching "{inviteUsername}"</p>
                    </div>
                  )}
                </div>
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as 'editor' | 'viewer')}>
                  <SelectTrigger className="w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">
                      <div className="flex items-center gap-1">
                        <Eye className="h-3 w-3" />
                        Viewer
                      </div>
                    </SelectItem>
                    <SelectItem value="editor">
                      <div className="flex items-center gap-1">
                        <Edit3 className="h-3 w-3" />
                        Editor
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  size="icon"
                  onClick={handleInviteUser}
                  disabled={inviting}
                  className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
                >
                  {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
              {inviteError && (
                <div className="flex items-center gap-2 text-rose-600 text-xs">
                  <AlertCircle className="h-3 w-3" />
                  {inviteError}
                </div>
              )}
              <p className="text-xs text-slate-500">
                The user will receive an invitation and must accept to collaborate
              </p>
            </div>

            {/* Collaborators List */}
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">
                Collaborators ({currentProject?.collaborators.length || 0})
              </Label>
              
              {(!currentProject?.collaborators || currentProject.collaborators.length === 0) ? (
                <div className="p-6 text-center bg-white rounded-xl border border-slate-200 shadow-sm">
                  <Users className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">No collaborators yet</p>
                  <p className="text-xs text-slate-400">Invite someone to collaborate!</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {currentProject.collaborators.map((collab, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-3 p-3 bg-white rounded-xl border border-slate-200 shadow-sm"
                    >
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={collab.photoURL || undefined} />
                        <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white text-sm">
                          {getInitials(collab.odisplayName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700 truncate">
                          {collab.odisplayName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{collab.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {collab.role === 'editor' ? (
                            <><Edit3 className="h-2.5 w-2.5 mr-1" /> Editor</>
                          ) : (
                            <><Eye className="h-2.5 w-2.5 mr-1" /> Viewer</>
                          )}
                        </Badge>
                        <Badge className={`text-xs ${getStatusColor(collab.status)}`}>
                          {collab.status === 'pending' && <Clock className="h-2.5 w-2.5 mr-1" />}
                          {collab.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
