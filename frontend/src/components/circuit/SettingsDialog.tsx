import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Camera, User, Mail, Save, Bell, Shield, Palette } from "lucide-react";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useAuth } from "@/contexts/AuthContext";
import { Switch } from "@/components/ui/switch";

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const { currentUser } = useAuth();
  const { profile, updateProfile } = useUserProfile();
  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [description, setDescription] = useState(profile?.description || "");
  const [photoURL, setPhotoURL] = useState<string | null>(profile?.photoURL || null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Notification settings (stored in localStorage)
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [collaborationNotifications, setCollaborationNotifications] = useState(true);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoURL(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    
    updateProfile({
      displayName: displayName.trim(),
      description: description.trim(),
      photoURL
    });
    
    // Simulate save delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map(n => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <User className="h-4 w-4 text-white" />
            </div>
            Settings
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="w-full grid grid-cols-3 mb-4 bg-white border border-slate-200 shadow-sm">
            <TabsTrigger value="profile" className="text-xs data-[state=active]:bg-orange-50 data-[state=active]:text-orange-700">
              <User className="h-3 w-3 mr-1" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="notifications" className="text-xs data-[state=active]:bg-orange-50 data-[state=active]:text-orange-700">
              <Bell className="h-3 w-3 mr-1" />
              Notifications
            </TabsTrigger>
            <TabsTrigger value="privacy" className="text-xs data-[state=active]:bg-orange-50 data-[state=active]:text-orange-700">
              <Shield className="h-3 w-3 mr-1" />
              Privacy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-6">
            {/* Profile Photo */}
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="h-20 w-20 border-4 border-orange-100">
                  <AvatarImage src={photoURL || undefined} />
                  <AvatarFallback className="bg-gradient-to-br from-orange-500 to-amber-600 text-white text-xl">
                    {getInitials(displayName)}
                  </AvatarFallback>
                </Avatar>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-7 h-7 bg-orange-500 hover:bg-orange-600 rounded-full flex items-center justify-center text-white shadow-lg transition-colors"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-700">Profile Photo</p>
                <p className="text-xs text-slate-500">Click the camera icon to change</p>
              </div>
            </div>

            {/* Email (Read-only) */}
            <div className="space-y-2">
              <Label className="text-slate-700 flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email
              </Label>
              <Input
                value={currentUser?.email || ""}
                disabled
                className="bg-slate-50 text-slate-500"
              />
            </div>

            {/* Display Name */}
            <div className="space-y-2">
              <Label htmlFor="settingsDisplayName" className="text-slate-700 flex items-center gap-2">
                <User className="h-4 w-4" />
                Display Name
              </Label>
              <Input
                id="settingsDisplayName"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter your display name"
              />
              <p className="text-xs text-slate-500">
                Other users will find you by this name
              </p>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="settingsDescription" className="text-slate-700">
                Bio
              </Label>
              <Textarea
                id="settingsDescription"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell us about yourself..."
                className="resize-none h-20"
              />
            </div>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div>
                <p className="text-sm font-medium text-slate-700">Email Notifications</p>
                <p className="text-xs text-slate-500">Receive updates via email</p>
              </div>
              <Switch
                checked={emailNotifications}
                onCheckedChange={setEmailNotifications}
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <div>
                <p className="text-sm font-medium text-slate-700">Collaboration Invites</p>
                <p className="text-xs text-slate-500">Get notified when someone invites you</p>
              </div>
              <Switch
                checked={collaborationNotifications}
                onCheckedChange={setCollaborationNotifications}
              />
            </div>
          </TabsContent>

          <TabsContent value="privacy" className="space-y-4">
            <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm">
              <p className="text-sm font-medium text-slate-700 mb-2">Profile Visibility</p>
              <p className="text-xs text-slate-500">
                Your profile name is searchable by other users for collaboration purposes.
                Your email is never shared publicly.
              </p>
            </div>

            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
              <p className="text-sm font-medium text-amber-700 mb-2">Data Storage</p>
              <p className="text-xs text-amber-600">
                Your circuits and settings are stored locally in your browser.
                Export your circuits to save them externally.
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
          >
            {saving ? (
              "Saving..."
            ) : saved ? (
              <>
                <Save className="h-4 w-4 mr-2" />
                Saved!
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
