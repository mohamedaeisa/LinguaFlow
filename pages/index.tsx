
import React from 'react';
import dynamic from 'next/dynamic';

// Dynamically import the main App component with SSR disabled.
// This is critical because App.tsx uses browser-specific APIs (AudioContext, MediaRecorder)
// which would cause the server-side build to fail if rendered during SSR.
const App = dynamic(() => import('../App'), { ssr: false });

export default function Home() {
  return <App />;
}
