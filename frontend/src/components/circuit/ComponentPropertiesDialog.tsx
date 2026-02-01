import { CircuitComponent, ComponentType } from "@/types/circuit";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useState, useEffect } from "react";

interface ComponentPropertiesDialogProps {
  component: CircuitComponent | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, properties: Record<string, any>) => void;
  onDelete: (id: string) => void;
}

const COMPONENT_PROPERTY_CONFIG: Record<ComponentType, { 
  label: string;
  properties: { key: string; label: string; type: 'number' | 'select' | 'boolean'; options?: { value: string; label: string }[]; unit?: string; min?: number; max?: number }[];
}> = {
  battery: {
    label: 'Battery',
    properties: [
      { key: 'voltage', label: 'Voltage', type: 'number', unit: 'V', min: 1.5, max: 24 },
    ],
  },
  led: {
    label: 'Bulb / LED',
    properties: [
      { key: 'color', label: 'Color', type: 'select', options: [
        { value: 'red', label: 'Red' },
        { value: 'green', label: 'Green' },
        { value: 'blue', label: 'Blue' },
        { value: 'yellow', label: 'Yellow' },
        { value: 'white', label: 'White' },
      ]},
      { key: 'forwardVoltage', label: 'Forward Voltage', type: 'number', unit: 'V', min: 1.5, max: 6 },
      { key: 'maxVoltage', label: 'Max Voltage', type: 'number', unit: 'V', min: 1.5, max: 48 },
    ],
  },
  resistor: {
    label: 'Resistor',
    properties: [
      { key: 'resistance', label: 'Resistance', type: 'number', unit: 'Ω', min: 1, max: 10000000 },
    ],
  },
  switch: {
    label: 'Switch',
    properties: [
      { key: 'closed', label: 'Closed (ON)', type: 'boolean' },
    ],
  },
  capacitor: {
    label: 'Capacitor',
    properties: [
      { key: 'capacitance', label: 'Capacitance', type: 'number', unit: 'µF', min: 0.1, max: 10000 },
    ],
  },
  buzzer: {
    label: 'Buzzer',
    properties: [
      { key: 'frequency', label: 'Frequency', type: 'number', unit: 'Hz', min: 100, max: 10000 },
    ],
  },
  transistor: {
    label: 'Transistor',
    properties: [
      { key: 'type', label: 'Type', type: 'select', options: [
        { value: 'NPN', label: 'NPN' },
        { value: 'PNP', label: 'PNP' },
      ]},
      { key: 'gain', label: 'Gain (hFE)', type: 'number', min: 10, max: 1000 },
    ],
  },
  wire: { label: 'Wire', properties: [] },
  breadboard: { 
    label: 'Breadboard', 
    properties: [
      { key: 'rows', label: 'Rows', type: 'number', min: 5, max: 63 },
    ],
  },
};


export function ComponentPropertiesDialog({ 
  component, 
  open, 
  onClose, 
  onSave,
  onDelete,
}: ComponentPropertiesDialogProps) {
  const [properties, setProperties] = useState<Record<string, any>>({});

  useEffect(() => {
    if (component) {
      setProperties({ ...component.properties });
    }
  }, [component]);

  if (!component) return null;

  const config = COMPONENT_PROPERTY_CONFIG[component.type];
  
  const handleSave = () => {
    onSave(component.id, properties);
    onClose();
  };

  const handleDelete = () => {
    onDelete(component.id);
    onClose();
  };

  const handlePropertyChange = (key: string, value: any) => {
    setProperties(prev => ({ ...prev, [key]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md bg-white border-slate-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-800">
            <span className="text-orange-500">⚡</span>
            {config.label} Properties
          </DialogTitle>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-4 items-center gap-4">
            <Label className="text-right text-slate-600">ID</Label>
            <div className="col-span-3 font-mono text-sm text-slate-500">
              {component.id}
            </div>
          </div>
          
          {config.properties.map((prop) => (
            <div key={prop.key} className="grid grid-cols-4 items-center gap-4">
              <Label className="text-right text-slate-700">{prop.label}</Label>
              <div className="col-span-3">
                {prop.type === 'number' && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={properties[prop.key] ?? ''}
                      onChange={(e) => handlePropertyChange(prop.key, parseFloat(e.target.value) || 0)}
                      min={prop.min}
                      max={prop.max}
                      className="flex-1 border-slate-300 text-slate-800"
                    />
                    {prop.unit && <span className="text-slate-500 text-sm w-8">{prop.unit}</span>}
                  </div>
                )}
                {prop.type === 'select' && prop.options && (
                  <Select 
                    value={properties[prop.key]?.toString() ?? ''} 
                    onValueChange={(v) => handlePropertyChange(prop.key, v)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {prop.options.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {prop.type === 'boolean' && (
                  <Switch
                    checked={properties[prop.key] ?? false}
                    onCheckedChange={(v) => handlePropertyChange(prop.key, v)}
                  />
                )}
              </div>
            </div>
          ))}
          
          {config.properties.length === 0 && (
            <p className="text-center text-slate-500 text-sm py-4">
              No configurable properties for this component.
            </p>
          )}
        </div>
        
        <DialogFooter className="flex justify-between sm:justify-between">
          <Button variant="destructive" onClick={handleDelete} className="bg-rose-500 hover:bg-rose-600">
            Delete Component
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="border-slate-300 text-slate-600 hover:bg-slate-50">
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white">
              Save Changes
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
