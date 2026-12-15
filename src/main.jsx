import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App.jsx';
import './index.css';

// HashRouter only for the static preview build; production uses clean URLs.
const Router = import.meta.env.VITE_HASH_ROUTER ? HashRouter : BrowserRouter;

const root = document.getElementById('root');
const app = (
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>
);

// Public pages are prerendered at build time (scripts/prerender.js): attach React to
// that HTML. The dev server and the admin page start from an empty root instead.
if (root.firstElementChild && !import.meta.env.VITE_HASH_ROUTER) ReactDOM.hydrateRoot(root, app);
else ReactDOM.createRoot(root).render(app);
