from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
import json
import re

# Optional MongoDB support
try:
    from motor.motor_asyncio import AsyncIOMotorClient
    MOTOR_AVAILABLE = True
except ImportError:
    MOTOR_AVAILABLE = False
    print("Motor not installed (MongoDB optional)")

try:
    from groq import Groq
    GROQ_AVAILABLE = True
except ImportError:
    GROQ_AVAILABLE = False
    print("Groq not installed. Run: pip install groq")


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection (optional - for status checks)
mongo_url = os.environ.get('MONGO_URL', '')
db = None
if mongo_url and MOTOR_AVAILABLE:
    try:
        client = AsyncIOMotorClient(mongo_url)
        db = client[os.environ.get('DB_NAME', 'elabs')]
        print("MongoDB connected successfully")
    except Exception as e:
        print(f"MongoDB connection failed (optional): {e}")
        db = None
else:
    print("MongoDB not configured (optional feature)")

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

# Root endpoint for testing
@app.get("/")
async def app_root():
    return {"message": "Circuit Designer Backend API", "status": "running", "endpoints": ["/api/generate-circuit"]}

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "API is running"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    
    if db is not None:
        # Convert to dict and serialize datetime to ISO string for MongoDB
        doc = status_obj.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        _ = await db.status_checks.insert_one(doc)
    
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    if db is None:
        return []
    
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return status_checks


# Circuit Generation Models and Endpoint
class CircuitGenerateRequest(BaseModel):
    prompt: str

class CircuitGenerateResponse(BaseModel):
    components: List[Dict[str, Any]]
    wires: List[Dict[str, Any]]
    explanation: Optional[str] = None
    error: Optional[str] = None


def analyze_prompt(prompt: str) -> Dict[str, Any]:
    """Analyze user prompt to determine required components and circuit type"""
    lower = prompt.lower()
    
    analysis = {
        "needs_arduino": any(w in lower for w in ["arduino", "microcontroller", "program", "code", "pwm", "digital", "analog pin"]),
        "needs_555": any(w in lower for w in ["555", "timer", "oscillator", "astable", "monostable", "pulse"]),
        "needs_transistor": any(w in lower for w in ["transistor", "amplif", "npn", "pnp", "switch high", "motor"]),
        "needs_opamp": any(w in lower for w in ["op-amp", "opamp", "amplifier", "comparator", "buffer", "gain"]),
        "needs_capacitor": any(w in lower for w in ["capacitor", "filter", "smooth", "timing", "delay", "rc"]),
        "needs_inductor": any(w in lower for w in ["inductor", "coil", "choke", "lc", "rl circuit"]),
        "needs_potentiometer": any(w in lower for w in ["potentiometer", "variable", "dim", "adjust", "volume", "brightness control"]),
        "needs_relay": any(w in lower for w in ["relay", "isolat", "high power", "ac load"]),
        "needs_transformer": any(w in lower for w in ["transformer", "step up", "step down", "ac"]),
        "needs_diode": any(w in lower for w in ["diode", "rectif", "protect", "reverse"]),
        "needs_switch": any(w in lower for w in ["switch", "button", "toggle", "on off", "control"]),
        "needs_buzzer": any(w in lower for w in ["buzzer", "sound", "alarm", "beep", "tone", "speaker"]),
        "needs_led": any(w in lower for w in ["led", "light", "blink", "flash", "indicator", "display"]),
        "needs_logic": any(w in lower for w in ["and gate", "or gate", "not gate", "nand", "nor", "xor", "logic", "boolean"]),
        "needs_meter": any(w in lower for w in ["voltmeter", "ammeter", "measure", "meter"]),
    }
    
    # Determine circuit complexity
    component_count = sum(1 for v in analysis.values() if v)
    analysis["is_simple"] = component_count <= 2
    analysis["is_complex"] = component_count > 3
    
    return analysis


CIRCUIT_SYSTEM_PROMPT = """You are an expert circuit designer. Create working circuits based on user requests.

CRITICAL RULES:
1. "LED" or "light" or "blink" ALWAYS means: LED component + resistor (for current limiting)
2. "buzzer" or "sound" means: buzzer component
3. Every LED MUST have a resistor (220-330Ω) - this is required, not optional
4. All components must have: id, type, position, rotation, properties, connections

AVAILABLE COMPONENTS:
- battery: Terminals: pos, neg
- led: Terminals: anode, cathode. ALWAYS needs a resistor!
- resistor: Terminals: in, out
- buzzer: Terminals: pos, neg
- switch: Terminals: in, out. Properties: {"closed": false}
- capacitor: Terminals: in, out
- arduino-uno: Terminals: 5v, gnd1, gnd2, gnd3, d0-d13, a0-a5

COMPONENT FORMAT (REQUIRED):
{"id":"comp1","type":"led","position":{"x":380,"y":210},"rotation":0,"properties":{"color":"red"},"connections":[]}

WIRE FORMAT (REQUIRED):
{"id":"w1","fromComponentId":"arduino1","fromTerminal":"d13","toComponentId":"r1","toTerminal":"in","color":"red","points":[],"isComplete":true}

STANDARD ARDUINO + LED CIRCUIT:
{
  "components": [
    {"id":"arduino1","type":"arduino-uno","position":{"x":60,"y":60},"rotation":0,"properties":{"code":"void setup() {\\n  pinMode(13, OUTPUT);\\n}\\n\\nvoid loop() {\\n  digitalWrite(13, HIGH);\\n  delay(1000);\\n  digitalWrite(13, LOW);\\n  delay(1000);\\n}","isRunning":false},"connections":[]},
    {"id":"r1","type":"resistor","position":{"x":320,"y":200},"rotation":0,"properties":{"resistance":220},"connections":[]},
    {"id":"led1","type":"led","position":{"x":480,"y":175},"rotation":0,"properties":{"color":"red"},"connections":[]}
  ],
  "wires": [
    {"id":"w1","fromComponentId":"arduino1","fromTerminal":"d13","toComponentId":"r1","toTerminal":"in","color":"yellow","points":[],"isComplete":true},
    {"id":"w2","fromComponentId":"r1","fromTerminal":"out","toComponentId":"led1","toTerminal":"anode","color":"yellow","points":[],"isComplete":true},
    {"id":"w3","fromComponentId":"led1","fromTerminal":"cathode","toComponentId":"arduino1","toTerminal":"gnd3","color":"black","points":[],"isComplete":true}
  ],
  "explanation":"Arduino blinks LED on pin 13"
}

STANDARD ARDUINO + BUZZER CIRCUIT:
{
  "components": [
    {"id":"arduino1","type":"arduino-uno","position":{"x":60,"y":60},"rotation":0,"properties":{"code":"void setup() {\\n  pinMode(8, OUTPUT);\\n}\\n\\nvoid loop() {\\n  tone(8, 1000, 500);\\n  delay(1000);\\n}","isRunning":false},"connections":[]},
    {"id":"buzzer1","type":"buzzer","position":{"x":320,"y":180},"rotation":0,"properties":{"frequency":1000},"connections":[]}
  ],
  "wires": [
    {"id":"w1","fromComponentId":"arduino1","fromTerminal":"d8","toComponentId":"buzzer1","toTerminal":"pos","color":"orange","points":[],"isComplete":true},
    {"id":"w2","fromComponentId":"buzzer1","fromTerminal":"neg","toComponentId":"arduino1","toTerminal":"gnd3","color":"black","points":[],"isComplete":true}
  ],
  "explanation":"Arduino plays tone on buzzer"
}

Return ONLY valid JSON. No markdown code blocks. No explanations outside JSON."""


def get_fallback_circuit(prompt: str) -> Dict[str, Any]:
    """Return a template circuit when AI is not available"""
    lower_prompt = prompt.lower()
    
    # LED blink with Arduino
    if ('led' in lower_prompt or 'blink' in lower_prompt) and 'arduino' in lower_prompt:
        return {
            "components": [
                {"id": "arduino1", "type": "arduino-uno", "position": {"x": 60, "y": 60}, "rotation": 0, "properties": {"code": "void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}", "isRunning": False}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 320, "y": 260}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 460, "y": 235}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "arduino1", "fromTerminal": "d13", "toComponentId": "r1", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "arduino1", "toTerminal": "gnd3", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "Arduino blinks LED on pin 13 with 220 ohm current-limiting resistor."
        }
    
    # Simple LED with battery
    if 'led' in lower_prompt and ('battery' in lower_prompt or 'simple' in lower_prompt):
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 150}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 220, "y": 130}, "rotation": 0, "properties": {"resistance": 330}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 380, "y": 105}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "r1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "Simple LED circuit with 9V battery and 330 ohm resistor."
        }
    
    # Buzzer with Arduino - simple direct connection
    if 'buzzer' in lower_prompt and 'arduino' in lower_prompt:
        return {
            "components": [
                {"id": "arduino1", "type": "arduino-uno", "position": {"x": 60, "y": 60}, "rotation": 0, "properties": {"code": "void setup() {\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  tone(8, 1000, 500);\n  delay(1000);\n}", "isRunning": False}, "connections": []},
                {"id": "buzzer1", "type": "buzzer", "position": {"x": 320, "y": 180}, "rotation": 0, "properties": {"frequency": 1000}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "arduino1", "fromTerminal": "d8", "toComponentId": "buzzer1", "toTerminal": "pos", "color": "orange", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "buzzer1", "fromTerminal": "neg", "toComponentId": "arduino1", "toTerminal": "gnd3", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "Simple Arduino + Buzzer circuit. Pin D8 controls the buzzer. The code plays a 1000Hz tone."
        }
    
    # Just buzzer (check before combined patterns)
    if 'buzzer' in lower_prompt and 'arduino' not in lower_prompt and 'battery' not in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 150}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "buzzer1", "type": "buzzer", "position": {"x": 220, "y": 130}, "rotation": 0, "properties": {"frequency": 1000}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "buzzer1", "toTerminal": "pos", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "buzzer1", "fromTerminal": "neg", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "Simple buzzer circuit with battery. Click Run to hear the buzzer."
        }
    
    # Traffic light
    if 'traffic' in lower_prompt and 'light' in lower_prompt:
        return {
            "components": [
                {"id": "arduino1", "type": "arduino-uno", "position": {"x": 60, "y": 60}, "rotation": 0, "properties": {"code": "int red = 13;\nint yellow = 12;\nint green = 11;\n\nvoid setup() {\n  pinMode(red, OUTPUT);\n  pinMode(yellow, OUTPUT);\n  pinMode(green, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(red, HIGH);\n  delay(3000);\n  digitalWrite(red, LOW);\n  digitalWrite(green, HIGH);\n  delay(3000);\n  digitalWrite(green, LOW);\n  digitalWrite(yellow, HIGH);\n  delay(1000);\n  digitalWrite(yellow, LOW);\n}", "isRunning": False}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 320, "y": 80}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "r2", "type": "resistor", "position": {"x": 320, "y": 180}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "r3", "type": "resistor", "position": {"x": 320, "y": 280}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 480, "y": 55}, "rotation": 0, "properties": {"color": "red"}, "connections": []},
                {"id": "led2", "type": "led", "position": {"x": 480, "y": 155}, "rotation": 0, "properties": {"color": "yellow"}, "connections": []},
                {"id": "led3", "type": "led", "position": {"x": 480, "y": 255}, "rotation": 0, "properties": {"color": "green"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "arduino1", "fromTerminal": "d13", "toComponentId": "r1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "arduino1", "fromTerminal": "d12", "toComponentId": "r2", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "r2", "fromTerminal": "out", "toComponentId": "led2", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "arduino1", "fromTerminal": "d11", "toComponentId": "r3", "toTerminal": "in", "color": "green", "points": [], "isComplete": True},
                {"id": "w6", "fromComponentId": "r3", "fromTerminal": "out", "toComponentId": "led3", "toTerminal": "anode", "color": "green", "points": [], "isComplete": True},
                {"id": "w7", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "arduino1", "toTerminal": "gnd3", "color": "black", "points": [], "isComplete": True},
                {"id": "w8", "fromComponentId": "led2", "fromTerminal": "cathode", "toComponentId": "arduino1", "toTerminal": "gnd3", "color": "black", "points": [], "isComplete": True},
                {"id": "w9", "fromComponentId": "led3", "fromTerminal": "cathode", "toComponentId": "arduino1", "toTerminal": "gnd3", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "Traffic light with Red, Yellow, Green LEDs on Arduino pins 13, 12, 11. Press Run to start the sequence."
        }
    
    # Switch-controlled LED
    if 'switch' in lower_prompt and 'led' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 150}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "sw1", "type": "switch", "position": {"x": 220, "y": 130}, "rotation": 0, "properties": {"closed": False}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 380, "y": 130}, "rotation": 0, "properties": {"resistance": 330}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 540, "y": 105}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "sw1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "sw1", "fromTerminal": "out", "toComponentId": "r1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "red", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "LED circuit with switch control. Click the switch to toggle the LED on/off, then press Run to simulate."
        }
    
    # 555 Timer LED Flasher
    if '555' in lower_prompt or 'flash' in lower_prompt or 'blink' in lower_prompt and 'timer' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 100}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "ic555", "type": "ic-555", "position": {"x": 200, "y": 80}, "rotation": 0, "properties": {}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 320, "y": 60}, "rotation": 0, "properties": {"resistance": 1000}, "connections": []},
                {"id": "r2", "type": "resistor", "position": {"x": 320, "y": 120}, "rotation": 0, "properties": {"resistance": 10000}, "connections": []},
                {"id": "c1", "type": "capacitor", "position": {"x": 320, "y": 180}, "rotation": 0, "properties": {"capacitance": 10}, "connections": []},
                {"id": "r3", "type": "resistor", "position": {"x": 400, "y": 100}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 520, "y": 75}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "ic555", "toTerminal": "vcc", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "ic555", "fromTerminal": "output", "toComponentId": "r3", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "r3", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "ic555", "fromTerminal": "gnd", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "555 Timer in astable mode creates a flashing LED. R1, R2, and C1 control the flash rate."
        }
    
    # Transistor switch circuit
    if 'transistor' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 100}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 180, "y": 80}, "rotation": 0, "properties": {"resistance": 10000}, "connections": []},
                {"id": "q1", "type": "transistor-npn", "position": {"x": 300, "y": 80}, "rotation": 0, "properties": {"type": "NPN", "gain": 100}, "connections": []},
                {"id": "r2", "type": "resistor", "position": {"x": 400, "y": 60}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 520, "y": 35}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "r1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "q1", "toTerminal": "base", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "r2", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "r2", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "red", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "q1", "toTerminal": "collector", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w6", "fromComponentId": "q1", "fromTerminal": "emitter", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "NPN transistor as a switch. Base current through R1 controls LED current through collector."
        }
    
    # Capacitor filter circuit
    if 'capacitor' in lower_prompt or 'filter' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 100}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 180, "y": 80}, "rotation": 0, "properties": {"resistance": 1000}, "connections": []},
                {"id": "c1", "type": "capacitor", "position": {"x": 300, "y": 100}, "rotation": 0, "properties": {"capacitance": 100}, "connections": []},
                {"id": "r2", "type": "resistor", "position": {"x": 400, "y": 80}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 520, "y": 55}, "rotation": 0, "properties": {"color": "green"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "r1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "c1", "toTerminal": "pos", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "c1", "fromTerminal": "pos", "toComponentId": "r2", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "r2", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True},
                {"id": "w6", "fromComponentId": "c1", "fromTerminal": "neg", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "RC low-pass filter circuit. Capacitor smooths voltage variations. LED shows filtered output."
        }
    
    # Potentiometer LED dimmer
    if 'potentiometer' in lower_prompt or 'dim' in lower_prompt or 'variable' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 100}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "pot1", "type": "potentiometer", "position": {"x": 180, "y": 80}, "rotation": 0, "properties": {"resistance": 10000}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 300, "y": 80}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 420, "y": 55}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "pot1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "pot1", "fromTerminal": "wiper", "toComponentId": "r1", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "pot1", "fromTerminal": "out", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "LED brightness controlled by potentiometer. Turn the pot to dim/brighten the LED."
        }
    
    # Relay circuit
    if 'relay' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 100}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "sw1", "type": "switch", "position": {"x": 180, "y": 80}, "rotation": 0, "properties": {"closed": False}, "connections": []},
                {"id": "relay1", "type": "relay", "position": {"x": 300, "y": 80}, "rotation": 0, "properties": {}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 440, "y": 60}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 560, "y": 35}, "rotation": 0, "properties": {"color": "green"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "sw1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "sw1", "fromTerminal": "out", "toComponentId": "relay1", "toTerminal": "coil-pos", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "relay1", "fromTerminal": "coil-neg", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "relay1", "toTerminal": "common", "color": "red", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "relay1", "fromTerminal": "no", "toComponentId": "r1", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w6", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w7", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "Relay switch circuit. Switch activates relay coil, which connects LED circuit through NO contact."
        }
    
    # Inductor circuit
    if 'inductor' in lower_prompt or 'coil' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 100}, "rotation": 0, "properties": {"voltage": 9}, "connections": []},
                {"id": "sw1", "type": "switch", "position": {"x": 180, "y": 80}, "rotation": 0, "properties": {"closed": False}, "connections": []},
                {"id": "l1", "type": "inductor", "position": {"x": 300, "y": 80}, "rotation": 0, "properties": {"inductance": 100}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 420, "y": 80}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 540, "y": 55}, "rotation": 0, "properties": {"color": "blue"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "sw1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "sw1", "fromTerminal": "out", "toComponentId": "l1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "l1", "fromTerminal": "out", "toComponentId": "r1", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "RL circuit with inductor. Inductor resists sudden current changes, LED lights up gradually."
        }
    
    # Logic gate circuit
    if 'and' in lower_prompt or 'or' in lower_prompt or 'gate' in lower_prompt or 'logic' in lower_prompt:
        return {
            "components": [
                {"id": "bat1", "type": "battery", "position": {"x": 60, "y": 120}, "rotation": 0, "properties": {"voltage": 5}, "connections": []},
                {"id": "sw1", "type": "switch", "position": {"x": 180, "y": 60}, "rotation": 0, "properties": {"closed": False}, "connections": []},
                {"id": "sw2", "type": "switch", "position": {"x": 180, "y": 140}, "rotation": 0, "properties": {"closed": False}, "connections": []},
                {"id": "gate1", "type": "gate-and", "position": {"x": 320, "y": 90}, "rotation": 0, "properties": {}, "connections": []},
                {"id": "r1", "type": "resistor", "position": {"x": 440, "y": 90}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
                {"id": "led1", "type": "led", "position": {"x": 560, "y": 65}, "rotation": 0, "properties": {"color": "green"}, "connections": []}
            ],
            "wires": [
                {"id": "w1", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "sw1", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w2", "fromComponentId": "bat1", "fromTerminal": "pos", "toComponentId": "sw2", "toTerminal": "in", "color": "red", "points": [], "isComplete": True},
                {"id": "w3", "fromComponentId": "sw1", "fromTerminal": "out", "toComponentId": "gate1", "toTerminal": "in1", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w4", "fromComponentId": "sw2", "fromTerminal": "out", "toComponentId": "gate1", "toTerminal": "in2", "color": "yellow", "points": [], "isComplete": True},
                {"id": "w5", "fromComponentId": "gate1", "fromTerminal": "out", "toComponentId": "r1", "toTerminal": "in", "color": "green", "points": [], "isComplete": True},
                {"id": "w6", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "green", "points": [], "isComplete": True},
                {"id": "w7", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "bat1", "toTerminal": "neg", "color": "black", "points": [], "isComplete": True}
            ],
            "explanation": "AND gate logic circuit. LED lights only when BOTH switches are ON (closed)."
        }
    
    # Default: Arduino LED blink
    return {
        "components": [
            {"id": "arduino1", "type": "arduino-uno", "position": {"x": 60, "y": 60}, "rotation": 0, "properties": {"code": "void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}", "isRunning": False}, "connections": []},
            {"id": "r1", "type": "resistor", "position": {"x": 320, "y": 260}, "rotation": 0, "properties": {"resistance": 220}, "connections": []},
            {"id": "led1", "type": "led", "position": {"x": 460, "y": 235}, "rotation": 0, "properties": {"color": "red"}, "connections": []}
        ],
        "wires": [
            {"id": "w1", "fromComponentId": "arduino1", "fromTerminal": "d13", "toComponentId": "r1", "toTerminal": "in", "color": "yellow", "points": [], "isComplete": True},
            {"id": "w2", "fromComponentId": "r1", "fromTerminal": "out", "toComponentId": "led1", "toTerminal": "anode", "color": "yellow", "points": [], "isComplete": True},
            {"id": "w3", "fromComponentId": "led1", "fromTerminal": "cathode", "toComponentId": "arduino1", "toTerminal": "gnd3", "color": "black", "points": [], "isComplete": True}
        ],
        "explanation": "Default: Arduino LED blink circuit."
    }


@api_router.post("/generate-circuit", response_model=CircuitGenerateResponse)
async def generate_circuit(request: CircuitGenerateRequest):
    """Generate a circuit design using AI or fallback templates"""
    prompt = request.prompt
    
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required")
    
    logger.info(f"Generating circuit for prompt: {prompt}")
    
    # Analyze the prompt to understand what's needed
    analysis = analyze_prompt(prompt)
    logger.info(f"Prompt analysis: {analysis}")
    
    # For simple, well-known circuit patterns, use templates directly (more reliable)
    lower_prompt = prompt.lower()
    
    # Check for common patterns that work better with templates
    is_simple_arduino_led = analysis["needs_arduino"] and analysis["needs_led"] and not analysis["needs_buzzer"]
    is_simple_arduino_buzzer = analysis["needs_arduino"] and analysis["needs_buzzer"] and not analysis["needs_led"]
    is_simple_battery_led = not analysis["needs_arduino"] and analysis["needs_led"] and ('battery' in lower_prompt or 'simple' in lower_prompt)
    
    # Use templates for simple common circuits (they're more reliable)
    if is_simple_arduino_led or is_simple_arduino_buzzer or is_simple_battery_led:
        logger.info("Using template for common circuit pattern")
        fallback = get_fallback_circuit(prompt)
        return CircuitGenerateResponse(
            components=fallback['components'],
            wires=fallback['wires'],
            explanation=fallback.get('explanation', 'Generated from template')
        )
    
    # Build a more specific instruction based on analysis
    requirements = []
    if analysis["needs_555"]:
        requirements.append("MUST use ic-555 timer chip")
    if analysis["needs_transistor"]:
        requirements.append("MUST use transistor-npn or transistor-pnp")
    if analysis["needs_opamp"]:
        requirements.append("MUST use ic-opamp")
    if analysis["needs_capacitor"]:
        requirements.append("MUST include capacitor(s)")
    if analysis["needs_inductor"]:
        requirements.append("MUST include inductor(s)")
    if analysis["needs_potentiometer"]:
        requirements.append("MUST use potentiometer for variable control")
    if analysis["needs_relay"]:
        requirements.append("MUST use relay for switching")
    if analysis["needs_buzzer"]:
        requirements.append("MUST include buzzer for sound")
    if analysis["needs_switch"]:
        requirements.append("MUST include switch for control")
    if analysis["needs_logic"]:
        requirements.append("MUST use logic gates (gate-and, gate-or, gate-not, etc.)")
    if analysis["needs_arduino"]:
        requirements.append("MUST use arduino-uno microcontroller")
    if analysis["needs_led"]:
        requirements.append("MUST include LED with resistor")
    
    req_text = "\n".join(f"- {r}" for r in requirements) if requirements else "Use appropriate components for this circuit type."
    
    # Try Groq API first
    groq_api_key = os.environ.get('GROQ_API_KEY')
    
    if GROQ_AVAILABLE and groq_api_key:
        try:
            client = Groq(api_key=groq_api_key)
            
            user_prompt = f"""Create a circuit for: "{prompt}"

REQUIREMENTS:
{req_text}

Return ONLY the JSON object with components, wires, and explanation. No markdown."""
            
            chat_completion = client.chat.completions.create(
                messages=[
                    {"role": "system", "content": CIRCUIT_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt}
                ],
                model="llama-3.3-70b-versatile",
                temperature=0.3,  # Lower temperature for more consistent results
                max_tokens=4096,
            )
            
            content = chat_completion.choices[0].message.content
            logger.info(f"AI Response: {content}")
            
            # Clean up the response
            clean_content = content.strip()
            clean_content = re.sub(r'^```json\s*', '', clean_content)
            clean_content = re.sub(r'^```\s*', '', clean_content)
            clean_content = re.sub(r'\s*```$', '', clean_content)
            clean_content = clean_content.strip()
            
            circuit_data = json.loads(clean_content)
            
            # Validate structure
            if not circuit_data.get('components') or not isinstance(circuit_data['components'], list):
                raise ValueError("Invalid circuit structure")
            
            # Validate that required components are present
            component_types = [c.get('type', '') for c in circuit_data['components']]
            
            if analysis["needs_555"] and 'ic-555' not in component_types:
                logger.warning("555 timer required but not in AI response, using fallback")
                raise ValueError("Missing required 555 timer")
            
            if analysis["needs_transistor"] and not any('transistor' in t for t in component_types):
                logger.warning("Transistor required but not in AI response, using fallback")
                raise ValueError("Missing required transistor")
            
            if 'wires' not in circuit_data:
                circuit_data['wires'] = []
            
            # Post-process components to ensure proper properties
            for comp in circuit_data['components']:
                # Ensure switch has closed property
                if comp.get('type') == 'switch':
                    if 'properties' not in comp:
                        comp['properties'] = {}
                    if 'closed' not in comp['properties']:
                        comp['properties']['closed'] = False
                
                # Ensure all components have properties and connections
                if 'properties' not in comp:
                    comp['properties'] = {}
                if 'connections' not in comp:
                    comp['connections'] = []
            
            # Ensure all wires have isComplete flag
            for wire in circuit_data['wires']:
                wire['isComplete'] = True
                if 'points' not in wire:
                    wire['points'] = []
            
            return CircuitGenerateResponse(
                components=circuit_data['components'],
                wires=circuit_data['wires'],
                explanation=circuit_data.get('explanation')
            )
            
        except Exception as e:
            logger.error(f"Groq API error: {e}")
            # Fall through to template fallback
    
    # Fallback to templates
    logger.info("Using template fallback")
    fallback = get_fallback_circuit(prompt)
    return CircuitGenerateResponse(
        components=fallback['components'],
        wires=fallback['wires'],
        explanation=fallback.get('explanation', 'Generated from local template')
    )

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()