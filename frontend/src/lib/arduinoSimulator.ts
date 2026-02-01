// Arduino Simulator - Interprets and executes Arduino code

/* eslint-disable @typescript-eslint/no-explicit-any */

import { playTone, stopTone, initializeAudio } from './audioContext';

export interface ArduinoState {
  pinModes: Record<number, 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP'>;
  pinStates: Record<number, boolean>; // HIGH = true, LOW = false
  analogValues: Record<number, number>; // 0-1023 for analog pins
  serialBuffer: string[];
  variables: Record<string, any>;
  isRunning: boolean;
  currentDelay: number;
  lastUpdateTime: number;
  activeTones: Record<number, number>; // pin -> frequency
}

export interface SimulationCallbacks {
  onPinChange: (pin: number, value: boolean) => void;
  onSerialPrint: (message: string) => void;
  onAnalogChange: (pin: number, value: number) => void;
  onTone?: (pin: number, frequency: number, duration?: number) => void;
  onNoTone?: (pin: number) => void;
}

export class ArduinoSimulator {
  private state: ArduinoState;
  private callbacks: SimulationCallbacks;
  private setupCode: string = '';
  private loopCode: string = '';
  private loopInterval: NodeJS.Timeout | null = null;
  private delayTimeout: NodeJS.Timeout | null = null;
  private isPaused: boolean = false;
  private loopExecutionIndex: number = 0;
  private pendingDelay: number = 0;

  constructor(callbacks: SimulationCallbacks) {
    this.callbacks = callbacks;
    this.state = this.getInitialState();
  }

  private getInitialState(): ArduinoState {
    return {
      pinModes: {},
      pinStates: {},
      analogValues: {},
      serialBuffer: [],
      variables: {},
      isRunning: false,
      currentDelay: 0,
      lastUpdateTime: Date.now(),
      activeTones: {},
    };
  }

  public parseCode(code: string): boolean {
    try {
      // Extract setup() function
      const setupMatch = code.match(/void\s+setup\s*\(\s*\)\s*\{([\s\S]*?)\}(?=\s*(?:void|$))/);
      this.setupCode = setupMatch ? setupMatch[1].trim() : '';

      // Extract loop() function
      const loopMatch = code.match(/void\s+loop\s*\(\s*\)\s*\{([\s\S]*?)\}(?=\s*(?:void|$))/);
      this.loopCode = loopMatch ? loopMatch[1].trim() : '';

      // Extract global variables
      const globalVars = code.match(/(?:int|float|long|unsigned|bool|boolean|char|String|const)\s+\w+\s*=?\s*[^;]*;/g);
      if (globalVars) {
        globalVars.forEach(decl => this.parseVariableDeclaration(decl));
      }

      return true;
    } catch (e) {
      console.error('Failed to parse Arduino code:', e);
      return false;
    }
  }

  private parseVariableDeclaration(decl: string) {
    // Parse array: int melody[] = {262, 294, 330};
    const arrayMatch = decl.match(/(int|float|long)\s+(\w+)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]+)\}/);
    if (arrayMatch) {
      const [, , name, values] = arrayMatch;
      const arr = values.split(',').map(v => Number(this.evaluateExpression(v.trim())));
      this.state.variables[name] = arr;
      console.log(`[Arduino] Parsed array: ${name} = [${arr.join(', ')}]`);
      return;
    }
    
    // Parse: int ledPin = 13;
    const match = decl.match(/(int|float|long|unsigned|bool|boolean|char|String|const\s+int)\s+(\w+)\s*=?\s*([^;]*)/);
    if (match) {
      const [, type, name, value] = match;
      if (value.trim()) {
        this.state.variables[name] = this.evaluateExpression(value.trim());
        console.log(`[Arduino] Parsed variable: ${name} = ${this.state.variables[name]}`);
      } else {
        this.state.variables[name] = 0;
      }
    }
  }

  private evaluateExpression(expr: string): any {
    let evaluated = expr.trim();
    
    // Handle array access: arrName[index]
    const arrayAccessRegex = /(\w+)\s*\[\s*([^\]]+)\s*\]/g;
    let match;
    while ((match = arrayAccessRegex.exec(evaluated)) !== null) {
      const [fullMatch, arrName, indexExpr] = match;
      const arr = this.state.variables[arrName];
      const index = Number(this.evaluateExpression(indexExpr));
      
      if (Array.isArray(arr) && index >= 0 && index < arr.length) {
        evaluated = evaluated.replace(fullMatch, String(arr[index]));
        // Reset regex to handle nested/multiple array accesses
        arrayAccessRegex.lastIndex = 0;
      }
    }
    
    // Replace variable names with their values
    for (const [name, value] of Object.entries(this.state.variables)) {
      // Don't replace if it's part of an array access (already handled above)
      if (!Array.isArray(value)) {
        evaluated = evaluated.replace(new RegExp(`\\b${name}\\b`, 'g'), String(value));
      }
    }
    
    // Handle constants
    evaluated = evaluated.replace(/\bHIGH\b/g, '1');
    evaluated = evaluated.replace(/\bLOW\b/g, '0');
    evaluated = evaluated.replace(/\bOUTPUT\b/g, '1');
    evaluated = evaluated.replace(/\bINPUT\b/g, '0');
    evaluated = evaluated.replace(/\bINPUT_PULLUP\b/g, '2');
    evaluated = evaluated.replace(/\btrue\b/g, '1');
    evaluated = evaluated.replace(/\bfalse\b/g, '0');

    try {
      // Safe evaluation for simple expressions
      if (/^[\d\s+\-*/%().<>=!&|]+$/.test(evaluated)) {
        return eval(evaluated);
      }
      return evaluated;
    } catch {
      return evaluated;
    }
  }

  private executeStatement(statement: string): number {
    statement = statement.trim();
    if (!statement || statement.startsWith('//')) return 0;

    // Handle for loops - these need special async handling
    const forMatch = statement.match(/for\s*\(\s*(?:int\s+)?(\w+)\s*=\s*(\d+)\s*;\s*\w+\s*([<>=!]+)\s*(\d+)\s*;\s*\w+(\+\+|--|\+=\d+|-=\d+)\s*\)\s*\{([\s\S]*)\}/);
    if (forMatch) {
      const [, varName, startVal, operator, endVal, increment, body] = forMatch;
      let i = parseInt(startVal);
      const end = parseInt(endVal);
      
      const checkCondition = () => {
        switch (operator) {
          case '<': return i < end;
          case '<=': return i <= end;
          case '>': return i > end;
          case '>=': return i >= end;
          case '!=': return i !== end;
          default: return false;
        }
      };
      
      const doIncrement = () => {
        if (increment === '++') i++;
        else if (increment === '--') i--;
        else if (increment.startsWith('+=')) i += parseInt(increment.slice(2));
        else if (increment.startsWith('-=')) i -= parseInt(increment.slice(2));
      };
      
      // Execute for loop with proper async delays
      const executeLoopIteration = () => {
        if (!this.state.isRunning || !checkCondition() || i >= 1000) {
          console.log(`[Arduino] For loop finished at i=${i}`);
          return; // Loop finished
        }
        
        this.state.variables[varName] = i;
        console.log(`[Arduino] For loop iteration: ${varName}=${i}, variables:`, JSON.stringify(this.state.variables));
        
        // Execute body statements one by one with delays
        const bodyStatements = this.splitStatements(body);
        console.log(`[Arduino] Loop body has ${bodyStatements.length} statements:`, bodyStatements);
        let stmtIndex = 0;
        
        const executeNextBodyStatement = () => {
          if (!this.state.isRunning || stmtIndex >= bodyStatements.length) {
            // Body finished, do increment and next iteration
            doIncrement();
            // Small delay between iterations
            setTimeout(executeLoopIteration, 10);
            return;
          }
          
          const stmt = bodyStatements[stmtIndex];
          console.log(`[Arduino] Executing loop statement ${stmtIndex}: "${stmt}"`);
          stmtIndex++;
          
          const delay = this.executeStatement(stmt);
          console.log(`[Arduino] Statement returned delay: ${delay}ms`);
          
          if (delay > 0) {
            setTimeout(executeNextBodyStatement, delay);
          } else {
            setTimeout(executeNextBodyStatement, 0);
          }
        };
        
        executeNextBodyStatement();
      };
      
      console.log(`[Arduino] Starting for loop: ${varName} from ${startVal} to ${endVal}`);
      // Start the loop asynchronously
      executeLoopIteration();
      
      // Return 0 - the actual delays are handled asynchronously
      return 0;
    }

    // pinMode(pin, mode)
    const pinModeMatch = statement.match(/pinMode\s*\(\s*(\d+|[A-Za-z_]\w*)\s*,\s*(OUTPUT|INPUT|INPUT_PULLUP)\s*\)/);
    if (pinModeMatch) {
      const pin = Number(this.evaluateExpression(pinModeMatch[1]));
      const mode = pinModeMatch[2] as 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP';
      this.state.pinModes[pin] = mode;
      console.log(`[Arduino] pinMode(${pin}, ${mode})`);
      return 0;
    }

    // digitalWrite(pin, value)
    const digitalWriteMatch = statement.match(/digitalWrite\s*\(\s*(\d+|[A-Za-z_]\w*)\s*,\s*(HIGH|LOW|\d+|[A-Za-z_]\w*)\s*\)/);
    if (digitalWriteMatch) {
      const pin = Number(this.evaluateExpression(digitalWriteMatch[1]));
      const value = this.evaluateExpression(digitalWriteMatch[2]);
      const boolValue = value === 1 || value === 'HIGH' || value === true;
      this.state.pinStates[pin] = boolValue;
      console.log(`[Arduino] digitalWrite(${pin}, ${boolValue ? 'HIGH' : 'LOW'})`);
      this.callbacks.onPinChange(pin, boolValue);
      return 0;
    }

    // digitalRead(pin) - returns current pin state
    const digitalReadMatch = statement.match(/digitalRead\s*\(\s*(\d+|[A-Za-z_]\w*)\s*\)/);
    if (digitalReadMatch) {
      const pin = Number(this.evaluateExpression(digitalReadMatch[1]));
      return this.state.pinStates[pin] ? 1 : 0;
    }

    // analogWrite(pin, value)
    const analogWriteMatch = statement.match(/analogWrite\s*\(\s*(\d+|[A-Za-z_]\w*)\s*,\s*(\d+|[A-Za-z_]\w*)\s*\)/);
    if (analogWriteMatch) {
      const pin = Number(this.evaluateExpression(analogWriteMatch[1]));
      const value = Math.min(255, Math.max(0, Number(this.evaluateExpression(analogWriteMatch[2]))));
      this.state.analogValues[pin] = value;
      this.state.pinStates[pin] = value > 0;
      console.log(`[Arduino] analogWrite(${pin}, ${value})`);
      this.callbacks.onAnalogChange(pin, value);
      this.callbacks.onPinChange(pin, value > 127);
      return 0;
    }

    // analogRead(pin) - simulate returning a value
    const analogReadMatch = statement.match(/analogRead\s*\(\s*([A-Za-z_]\d*|\d+)\s*\)/);
    if (analogReadMatch) {
      const pinStr = analogReadMatch[1];
      const pin = pinStr.startsWith('A') ? parseInt(pinStr.slice(1)) : parseInt(pinStr);
      // Return stored analog value or simulate a reading
      return this.state.analogValues[pin] ?? Math.floor(Math.random() * 1024);
    }

    // tone(pin, frequency) or tone(pin, frequency, duration)
    // Updated regex to handle array access like melody[i]
    const toneMatch = statement.match(/tone\s*\(\s*([^,]+)\s*,\s*([^,)]+)\s*(?:,\s*([^)]+))?\s*\)/);
    if (toneMatch) {
      const pinExpr = toneMatch[1].trim();
      const freqExpr = toneMatch[2].trim();
      const durExpr = toneMatch[3]?.trim();
      
      const pin = Number(this.evaluateExpression(pinExpr));
      const frequency = Number(this.evaluateExpression(freqExpr));
      const duration = durExpr ? Number(this.evaluateExpression(durExpr)) : undefined;
      
      console.log(`[Arduino] 🎵 tone() raw: pin="${pinExpr}" freq="${freqExpr}" dur="${durExpr}"`);
      console.log(`[Arduino] 🎵 tone() evaluated: pin=${pin} freq=${frequency}Hz dur=${duration}ms`);
      
      // Validate frequency
      if (isNaN(frequency) || frequency <= 0) {
        console.error(`[Arduino] ❌ Invalid frequency: ${frequency}`);
        return 0;
      }
      
      this.state.activeTones[pin] = frequency;
      
      // Play actual audio - call directly
      console.log(`[Arduino] 🔊 Calling playTone(${frequency}, ${duration})...`);
      playTone(frequency, duration)
        .then(() => console.log(`[Arduino] ✅ playTone completed`))
        .catch(e => console.error('[Arduino] ❌ Audio error:', e));
      
      // Notify callback
      if (this.callbacks.onTone) {
        this.callbacks.onTone(pin, frequency, duration);
      }
      
      // Signal pin is active for buzzer UI
      this.state.pinStates[pin] = true;
      this.callbacks.onPinChange(pin, true);
      
      return 0;
    }

    // noTone(pin)
    const noToneMatch = statement.match(/noTone\s*\(\s*(\d+|[A-Za-z_]\w*)\s*\)/);
    if (noToneMatch) {
      const pin = Number(this.evaluateExpression(noToneMatch[1]));
      delete this.state.activeTones[pin];
      console.log(`[Arduino] noTone(${pin}) - stopping sound`);
      
      // Stop the audio
      stopTone();
      
      if (this.callbacks.onNoTone) {
        this.callbacks.onNoTone(pin);
      }
      
      // Signal pin is inactive
      this.state.pinStates[pin] = false;
      this.callbacks.onPinChange(pin, false);
      
      return 0;
    }

    // delay(ms) - handle expressions like delay(noteDuration * 1.3)
    const delayMatch = statement.match(/delay\s*\(\s*([^)]+)\s*\)/);
    if (delayMatch) {
      const delayExpr = delayMatch[1].trim();
      const delayValue = Number(this.evaluateExpression(delayExpr));
      console.log(`[Arduino] delay(${delayExpr}) = ${delayValue}ms`);
      return delayValue;
    }

    // delayMicroseconds(us) - convert to ms
    const delayMicroMatch = statement.match(/delayMicroseconds\s*\(\s*([^)]+)\s*\)/);
    if (delayMicroMatch) {
      return Math.max(1, Number(this.evaluateExpression(delayMicroMatch[1].trim())) / 1000);
    }

    // millis() - return time since start
    if (statement.includes('millis()')) {
      return Date.now() - this.state.lastUpdateTime;
    }

    // Serial.begin(baud)
    if (statement.includes('Serial.begin')) {
      return 0;
    }

    // Serial.print / Serial.println
    const serialMatch = statement.match(/Serial\.(print|println)\s*\(\s*(.+)\s*\)/);
    if (serialMatch) {
      const isLine = serialMatch[1] === 'println';
      let content = serialMatch[2].trim();
      
      // Handle string literals
      if (content.startsWith('"') && content.endsWith('"')) {
        content = content.slice(1, -1);
      } else {
        content = String(this.evaluateExpression(content));
      }
      
      this.callbacks.onSerialPrint(content + (isLine ? '\n' : ''));
      return 0;
    }

    // Variable assignment: var = value or var += value etc
    const assignMatch = statement.match(/(\w+)\s*([+\-*/%]?=)\s*(.+)/);
    if (assignMatch) {
      const [, varName, operator, expr] = assignMatch;
      const newValue = this.evaluateExpression(expr);
      
      if (operator === '=') {
        this.state.variables[varName] = newValue;
      } else if (operator === '+=') {
        this.state.variables[varName] = Number(this.state.variables[varName] || 0) + Number(newValue);
      } else if (operator === '-=') {
        this.state.variables[varName] = Number(this.state.variables[varName] || 0) - Number(newValue);
      } else if (operator === '*=') {
        this.state.variables[varName] = Number(this.state.variables[varName] || 0) * Number(newValue);
      } else if (operator === '/=') {
        this.state.variables[varName] = Number(this.state.variables[varName] || 0) / Number(newValue);
      } else if (operator === '%=') {
        this.state.variables[varName] = Number(this.state.variables[varName] || 0) % Number(newValue);
      }
      return 0;
    }

    // Variable declaration with assignment
    const varDeclMatch = statement.match(/(int|float|long|bool|boolean|unsigned\s+int|unsigned\s+long)\s+(\w+)\s*=\s*(.+)/);
    if (varDeclMatch) {
      const [, , varName, expr] = varDeclMatch;
      this.state.variables[varName] = this.evaluateExpression(expr);
      return 0;
    }

    // Array declaration: int arr[] = {1, 2, 3}
    const arrayMatch = statement.match(/(int|float|long)\s+(\w+)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]+)\}/);
    if (arrayMatch) {
      const [, , varName, values] = arrayMatch;
      this.state.variables[varName] = values.split(',').map(v => Number(this.evaluateExpression(v.trim())));
      return 0;
    }

    // Array access in assignment: var = arr[i]
    const arrayAccessMatch = statement.match(/(\w+)\s*=\s*(\w+)\s*\[\s*(\w+|\d+)\s*\]/);
    if (arrayAccessMatch) {
      const [, varName, arrName, indexExpr] = arrayAccessMatch;
      const arr = this.state.variables[arrName];
      const index = Number(this.evaluateExpression(indexExpr));
      if (Array.isArray(arr) && index >= 0 && index < arr.length) {
        this.state.variables[varName] = arr[index];
      }
      return 0;
    }

    return 0;
  }

  private executeBlock(code: string): number {
    // Split code into statements
    const statements = this.splitStatements(code);
    let totalDelay = 0;

    for (const statement of statements) {
      const delay = this.executeStatement(statement);
      if (delay > 0) {
        totalDelay += delay;
      }
    }

    return totalDelay;
  }

  private splitStatements(code: string): string[] {
    const statements: string[] = [];
    let current = '';
    let braceDepth = 0;
    let inString = false;
    
    for (let i = 0; i < code.length; i++) {
      const char = code[i];
      
      if (char === '"' && code[i-1] !== '\\') {
        inString = !inString;
      }
      
      if (!inString) {
        if (char === '{') braceDepth++;
        if (char === '}') braceDepth--;
        
        if (char === ';' && braceDepth === 0) {
          if (current.trim()) statements.push(current.trim());
          current = '';
          continue;
        }
      }
      
      current += char;
    }
    
    if (current.trim()) statements.push(current.trim());
    return statements;
  }

  public async start(code: string) {
    this.stop();
    this.state = this.getInitialState();
    this.state.isRunning = true;
    
    // Initialize audio for buzzer sounds - wait for it
    try {
      await initializeAudio();
      console.log('[Arduino] ✅ Audio initialized for buzzer');
    } catch (e) {
      console.error('[Arduino] ❌ Failed to initialize audio:', e);
    }
    
    console.log('[Arduino] Starting simulation with code:', code.substring(0, 100) + '...');
    
    if (!this.parseCode(code)) {
      console.error('[Arduino] Failed to parse code');
      return;
    }
    
    console.log('[Arduino] Setup code:', this.setupCode);
    console.log('[Arduino] Loop code:', this.loopCode);

    // Execute setup once
    this.executeBlock(this.setupCode);

    // Start the loop execution
    this.runLoop();
  }

  private runLoop() {
    if (!this.state.isRunning) return;

    const executeOneIteration = () => {
      if (!this.state.isRunning) return;

      // Parse and execute loop with delay handling
      const statements = this.splitStatements(this.loopCode);
      let statementIndex = 0;

      const executeNextStatement = () => {
        if (!this.state.isRunning || statementIndex >= statements.length) {
          // Loop iteration complete, restart
          if (this.state.isRunning) {
            setTimeout(executeOneIteration, 10);
          }
          return;
        }

        const statement = statements[statementIndex];
        statementIndex++;

        const delay = this.executeStatement(statement);
        
        if (delay > 0) {
          // Schedule next statement after delay
          this.delayTimeout = setTimeout(executeNextStatement, delay);
        } else {
          // Execute next statement immediately (but yield to event loop)
          setTimeout(executeNextStatement, 0);
        }
      };

      executeNextStatement();
    };

    executeOneIteration();
  }

  public stop() {
    this.state.isRunning = false;
    if (this.loopInterval) {
      clearInterval(this.loopInterval);
      this.loopInterval = null;
    }
    if (this.delayTimeout) {
      clearTimeout(this.delayTimeout);
      this.delayTimeout = null;
    }
    // Stop any playing tones
    stopTone();
    this.state.activeTones = {};
  }

  public getState(): ArduinoState {
    return { ...this.state };
  }

  public getPinState(pin: number): boolean {
    return this.state.pinStates[pin] ?? false;
  }

  public setPinState(pin: number, value: boolean) {
    this.state.pinStates[pin] = value;
  }

  public setAnalogInput(pin: number, value: number) {
    this.state.analogValues[pin] = Math.min(1023, Math.max(0, value));
  }
}

// Singleton for managing Arduino simulation
let simulatorInstance: ArduinoSimulator | null = null;

export function getArduinoSimulator(callbacks?: SimulationCallbacks): ArduinoSimulator {
  if (!simulatorInstance && callbacks) {
    simulatorInstance = new ArduinoSimulator(callbacks);
  }
  return simulatorInstance!;
}

export function createArduinoSimulator(callbacks: SimulationCallbacks): ArduinoSimulator {
  if (simulatorInstance) {
    simulatorInstance.stop();
  }
  simulatorInstance = new ArduinoSimulator(callbacks);
  return simulatorInstance;
}
