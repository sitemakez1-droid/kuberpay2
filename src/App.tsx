/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import LoginScreen from './components/LoginScreen';
import AdminPanel from './components/AdminPanel';
import AgentPanel from './components/AgentPanel';
import ToastContainer, { ToastMessage } from './components/Toast';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('kuber_token'));
  const [user, setUser] = useState<any>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [checkingSession, setCheckingSession] = useState(!!token);

  // Helper to add toast notification
  const addToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, message }]);
  };

  // Helper to close toast notification
  const handleCloseToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Check token session validity on mount
  useEffect(() => {
    const verifySession = async () => {
      if (!token) {
        setCheckingSession(false);
        return;
      }

      try {
        const response = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await response.json();
        
        if (response.ok && data.success) {
          setUser(data.user);
        } else {
          // Token expired or invalid, clear out session
          localStorage.removeItem('kuber_token');
          setToken(null);
          addToast('info', 'Your banking session has expired. Please login again.');
        }
      } catch (err) {
        console.error('Session validation failed:', err);
        addToast('error', 'Authentication node handshake failed. Running offline session.');
      } finally {
        setCheckingSession(false);
      }
    };

    verifySession();
  }, [token]);

  // Handle successful login
  const handleLoginSuccess = (newToken: string, loggedInUser: any) => {
    localStorage.setItem('kuber_token', newToken);
    setToken(newToken);
    setUser(loggedInUser);
  };

  // Handle logout
  const handleLogout = () => {
    localStorage.removeItem('kuber_token');
    setToken(null);
    setUser(null);
    addToast('info', 'Secure session terminated. You have logged out.');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-4 bg-white p-8 rounded-2xl border border-slate-100 shadow-xl max-w-sm w-full text-center">
          <div className="w-8 h-8 border-4 border-[#0B5ED7] border-t-transparent rounded-full animate-spin" />
          <h2 className="font-extrabold text-slate-800 text-sm">SECURE TUNNEL HANDSHAKE</h2>
          <p className="text-xs text-slate-400">Verifying session token and establishing secure ledger links...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="font-sans antialiased bg-slate-50 text-slate-900 min-h-screen">
      {/* Dynamic Session Router */}
      {!token || !user ? (
        <LoginScreen onLoginSuccess={handleLoginSuccess} addToast={addToast} />
      ) : user.role === 'MASTER_ADMIN' ? (
        <AdminPanel token={token} onLogout={handleLogout} addToast={addToast} />
      ) : (
        <AgentPanel token={token} onLogout={handleLogout} addToast={addToast} />
      )}

      {/* Global Toast Alerts */}
      <ToastContainer toasts={toasts} onClose={handleCloseToast} />
    </div>
  );
}

