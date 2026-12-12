import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AppViewModeProvider } from './context/AppViewModeContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppViewModeProvider>
    <App />
  </AppViewModeProvider>
);
