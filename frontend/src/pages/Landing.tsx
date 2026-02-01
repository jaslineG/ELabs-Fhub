import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link, useNavigate } from "react-router-dom";
import { Search, Globe, User, Clock, X, Zap, Cpu, Share2, Cloud, Layers, Code2, Sparkles, ArrowRight, Play, Users, Shield, Workflow, Send, MousePointer2 } from "lucide-react";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
import { Project } from "@/types/user";

// Animated gradient orb component
const GradientOrb = ({ className, delay = 0 }: { className?: string; delay?: number }) => (
  <div 
    className={`absolute rounded-full blur-3xl opacity-30 animate-pulse ${className}`}
    style={{ animationDelay: `${delay}s`, animationDuration: '4s' }}
  />
);

// Floating card component with animation
const FloatingCard = ({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) => (
  <div 
    className={`transform transition-all duration-700 hover:scale-105 hover:-translate-y-2 ${className}`}
    style={{ 
      animation: `float 6s ease-in-out infinite`,
      animationDelay: `${delay}s`
    }}
  >
    {children}
  </div>
);

// Feature card with icon
const FeatureCard = ({ icon: Icon, title, description, gradient, delay }: { 
  icon: any; 
  title: string; 
  description: string; 
  gradient: string;
  delay: number;
}) => (
  <div 
    className="group relative bg-white/80 backdrop-blur-sm p-8 rounded-3xl shadow-lg border border-slate-100 hover:shadow-2xl hover:border-orange-200 transition-all duration-500 overflow-hidden"
    style={{ 
      animation: 'fadeInUp 0.8s ease-out forwards',
      animationDelay: `${delay}s`,
      opacity: 0
    }}
  >
    <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-500`} />
    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${gradient} flex items-center justify-center mb-6 shadow-lg transform group-hover:scale-110 group-hover:rotate-3 transition-all duration-500`}>
      <Icon className="h-7 w-7 text-white" />
    </div>
    <h3 className="text-xl font-bold text-slate-900 mb-3 group-hover:text-orange-600 transition-colors">{title}</h3>
    <p className="text-slate-600 leading-relaxed">{description}</p>
    <div className="mt-4 flex items-center text-orange-500 opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-x-[-10px] group-hover:translate-x-0">
      <span className="text-sm font-medium">Learn more</span>
      <ArrowRight className="h-4 w-4 ml-1" />
    </div>
  </div>
);

// Stat card component
const StatCard = ({ value, label, delay }: { value: string; label: string; delay: number }) => (
  <div 
    className="text-center p-6"
    style={{ 
      animation: 'fadeInUp 0.6s ease-out forwards',
      animationDelay: `${delay}s`,
      opacity: 0
    }}
  >
    <div className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-orange-500 to-amber-600 bg-clip-text text-transparent mb-2">
      {value}
    </div>
    <div className="text-slate-500 font-medium">{label}</div>
  </div>
);

const Landing = () => {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Project[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search public projects
  useEffect(() => {
    const searchPublicProjects = async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        setShowResults(false);
        return;
      }

      setIsSearching(true);
      try {
        // Query public projects from Firebase
        // Using simple query without orderBy to avoid index requirement
        const projectsRef = collection(db, "projects");
        const q = query(
          projectsRef,
          where("visibility", "==", "public"),
          limit(50)
        );
        
        const snapshot = await getDocs(q);
        console.log("Found", snapshot.size, "public projects");
        
        const projects: Project[] = [];
        
        snapshot.forEach((doc) => {
          const data = doc.data();
          console.log("Project data:", doc.id, data);
          const project: Project = {
            id: doc.id,
            name: data.name || "Untitled",
            description: data.description || "",
            ownerId: data.ownerId,
            ownerName: data.ownerName || "Unknown",
            visibility: data.visibility,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            collaborators: data.collaborators || [],
            shareLinks: data.shareLinks || [],
            circuitData: data.circuitData,
            files: data.files || [],
            settings: data.settings
          };
          
          // Filter by search query (name or description)
          const searchLower = searchQuery.toLowerCase();
          if (
            project.name.toLowerCase().includes(searchLower) ||
            (project.description && project.description.toLowerCase().includes(searchLower)) ||
            project.ownerName.toLowerCase().includes(searchLower)
          ) {
            projects.push(project);
          }
        });
        
        // Sort by updatedAt client-side
        projects.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        
        setSearchResults(projects);
        setShowResults(true);
      } catch (error: any) {
        console.error("Error searching projects:", error);
        // Show the specific error for debugging
        if (error?.code === 'permission-denied') {
          console.error("Firebase permission denied. Check Firestore rules.");
        } else if (error?.message?.includes('index')) {
          console.error("Firebase index required. Check console for index creation link.");
        }
      } finally {
        setIsSearching(false);
      }
    };

    const debounce = setTimeout(searchPublicProjects, 300);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  // Handle opening a project
  const handleOpenProject = (project: Project) => {
    setShowResults(false);
    setSearchQuery("");
    // Navigate to editor with project data
    navigate("/editor", { state: { openProject: project } });
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans overflow-x-hidden">
      {/* CSS Animations */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes slideInLeft {
          from {
            opacity: 0;
            transform: translateX(-50px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(50px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.8);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes gradientShift {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
        .animate-gradient {
          background-size: 200% 200%;
          animation: gradientShift 8s ease infinite;
        }
        .circuit-pattern-light {
          background-image: 
            linear-gradient(90deg, rgba(34,197,94,0.06) 1px, transparent 1px),
            linear-gradient(rgba(34,197,94,0.06) 1px, transparent 1px);
          background-size: 20px 20px;
        }
        
        /* PHASE 1: Typing animation (0s - 2.5s) */
        .typing-container {
          display: inline;
          border-right: 2px solid #f97316;
          animation: 
            typeText 2s steps(45) 0.3s forwards,
            blinkCaret 0.5s step-end 5;
        }
        @keyframes typeText {
          from { width: 0; max-width: 0; }
          to { width: auto; max-width: 100%; }
        }
        @keyframes blinkCaret {
          50% { border-color: transparent; }
        }
        
        /* PHASE 2: Mouse cursor appears and moves to button (2.5s - 6s) */
        .mouse-cursor {
          opacity: 0;
          position: absolute;
          z-index: 50;
          pointer-events: none;
          left: 20px;
          top: 50%;
          animation: cursorFullSequence 5s ease-in-out 2.5s forwards;
        }
        @keyframes cursorFullSequence {
          0% { 
            opacity: 0; 
            transform: translate(0, -50%);
          }
          10% { 
            opacity: 1; 
            transform: translate(0, -50%);
          }
          50% { 
            opacity: 1; 
            transform: translate(180px, -50%);
          }
          60% { 
            opacity: 1; 
            transform: translate(180px, -50%) scale(0.85);
          }
          70% { 
            opacity: 1; 
            transform: translate(180px, -50%) scale(1);
          }
          85% {
            opacity: 1;
            transform: translate(180px, -50%);
          }
          100% { 
            opacity: 0; 
            transform: translate(180px, -50%);
          }
        }
        
        /* Generate button - NO auto animation, only reacts to cursor click */
        .generate-btn-click {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
          animation: btnClickEffect 0.3s ease-in-out 3.8s forwards;
        }
        @keyframes btnClickEffect {
          0% { transform: scale(1); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
          50% { transform: scale(0.9); box-shadow: 0 0 25px rgba(249, 115, 22, 0.7); }
          100% { transform: scale(1); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); }
        }
        
        /* PHASE 3: Prompt hides, circuit + code appears (4s+) */
        .prompt-hide {
          animation: hidePrompt 0.5s ease-out 4.2s forwards;
        }
        @keyframes hidePrompt {
          to { 
            opacity: 0;
            max-height: 0;
            padding: 0;
            margin: 0;
            overflow: hidden;
          }
        }
        .circuit-container {
          opacity: 0;
          transform: scale(0.9);
          animation: circuitAppear 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 4.6s forwards;
        }
        @keyframes circuitAppear {
          to { 
            opacity: 1;
            transform: scale(1);
          }
        }
        
        /* PHASE 4: LED blinking in yellow (5.2s+) */
        .led-blink-yellow {
          animation: ledBlinkYellow 1s ease-in-out 5.2s infinite;
        }
        .led-glow-yellow {
          animation: ledGlowYellow 1s ease-in-out 5.2s infinite;
        }
        @keyframes ledBlinkYellow {
          0%, 100% { 
            background: linear-gradient(135deg, #fef08a 0%, #facc15 50%, #eab308 100%);
            box-shadow: 0 0 25px rgba(250, 204, 21, 0.95), 0 0 50px rgba(234, 179, 8, 0.6);
          }
          50% { 
            background: linear-gradient(135deg, #fef9c3 0%, #fef08a 50%, #fde047 100%);
            box-shadow: 0 0 8px rgba(250, 204, 21, 0.3);
          }
        }
        @keyframes ledGlowYellow {
          0%, 100% { opacity: 0.95; transform: scale(1.5); }
          50% { opacity: 0.1; transform: scale(0.7); }
        }
        
        /* Wire animation - green current */
        .wire-current {
          background: linear-gradient(90deg, transparent, #22c55e, transparent);
          background-size: 200% 100%;
          animation: currentFlow 0.8s linear 5.2s infinite;
        }
        @keyframes currentFlow {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        
        /* Code panel appears with circuit */
        .code-panel-show {
          opacity: 0;
          max-height: 0;
          overflow: hidden;
          animation: codeExpand 0.5s ease-out 5s forwards;
        }
        @keyframes codeExpand {
          to { 
            opacity: 1;
            max-height: 180px;
          }
        }
        
        /* Arduino selection effect */
        .arduino-board {
          animation: arduinoPulse 2s ease-in-out 5.5s infinite;
        }
        @keyframes arduinoPulse {
          0%, 100% { box-shadow: 0 8px 20px -4px rgba(34, 197, 94, 0.3); }
          50% { box-shadow: 0 8px 25px -4px rgba(34, 197, 94, 0.5); }
        }
        
        /* Status badge */
        .status-badge {
          opacity: 0;
          animation: badgeAppear 0.3s ease-out 4.8s forwards;
        }
        @keyframes badgeAppear {
          to { opacity: 1; }
        }
        .status-dot {
          animation: dotPulse 1.2s ease-in-out 5.2s infinite;
        }
        @keyframes dotPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.7); }
        }
      `}</style>

      {/* Header */}
      <header className="border-b border-slate-200 py-4 px-6 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-7xl mx-auto flex justify-between items-center gap-4">
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-9 h-9 bg-gradient-to-br from-orange-500 to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/25">
              <span className="text-white font-bold text-xl">E</span>
            </div>
            <span className="font-bold text-xl tracking-tight bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">ELabs</span>
          </div>

          {/* Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-xl mx-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search public projects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => searchQuery && setShowResults(true)}
                className="pl-10 pr-10 h-10 bg-slate-50 border-slate-200 focus:bg-white focus:border-orange-300 focus:ring-orange-200 rounded-xl"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setShowResults(false);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Search Results Dropdown */}
            {showResults && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 max-h-[400px] overflow-y-auto">
                {isSearching ? (
                  <div className="p-4 text-center text-slate-500">
                    <div className="animate-spin h-5 w-5 border-2 border-orange-500 border-t-transparent rounded-full mx-auto mb-2"></div>
                    Searching...
                  </div>
                ) : searchResults.length > 0 ? (
                  <div>
                    <div className="px-3 py-2 bg-slate-50 border-b border-slate-100">
                      <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                        Public Projects ({searchResults.length})
                      </span>
                    </div>
                    {searchResults.map((project) => (
                      <button
                        key={project.id}
                        onClick={() => handleOpenProject(project)}
                        className="w-full px-4 py-3 hover:bg-orange-50 transition-colors text-left border-b border-slate-50 last:border-0"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-gradient-to-br from-orange-100 to-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Zap className="h-5 w-5 text-orange-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-semibold text-slate-800 truncate">{project.name}</h4>
                              <Globe className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                            </div>
                            {project.description && (
                              <p className="text-sm text-slate-500 truncate mt-0.5">{project.description}</p>
                            )}
                            <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
                              <span className="flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {project.ownerName}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {project.updatedAt.toLocaleDateString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center">
                    <Globe className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-slate-500 font-medium">No public projects found</p>
                    <p className="text-sm text-slate-400 mt-1">Try a different search term</p>
                  </div>
                )}
              </div>
            )}
          </div>
          
          <nav className="flex items-center gap-4 flex-shrink-0">
            {currentUser ? (
              <>
                <span className="text-sm text-slate-600 hidden lg:block">{currentUser.email}</span>
                <Button variant="ghost" onClick={() => logout()} className="text-slate-700 hover:text-orange-700 hover:bg-orange-50">
                  Logout
                </Button>
                <Button asChild className="bg-gradient-to-r from-orange-500 to-amber-600 text-white hover:from-orange-600 hover:to-amber-700 shadow-lg shadow-orange-500/25">
                  <Link to="/editor">Go to App</Link>
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" asChild className="text-slate-700 hover:text-orange-700 hover:bg-orange-50">
                  <Link to="/login">Login</Link>
                </Button>
                <Button asChild className="bg-gradient-to-r from-orange-500 to-amber-600 text-white hover:from-orange-600 hover:to-amber-700 shadow-lg shadow-orange-500/25">
                  <Link to="/signup">Get Started</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section with Advanced Animations */}
      <main className="relative max-w-7xl mx-auto px-6 py-20 md:py-32">
        {/* Animated Background Elements */}
        <GradientOrb className="w-96 h-96 bg-orange-400 -top-20 -left-48" delay={0} />
        <GradientOrb className="w-80 h-80 bg-amber-400 top-40 -right-40" delay={1} />
        <GradientOrb className="w-64 h-64 bg-orange-300 bottom-20 left-1/4" delay={2} />
        
        <div className="relative z-10 flex flex-col lg:flex-row items-center gap-16">
          {/* Left Content */}
          <div className="flex-1 text-center lg:text-left">
            <div 
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-50 border border-orange-200 text-orange-600 text-sm font-medium mb-8"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards' }}
            >
              <Sparkles className="h-4 w-4" />
              <span>Next-Gen Circuit Design Platform</span>
            </div>
            
            <h1 
              className="text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.1s', opacity: 0 }}
            >
              <span className="text-slate-800">Design Circuits</span>
              <br />
              <span className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 bg-clip-text text-transparent animate-gradient">
                Like Never Before
              </span>
            </h1>
            
            <p 
              className="text-xl md:text-2xl text-slate-600 max-w-2xl mb-10 leading-relaxed"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.2s', opacity: 0 }}
            >
              The most powerful circuit design platform with AI-assisted creation, 
              real-time collaboration, and cloud-based project management.
            </p>
            
            <div 
              className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.3s', opacity: 0 }}
            >
              <Button size="lg" asChild className="group bg-gradient-to-r from-orange-500 to-amber-600 text-white hover:from-orange-600 hover:to-amber-700 px-8 py-6 text-lg rounded-2xl shadow-xl shadow-orange-500/30 transform hover:scale-105 transition-all duration-300">
                <Link to={currentUser ? "/editor" : "/signup"} className="flex items-center gap-2">
                  <Play className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  Start Designing Free
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" className="border-2 border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-orange-300 hover:text-orange-700 px-8 py-6 text-lg rounded-2xl transform hover:scale-105 transition-all duration-300">
                <Users className="h-5 w-5 mr-2" />
                View Demo
              </Button>
            </div>

            {/* Trust badges */}
            <div 
              className="mt-12 flex items-center gap-6 justify-center lg:justify-start text-slate-400"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.4s', opacity: 0 }}
            >
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-green-500" />
                <span className="text-sm">Secure & Private</span>
              </div>
              <div className="flex items-center gap-2">
                <Cloud className="h-5 w-5 text-blue-500" />
                <span className="text-sm">Cloud Synced</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-orange-500" />
                <span className="text-sm">Lightning Fast</span>
              </div>
            </div>
          </div>

          {/* Right Visual - Interactive Circuit Demo */}
          <div 
            className="flex-1 relative"
            style={{ animation: 'slideInRight 0.8s ease-out forwards', animationDelay: '0.3s', opacity: 0 }}
          >
            <div className="relative w-full aspect-[4/5] max-w-lg mx-auto">
              {/* Main preview card - White Theme */}
              <div className="absolute inset-2 bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
                {/* Window Header */}
                <div className="h-10 bg-gradient-to-r from-slate-50 to-slate-100 flex items-center gap-2 px-4 border-b border-slate-200">
                  <div className="w-3 h-3 rounded-full bg-red-400" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400" />
                  <div className="w-3 h-3 rounded-full bg-green-400" />
                  <div className="ml-3 flex-1 flex items-center justify-center">
                    <span className="text-xs text-slate-500 font-medium bg-white px-3 py-1 rounded-lg border border-slate-200">ELabs Circuit Designer</span>
                  </div>
                </div>
                
                {/* Content Area */}
                <div className="p-4 h-full flex flex-col bg-gradient-to-br from-slate-50 to-white">
                  
                  {/* CENTERED PROMPT INPUT - Hides after click */}
                  <div className="prompt-hide flex-1 flex flex-col items-center justify-center relative">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center shadow-lg">
                        <Sparkles className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm text-slate-800 font-bold">AI Circuit Generator</span>
                    </div>
                    
                    {/* Centered Input with Generate Button */}
                    <div className="relative w-full max-w-xs">
                      <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-xl p-1.5 flex items-center gap-2">
                        <div className="flex-1 px-3 py-2.5">
                          <span className="text-slate-700 text-sm font-medium typing-container">
                            Create an Arduino Uno with blinking LED on pin 13
                          </span>
                        </div>
                        <button className="generate-btn-click w-11 h-11 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 flex items-center justify-center shadow-lg flex-shrink-0">
                          <Send className="h-5 w-5 text-white" />
                        </button>
                      </div>
                      
                      {/* Animated Mouse Cursor - starts at left, moves to button */}
                      <div className="mouse-cursor">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="drop-shadow-xl">
                          <path d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87c.48 0 .72-.58.38-.92L6.35 2.85a.5.5 0 0 0-.85.36Z" fill="#1e293b" stroke="#fff" strokeWidth="2"/>
                        </svg>
                      </div>
                    </div>
                    
                    <p className="mt-4 text-xs text-slate-400">Describe your circuit and let AI generate it</p>
                  </div>

                  {/* CIRCUIT VISUALIZATION - Appears after click */}
                  <div className="circuit-container flex-1 bg-white rounded-2xl border border-slate-200 shadow-inner relative overflow-hidden circuit-pattern-light">
                    {/* Status Badge */}
                    <div className="status-badge absolute top-2 right-2">
                      <div className="px-2.5 py-1 bg-green-50 border border-green-300 rounded-full flex items-center gap-1.5">
                        <div className="status-dot w-2 h-2 bg-green-500 rounded-full" />
                        <span className="text-[10px] text-green-700 font-bold">Simulating</span>
                      </div>
                    </div>
                    
                    {/* Circuit Layout */}
                    <div className="flex items-center justify-center h-full px-3">
                      <div className="flex items-center gap-3">
                        {/* Arduino Uno Board - GREEN */}
                        <div className="relative">
                          <div className="arduino-board w-20 h-28 bg-gradient-to-br from-green-500 to-green-600 rounded-lg border-2 border-green-400 shadow-xl flex flex-col items-center justify-between p-1.5">
                            {/* USB Port */}
                            <div className="w-6 h-2.5 bg-slate-300 rounded-sm border border-slate-400 shadow-inner" />
                            
                            {/* Chip */}
                            <div className="w-12 h-7 bg-slate-900 rounded border border-slate-700 flex items-center justify-center shadow-md">
                              <span className="text-[4px] text-slate-300 font-mono font-bold tracking-tight">ATmega328P</span>
                            </div>
                            
                            {/* Pin Headers */}
                            <div className="flex justify-between w-full px-0.5">
                              <div className="flex flex-col gap-px">
                                {[...Array(5)].map((_, i) => (
                                  <div key={i} className="w-1 h-1 bg-yellow-400 rounded-full" />
                                ))}
                              </div>
                              <div className="flex flex-col gap-px">
                                {[...Array(5)].map((_, i) => (
                                  <div key={i} className={`w-1 h-1 rounded-full ${i === 0 ? 'bg-orange-400 ring-1 ring-orange-300' : 'bg-yellow-400'}`} />
                                ))}
                              </div>
                            </div>
                          </div>
                          
                          {/* Labels */}
                          <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 text-[7px] text-green-700 font-bold whitespace-nowrap">Arduino Uno</div>
                          <div className="absolute -right-4 top-12 text-[6px] text-orange-600 font-bold bg-orange-50 px-1 rounded border border-orange-200">D13</div>
                        </div>
                        
                        {/* Wire 1 */}
                        <div className="w-6 h-0.5 rounded-full wire-current" />
                        
                        {/* Resistor */}
                        <div className="flex flex-col items-center">
                          <div className="w-6 h-2.5 rounded-sm bg-gradient-to-r from-amber-100 via-amber-50 to-amber-100 border border-amber-300 flex items-center justify-center shadow-sm">
                            <div className="flex gap-px">
                              <div className="w-0.5 h-1.5 bg-red-500 rounded-sm" />
                              <div className="w-0.5 h-1.5 bg-red-500 rounded-sm" />
                              <div className="w-0.5 h-1.5 bg-amber-600 rounded-sm" />
                            </div>
                          </div>
                          <span className="text-[5px] text-slate-500 mt-0.5 font-semibold">220Ω</span>
                        </div>
                        
                        {/* Wire 2 */}
                        <div className="w-5 h-0.5 rounded-full wire-current" />
                        
                        {/* LED - YELLOW / Small Bulb */}
                        <div className="relative flex flex-col items-center">
                          {/* Glow - Yellow */}
                          <div className="absolute w-12 h-12 bg-yellow-400 rounded-full blur-xl led-glow-yellow" />
                          
                          {/* LED Bulb Body - Small */}
                          <div className="relative z-10">
                            <div className="w-5 h-7 rounded-t-full led-blink-yellow border-2 border-yellow-400" />
                            <div className="w-5 h-1.5 bg-slate-300 rounded-b-sm border border-slate-400" />
                            <div className="flex justify-center gap-0.5 mt-0.5">
                              <div className="w-px h-2 bg-slate-400" />
                              <div className="w-px h-3 bg-slate-400" />
                            </div>
                          </div>
                          <div className="mt-1 text-[6px] text-yellow-600 font-bold">LED</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* CODE PANEL - Appears with circuit */}
                  <div className="code-panel-show mt-2 bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-700 bg-slate-800">
                      <div className="flex items-center gap-1.5">
                        <Code2 className="h-3 w-3 text-green-400" />
                        <span className="text-[9px] text-slate-400 font-mono">blink.ino</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                        <span className="text-[8px] text-green-400 font-medium">Ready</span>
                      </div>
                    </div>
                    <pre className="p-2 text-[8px] font-mono leading-relaxed">
                      <span className="text-purple-400">void</span> <span className="text-yellow-300">setup</span><span className="text-slate-300">() {"{"}</span>
                      {"\n"}  <span className="text-blue-400">pinMode</span><span className="text-slate-300">(</span><span className="text-orange-400">13</span><span className="text-slate-300">, </span><span className="text-cyan-400">OUTPUT</span><span className="text-slate-300">);</span>
                      {"\n"}<span className="text-slate-300">{"}"}</span>
                      {"\n"}<span className="text-purple-400">void</span> <span className="text-yellow-300">loop</span><span className="text-slate-300">() {"{"}</span>
                      {"\n"}  <span className="text-blue-400">digitalWrite</span><span className="text-slate-300">(</span><span className="text-orange-400">13</span><span className="text-slate-300">, </span><span className="text-cyan-400">HIGH</span><span className="text-slate-300">);</span>
                      {"\n"}  <span className="text-blue-400">delay</span><span className="text-slate-300">(</span><span className="text-orange-400">1000</span><span className="text-slate-300">);</span>
                      {"\n"}  <span className="text-blue-400">digitalWrite</span><span className="text-slate-300">(</span><span className="text-orange-400">13</span><span className="text-slate-300">, </span><span className="text-cyan-400">LOW</span><span className="text-slate-300">);</span>
                      {"\n"}  <span className="text-blue-400">delay</span><span className="text-slate-300">(</span><span className="text-orange-400">1000</span><span className="text-slate-300">);</span>
                      {"\n"}<span className="text-slate-300">{"}"}</span>
                    </pre>
                  </div>
                </div>
              </div>

              {/* Floating feature badges */}
              <FloatingCard delay={0.5} className="absolute -top-2 -right-2 bg-white rounded-2xl p-4 shadow-xl border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                    <Share2 className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-800">Real-time Sync</div>
                    <div className="text-xs text-slate-500">Collaborate live</div>
                  </div>
                </div>
              </FloatingCard>

              <FloatingCard delay={1} className="absolute -bottom-2 -left-2 bg-white rounded-2xl p-4 shadow-xl border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                    <Sparkles className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-800">AI Powered</div>
                    <div className="text-xs text-slate-500">Smart suggestions</div>
                  </div>
                </div>
              </FloatingCard>
            </div>
          </div>
        </div>
      </main>

      {/* Stats Section */}
      <section className="py-16 bg-gradient-to-r from-slate-50 to-orange-50/30 border-y border-slate-100">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <StatCard value="50K+" label="Active Users" delay={0.1} />
            <StatCard value="1M+" label="Circuits Created" delay={0.2} />
            <StatCard value="99.9%" label="Uptime" delay={0.3} />
            <StatCard value="24/7" label="Cloud Sync" delay={0.4} />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 
              className="text-4xl md:text-5xl font-bold text-slate-800 mb-4"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards' }}
            >
              Powerful Features for
              <span className="bg-gradient-to-r from-orange-500 to-amber-600 bg-clip-text text-transparent"> Modern Design</span>
            </h2>
            <p 
              className="text-xl text-slate-600 max-w-2xl mx-auto"
              style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.1s', opacity: 0 }}
            >
              Everything you need to design, simulate, and share professional circuits
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard 
              icon={Layers}
              title="Visual Circuit Builder"
              description="Intuitive drag-and-drop interface with 100+ components. Build complex circuits in minutes with our smart connection system."
              gradient="from-orange-500 to-amber-600"
              delay={0.1}
            />
            <FeatureCard 
              icon={Sparkles}
              title="AI-Powered Assistance"
              description="Get intelligent suggestions, auto-complete circuits, and optimize your designs with our advanced AI algorithms."
              gradient="from-purple-500 to-pink-600"
              delay={0.2}
            />
            <FeatureCard 
              icon={Code2}
              title="Integrated Code Editor"
              description="Write, edit, and debug code directly in your browser with syntax highlighting and real-time error detection."
              gradient="from-blue-500 to-cyan-600"
              delay={0.3}
            />
            <FeatureCard 
              icon={Share2}
              title="Real-time Collaboration"
              description="Work together with your team in real-time. Share projects instantly with customizable access permissions."
              gradient="from-green-500 to-emerald-600"
              delay={0.4}
            />
            <FeatureCard 
              icon={Cloud}
              title="Cloud Project Storage"
              description="All your projects are automatically saved and synced to the cloud. Access from anywhere, anytime."
              gradient="from-indigo-500 to-violet-600"
              delay={0.5}
            />
            <FeatureCard 
              icon={Cpu}
              title="Component Library"
              description="Extensive library of electronic components including resistors, capacitors, ICs, microcontrollers, and more."
              gradient="from-rose-500 to-red-600"
              delay={0.6}
            />
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 relative overflow-hidden">
        <GradientOrb className="w-96 h-96 bg-orange-500 -top-48 -left-48" delay={0} />
        <GradientOrb className="w-80 h-80 bg-amber-500 -bottom-40 -right-40" delay={1} />
        
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <h2 
            className="text-4xl md:text-5xl font-bold text-white mb-6"
            style={{ animation: 'fadeInUp 0.6s ease-out forwards' }}
          >
            Ready to Start Designing?
          </h2>
          <p 
            className="text-xl text-slate-300 mb-10 max-w-2xl mx-auto"
            style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.1s', opacity: 0 }}
          >
            Join thousands of engineers and hobbyists who are already creating amazing circuits with ELabs.
          </p>
          <div 
            className="flex flex-col sm:flex-row gap-4 justify-center"
            style={{ animation: 'fadeInUp 0.6s ease-out forwards', animationDelay: '0.2s', opacity: 0 }}
          >
            <Button size="lg" asChild className="bg-gradient-to-r from-orange-500 to-amber-600 text-white hover:from-orange-600 hover:to-amber-700 px-10 py-6 text-lg rounded-2xl shadow-xl shadow-orange-500/30 transform hover:scale-105 transition-all duration-300">
              <Link to={currentUser ? "/editor" : "/signup"} className="flex items-center gap-2">
                Get Started Free
                <ArrowRight className="h-5 w-5" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 bg-slate-50 border-t border-slate-100">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-amber-600 rounded-xl flex items-center justify-center">
              <span className="text-white font-bold">E</span>
            </div>
            <span className="font-bold text-lg bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">ELabs</span>
          </div>
          <p className="text-slate-500 text-sm">&copy; 2026 F-Hub Corporation. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
