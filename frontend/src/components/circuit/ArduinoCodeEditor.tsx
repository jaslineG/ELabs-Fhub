import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Play, Upload, Copy, Check, RotateCcw, Sparkles, Loader2, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { initializeAudio, playTone } from "@/lib/audioContext";

interface ArduinoCodeEditorProps {
  open: boolean;
  onClose: () => void;
  componentId: string;
  initialCode?: string;
  onCodeChange: (code: string) => void;
  onRunCode: (code: string) => void;
  connectedComponents?: { id: string; type: string; pin: string }[];
}

const DEFAULT_ARDUINO_CODE = `// Arduino Uno Sketch
// Write your code here

void setup() {
  // Initialize serial communication
  Serial.begin(9600);
  
  // Set pin modes
  pinMode(13, OUTPUT);  // Built-in LED
}

void loop() {
  // Blink built-in LED
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
  
  Serial.println("Hello from Arduino!");
}
`;

const EXAMPLE_CODES = [
  {
    name: "Blink LED",
    code: `// Blink an LED connected to pin 13
void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}`,
  },
  {
    name: "Fade LED (PWM)",
    code: `// Fade an LED connected to PWM pin 9
int brightness = 0;
int fadeAmount = 5;

void setup() {
  pinMode(9, OUTPUT);
}

void loop() {
  analogWrite(9, brightness);
  brightness = brightness + fadeAmount;
  
  if (brightness <= 0 || brightness >= 255) {
    fadeAmount = -fadeAmount;
  }
  delay(30);
}`,
  },
  {
    name: "Read Analog Sensor",
    code: `// Read analog sensor on A0
void setup() {
  Serial.begin(9600);
}

void loop() {
  int sensorValue = analogRead(A0);
  float voltage = sensorValue * (5.0 / 1023.0);
  
  Serial.print("Sensor: ");
  Serial.print(sensorValue);
  Serial.print(" Voltage: ");
  Serial.println(voltage);
  
  delay(100);
}`,
  },
  {
    name: "Button Control LED",
    code: `// Button on pin 2 controls LED on pin 13
const int buttonPin = 2;
const int ledPin = 13;
int buttonState = 0;

void setup() {
  pinMode(ledPin, OUTPUT);
  pinMode(buttonPin, INPUT_PULLUP);
}

void loop() {
  buttonState = digitalRead(buttonPin);
  
  if (buttonState == LOW) {
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}`,
  },
  {
    name: "Buzzer Melody",
    code: `// Play melody on buzzer connected to pin 8
int melody[] = {262, 294, 330, 349, 392, 440, 494, 523};
int noteDuration = 250;

void setup() {
  pinMode(8, OUTPUT);
}

void loop() {
  for (int i = 0; i < 8; i++) {
    tone(8, melody[i], noteDuration);
    delay(noteDuration * 1.3);
  }
  delay(2000);
}`,
  },
];

export function ArduinoCodeEditor({
  open,
  onClose,
  componentId,
  initialCode,
  onCodeChange,
  onRunCode,
  connectedComponents = [],
}: ArduinoCodeEditorProps) {
  const [code, setCode] = useState(DEFAULT_ARDUINO_CODE);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");

  useEffect(() => {
    // Use initialCode if it's a non-empty string, otherwise use default
    if (initialCode && typeof initialCode === 'string' && initialCode.trim().length > 0) {
      setCode(initialCode);
    } else {
      setCode(DEFAULT_ARDUINO_CODE);
    }
  }, [initialCode, open]); // Also reset when dialog opens

  const handleCodeChange = (newCode: string) => {
    setCode(newCode);
    if (onCodeChange) {
      onCodeChange(newCode);
    }
  };

  const handleRun = () => {
    setIsRunning(true);
    setOutput([]);
    
    // Simulate Arduino execution
    setOutput(prev => [...prev, "Compiling sketch..."]);
    
    setTimeout(() => {
      setOutput(prev => [...prev, "Sketch compiled successfully!"]);
      setOutput(prev => [...prev, "Uploading to Arduino Uno..."]);
      
      setTimeout(() => {
        setOutput(prev => [...prev, "Upload complete!"]);
        setOutput(prev => [...prev, "Running..."]);
        setOutput(prev => [...prev, "---"]);
        
        // Simulate serial output
        onRunCode(code);
        simulateExecution();
      }, 500);
    }, 800);
  };

  const simulateExecution = () => {
    // Parse the code to simulate output
    const serialPrints = code.match(/Serial\.println?\s*\(\s*["']([^"']+)["']\s*\)/g);
    
    if (serialPrints) {
      serialPrints.forEach((match, index) => {
        setTimeout(() => {
          const content = match.match(/["']([^"']+)["']/)?.[1] || "";
          setOutput(prev => [...prev, `> ${content}`]);
        }, 500 * (index + 1));
      });
    }

    // Check for digitalWrite patterns
    const digitalWrites = code.match(/digitalWrite\s*\(\s*(\d+)\s*,\s*(HIGH|LOW)\s*\)/g);
    if (digitalWrites) {
      digitalWrites.forEach((match, index) => {
        setTimeout(() => {
          const pin = match.match(/\(\s*(\d+)/)?.[1];
          const state = match.includes("HIGH") ? "HIGH" : "LOW";
          setOutput(prev => [...prev, `[Pin ${pin}] → ${state}`]);
        }, 300 * (index + 1));
      });
    }

    setTimeout(() => {
      setIsRunning(false);
      toast.success("Code executed successfully!");
    }, 2000);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setCode(DEFAULT_ARDUINO_CODE);
    setOutput([]);
    toast.info("Code reset to default");
  };

  const handleLoadExample = (exampleCode: string) => {
    setCode(exampleCode);
    setOutput([]);
    toast.success("Example loaded!");
  };

  const handleAIGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error("Please enter a description for the code you want");
      return;
    }

    setIsGenerating(true);

    try {
      const connectedInfo = connectedComponents.length > 0
        ? `Connected components: ${connectedComponents.map(c => `${c.type} on pin ${c.pin}`).join(", ")}`
        : "";

      const { data, error } = await supabase.functions.invoke('generate-circuit', {
        body: {
          prompt: `Generate ONLY Arduino code (no JSON, no circuit design) for: ${aiPrompt}. ${connectedInfo}
          
          Return ONLY valid Arduino C++ code that can be uploaded to an Arduino Uno.
          Include setup() and loop() functions.
          Add comments explaining the code.
          Do NOT include any JSON or circuit descriptions.`,
          generateCodeOnly: true,
        }
      });

      if (error) throw error;

      // Extract code from response
      let generatedCode = data.code || data.content || data;
      
      // Clean up if it's wrapped in markdown
      if (typeof generatedCode === 'string') {
        generatedCode = generatedCode
          .replace(/```cpp\n?/g, '')
          .replace(/```arduino\n?/g, '')
          .replace(/```c\n?/g, '')
          .replace(/```\n?/g, '')
          .trim();
      }

      if (generatedCode) {
        setCode(generatedCode);
        toast.success("AI generated your code!");
      }
    } catch (error) {
      console.error("AI generation error:", error);
      toast.error("Failed to generate code. Try again.");
    } finally {
      setIsGenerating(false);
      setAiPrompt("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col bg-white border-slate-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <svg viewBox="0 0 40 40" className="w-6 h-6">
              <rect x="2" y="8" width="36" height="24" rx="2" fill="#00979D" />
              <rect x="6" y="4" width="4" height="6" fill="#4B5563" />
              <rect x="30" y="4" width="4" height="6" fill="#4B5563" />
              <circle cx="20" cy="20" r="6" fill="#1F2937" />
              <text x="20" y="23" textAnchor="middle" fontSize="6" fill="white">U</text>
            </svg>
            Arduino Code Editor
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 grid grid-cols-3 gap-4 min-h-0 overflow-hidden">
          {/* Code Editor */}
          <div className="col-span-2 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-700">Sketch</span>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={handleCopy} className="text-slate-600 hover:text-slate-800">
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="sm" onClick={handleReset} className="text-slate-600 hover:text-slate-800">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <Textarea
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              className="flex-1 font-mono text-sm bg-gray-900 text-green-400 resize-none min-h-[300px]"
              placeholder="Write your Arduino code here..."
              spellCheck={false}
            />

            {/* AI Code Generation */}
            <div className="mt-3 flex gap-2">
              <div className="relative flex-1">
                <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-orange-500" />
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Describe what you want the code to do..."
                  className="w-full pl-10 pr-3 py-2 text-sm rounded-md bg-slate-50 border border-slate-200 focus:border-orange-400 outline-none text-slate-800 placeholder:text-slate-400"
                  onKeyDown={(e) => e.key === 'Enter' && handleAIGenerate()}
                />
              </div>
              <Button
                size="sm"
                onClick={handleAIGenerate}
                disabled={isGenerating}
                className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate
              </Button>
            </div>
          </div>

          {/* Side Panel */}
          <div className="flex flex-col min-h-0 gap-4">
            {/* Examples */}
            <div className="flex-shrink-0">
              <span className="text-sm font-medium mb-2 block text-slate-700">Examples</span>
              <div className="space-y-1 max-h-[150px] overflow-y-auto">
                {EXAMPLE_CODES.map((example) => (
                  <button
                    key={example.name}
                    onClick={() => handleLoadExample(example.code)}
                    className="w-full text-left text-xs px-2 py-1.5 rounded bg-slate-100 hover:bg-orange-100 hover:text-orange-700 text-slate-700 transition-colors"
                  >
                    {example.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Connected Components */}
            {connectedComponents.length > 0 && (
              <div className="flex-shrink-0">
                <span className="text-sm font-medium mb-2 block text-slate-700">Connected</span>
                <div className="space-y-1 text-xs">
                  {connectedComponents.map((comp) => (
                    <div key={comp.id} className="flex justify-between px-2 py-1 bg-slate-100 rounded text-slate-700">
                      <span>{comp.type}</span>
                      <span className="text-slate-500">Pin {comp.pin}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Serial Monitor */}
            <div className="flex-1 min-h-0 flex flex-col">
              <span className="text-sm font-medium mb-2 block text-slate-700">Serial Monitor</span>
              <div className="flex-1 bg-gray-900 rounded p-2 font-mono text-xs text-green-400 overflow-y-auto min-h-[120px]">
                {output.length === 0 ? (
                  <span className="text-gray-500">Output will appear here...</span>
                ) : (
                  output.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-shrink-0">
          <Button 
            variant="outline" 
            onClick={async () => {
              toast.info("Testing buzzer sound...");
              await initializeAudio();
              await playTone(440, 500);
              toast.success("Sound played! If you didn't hear it, check your volume.");
            }}
            className="border-slate-300 text-slate-600 hover:bg-slate-50"
          >
            <Volume2 className="h-4 w-4 mr-2" />
            Test Sound
          </Button>
          <Button variant="outline" onClick={onClose} className="border-slate-300 text-slate-600 hover:bg-slate-50">
            Close
          </Button>
          <Button onClick={handleRun} disabled={isRunning} className="bg-[#00979D] hover:bg-[#00979D]/90">
            {isRunning ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Play className="h-4 w-4 mr-2" />
            )}
            {isRunning ? "Running..." : "Run"}
          </Button>
          <Button onClick={handleRun} disabled={isRunning} variant="secondary">
            <Upload className="h-4 w-4 mr-2" />
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
