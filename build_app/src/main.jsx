import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App'; // o donde montes WROPlaybackPlanner
import '@fontsource/outfit/latin-400.css'
import '@fontsource/outfit/latin-600.css'
import '@fontsource/outfit/latin-700.css'
import './index.css';    // <= IMPORTANTE

createRoot(document.getElementById('root')).render(<App />);
