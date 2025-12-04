import React from 'react';
import type { AppProps } from 'next/app';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from '../context/AuthContext';
import Head from 'next/head';
import '../styles/globals.css';

function MyApp({ Component, pageProps }: AppProps) {
  // Robust Client ID check matching index.tsx logic to support multiple env types if needed
  const getClientId = (): string => {
    // Safe check for process.env (Next.js / CRA)
    if (typeof process !== 'undefined' && process.env && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
      return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID as string;
    }
    // Safe check for import.meta.env (Vite) - useful if code is shared
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_GOOGLE_CLIENT_ID) {
      // @ts-ignore
      return import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
    }
    // Hardcoded fallback for immediate usage
    return "982385101968-fm39d6972pni8l027o8vjjbqn2v2d4tv.apps.googleusercontent.com";
  };

  const clientId = getClientId();

  if (clientId === "mock_client_id_placeholder" && typeof window !== 'undefined') {
    console.warn("⚠️ Google Client ID is missing. Google Sign-In will not work. Set VITE_GOOGLE_CLIENT_ID or NEXT_PUBLIC_GOOGLE_CLIENT_ID in your environment variables.");
  }

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <AuthProvider>
        <Head>
            <title>LinguaFlow - AI Language Tutor</title>
            <meta name="viewport" content="width=device-width, initial-scale=1" />
        </Head>
        <Component {...pageProps} />
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

export default MyApp;