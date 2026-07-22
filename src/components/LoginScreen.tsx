/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Shield, Lock, User, Eye, EyeOff, Loader2 } from 'lucide-react';
import KuberLogo from './KuberLogo';

interface LoginScreenProps {
  onLoginSuccess: (token: string, user: any) => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export default function LoginScreen({ onLoginSuccess, addToast }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      addToast('error', 'Please enter both your User/Agent ID and Password.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', `Welcome back, ${data.user.role === 'MASTER_ADMIN' ? 'Master Admin' : data.user.name}!`);
        onLoginSuccess(data.token, data.user);
      } else {
        addToast('error', data.message || 'Login failed. Please check credentials.');
      }
    } catch (error) {
      console.error('Login error:', error);
      addToast('error', 'Unable to connect to security gateway. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotUsername.trim()) {
      addToast('error', 'Please enter your User ID or Agent ID.');
      return;
    }

    setForgotLoading(true);
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: forgotUsername.trim() })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', data.message);
        setForgotMode(false);
        setUsername(forgotUsername);
      } else {
        addToast('error', data.message || 'No account matched that identifier.');
      }
    } catch (err) {
      addToast('error', 'Network gateway timeout. Please try again.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Decorative premium banking gradients */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-[#0B5ED7]/5 rounded-full filter blur-3xl -translate-x-1/2 -translate-y-1/2" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-[#D4AF37]/10 rounded-full filter blur-3xl translate-x-1/2 translate-y-1/2" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10">
        <KuberLogo variant="login" />
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10 px-4">
        <div className="bg-white py-8 px-6 shadow-2xl rounded-2xl border-2 border-slate-200 sm:px-10 backdrop-blur-lg">
          {!forgotMode ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="username" className="block text-xs font-black uppercase tracking-wider text-slate-700">
                  User ID / Agent ID
                </label>
                <div className="mt-1.5 relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="block w-full pl-10 pr-3 py-3 border-2 border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] transition-all text-sm"
                    placeholder="Enter admin or Agent ID (e.g., AGT1001)"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center">
                  <label htmlFor="password" className="block text-xs font-black uppercase tracking-wider text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="text-xs font-bold text-[#0B5ED7] hover:text-[#0a52be] transition-colors"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="mt-1.5 relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-10 pr-10 py-3 border-2 border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] transition-all text-sm"
                    placeholder="••••••••"
                  />
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-slate-400 hover:text-slate-600 focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex justify-center items-center py-3.5 px-4 rounded-xl shadow-lg text-sm font-black uppercase tracking-wider text-white bg-[#0B5ED7] hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-[#0B5ED7]/20 disabled:bg-slate-400 disabled:cursor-not-allowed transition-all active:scale-[0.98] border-b-4 border-[#D4AF37]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Securing Session...
                    </>
                  ) : (
                    'Secure Login'
                  )}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-6">
              <div className="text-center">
                <h3 className="text-lg font-bold text-slate-900">Reset Security Credentials</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Enter your registered User ID or Agent ID, and we will restore your default password.
                </p>
              </div>

              <div>
                <label htmlFor="forgotUsername" className="block text-sm font-semibold text-slate-700">
                  User ID / Agent ID
                </label>
                <div className="mt-1.5 relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <User className="h-5 w-5 text-slate-400" />
                  </div>
                  <input
                    id="forgotUsername"
                    type="text"
                    required
                    value={forgotUsername}
                    onChange={(e) => setForgotUsername(e.target.value)}
                    className="block w-full pl-10 pr-3 py-3 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] transition-all text-sm"
                    placeholder="e.g. admin or AGT1001"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setForgotMode(false)}
                  className="w-1/2 flex justify-center items-center py-2.5 px-4 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 bg-white hover:bg-slate-50 transition-all"
                >
                  Back to Login
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-1/2 flex justify-center items-center py-2.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-[#0B5ED7] hover:bg-[#0a52be] disabled:bg-slate-400 transition-all"
                >
                  {forgotLoading ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          )}
        </div>
        <p className="mt-6 text-center text-xs text-slate-400">
          Powered by KUBER PAY Gateway Protection • Secure Cryptographic Sessions
        </p>
      </div>
    </div>
  );
}
