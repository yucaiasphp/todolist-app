import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/App.css';

// Dayjs UTC support: remind_at is stored as UTC ISO string in DB.
// Display must explicitly convert UTC -> local browser time, otherwise
// dayjs() will treat the ISO string as local time and show +8h offset (CST user).
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
dayjs.extend(utc);
dayjs.extend(timezone);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
