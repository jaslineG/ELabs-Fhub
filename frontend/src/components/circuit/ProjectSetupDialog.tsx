import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Zap, Globe, Lock, FolderPlus } from "lucide-react";

interface ProjectSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onProjectCreate: (projectData: {
    name: string;
    description: string;
    visibility: 'private' | 'public';
  }) => void;
}

export function ProjectSetupDialog({ open, onOpenChange, onProjectCreate }: ProjectSetupDialogProps) {
  const [projectName, setProjectName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<'private' | 'public'>('private');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = () => {
    if (!projectName.trim()) {
      setError("Project name is required");
      return;
    }

    if (projectName.trim().length < 3) {
      setError("Project name must be at least 3 characters");
      return;
    }

    onProjectCreate({
      name: projectName.trim(),
      description: description.trim(),
      visibility
    });

    // Reset form
    setProjectName("");
    setDescription("");
    setVisibility('private');
    setError(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <FolderPlus className="h-5 w-5 text-white" />
            </div>
            <DialogTitle className="text-xl">New Circuit Project</DialogTitle>
          </div>
          <DialogDescription>
            Create a new circuit project to start designing
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {/* Project Name */}
          <div className="space-y-2">
            <Label htmlFor="projectName" className="text-slate-700">
              Project Name <span className="text-rose-500">*</span>
            </Label>
            <div className="relative">
              <Zap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                id="projectName"
                value={projectName}
                onChange={(e) => {
                  setProjectName(e.target.value);
                  setError(null);
                }}
                placeholder="Enter project name..."
                className="pl-10"
              />
            </div>
            {error && (
              <p className="text-xs text-rose-500">{error}</p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description" className="text-slate-700">
              Description (Optional)
            </Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your circuit project..."
              className="resize-none h-20"
            />
          </div>

          {/* Visibility */}
          <div className="space-y-3">
            <Label className="text-slate-700">Project Visibility</Label>
            <RadioGroup
              value={visibility}
              onValueChange={(v) => setVisibility(v as 'private' | 'public')}
              className="space-y-2"
            >
              <div className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <RadioGroupItem value="private" id="private" />
                <Lock className="h-4 w-4 text-slate-500" />
                <div className="flex-1">
                  <Label htmlFor="private" className="font-medium text-slate-700 cursor-pointer">
                    Private
                  </Label>
                  <p className="text-xs text-slate-500">Only you and invited collaborators can access</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <RadioGroupItem value="public" id="public" />
                <Globe className="h-4 w-4 text-slate-500" />
                <div className="flex-1">
                  <Label htmlFor="public" className="font-medium text-slate-700 cursor-pointer">
                    Public
                  </Label>
                  <p className="text-xs text-slate-500">Anyone with the link can view</p>
                </div>
              </div>
            </RadioGroup>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
          >
            Create Project
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
