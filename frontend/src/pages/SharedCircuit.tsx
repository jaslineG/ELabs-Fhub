import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Zap, Eye, Edit, Lock, AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { getSharedCircuit } from "@/hooks/useUserProfile";

interface SharedLinkData {
  projectId: string;
  projectName: string;
  mode: 'view' | 'edit';
  token: string;
  createdAt: string;
}

export default function SharedCircuit() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [linkData, setLinkData] = useState<SharedLinkData | null>(null);

  useEffect(() => {
    const loadSharedCircuit = async () => {
      if (!token) {
        setError("Invalid share link");
        setLoading(false);
        return;
      }

      try {
        // Decode the token to extract project info
        const decoded = atob(token);
        const parts = decoded.split('_');
        
        // Token format: projectId_mode_timestamp_random
        // e.g., project_1769945063497_d5hehh_edit_1769945193052_t8tqy0byv
        if (parts.length >= 4) {
          // Find the mode (view or edit) in the parts
          const modeIndex = parts.findIndex(p => p === 'view' || p === 'edit');
          if (modeIndex === -1) {
            throw new Error("Invalid token format");
          }
          
          const projectId = parts.slice(0, modeIndex).join('_');
          const mode = parts[modeIndex] as 'view' | 'edit';
          
          // Look up the shared circuit in Firebase
          const sharedData = await getSharedCircuit(token);
          
          if (sharedData) {
            setLinkData({
              projectId: sharedData.projectInfo?.projectId || projectId,
              projectName: sharedData.projectInfo?.projectName || "Shared Circuit",
              mode,
              token,
              createdAt: sharedData.createdAt?.toISOString() || new Date().toISOString()
            });
          } else {
            // Fallback if not found in Firebase
            setLinkData({
              projectId,
              projectName: "Shared Circuit",
              mode,
              token,
              createdAt: new Date().toISOString()
            });
          }
        } else {
          throw new Error("Invalid token format");
        }
      } catch (e) {
        setError("Invalid or expired share link");
      }
      
      setLoading(false);
    };

    loadSharedCircuit();
  }, [token]);

  const handleOpenCircuit = () => {
    if (linkData) {
      // Navigate to editor with share context
      navigate(`/editor?shared=${token}&mode=${linkData.mode}`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-orange-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-orange-500 mx-auto animate-spin mb-4" />
          <p className="text-slate-600">Loading shared circuit...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-orange-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 rounded-full bg-rose-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="h-8 w-8 text-rose-500" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Link Not Found</h1>
          <p className="text-slate-600 mb-6">{error}</p>
          <Button 
            onClick={() => navigate("/")}
            className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Go to Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-orange-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg shadow-orange-500/25">
            <Zap className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">ELabs Circuit</h1>
            <p className="text-sm text-slate-500">Shared with you</p>
          </div>
        </div>

        {/* Project Info */}
        <div className="bg-slate-50 rounded-xl p-4 mb-6">
          <h2 className="font-semibold text-slate-800 mb-1">{linkData?.projectName}</h2>
          <div className="flex items-center gap-2 text-sm text-slate-600">
            {linkData?.mode === 'view' ? (
              <>
                <Eye className="h-4 w-4 text-blue-500" />
                <span>View-only access</span>
              </>
            ) : (
              <>
                <Edit className="h-4 w-4 text-green-500" />
                <span>Edit access</span>
              </>
            )}
          </div>
        </div>

        {/* Access Info */}
        <div className="space-y-3 mb-6">
          <div className="flex items-start gap-3 text-sm text-slate-600">
            {linkData?.mode === 'view' ? (
              <>
                <Lock className="h-4 w-4 mt-0.5 text-slate-400" />
                <p>You can view this circuit but cannot make changes. To edit, you need edit access from the owner.</p>
              </>
            ) : (
              <>
                <Edit className="h-4 w-4 mt-0.5 text-slate-400" />
                <p>You have full edit access to this circuit. Your changes will be saved.</p>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <Button 
            onClick={handleOpenCircuit}
            className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
          >
            {linkData?.mode === 'view' ? (
              <>
                <Eye className="h-4 w-4 mr-2" />
                View Circuit
              </>
            ) : (
              <>
                <Edit className="h-4 w-4 mr-2" />
                Open & Edit Circuit
              </>
            )}
          </Button>
          
          <Button 
            variant="outline" 
            onClick={() => navigate("/")}
            className="w-full"
          >
            Go to Home
          </Button>
        </div>
      </div>
    </div>
  );
}
