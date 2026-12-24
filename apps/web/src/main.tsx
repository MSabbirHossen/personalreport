import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App.js';
import { startApp } from './lib/platform.js';
import './index.css';

startApp().catch((err) => console.error('Phone features could not start:', err));

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
