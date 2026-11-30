import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

import './styles/style.css';
import './styles/product.css';
import './styles/cart.css';
import './styles/payment.css';
import './styles/user.css';
import './styles/admin.css';
import './styles/simulators.css';
import './styles/zara-editorial.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
