# ELabs - Circuit Designer & Simulator

## 📋 Project Overview

**ELabs** is a comprehensive web-based circuit design and simulation platform that enables users to create, simulate, and learn about electronic circuits interactively. The application combines traditional drag-and-drop circuit building with cutting-edge AI-powered circuit generation, making electronics accessible to beginners while providing powerful tools for advanced users.

---

## 🎯 Problem Statement

### The Challenge

1. **Accessibility Barriers**: Traditional circuit design software (like Multisim, Proteus, or LTSpice) requires expensive licenses, steep learning curves, and desktop installation, limiting access for students and hobbyists.

2. **Learning Gap**: Electronics education often relies on theoretical concepts without practical hands-on experience. Physical components are costly, and mistakes can damage expensive equipment.

3. **Design Complexity**: Creating circuits from scratch requires deep knowledge of component specifications, connections, and electrical principles that beginners may not possess.

4. **Prototyping Limitations**: Testing circuit ideas before physical implementation is time-consuming, requiring manual breadboard assembly and debugging.

5. **Arduino Development Barriers**: Learning microcontroller programming requires both hardware investment and understanding of electronics simultaneously.

---

## ✅ Solution

ELabs addresses these challenges with an integrated, browser-based solution:

### 1. **Zero-Setup Circuit Design**
- Web-based application accessible from any browser
- No installation or licenses required
- Intuitive drag-and-drop interface for circuit building

### 2. **AI-Powered Circuit Generation**
- Describe circuits in natural language (e.g., "Create an LED blink circuit with Arduino")
- Groq AI generates complete circuit layouts with proper component placement and wiring
- Eliminates the need for deep electronics knowledge to start designing

### 3. **Real-Time Simulation**
- Interactive simulation showing voltage, current, and power flow
- Visual feedback with glowing LEDs, active switches, and animated wires
- Safe environment to experiment without risk of damaging components

### 4. **Arduino Integration**
- Built-in Arduino Uno simulation with code editor
- Write and test Arduino sketches without physical hardware
- Buzzer sound support using Web Audio API for realistic feedback

### 5. **Educational Features**
- Component library with 25+ electronic components
- Real-time circuit logging and debugging tools
- Export circuits as images or detailed documentation

---

## 🛠️ Tech Stack

### Frontend

| Technology | Purpose |
|------------|---------|
| **React 18** | Core UI framework with modern hooks and concurrent features |
| **TypeScript** | Type-safe JavaScript for robust, maintainable code |
| **Vite** | Lightning-fast build tool and development server |
| **Tailwind CSS** | Utility-first CSS framework for rapid styling |
| **shadcn/ui** | Premium accessible component library (Radix UI based) |
| **React Router** | Client-side routing and navigation |
| **TanStack Query** | Server state management and data fetching |
| **Recharts** | Charting library for data visualization |
| **html2canvas** | Circuit export to image functionality |
| **Web Audio API** | Buzzer and audio simulation support |
| **Sonner** | Toast notifications for user feedback |
| **Zod** | Schema validation for forms and data |
| **Lucide React** | Beautiful, consistent icon set |

### Backend

| Technology | Purpose |
|------------|---------|
| **Python 3.10+** | Backend programming language |
| **FastAPI** | High-performance async web framework |
| **Uvicorn** | ASGI server for production deployment |
| **Motor** | Async MongoDB driver for database operations |
| **MongoDB** | NoSQL database for storing circuits and projects |
| **Groq AI** | Free LLM API for AI circuit generation |
| **Pydantic** | Data validation using Python type hints |
| **python-dotenv** | Environment variable management |
| **httpx** | Modern async HTTP client |

### Infrastructure & DevOps

| Technology | Purpose |
|------------|---------|
| **Supabase** | Backend-as-a-Service for authentication and storage |
| **MongoDB Atlas** | Cloud database hosting (optional) |
| **ESLint** | Code linting and quality enforcement |
| **PostCSS** | CSS transformation and optimization |

---

## 🔌 Supported Components

### Power & Sources
- Battery (Configurable voltage)
- Pulse Generator

### Basic Components
- Resistor (Configurable resistance)
- Capacitor (Configurable capacitance)
- Inductor
- Diode
- LED (Multiple colors: Red, Green, Blue, Yellow, White)

### Active Components
- NPN Transistor
- PNP Transistor
- Relay

### ICs & Logic
- Arduino Uno (Full simulation with code editor)
- 555 Timer IC
- Op-Amp IC
- Logic Gates: AND, OR, NOT, NAND, NOR, XOR

### Input/Output
- Switch (Toggle on click)
- Buzzer (Audio output)
- Potentiometer

### Measurement
- Voltmeter
- Ammeter

### Prototyping
- Breadboard (Full hole matrix)
- Wire (Multiple colors: Red, Black, Blue, Green, Yellow)

---

## ✨ Key Features

| Feature | Description |
|---------|-------------|
| **Drag & Drop Design** | Intuitive component placement with real-time preview |
| **Wire Connections** | Color-coded wires with smart routing |
| **Real-Time Simulation** | Live voltage/current calculations and visual feedback |
| **AI Circuit Generation** | Natural language to circuit conversion |
| **Arduino Simulation** | Built-in code editor with execution support |
| **Pan & Zoom** | Navigate large circuits with mouse/touch controls |
| **Component Properties** | Double-click to edit component values |
| **Export Options** | Save as JPG image or detailed notes document |
| **Circuit Logging** | Real-time debugging and event tracking |
| **Responsive Design** | Works on desktop and tablet devices |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                         │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────────────┐  │
│  │ Circuit Canvas│ │ Component Lib │ │ AI Prompt Interface   │  │
│  │ (SVG Rendering)│ │ (Drag Source) │ │ (Natural Language)    │  │
│  └───────────────┘ └───────────────┘ └───────────────────────┘  │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────────────┐  │
│  │ Simulation    │ │ Arduino Code  │ │ Export & Logging      │  │
│  │ Engine        │ │ Editor        │ │ Module                │  │
│  └───────────────┘ └───────────────┘ └───────────────────────┘  │
└──────────────────────────────┬──────────────────────────────────┘
                               │ HTTP/REST
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                       Backend (FastAPI)                          │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────────────┐  │
│  │ Circuit API   │ │ AI Generation │ │ Project Management    │  │
│  │ Endpoints     │ │ (Groq LLM)    │ │ (CRUD Operations)     │  │
│  └───────────────┘ └───────────────┘ └───────────────────────┘  │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Database (MongoDB)                       │
│  ┌───────────────┐ ┌───────────────┐ ┌───────────────────────┐  │
│  │ Circuits      │ │ Components    │ │ User Projects         │  │
│  │ Collection    │ │ Collection    │ │ Collection            │  │
│  └───────────────┘ └───────────────┘ └───────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Use Cases

### 1. **Education**
- Schools and universities can use ELabs for electronics courses
- Students can experiment without expensive lab equipment
- Teachers can create and share circuit examples

### 2. **Hobbyists & Makers**
- Prototype circuits before physical assembly
- Learn Arduino programming without hardware
- Test ideas quickly and iterate designs

### 3. **Professional Prototyping**
- Quick proof-of-concept circuit design
- Documentation and sharing with team members
- Client presentations with visual simulations

### 4. **STEM Outreach**
- Introduce electronics to beginners
- AI-assisted learning lowers entry barriers
- Gamified approach to circuit building

---

## 📊 Benefits Summary

| Benefit | Traditional Tools | ELabs |
|---------|-------------------|-------|
| **Cost** | $100-$1000+ licenses | Free |
| **Setup** | Download & Install | Browser-based |
| **Learning Curve** | Steep | Intuitive |
| **AI Assistance** | None | Built-in |
| **Arduino Support** | Separate tools | Integrated |
| **Collaboration** | File sharing | Web sharing |
| **Accessibility** | Desktop only | Any device |

---

## ⚠️ Challenges & Mitigations

### 1. **Real-Time Circuit Simulation Performance**
| Challenge | Mitigation |
|-----------|------------|
| Calculating voltage, current, and power across complex circuits with many components in real-time can cause UI lag | Implemented optimized graph traversal algorithms, used React's `useMemo` and `useCallback` hooks to prevent unnecessary recalculations, and debounced simulation updates for smoother performance |

### 2. **AI-Generated Circuit Accuracy**
| Challenge | Mitigation |
|-----------|------------|
| LLM outputs can be inconsistent, producing invalid component placements, overlapping wires, or electrically incorrect circuits | Designed strict JSON schema validation with Zod, implemented post-processing to validate and correct component positions, and added fallback error handling with user-friendly messages |

### 3. **Arduino Code Simulation in Browser**
| Challenge | Mitigation |
|-----------|------------|
| Simulating Arduino C++ code in a JavaScript environment without actual hardware is inherently complex | Built a custom Arduino simulator (`arduinoSimulator.ts`) that interprets common Arduino functions (`pinMode`, `digitalWrite`, `analogRead`, `delay`) and maps them to virtual pin states in the circuit |

### 4. **Cross-Browser Audio Support for Buzzer**
| Challenge | Mitigation |
|-----------|------------|
| Web Audio API behaves differently across browsers, and autoplay policies can block audio without user interaction | Created an `audioContext.ts` utility that initializes audio context on first user interaction, handles browser-specific quirks, and gracefully degrades when audio is unavailable |

### 5. **Complex Wire Routing & Rendering**
| Challenge | Mitigation |
|-----------|------------|
| Drawing wires between components with proper paths, avoiding overlaps, and maintaining visual clarity at different zoom levels | Implemented SVG-based wire rendering with smart path calculations, color-coded wires for easy identification, and dynamic stroke widths that scale appropriately with zoom |

### 6. **State Management for Large Circuits**
| Challenge | Mitigation |
|-----------|------------|
| Managing state for hundreds of components, wires, and simulation data without performance degradation | Used efficient React state patterns with `useReducer` for complex state, implemented selective re-rendering strategies, and structured data for O(1) component lookups |

### 7. **Canvas Pan & Zoom Interactions**
| Challenge | Mitigation |
|-----------|------------|
| Handling simultaneous drag-to-pan, scroll-to-zoom, and component drag-and-drop without conflicting interactions | Implemented distinct interaction modes, used pointer event capture for smooth panning, and added boundary constraints to prevent losing the circuit view |

### 8. **Component Connection Point Detection**
| Challenge | Mitigation |
|-----------|------------|
| Accurately detecting connection points on components of varying sizes and shapes for wire attachment | Defined precise connection point coordinates for each component type, implemented snap-to-grid functionality, and added visual indicators during wire creation |

### 9. **Export Quality at Different Resolutions**
| Challenge | Mitigation |
|-----------|------------|
| Exporting circuit images using `html2canvas` can result in blurry or incomplete captures, especially for large circuits | Configured high-DPI rendering options, implemented canvas scaling before capture, and added background fill for consistent export appearance |

### 10. **API Rate Limiting & Error Handling**
| Challenge | Mitigation |
|-----------|------------|
| Groq AI API has rate limits that can interrupt user workflow during AI circuit generation | Implemented request throttling, added retry logic with exponential backoff, cached successful responses, and provided clear user feedback during API delays |

---

## 🔮 Future Roadmap

- [ ] User authentication and cloud project storage
- [ ] Collaborative real-time circuit editing
- [ ] More advanced simulation algorithms (AC analysis, transient)
- [ ] PCB layout generation from circuit designs
- [ ] Component marketplace and custom component creation
- [ ] Mobile app version
- [ ] Integration with physical Arduino boards via Web Serial API

---

## 📄 License

This project is designed for educational purposes and open-source contribution.

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues, feature requests, or pull requests.

---

*Built with ❤️ for electronics enthusiasts, students, and makers everywhere.*
