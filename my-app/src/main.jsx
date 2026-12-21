import React from 'react';
import ReactDOM from 'react-dom/client';
import { ClerkProvider } from '@clerk/clerk-react';
import App from './App.jsx';
import './index.css';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  throw new Error("Missing Publishable Key in .env.local");
}

const localization = {
  signUp: {
    start: {
      title: 'Sign up for MySongChart',
      subtitle: 'Create a free account to get started.',
      actionText: 'Already have an account?',
      actionLink: 'Sign in'
    }
  }
};

// Make the "Already have an account? Sign in" link easy to spot for returning users.
const appearance = {
  elements: {
    footerActionText: { fontSize: '0.95rem' },
    footerActionLink: { fontSize: '1rem', fontWeight: 700, color: '#2563eb', textDecoration: 'underline' }
  }
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/" localization={localization} appearance={appearance}>
      <App />
    </ClerkProvider>
  </React.StrictMode>,
);
