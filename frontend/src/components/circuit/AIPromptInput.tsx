import { useState } from "react";
import { Sparkles, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface AIPromptInputProps {
  onGenerate: (prompt: string) => Promise<void>;
  isGenerating: boolean;
  wireColor: 'red' | 'black' | 'blue' | 'green' | 'yellow';
  onWireColorChange: (color: 'red' | 'black' | 'blue' | 'green' | 'yellow') => void;
}

export function AIPromptInput({ onGenerate, isGenerating, wireColor, onWireColorChange }: AIPromptInputProps) {
  const [prompt, setPrompt] = useState("");

  const handleSubmit = async () => {
    if (!prompt.trim() || isGenerating) return;
    await onGenerate(prompt);
    setPrompt("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };



  const wireColors = [
    { value: 'red', label: 'Red', color: '#DC2626' },
    { value: 'black', label: 'Black', color: '#1F2937' },
    { value: 'blue', label: 'Blue', color: '#2563EB' },
    { value: 'green', label: 'Green', color: '#16A34A' },
    { value: 'yellow', label: 'Yellow', color: '#CA8A04' },
  ];

  return (
    <div className="border-t border-slate-200 bg-white p-4 shadow-lg">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </div>
            <span className="text-sm font-semibold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">AI Circuit Generator</span>
          </div>
          
          {/* Wire color selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Wire Color:</span>
            <Select value={wireColor} onValueChange={(v) => onWireColorChange(v as any)}>
              <SelectTrigger className="w-28 h-8 rounded-lg border-slate-200">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: wireColors.find(c => c.value === wireColor)?.color }}
                  />
                  <SelectValue />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {wireColors.map((color) => (
                  <SelectItem key={color.value} value={color.value}>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: color.color }}
                      />
                      {color.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        
        <div className="ai-input-glow">
          <div className="relative flex gap-2">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe the circuit you want to create...."
              className="min-h-[50px] max-h-[100px] resize-none pr-14 bg-slate-50 border-slate-200 focus:border-orange-300 focus:ring-orange-200 text-sm rounded-xl"
              disabled={isGenerating}
            />
            <Button
              onClick={handleSubmit}
              disabled={!prompt.trim() || isGenerating}
              className="absolute right-2 bottom-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 h-8 w-8 rounded-lg shadow-lg shadow-orange-500/25"
              size="icon"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>


      </div>
    </div>
  );
}
