import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './context/AuthContext';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const getClientId = (): string => {
  // Safe check for process.env
  if (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID as string;
  }
  // Safe check for import.meta.env
  // @ts-ignore
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GOOGLE_CLIENT_ID) {
    // @ts-ignore
    return import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
  }
  // Hardcoded fallback for immediate usage
  return "982385101968-fm39d6972pni8l027o8vjjbqn2v2d4tv.apps.googleusercontent.com";
};

const clientId = getClientId();

if (clientId === "mock_client_id_placeholder") {
    console.warn("⚠️ Google Client ID is missing. Google Sign-In will not work. Set VITE_GOOGLE_CLIENT_ID or NEXT_PUBLIC_GOOGLE_CLIENT_ID in your environment variables.");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={clientId}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </GoogleOAuthProvider>
  </React.StrictMode>
);