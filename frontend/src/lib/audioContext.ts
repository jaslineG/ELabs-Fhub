/* eslint-disable @typescript-eslint/no-explicit-any */
// Web Audio API for Arduino buzzer simulation

let audioContext: AudioContext | null = null;
let currentOscillator: OscillatorNode | null = null;
let currentGainNode: GainNode | null = null;
let toneTimeout: ReturnType<typeof setTimeout> | null = null;
let isAudioInitialized = false;

export function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioContext;
}

// Initialize audio context on user interaction (required by browsers)
export async function initializeAudio(): Promise<boolean> {
  try {
    console.log('[Audio] Initializing audio context...');
    const ctx = getAudioContext();
    console.log(`[Audio] Initial context state: ${ctx.state}`);
    
    if (ctx.state === 'suspended') {
      console.log('[Audio] Context is suspended, resuming...');
      await ctx.resume();
      console.log(`[Audio] After resume, state: ${ctx.state}`);
    }
    
    // Play a brief audible beep to truly unlock audio (some browsers need this)
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.001, ctx.currentTime); // Very quiet but not silent
    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.frequency.setValueAtTime(440, ctx.currentTime);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.05); // Brief 50ms beep
    
    isAudioInitialized = true;
    console.log('[Audio] ✅ Audio context initialized successfully, state:', ctx.state);
    return true;
  } catch (e) {
    console.error('[Audio] ❌ Failed to initialize audio:', e);
    return false;
  }
}

export function isAudioReady(): boolean {
  return isAudioInitialized && audioContext !== null && audioContext.state === 'running';
}

export async function playTone(frequency: number, duration?: number): Promise<void> {
  try {
    console.log(`[Audio] playTone called with frequency=${frequency}, duration=${duration}`);
    
    const ctx = getAudioContext();
    console.log(`[Audio] Audio context state: ${ctx.state}`);
    
    // Stop any existing tone
    stopTone();
    
    // Resume context if suspended (needed for Chrome's autoplay policy)
    if (ctx.state === 'suspended') {
      console.log('[Audio] Resuming suspended audio context...');
      await ctx.resume();
      console.log(`[Audio] Audio context resumed, new state: ${ctx.state}`);
    }
    
    // Create oscillator
    currentOscillator = ctx.createOscillator();
    currentGainNode = ctx.createGain();
    
    // Configure oscillator - square wave sounds like a piezo buzzer
    currentOscillator.type = 'square';
    currentOscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    
    // Configure gain (volume) - louder for audible buzzer sound
    currentGainNode.gain.setValueAtTime(0, ctx.currentTime);
    currentGainNode.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.01); // Increased from 0.15 to 0.5
    
    // Connect nodes
    currentOscillator.connect(currentGainNode);
    currentGainNode.connect(ctx.destination);
    
    // Start the tone
    currentOscillator.start();
    
    console.log(`[Audio] 🔊 Playing tone: ${frequency}Hz${duration ? ` for ${duration}ms` : ''} - SOUND SHOULD BE AUDIBLE NOW`);
    
    // If duration is specified, stop after that time
    if (duration && duration > 0) {
      toneTimeout = setTimeout(() => {
        console.log(`[Audio] Tone duration ended, stopping`);
        stopTone();
      }, duration);
    }
  } catch (e) {
    console.error('[Audio] Error playing tone:', e);
  }
}

export function stopTone(): void {
  if (toneTimeout) {
    clearTimeout(toneTimeout);
    toneTimeout = null;
  }
  
  if (currentOscillator) {
    try {
      currentOscillator.stop();
      currentOscillator.disconnect();
    } catch (e) {
      // Oscillator may already be stopped
    }
    currentOscillator = null;
  }
  
  if (currentGainNode) {
    currentGainNode.disconnect();
    currentGainNode = null;
  }
}

// Clean up when leaving the page
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    stopTone();
    if (audioContext) {
      audioContext.close();
    }
  });
  
  // Expose test function globally for debugging
  (window as any).testBuzzerSound = async () => {
    console.log('🔊 Testing buzzer sound...');
    await initializeAudio();
    await playTone(440, 500);
    console.log('🔊 Test tone should be playing for 500ms');
  };
  
  (window as any).playBuzzerTone = playTone;
  (window as any).stopBuzzerTone = stopTone;
  
  console.log('[Audio] Debug: Call window.testBuzzerSound() in console to test audio');
}
