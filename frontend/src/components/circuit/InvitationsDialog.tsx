import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Bell, 
  Check, 
  X, 
  Clock, 
  Edit3, 
  Eye,
  Inbox
} from "lucide-react";
import { useCollaborationInvites } from "@/hooks/useUserProfile";
import { useToast } from "@/hooks/use-toast";

interface InvitationsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InvitationsDialog({ open, onOpenChange }: InvitationsDialogProps) {
  const { invites, pendingInvites, respondToInvite } = useCollaborationInvites();
  const { toast } = useToast();

  const handleAccept = (inviteId: string, projectName: string) => {
    respondToInvite(inviteId, 'accepted');
    toast({
      title: "Invitation Accepted",
      description: `You can now access "${projectName}"`,
    });
  };

  const handleReject = (inviteId: string, projectName: string) => {
    respondToInvite(inviteId, 'rejected');
    toast({
      title: "Invitation Declined",
      description: `You declined access to "${projectName}"`,
    });
  };

  const getInitials = (name: string) => {
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) || "U";
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor(diff / (1000 * 60));

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <Bell className="h-4 w-4 text-white" />
            </div>
            Collaboration Invites
            {pendingInvites.length > 0 && (
              <Badge className="bg-orange-500 text-white ml-2">
                {pendingInvites.length} new
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            Manage your collaboration invitations
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[400px]">
          {invites.length === 0 ? (
            <div className="py-12 text-center">
              <Inbox className="h-12 w-12 text-slate-200 mx-auto mb-3" />
              <p className="text-sm text-slate-500">No invitations yet</p>
              <p className="text-xs text-slate-400">
                When someone invites you to collaborate, it will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {invites.map((invite) => (
                <div
                  key={invite.id}
                  className={`p-4 rounded-xl border ${
                    invite.status === 'pending' 
                      ? 'bg-orange-50 border-orange-200' 
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white">
                        {getInitials(invite.inviterName)}
                      </AvatarFallback>
                    </Avatar>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-medium text-slate-700 truncate">
                          {invite.inviterName}
                        </p>
                        <span className="text-xs text-slate-400">
                          {formatDate(invite.createdAt)}
                        </span>
                      </div>
                      
                      <p className="text-xs text-slate-600 mb-2">
                        Invited you to collaborate on{" "}
                        <span className="font-medium text-slate-800">"{invite.projectName}"</span>
                      </p>
                      
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          {invite.role === 'editor' ? (
                            <><Edit3 className="h-2.5 w-2.5 mr-1" /> Editor</>
                          ) : (
                            <><Eye className="h-2.5 w-2.5 mr-1" /> Viewer</>
                          )}
                        </Badge>
                        
                        {invite.status === 'pending' ? (
                          <Badge className="bg-amber-100 text-amber-700 text-xs">
                            <Clock className="h-2.5 w-2.5 mr-1" />
                            Pending
                          </Badge>
                        ) : invite.status === 'accepted' ? (
                          <Badge className="bg-emerald-100 text-emerald-700 text-xs">
                            <Check className="h-2.5 w-2.5 mr-1" />
                            Accepted
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-100 text-rose-700 text-xs">
                            <X className="h-2.5 w-2.5 mr-1" />
                            Declined
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {invite.status === 'pending' && (
                    <div className="flex gap-2 mt-3 pt-3 border-t border-orange-200">
                      <Button
                        size="sm"
                        onClick={() => handleAccept(invite.id, invite.projectName)}
                        className="flex-1 bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600"
                      >
                        <Check className="h-3 w-3 mr-1" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReject(invite.id, invite.projectName)}
                        className="flex-1 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300"
                      >
                        <X className="h-3 w-3 mr-1" />
                        Decline
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="flex justify-end pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
