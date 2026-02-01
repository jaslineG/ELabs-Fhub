# ELabs - Circuit Designer & Simulator

A powerful web-based circuit designer and simulator with Arduino support, AI circuit generation, and real-time simulation capabilities.

![Circuit Designer](https://img.shields.io/badge/Circuit-Designer-blue)
![React](https://img.shields.io/badge/React-18-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)
![Python](https://img.shields.io/badge/Python-3.10+-3776AB)

## ✨ Features

- 🔌 **Drag & Drop Components** - Battery, LED, Resistor, Switch, Buzzer, Arduino Uno, and more
- 🔗 **Wire Connections** - Connect components with colored wires (red, black, blue, green, yellow)
- ⚡ **Real-time Simulation** - See voltage, current, and power flow through your circuit
- 🤖 **AI Circuit Generation** - Describe a circuit in natural language and AI builds it for you
- 🎵 **Arduino Simulation** - Write and run Arduino code with buzzer sound support
- 📱 **Interactive Components** - Click switches to toggle, double-click to edit properties
- 🔍 **Pan & Zoom** - Navigate large circuits with mouse wheel zoom and drag-to-pan
- 📤 **Export Options** - Export as JPG image or detailed notes document

## 🛠️ Tech Stack

### Frontend
- React 18 + TypeScript
- Vite (build tool)
- Tailwind CSS + shadcn/ui
- Web Audio API (buzzer sounds)

### Backend
- Python + FastAPI
- Groq AI (free LLM API)
- MongoDB (optional, for saving projects)

---

## 🚀 Quick Start (Local Development)

### Prerequisites

- **Node.js** 18+ ([Download](https://nodejs.org/))
- **Python** 3.10+ ([Download](https://python.org/))
- **Git** ([Download](https://git-scm.com/))

### Step 1: Clone the Repository

```bash
git clone <your-repo-url>
cd app-main
```

### Step 2: Setup Frontend

```bash
cd frontend
npm install
```

Create `.env` file in `frontend/` folder:
```env
VITE_SUPABASE_PROJECT_ID="your_supabase_project_id"
VITE_SUPABASE_PUBLISHABLE_KEY="your_supabase_anon_key"
VITE_SUPABASE_URL="https://your-project.supabase.co"
VITE_BACKEND_URL="http://localhost:8000"
```

### Step 3: Setup Backend

```bash
cd ../backend
pip install -r requirements.txt
```

Create `.env` file in `backend/` folder:
```env
MONGO_URL="mongodb://localhost:27017"
DB_NAME="circuit_designer"
CORS_ORIGINS="*"
GROQ_API_KEY="your_groq_api_key"
```

#### Get a FREE Groq API Key:
1. Go to [console.groq.com](https://console.groq.com)
2. Sign up for a free account
3. Navigate to **API Keys** → Create new key
4. Copy the key to your `.env` file

### Step 4: Run the Application

**Terminal 1 - Backend:**
```bash
cd backend
python -m uvicorn server:app --reload --port 8000
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

### Step 5: Open in Browser

- Frontend: http://localhost:3001 (or 3000)
- Backend API: http://localhost:8000

---

## 📖 How to Use

### Creating a Circuit Manually

1. **Drag components** from the left sidebar onto the canvas
2. **Connect terminals** by clicking on a terminal (colored dot) and then clicking another terminal
3. **Change wire color** using the toolbar before drawing
4. **Edit properties** by double-clicking a component
5. **Toggle switches** by clicking on them
6. **Run simulation** by clicking the "Run" button

### Using AI to Generate Circuits

1. Type a description in the AI prompt box at the bottom
2. Example prompts:
   - "Arduino LED blink"
   - "Traffic light with 3 LEDs"
   - "Buzzer alarm with Arduino"
   - "LED with switch and battery"
3. Click **Generate** and watch the AI build your circuit!

### Arduino Code

1. Double-click an **Arduino Uno** component
2. Write your code in the editor
3. Click **Save & Run** to execute
4. Supported functions: `pinMode()`, `digitalWrite()`, `digitalRead()`, `analogWrite()`, `delay()`, `tone()`, `noTone()`

### Exporting

- **Export as JPG** - Saves a screenshot of your circuit
- **Export as Notes** - Generates a detailed text document with:
  - Component list with properties
  - Wire connections
  - Pin assignments
  - Arduino code (if present)

---

## 🌐 Deployment

### Option 1: Deploy Frontend to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) and import your repository
3. Set the root directory to `frontend`
4. Add environment variables in Vercel dashboard
5. Deploy!

### Option 2: Deploy Frontend to Netlify

```bash
cd frontend
npm run build
# Upload the 'dist' folder to Netlify
```

### Option 3: Deploy Backend to Railway/Render

**Railway:**
1. Connect your GitHub repo to [railway.app](https://railway.app)
2. Set root directory to `backend`
3. Add environment variables (GROQ_API_KEY, etc.)
4. Deploy!

**Render:**
1. Create a new Web Service on [render.com](https://render.com)
2. Connect your repo, set root to `backend`
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT`

### Option 4: Deploy with Docker

Create `docker-compose.yml` in root:

```yaml
version: '3.8'

services:
  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      - VITE_BACKEND_URL=http://backend:8000
    depends_on:
      - backend

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - GROQ_API_KEY=${GROQ_API_KEY}
      - MONGO_URL=${MONGO_URL}
      - CORS_ORIGINS=*

  mongodb:
    image: mongo:6
    ports:
      - "27017:27017"
    volumes:
      - mongo_data:/data/db

volumes:
  mongo_data:
```

Run with:
```bash
docker-compose up -d
```

---

## 📁 Project Structure

```
app-main/
├── frontend/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/       # UI components
│   │   │   ├── circuit/      # Circuit-specific components
│   │   │   └── ui/           # shadcn/ui components
│   │   ├── hooks/            # React hooks
│   │   │   └── useCircuitSimulator.ts  # Main simulation logic
│   │   ├── lib/              # Utilities
│   │   │   ├── arduinoSimulator.ts     # Arduino code interpreter
│   │   │   └── audioContext.ts         # Web Audio for buzzer
│   │   ├── pages/            # Page components
│   │   └── types/            # TypeScript types
│   │       └── circuit.ts    # Circuit component definitions
│   └── .env                  # Environment variables
│
├── backend/                  # Python + FastAPI backend
│   ├── server.py             # Main API server
│   ├── requirements.txt      # Python dependencies
│   └── .env                  # Environment variables
│
└── README.md                 # This file
```

---

## 🔧 Troubleshooting

### "Edge function returned non-2xx code"
- The Supabase edge function isn't deployed. The app will fall back to local templates.
- Or start the local Python backend for full AI support.

### Backend won't start
```bash
# Make sure you're in the backend directory
cd backend
python -m uvicorn server:app --reload --port 8000
```

### "Module not found" errors
```bash
# Install all dependencies
pip install uvicorn fastapi groq httpx python-dotenv motor
```

### Audio not working for buzzer
- Click anywhere on the page first (browser requires user interaction)
- Check browser console for audio errors

### Circuit simulation not working
- Ensure all components are connected in a complete loop
- Check that you have a power source (battery or Arduino)
- Make sure switches are in the "ON" position

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

## 🙏 Acknowledgments

- [shadcn/ui](https://ui.shadcn.com/) - Beautiful UI components
- [Groq](https://groq.com/) - Fast AI inference
- [Lucide Icons](https://lucide.dev/) - Icon library
- Arduino community for inspiration

---

**Made with ⚡ by ELabs Team**
