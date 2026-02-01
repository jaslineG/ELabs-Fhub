import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  FileSpreadsheet,
  FileCode,
  Image as ImageIcon,
  FileText,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Copy,
  Check,
  Play,
  Save,
  Edit,
  Maximize2,
  Minimize2,
  File,
  Archive,
  ChevronUp,
  ChevronDown,
  Zap
} from "lucide-react";
import { ProjectFile } from "@/types/user";
import * as XLSX from "xlsx";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { tomorrow } from "react-syntax-highlighter/dist/esm/styles/prism";

interface InlineFileViewerProps {
  file: ProjectFile | null;
  onRunArduino?: (code: string) => void;
  onSaveFile?: (file: ProjectFile, newContent: string) => void;
  onLoadEfhub?: (circuitData: { components: unknown[]; wires: unknown[] }) => void;
}

// Excel Viewer Component with zoom and scroll buttons
function ExcelViewer({ file }: { file: ProjectFile }) {
  const [sheets, setSheets] = useState<{ name: string; data: unknown[][] }[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (file.content || file.binaryData) {
      try {
        let workbook: XLSX.WorkBook;
        
        if (file.binaryData) {
          const base64Data = file.binaryData.split(',')[1];
          workbook = XLSX.read(base64Data, { type: 'base64' });
        } else if (file.content) {
          workbook = XLSX.read(file.content, { type: 'string' });
        } else {
          throw new Error('No file content');
        }
        
        const parsedSheets = workbook.SheetNames.map(name => ({
          name,
          data: XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 }) as unknown[][]
        }));
        
        setSheets(parsedSheets);
        setError(null);
      } catch (err) {
        console.error('Error parsing Excel:', err);
        setError('Failed to parse Excel file');
      }
    }
  }, [file]);

  const scrollUp = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop -= 100;
    }
  };

  const scrollDown = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop += 100;
    }
  };

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-rose-500">
        <div className="text-center">
          <FileSpreadsheet className="h-16 w-16 mx-auto mb-3 opacity-50" />
          <p className="text-lg">{error}</p>
        </div>
      </div>
    );
  }

  if (sheets.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <div className="text-center">
          <FileSpreadsheet className="h-16 w-16 mx-auto mb-3 animate-pulse" />
          <p>Loading spreadsheet...</p>
        </div>
      </div>
    );
  }

  const currentSheet = sheets[activeSheet];

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-3 border-b bg-slate-50">
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
          <FileSpreadsheet className="h-3 w-3 mr-1" />
          {file.name}
        </Badge>
        {sheets.length > 1 && (
          <div className="flex gap-1 ml-2">
            {sheets.map((sheet, index) => (
              <Badge
                key={sheet.name}
                variant={activeSheet === index ? "default" : "outline"}
                className={`cursor-pointer text-xs ${activeSheet === index ? 'bg-green-500' : ''}`}
                onClick={() => setActiveSheet(index)}
              >
                {sheet.name}
              </Badge>
            ))}
          </div>
        )}
        <div className="flex-1" />
        <span className="text-xs text-slate-500">{zoom}%</span>
        <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.max(50, z - 25))} title="Zoom Out">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.min(200, z + 25))} title="Zoom In">
          <ZoomIn className="h-4 w-4" />
        </Button>
        <div className="w-px h-6 bg-slate-200 mx-1" />
        <Button size="sm" variant="outline" onClick={scrollUp} title="Scroll Up">
          <ChevronUp className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={scrollDown} title="Scroll Down">
          <ChevronDown className="h-4 w-4" />
        </Button>
      </div>
      
      {/* Table Container with visible scrollbar */}
      <div 
        ref={scrollRef}
        className="flex-1 bg-white excel-scroll-container"
        style={{
          overflowX: 'scroll',
          overflowY: 'scroll',
        }}
      >
        {/* Custom scrollbar styles */}
        <style>{`
          .excel-scroll-container {
            scrollbar-width: auto;
            scrollbar-color: #9ca3af #e5e7eb;
          }
          .excel-scroll-container::-webkit-scrollbar {
            width: 16px;
            height: 16px;
            display: block;
          }
          .excel-scroll-container::-webkit-scrollbar-track {
            background: #e5e7eb;
          }
          .excel-scroll-container::-webkit-scrollbar-thumb {
            background: #9ca3af;
            border-radius: 8px;
            border: 3px solid #e5e7eb;
          }
          .excel-scroll-container::-webkit-scrollbar-thumb:hover {
            background: #6b7280;
          }
          .excel-scroll-container::-webkit-scrollbar-corner {
            background: #d1d5db;
          }
        `}</style>
        <div style={{ 
          display: 'inline-block',
          minWidth: '100%',
          fontSize: `${zoom}%`
        }}>
          <table 
            className="text-sm" 
            style={{ 
              borderCollapse: 'separate', 
              borderSpacing: 0,
            }}
          >
            <tbody>
              {currentSheet.data.map((row, rowIndex) => (
                <tr key={rowIndex} className={rowIndex === 0 ? 'bg-slate-100 font-medium' : 'hover:bg-slate-50'}>
                  <td className="px-2 py-1 bg-slate-100 text-slate-500 text-xs font-mono sticky left-0 z-10 border-r border-b border-slate-300" style={{ minWidth: '40px' }}>
                    {rowIndex + 1}
                  </td>
                  {(row as unknown[]).map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-3 py-2 border-r border-b border-slate-200 text-slate-700 whitespace-nowrap" style={{ minWidth: '120px', maxWidth: '400px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {String(cell ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Arduino Code Viewer Component
function ArduinoViewer({ file, onRun }: { file: ProjectFile; onRun?: (code: string) => void }) {
  const [copied, setCopied] = useState(false);
  const code = file.content || '';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex-1 flex flex-col p-4 overflow-hidden">
      <div className="flex items-center gap-2 mb-3">
        <Badge variant="outline" className="bg-cyan-50 text-cyan-700 border-cyan-200">
          <FileCode className="h-3 w-3 mr-1" />
          Arduino Code
        </Badge>
        <span className="text-xs text-slate-500">{file.name}</span>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={handleCopy}>
          {copied ? <Check className="h-4 w-4 mr-1 text-emerald-500" /> : <Copy className="h-4 w-4 mr-1" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
        {onRun && (
          <Button size="sm" onClick={() => onRun(code)} className="bg-cyan-500 hover:bg-cyan-600">
            <Play className="h-4 w-4 mr-1" />
            Run in Simulator
          </Button>
        )}
      </div>
      
      <ScrollArea className="flex-1 border rounded-lg bg-slate-900">
        <SyntaxHighlighter
          language="cpp"
          style={tomorrow}
          customStyle={{ margin: 0, borderRadius: '0.5rem', fontSize: '0.875rem', minHeight: '100%' }}
        >
          {code}
        </SyntaxHighlighter>
      </ScrollArea>
    </div>
  );
}

// Image Viewer Component - Full inline view (fixed for PNG/JPG)
function ImageViewer({ file }: { file: ProjectFile }) {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [imageUrl, setImageUrl] = useState<string>('');
  
  // Build and store image URL when file changes - persists across re-renders
  useEffect(() => {
    if (file.binaryData) {
      // Already has data URL prefix
      if (file.binaryData.startsWith('data:')) {
        setImageUrl(file.binaryData);
        return;
      }
      // Add proper data URL prefix based on file extension
      const ext = file.name.split('.').pop()?.toLowerCase();
      const mimeType = ext === 'png' ? 'image/png' : 
                       ext === 'gif' ? 'image/gif' :
                       ext === 'webp' ? 'image/webp' :
                       ext === 'svg' ? 'image/svg+xml' :
                       ext === 'bmp' ? 'image/bmp' :
                       'image/jpeg';
      setImageUrl(`data:${mimeType};base64,${file.binaryData}`);
    } else {
      setImageUrl('');
    }
    // Reset states when file changes
    setImageLoaded(false);
    setImageError(false);
  }, [file.binaryData, file.name]);

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = file.name;
    link.click();
  };

  const handleReset = () => {
    setZoom(100);
    setRotation(0);
  };

  const handleImageLoad = () => {
    setImageLoaded(true);
    setImageError(false);
  };

  const handleImageError = () => {
    setImageError(true);
    setImageLoaded(false);
  };

  if (!imageUrl) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <div className="text-center">
          <ImageIcon className="h-16 w-16 mx-auto mb-3 opacity-50" />
          <p className="text-lg">No image data available</p>
          <p className="text-sm mt-1">The image file may be corrupted or empty</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-3 border-b bg-slate-50">
        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
          <ImageIcon className="h-3 w-3 mr-1" />
          {file.name}
        </Badge>
        <span className="text-xs text-slate-500">{zoom}%</span>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.max(10, z - 25))} title="Zoom Out">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.min(400, z + 25))} title="Zoom In">
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={() => setRotation(r => (r + 90) % 360)} title="Rotate">
          <RotateCw className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={handleReset} title="Reset View">
          <Minimize2 className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={handleDownload}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
      
      {/* Image Container */}
      <div className="flex-1 overflow-auto bg-[#1a1a2e] flex items-center justify-center p-4">
        {imageError ? (
          <div className="text-center text-slate-400">
            <ImageIcon className="h-16 w-16 mx-auto mb-3 opacity-50" />
            <p className="text-lg">Failed to load image</p>
            <p className="text-sm mt-1">The image may be corrupted</p>
          </div>
        ) : (
          <div 
            className="relative transition-all duration-200"
            style={{ 
              transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
              transformOrigin: 'center center'
            }}
          >
            {!imageLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
              </div>
            )}
            <img
              src={imageUrl}
              alt={file.name}
              className={`max-w-none rounded shadow-2xl ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
              style={{ 
                maxHeight: '80vh',
                objectFit: 'contain',
                transition: 'opacity 0.2s'
              }}
              onLoad={handleImageLoad}
              onError={handleImageError}
              draggable={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// PDF Viewer Component
function PDFViewer({ file }: { file: ProjectFile }) {
  const pdfUrl = file.binaryData || '';

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = file.name;
    link.click();
  };

  if (!pdfUrl) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <div className="text-center">
          <FileText className="h-16 w-16 mx-auto mb-3 opacity-50" />
          <p className="text-lg">No PDF data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 p-3 border-b bg-slate-50">
        <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">
          <FileText className="h-3 w-3 mr-1" />
          PDF Document
        </Badge>
        <span className="text-xs text-slate-500">{file.name}</span>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={handleDownload}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
      <iframe
        src={pdfUrl}
        className="flex-1 w-full border-0"
        title={file.name}
      />
    </div>
  );
}

// Text Viewer Component - Editable
function TextViewer({ file, onSave }: { file: ProjectFile; onSave?: (newContent: string) => void }) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedContent, setEditedContent] = useState(file.content || '');
  const content = file.content || '';

  useEffect(() => {
    setEditedContent(file.content || '');
  }, [file.content]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(isEditing ? editedContent : content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = () => {
    if (onSave) {
      onSave(editedContent);
    }
    setIsEditing(false);
  };

  // Detect language for syntax highlighting
  const getLanguage = () => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'json': return 'json';
      case 'md': return 'markdown';
      case 'js': case 'jsx': return 'javascript';
      case 'ts': case 'tsx': return 'typescript';
      case 'py': return 'python';
      case 'html': return 'html';
      case 'css': case 'scss': return 'css';
      case 'xml': return 'xml';
      case 'yaml': case 'yml': return 'yaml';
      case 'java': return 'java';
      case 'sh': case 'bash': return 'bash';
      case 'c': case 'cpp': case 'h': return 'cpp';
      default: return 'text';
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 p-3 border-b bg-slate-50">
        <Badge variant="outline" className="bg-slate-100 text-slate-700">
          <FileText className="h-3 w-3 mr-1" />
          {file.name.split('.').pop()?.toUpperCase()}
        </Badge>
        <span className="text-xs text-slate-500">{file.name}</span>
        <div className="flex-1" />
        {onSave && !isEditing && (
          <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
            <Edit className="h-4 w-4 mr-1" />
            Edit
          </Button>
        )}
        {isEditing && (
          <>
            <Button size="sm" onClick={handleSave} className="bg-emerald-500 hover:bg-emerald-600">
              <Save className="h-4 w-4 mr-1" />
              Save
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setIsEditing(false); setEditedContent(content); }}>
              Cancel
            </Button>
          </>
        )}
        <Button size="sm" variant="outline" onClick={handleCopy}>
          {copied ? <Check className="h-4 w-4 mr-1 text-emerald-500" /> : <Copy className="h-4 w-4 mr-1" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      
      {isEditing ? (
        <Textarea
          value={editedContent}
          onChange={(e) => setEditedContent(e.target.value)}
          className="flex-1 m-4 font-mono text-sm resize-none"
          placeholder="Enter content..."
        />
      ) : (
        <ScrollArea className="flex-1 bg-slate-900">
          <SyntaxHighlighter
            language={getLanguage()}
            style={tomorrow}
            customStyle={{ margin: 0, minHeight: '100%', fontSize: '0.875rem' }}
            showLineNumbers
          >
            {content || '(Empty file)'}
          </SyntaxHighlighter>
        </ScrollArea>
      )}
    </div>
  );
}

// Binary/Other File Viewer
function OtherFileViewer({ file }: { file: ProjectFile }) {
  const handleDownload = () => {
    if (file.binaryData) {
      const link = document.createElement('a');
      link.href = file.binaryData;
      link.download = file.name;
      link.click();
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center bg-slate-50">
      <div className="text-center p-8">
        <div className="w-24 h-24 mx-auto mb-4 rounded-2xl bg-slate-200 flex items-center justify-center">
          {file.fileType === 'zip' ? (
            <Archive className="h-12 w-12 text-slate-500" />
          ) : (
            <File className="h-12 w-12 text-slate-500" />
          )}
        </div>
        <h3 className="text-lg font-medium text-slate-700 mb-1">{file.name}</h3>
        <p className="text-sm text-slate-500 mb-4">
          {file.fileType === 'zip' ? 'ZIP Archive' : 'Binary File'} 
          {file.size && ` • ${(file.size / 1024).toFixed(1)} KB`}
        </p>
        {file.binaryData && (
          <Button onClick={handleDownload}>
            <Download className="h-4 w-4 mr-2" />
            Download File
          </Button>
        )}
      </div>
    </div>
  );
}

// Type definitions for efhub files
interface EfhubCircuitData {
  components?: Array<{ type?: string; properties?: { label?: string } }>;
  wires?: Array<{ isComplete?: boolean; toComponentId?: string | null; toTerminal?: string | null }>;
}

interface EfhubParsedData {
  metadata?: { name?: string; description?: string };
  circuit?: EfhubCircuitData;
  components?: Array<{ type?: string; properties?: { label?: string } }>;
  wires?: Array<{ isComplete?: boolean; toComponentId?: string | null; toTerminal?: string | null }>;
}

// EFHub Circuit File Viewer - loads circuit into editor
function EfhubViewer({ file, onLoad }: { file: ProjectFile; onLoad?: (circuitData: { components: unknown[]; wires: unknown[] }) => void }) {
  const [parsed, setParsed] = useState<EfhubParsedData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (file.content) {
      try {
        const data = JSON.parse(file.content);
        setParsed(data);
        setError(null);
      } catch (err) {
        console.error('Error parsing .efhub file:', err);
        setError('Invalid .efhub file format');
      }
    }
  }, [file.content]);

  const handleLoadCircuit = () => {
    if (parsed && onLoad) {
      const circuitData: EfhubCircuitData = parsed.circuit || parsed;
      // Process wires to ensure isComplete is set
      const processedWires = (circuitData.wires || []).map((wire) => ({
        ...wire,
        isComplete: wire.isComplete !== undefined ? wire.isComplete : (wire.toComponentId !== null && wire.toTerminal !== null)
      }));
      onLoad({
        components: circuitData.components || [],
        wires: processedWires
      });
    }
  };

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-rose-500">
        <div className="text-center">
          <Zap className="h-16 w-16 mx-auto mb-3 opacity-50" />
          <p className="text-lg">{error}</p>
        </div>
      </div>
    );
  }

  if (!parsed) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-400">
        <div className="text-center">
          <Zap className="h-16 w-16 mx-auto mb-3 animate-pulse" />
          <p>Loading circuit file...</p>
        </div>
      </div>
    );
  }

  const metadata = parsed.metadata || {};
  const circuitData = parsed.circuit || parsed;
  const componentCount = circuitData.components?.length || 0;
  const wireCount = circuitData.wires?.length || 0;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-3 border-b bg-gradient-to-r from-orange-50 to-amber-50">
        <Badge variant="outline" className="bg-orange-100 text-orange-700 border-orange-300">
          <Zap className="h-3 w-3 mr-1" />
          ELabs Circuit
        </Badge>
        <span className="text-sm text-slate-600">{file.name}</span>
        <div className="flex-1" />
        {onLoad && (
          <Button onClick={handleLoadCircuit} className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600">
            <Play className="h-4 w-4 mr-2" />
            Load in Circuit Editor
          </Button>
        )}
      </div>
      
      {/* Circuit Info */}
      <div className="flex-1 overflow-auto bg-slate-50 p-6">
        <div className="max-w-2xl mx-auto">
          {/* Main Card */}
          <div className="bg-white rounded-xl shadow-lg border p-6 mb-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
                <Zap className="h-8 w-8 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800">{metadata.name || file.name.replace('.efhub', '')}</h2>
                {metadata.description && (
                  <p className="text-sm text-slate-500 mt-1">{metadata.description}</p>
                )}
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 mt-6">
              <div className="bg-orange-50 rounded-lg p-4 text-center">
                <div className="text-3xl font-bold text-orange-600">{componentCount}</div>
                <div className="text-sm text-slate-600">Components</div>
              </div>
              <div className="bg-amber-50 rounded-lg p-4 text-center">
                <div className="text-3xl font-bold text-amber-600">{wireCount}</div>
                <div className="text-sm text-slate-600">Connections</div>
              </div>
            </div>
          </div>

          {/* Components List */}
          {componentCount > 0 && circuitData.components && (
            <div className="bg-white rounded-xl shadow border p-4">
              <h3 className="font-semibold text-slate-700 mb-3">Components</h3>
              <div className="space-y-2 max-h-64 overflow-auto">
                {circuitData.components.slice(0, 20).map((comp, idx: number) => (
                  <div key={idx} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg text-sm">
                    <div className="w-2 h-2 rounded-full bg-orange-400" />
                    <span className="font-medium text-slate-700">{comp.type || 'Unknown'}</span>
                    {comp.properties?.label && (
                      <span className="text-slate-500">- {comp.properties.label}</span>
                    )}
                  </div>
                ))}
                {componentCount > 20 && (
                  <p className="text-sm text-slate-400 text-center py-2">
                    And {componentCount - 20} more components...
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Main Inline File Viewer
export function InlineFileViewer({ file, onRunArduino, onSaveFile, onLoadEfhub }: InlineFileViewerProps) {
  if (!file) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-100">
        <div className="text-center text-slate-400">
          <File className="h-16 w-16 mx-auto mb-3 opacity-50" />
          <p className="text-lg">No file selected</p>
        </div>
      </div>
    );
  }

  const handleSave = (newContent: string) => {
    if (onSaveFile) {
      onSaveFile(file, newContent);
    }
  };

  switch (file.fileType) {
    case 'efhub':
      return <EfhubViewer file={file} onLoad={onLoadEfhub} />;
    case 'excel':
      return <ExcelViewer file={file} />;
    case 'arduino':
      return <ArduinoViewer file={file} onRun={onRunArduino} />;
    case 'image':
      return <ImageViewer file={file} />;
    case 'pdf':
      return <PDFViewer file={file} />;
    case 'text':
      return <TextViewer file={file} onSave={onSaveFile ? handleSave : undefined} />;
    case 'zip':
    case 'other':
    default:
      return <OtherFileViewer file={file} />;
  }
}
