import { useState } from "react";
import { useVersionControl, SavedVersion } from "@/hooks/useVersionControl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Save, History, Play, Trash2, Clock, FileText } from "lucide-react";
import { CircuitComponent, Wire } from "@/types/circuit";

interface VersionControlPanelProps {
  components: CircuitComponent[];
  wires: Wire[];
  arduinoCode: string;
  onLoadVersion: (components: CircuitComponent[], wires: Wire[], arduinoCode: string) => void;
  saveDialogOpen?: boolean;
  setSaveDialogOpen?: (open: boolean) => void;
  historyDialogOpen?: boolean;
  setHistoryDialogOpen?: (open: boolean) => void;
}

export function VersionControlPanel({
  components,
  wires,
  arduinoCode,
  onLoadVersion,
  saveDialogOpen: controlledSaveOpen,
  setSaveDialogOpen: setControlledSaveOpen,
  historyDialogOpen: controlledHistoryOpen,
  setHistoryDialogOpen: setControlledHistoryOpen,
}: VersionControlPanelProps) {
  const { versions, loading, saveVersion, deleteVersion } = useVersionControl();
  const { toast } = useToast();
  const [internalSaveOpen, setInternalSaveOpen] = useState(false);
  const [internalHistoryOpen, setInternalHistoryOpen] = useState(false);
  const [versionName, setVersionName] = useState("");
  const [versionDescription, setVersionDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // Use controlled state if provided, otherwise use internal state
  const saveDialogOpen = controlledSaveOpen ?? internalSaveOpen;
  const setSaveDialogOpen = setControlledSaveOpen ?? setInternalSaveOpen;
  const historyDialogOpen = controlledHistoryOpen ?? internalHistoryOpen;
  const setHistoryDialogOpen = setControlledHistoryOpen ?? setInternalHistoryOpen;

  async function handleSave() {
    if (!versionName.trim()) {
      toast({
        title: "Name Required",
        description: "Please enter a name for this version",
        variant: "destructive",
      });
      return;
    }

    console.log("Starting save process...");
    console.log("Components:", components.length);
    console.log("Wires:", wires.length);
    
    setSaving(true);
    try {
      const result = await saveVersion(
        versionName,
        versionDescription,
        components,
        wires,
        arduinoCode
      );
      setSaving(false);

      if (result) {
        toast({
          title: "Version Saved",
          description: `"${versionName}" has been saved successfully`,
        });
        setSaveDialogOpen(false);
        setVersionName("");
        setVersionDescription("");
      } else {
        toast({
          title: "Save Failed",
          description: "Failed to save version. Please check browser console for details. Make sure Firestore is enabled in your Firebase project.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Save error:", error);
      setSaving(false);
      toast({
        title: "Save Failed",
        description: "An error occurred while saving. Check the console for details.",
        variant: "destructive",
      });
    }
  }

  function handleLoadVersion(version: SavedVersion) {
    onLoadVersion(version.components, version.wires, version.arduinoCode);
    toast({
      title: "Version Loaded",
      description: `"${version.name}" has been loaded`,
    });
    setHistoryDialogOpen(false);
  }

  async function handleDeleteVersion(version: SavedVersion, e: React.MouseEvent) {
    e.stopPropagation();
    const success = await deleteVersion(version.id);
    if (success) {
      toast({
        title: "Version Deleted",
        description: `"${version.name}" has been deleted`,
      });
    } else {
      toast({
        title: "Delete Failed",
        description: "Failed to delete version",
        variant: "destructive",
      });
    }
  }

  function formatDate(date: Date) {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }

  return (
    <>
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-md bg-white border-slate-200 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Save Current Version</DialogTitle>
            <DialogDescription className="text-slate-500">
              Save your current circuit design as a version you can restore later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-slate-700">Version Name</Label>
              <Input
                id="name"
                placeholder="e.g., LED Blink Circuit v1"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                className="border-slate-300 text-slate-800 placeholder:text-slate-400"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description" className="text-slate-700">Description (optional)</Label>
              <Textarea
                id="description"
                placeholder="Describe what this version includes..."
                value={versionDescription}
                onChange={(e) => setVersionDescription(e.target.value)}
                rows={3}
                className="border-slate-300 text-slate-800 placeholder:text-slate-400"
              />
            </div>
            <div className="text-sm text-slate-600">
              <p>This will save:</p>
              <ul className="list-disc list-inside mt-1 text-slate-500">
                <li>{components.length} component(s)</li>
                <li>{wires.length} wire(s)</li>
                <li>{arduinoCode ? "Arduino code included" : "No Arduino code"}</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveDialogOpen(false)} className="rounded-xl border-slate-200 hover:bg-slate-50">
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600">
              {saving ? "Saving..." : "Save Version"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={historyDialogOpen} onOpenChange={setHistoryDialogOpen}>
        <DialogContent className="sm:max-w-lg bg-white border-slate-200 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Version History</DialogTitle>
            <DialogDescription className="text-slate-500">
              View and restore your saved circuit versions.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-[400px] pr-4">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <span className="text-slate-500">Loading versions...</span>
              </div>
            ) : versions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <FileText className="h-12 w-12 text-slate-300 mb-4" />
                <p className="text-slate-600">No saved versions yet</p>
                <p className="text-sm text-slate-400 mt-1">
                  Save your first version to see it here
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {versions.map((version) => (
                  <div
                    key={version.id}
                    className="p-4 border border-slate-200 rounded-xl hover:bg-orange-50 hover:border-orange-200 cursor-pointer transition-all"
                    onClick={() => handleLoadVersion(version)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium truncate text-slate-900">{version.name}</h4>
                        {version.description && (
                          <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                            {version.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatDate(version.createdAt)}
                          </span>
                          <span className="px-2 py-0.5 bg-cyan-50 text-cyan-600 rounded-full">{version.components.length} components</span>
                          <span className="px-2 py-0.5 bg-orange-50 text-orange-600 rounded-full">{version.wires.length} wires</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleLoadVersion(version);
                          }}
                        >
                          <Play className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 w-8 p-0 text-rose-500 hover:text-rose-600 hover:bg-rose-50"
                          onClick={(e) => handleDeleteVersion(version, e)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
