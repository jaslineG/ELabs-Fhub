import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  Copy,
  Check,
  Play,
  Save,
  Edit,
  X
} from "lucide-react";
import { ProjectFile } from "@/types/user";
import * as XLSX from "xlsx";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { tomorrow } from "react-syntax-highlighter/dist/esm/styles/prism";

interface FileViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: ProjectFile | null;
  onRunArduino?: (code: string) => void;
  onSaveFile?: (file: ProjectFile, newContent: string) => void;
}

// Excel Viewer Component
function ExcelViewer({ file }: { file: ProjectFile }) {
  const [sheets, setSheets] = useState<{ name: string; data: unknown[][] }[]>([]);
  const [activeSheet, setActiveSheet] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (file.content || file.binaryData) {
      try {
        let workbook: XLSX.WorkBook;
        
        if (file.binaryData) {
          // Handle base64 data
          const base64Data = file.binaryData.split(',')[1];
          workbook = XLSX.read(base64Data, { type: 'base64' });
        } else if (file.content) {
          // Handle CSV or raw content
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

  if (error) {
    return (
      <div className="p-8 text-center text-rose-500">
        <FileSpreadsheet className="h-12 w-12 mx-auto mb-2 opacity-50" />
        <p>{error}</p>
      </div>
    );
  }

  if (sheets.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400">
        <FileSpreadsheet className="h-12 w-12 mx-auto mb-2" />
        <p>Loading spreadsheet...</p>
      </div>
    );
  }

  const currentSheet = sheets[activeSheet];

  return (
    <div className="space-y-3">
      {sheets.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {sheets.map((sheet, index) => (
            <Badge
              key={sheet.name}
              variant={activeSheet === index ? "default" : "outline"}
              className={`cursor-pointer ${activeSheet === index ? 'bg-green-500' : ''}`}
              onClick={() => setActiveSheet(index)}
            >
              {sheet.name}
            </Badge>
          ))}
        </div>
      )}
      
      <ScrollArea className="h-[400px] border rounded-lg">
        <table className="w-full text-sm">
          <tbody>
            {currentSheet.data.map((row, rowIndex) => (
              <tr key={rowIndex} className={rowIndex === 0 ? 'bg-slate-100 font-medium' : 'border-t'}>
                {(row as unknown[]).map((cell, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-2 border-r text-slate-700">
                    {String(cell ?? '')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollArea>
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
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="bg-cyan-50 text-cyan-700 border-cyan-200">
          <FileCode className="h-3 w-3 mr-1" />
          Arduino
        </Badge>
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
      
      <ScrollArea className="h-[400px] border rounded-lg">
        <SyntaxHighlighter
          language="cpp"
          style={tomorrow}
          customStyle={{ margin: 0, borderRadius: '0.5rem', fontSize: '0.875rem' }}
        >
          {code}
        </SyntaxHighlighter>
      </ScrollArea>
    </div>
  );
}

// Image Viewer Component
function ImageViewer({ file }: { file: ProjectFile }) {
  const [zoom, setZoom] = useState(100);
  
  const imageUrl = file.binaryData || '';

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = file.name;
    link.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
          <ImageIcon className="h-3 w-3 mr-1" />
          Image
        </Badge>
        <span className="text-xs text-slate-500">{zoom}%</span>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.max(25, z - 25))}>
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={() => setZoom(z => Math.min(200, z + 25))}>
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button size="sm" variant="outline" onClick={handleDownload}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
      
      <ScrollArea className="h-[400px] border rounded-lg bg-slate-100">
        <div className="flex items-center justify-center min-h-[400px] p-4">
          <img
            src={imageUrl}
            alt={file.name}
            style={{ width: `${zoom}%`, maxWidth: '100%', transition: 'width 0.2s' }}
            className="rounded-lg shadow-lg"
          />
        </div>
      </ScrollArea>
    </div>
  );
}

// Text Viewer Component - now editable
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
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="bg-slate-50 text-slate-700">
          {file.name.split('.').pop()?.toUpperCase()}
        </Badge>
        <div className="flex-1" />
        {onSave && !isEditing && (
          <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
            <Edit className="h-4 w-4 mr-1" />
            Edit
          </Button>
        )}
        {isEditing && (
          <Button size="sm" onClick={handleSave} className="bg-emerald-500 hover:bg-emerald-600">
            <Save className="h-4 w-4 mr-1" />
            Save
          </Button>
        )}
        {isEditing && (
          <Button size="sm" variant="outline" onClick={() => { setIsEditing(false); setEditedContent(content); }}>
            Cancel
          </Button>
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
          className="h-[400px] font-mono text-sm"
          placeholder="Enter content..."
        />
      ) : (
        <ScrollArea className="h-[400px] border rounded-lg">
          <SyntaxHighlighter
            language={getLanguage()}
            style={tomorrow}
            customStyle={{ margin: 0, borderRadius: '0.5rem', fontSize: '0.875rem' }}
          >
            {content}
          </SyntaxHighlighter>
        </ScrollArea>
      )}
    </div>
  );
}

// PDF Viewer Component
function PdfViewer({ file }: { file: ProjectFile }) {
  const pdfUrl = file.binaryData || '';

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = file.name;
    link.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200">
          <FileText className="h-3 w-3 mr-1" />
          PDF
        </Badge>
        <div className="flex-1" />
        <Button size="sm" variant="outline" onClick={handleDownload}>
          <Download className="h-4 w-4 mr-1" />
          Download
        </Button>
      </div>
      
      <div className="h-[500px] border rounded-lg overflow-hidden">
        <iframe
          src={pdfUrl}
          className="w-full h-full"
          title={file.name}
        />
      </div>
    </div>
  );
}

// Main File Viewer Component
export function FileViewer({ open, onOpenChange, file, onRunArduino, onSaveFile }: FileViewerProps) {
  if (!file) return null;

  const getTitle = () => {
    switch (file.fileType) {
      case 'excel': return 'Spreadsheet Viewer';
      case 'arduino': return 'Arduino Code Viewer';
      case 'image': return 'Image Viewer';
      case 'pdf': return 'PDF Viewer';
      case 'text': return 'Text Editor';
      default: return 'File Viewer';
    }
  };

  const getIcon = () => {
    switch (file.fileType) {
      case 'excel': return <FileSpreadsheet className="h-4 w-4 text-white" />;
      case 'arduino': return <FileCode className="h-4 w-4 text-white" />;
      case 'image': return <ImageIcon className="h-4 w-4 text-white" />;
      case 'pdf': return <FileText className="h-4 w-4 text-white" />;
      default: return <FileCode className="h-4 w-4 text-white" />;
    }
  };

  const getGradient = () => {
    switch (file.fileType) {
      case 'excel': return 'from-green-500 to-emerald-600';
      case 'arduino': return 'from-cyan-500 to-blue-600';
      case 'image': return 'from-purple-500 to-pink-600';
      case 'pdf': return 'from-rose-500 to-red-600';
      case 'text': return 'from-slate-500 to-slate-600';
      default: return 'from-slate-500 to-slate-600';
    }
  };

  const handleSaveText = (newContent: string) => {
    if (onSaveFile) {
      onSaveFile(file, newContent);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="text-xl flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${getGradient()} flex items-center justify-center`}>
              {getIcon()}
            </div>
            <div className="flex-1 min-w-0">
              <span className="block truncate">{file.name}</span>
              <span className="text-xs font-normal text-slate-500">{getTitle()}</span>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="mt-4">
          {file.fileType === 'excel' && <ExcelViewer file={file} />}
          {file.fileType === 'arduino' && <ArduinoViewer file={file} onRun={onRunArduino} />}
          {file.fileType === 'image' && <ImageViewer file={file} />}
          {file.fileType === 'pdf' && <PdfViewer file={file} />}
          {(file.fileType === 'text' || file.fileType === 'other') && <TextViewer file={file} onSave={onSaveFile ? handleSaveText : undefined} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
