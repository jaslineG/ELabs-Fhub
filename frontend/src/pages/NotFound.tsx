import { useLocation } from "react-router-dom";
import { useEffect } from "react";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="text-center">
        <h1 className="mb-4 text-6xl font-bold bg-gradient-to-r from-orange-600 to-amber-600 bg-clip-text text-transparent">404</h1>
        <p className="mb-4 text-xl text-slate-600">Oops! Page not found</p>
        <a href="/" className="text-orange-600 hover:text-orange-700 underline font-medium">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
