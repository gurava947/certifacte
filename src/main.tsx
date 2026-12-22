import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { startMotion } from './utils/motion';

const root = document.getElementById('root')!;
startMotion(root);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
