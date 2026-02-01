import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "0.0.0.0",
    port: 5000,
    allowedHosts: true,
  },
  plugins: [react()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // SECURITY: Disable source maps in production to hide source code
  build: {
    sourcemap: false, // No source maps in production
    minify: 'terser', // Use terser for better minification
    terserOptions: {
      compress: {
        drop_console: true, // Remove console.log in production
        drop_debugger: true, // Remove debugger statements
      },
      mangle: true, // Mangle variable names
      format: {
        comments: false, // Remove comments
      },
    },
    rollupOptions: {
      output: {
        // Obfuscate chunk names
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
        },
      },
    },
  },
  // Only enable source maps in development
  ...(mode === 'development' && {
    build: {
      sourcemap: true,
    },
  }),
}));
