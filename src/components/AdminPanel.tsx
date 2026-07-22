/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Users,
  Wallet,
  ArrowUpRight,
  TrendingUp,
  Download,
  Settings as SettingsIcon,
  Bell,
  LogOut,
  Plus,
  Edit,
  Trash2,
  Key,
  Check,
  X,
  FileText,
  Search,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Shield,
  Activity,
  UserCheck,
  Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import KuberLogo from './KuberLogo';
import { Agent, WalletTransfer, Withdrawal, ActivityLog, LoginLog, AppSettings, AppNotification } from '../types';
import PaymentSlip from './PaymentSlip';

interface AdminPanelProps {
  token: string;
  onLogout: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export default function AdminPanel({ token, onLogout, addToast }: AdminPanelProps) {
  // Sidebar state
  const [activeTab, setActiveTab] = useState<'dashboard' | 'wallet' | 'agents' | 'transfers' | 'withdrawals' | 'logs' | 'reports' | 'settings'>('dashboard');

  // Stats and dashboard state
  const [stats, setStats] = useState<any>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [transfers, setTransfers] = useState<WalletTransfer[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loginLogs, setLoginLogs] = useState<LoginLog[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  // Modals & Action States
  const [agentModal, setAgentModal] = useState<{ open: boolean; mode: 'create' | 'edit'; data?: any }>({ open: false, mode: 'create' });
  const [passwordModal, setPasswordModal] = useState<{ open: boolean; agentId?: string }>({ open: false });
  const [walletAction, setWalletAction] = useState<'none' | 'add' | 'remove'>('none');
  const [transferModal, setTransferModal] = useState(false);

  // Form Inputs
  const [agentName, setAgentName] = useState('');
  const [agentMobile, setAgentMobile] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPassword, setAgentPassword] = useState('');
  const [agentStatus, setAgentStatus] = useState<'Active' | 'Inactive'>('Active');

  const [resetPassWordInput, setResetPassWordInput] = useState('');

  const [walletAmount, setWalletAmount] = useState('');
  const [transferAgentId, setTransferAgentId] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [deductModal, setDeductModal] = useState(false);
  const [deductAgentId, setDeductAgentId] = useState('');
  const [deductAmount, setDeductAmount] = useState('');

  // Password change for Master Admin
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Report Selectors
  const [reportType, setReportType] = useState<'daily' | 'weekly' | 'monthly' | 'agent' | 'wallet'>('daily');
  const [reportAgentId, setReportAgentId] = useState('');

  // Filters for Tables
  const [withdrawalFilterAgent, setWithdrawalFilterAgent] = useState('');
  const [withdrawalFilterCustomer, setWithdrawalFilterCustomer] = useState('');
  const [withdrawalFilterStatus, setWithdrawalFilterStatus] = useState('');
  const [withdrawalFilterTxn, setWithdrawalFilterTxn] = useState('');
  const [withdrawalFilterDate, setWithdrawalFilterDate] = useState('');

  // Settings inputs
  const [siteNameInput, setSiteNameInput] = useState('');
  const [contactInput, setContactInput] = useState('');

  // Notifications Popover
  const [showNotifications, setShowNotifications] = useState(false);

  // Status and Slip Modal states
  const [selectedSlip, setSelectedSlip] = useState<Withdrawal | null>(null);
  const [statusModal, setStatusModal] = useState<{ open: boolean; txnId: string; status: Withdrawal['status'] } | null>(null);
  const [statusFailureReason, setStatusFailureReason] = useState('');
  const [statusUtr, setStatusUtr] = useState('');

  // Loading States
  const [loading, setLoading] = useState(true);

  // Fetch initial dashboard and entity states
  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [
        statsRes,
        agentsRes,
        transfersRes,
        withdrawalsRes,
        notifsRes,
        activityLogsRes,
        loginLogsRes,
        settingsRes
      ] = await Promise.all([
        fetch('/api/master/dashboard', { headers }),
        fetch('/api/master/agents', { headers }),
        fetch('/api/master/transfers', { headers }),
        fetch('/api/master/withdrawals', { headers }),
        fetch('/api/notifications', { headers }),
        fetch('/api/logs/activity', { headers }),
        fetch('/api/logs/login', { headers }),
        fetch('/api/settings')
      ]);

      const statsData = await statsRes.json();
      const agentsData = await agentsRes.json();
      const transfersData = await transfersRes.json();
      const withdrawalsData = await withdrawalsRes.json();
      const notifsData = await notifsRes.json();
      const activityData = await activityLogsRes.json();
      const loginData = await loginLogsRes.json();
      const settingsData = await settingsRes.json();

      if (statsData.success) setStats(statsData.stats);
      if (agentsData.success) setAgents(agentsData.agents);
      if (transfersData.success) setTransfers(transfersData.transfers);
      if (withdrawalsData.success) setWithdrawals(withdrawalsData.withdrawals);
      if (notifsData.success) setNotifications(notifsData.notifications);
      if (activityData.success) setActivityLogs(activityData.logs);
      if (loginData.success) setLoginLogs(loginData.logs);
      if (settingsData.success) {
        setSettings(settingsData.settings);
        setSiteNameInput(settingsData.settings.websiteName);
        setContactInput(settingsData.settings.contactDetails);
      }
    } catch (e) {
      console.error(e);
      addToast('error', 'Failed to retrieve banking data feeds.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [token]);

  // Master Wallet deposit/withdraw
  const handleWalletSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletAmount || isNaN(Number(walletAmount)) || Number(walletAmount) <= 0) {
      addToast('error', 'Please enter a valid amount greater than 0.');
      return;
    }

    const endpoint = walletAction === 'add' ? '/api/master/wallet/add' : '/api/master/wallet/remove';
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ amount: Number(walletAmount) })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', data.message);
        setWalletAmount('');
        setWalletAction('none');
        fetchData();
      } else {
        addToast('error', data.message || 'Operation failed.');
      }
    } catch (err) {
      addToast('error', 'Gateway timeout. Please try again.');
    }
  };

  // Agent Create/Edit Submit
  const handleAgentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agentName || !agentMobile || !agentEmail || (agentModal.mode === 'create' && !agentPassword)) {
      addToast('error', 'Please fill out all required fields.');
      return;
    }

    const payload = {
      name: agentName,
      mobile: agentMobile,
      email: agentEmail,
      status: agentStatus,
      password: agentPassword
    };

    try {
      const url = agentModal.mode === 'create' 
        ? '/api/master/agents' 
        : `/api/master/agents/${agentModal.data.id}`;
      const method = agentModal.mode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (response.ok && data.success) {
        addToast('success', data.message);
        setAgentModal({ open: false, mode: 'create' });
        // Reset Inputs
        setAgentName('');
        setAgentMobile('');
        setAgentEmail('');
        setAgentPassword('');
        setAgentStatus('Active');
        fetchData();
      } else {
        addToast('error', data.message || 'Operation failed.');
      }
    } catch (err) {
      addToast('error', 'Server error. Please verify input fields.');
    }
  };

  // Reset Agent Password
  const handleAgentPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPassWordInput) {
      addToast('error', 'Please enter a valid password.');
      return;
    }

    try {
      const response = await fetch(`/api/master/agents/${passwordModal.agentId}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ password: resetPassWordInput })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', data.message);
        setPasswordModal({ open: false });
        setResetPassWordInput('');
      } else {
        addToast('error', data.message || 'Failed to reset password.');
      }
    } catch (err) {
      addToast('error', 'Internal server error.');
    }
  };

  // Delete Agent
  const handleDeleteAgent = async (agentId: string) => {
    if (!confirm('Are you sure you want to permanently delete this Agent? Outstanding wallet balances will be refunded back to the Master Wallet.')) {
      return;
    }

    try {
      const response = await fetch(`/api/master/agents/${agentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', data.message);
        fetchData();
      } else {
        addToast('error', data.message);
      }
    } catch (err) {
      addToast('error', 'Server error during deletion.');
    }
  };

  // Fund Transfer
  const handleFundTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferAgentId || !transferAmount || isNaN(Number(transferAmount)) || Number(transferAmount) <= 0) {
      addToast('error', 'Please select an agent and enter a valid amount.');
      return;
    }

    try {
      const response = await fetch('/api/master/transfers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ agentId: transferAgentId, amount: Number(transferAmount) })
      });
      const data = await response.json();

      if (response.ok && data.success) {
        addToast('success', data.message);
        setTransferModal(false);
        setTransferAgentId('');
        setTransferAmount('');
        fetchData();
      } else {
        addToast('error', data.message || 'Failed to complete transfer.');
      }
    } catch (err) {
      addToast('error', 'Security transaction gateway error.');
    }
  };

  // Fund Deduction
  const handleFundDeduction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deductAgentId || !deductAmount || isNaN(Number(deductAmount)) || Number(deductAmount) <= 0) {
      addToast('error', 'Please select an agent and enter a valid amount.');
      return;
    }

    // Verify agent has sufficient balance first
    const agent = agents.find(a => a.id === deductAgentId);
    if (agent && agent.balance < Number(deductAmount)) {
      addToast('error', `Agent has insufficient balance. Agent's current balance is ₹${agent.balance.toLocaleString()}.`);
      return;
    }

    try {
      const response = await fetch('/api/master/deductions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ agentId: deductAgentId, amount: Number(deductAmount) })
      });
      const data = await response.json();

      if (response.ok && data.success) {
        addToast('success', data.message);
        setDeductModal(false);
        setDeductAgentId('');
        setDeductAmount('');
        fetchData();
      } else {
        addToast('error', data.message || 'Failed to complete deduction.');
      }
    } catch (err) {
      addToast('error', 'Security transaction gateway error.');
    }
  };

  // Update Withdrawal Status
  const handleUpdateWithdrawalStatus = async (
    txnId: string,
    status: Withdrawal['status'],
    options?: { failureReason?: string; utr?: string }
  ) => {
    try {
      const response = await fetch(`/api/master/withdrawals/${txnId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status, ...options })
      });
      const data = await response.json();

      if (response.ok && data.success) {
        addToast('success', data.message);
        fetchData();
      } else {
        addToast('error', data.message || 'Failed to update transaction status.');
      }
    } catch (err) {
      addToast('error', 'Failed to update ledger.');
    }
  };

  // Mark all notifications as read
  const handleMarkNotificationsRead = async () => {
    try {
      const response = await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        setNotifications(notifications.map(n => ({ ...n, read: true })));
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Change Admin Settings
  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          websiteName: siteNameInput,
          contactDetails: contactInput
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setSettings(data.settings);
        addToast('success', data.message);
      } else {
        addToast('error', data.message);
      }
    } catch (err) {
      addToast('error', 'Gateway failed.');
    }
  };

  // Change Master Admin Password
  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      addToast('error', 'New passwords do not match.');
      return;
    }

    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ oldPassword, newPassword })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', data.message);
        setOldPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      } else {
        addToast('error', data.message || 'Failed to change password.');
      }
    } catch (e) {
      addToast('error', 'Security portal connection error.');
    }
  };

  // Download Reports (Triggers native CSV download)
  const downloadReport = () => {
    let url = `/api/reports/download?type=${reportType}`;
    if (reportType === 'agent') {
      if (!reportAgentId) {
        addToast('error', 'Please select an agent for this report.');
        return;
      }
      url += `&agentId=${reportAgentId}`;
    }

    // Trigger file download using anchor tag
    const link = document.createElement('a');
    
    // To handle Auth token on browser native downloads cleanly, we can fetch as blob
    fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => {
      if (!res.ok) throw new Error('Unauthorized or invalid query parameters.');
      return res.blob();
    })
    .then(blob => {
      const blobUrl = window.URL.createObjectURL(blob);
      link.href = blobUrl;
      link.setAttribute('download', `${reportType}-report-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      addToast('success', 'Report compiled and downloaded successfully.');
    })
    .catch(err => {
      addToast('error', err.message || 'Report compile failed.');
    });
  };

  // Filtering withdrawals logic
  const filteredWithdrawals = withdrawals.filter(w => {
    const matchesAgent = !withdrawalFilterAgent || w.agentId.toLowerCase().includes(withdrawalFilterAgent.toLowerCase()) || w.agentName.toLowerCase().includes(withdrawalFilterAgent.toLowerCase());
    const matchesCustomer = !withdrawalFilterCustomer || w.customerName.toLowerCase().includes(withdrawalFilterCustomer.toLowerCase()) || w.mobile.includes(withdrawalFilterCustomer);
    const matchesStatus = !withdrawalFilterStatus || w.status === withdrawalFilterStatus;
    const matchesTxn = !withdrawalFilterTxn || w.id.toLowerCase().includes(withdrawalFilterTxn.toLowerCase());
    const matchesDate = !withdrawalFilterDate || w.date === withdrawalFilterDate;
    return matchesAgent && matchesCustomer && matchesStatus && matchesTxn && matchesDate;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <KuberLogo variant="login" showTagline={false} />
        <div className="mt-8 flex items-center gap-3 bg-white px-5 py-3 rounded-full border border-slate-100 shadow-md">
          <div className="w-5 h-5 border-2 border-[#0B5ED7] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-slate-600">Connecting Fintech Feeds...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* 1. LEFT SIDEBAR */}
      <aside className="w-64 bg-[#051C3E] text-white flex flex-col border-r-4 border-[#D4AF37] shadow-xl z-20 shrink-0">
        <div className="p-6 border-b border-slate-800">
          <KuberLogo variant="dashboard" />
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {[
            { id: 'dashboard', label: 'Dashboard Overview', icon: <TrendingUp className="w-4 h-4" /> },
            { id: 'wallet', label: 'Master Wallet', icon: <Wallet className="w-4 h-4" /> },
            { id: 'agents', label: 'Agent Management', icon: <Users className="w-4 h-4" /> },
            { id: 'transfers', label: 'Fund Transfers', icon: <ArrowUpRight className="w-4 h-4" /> },
            { id: 'withdrawals', label: 'Withdrawal Requests', icon: <FileText className="w-4 h-4" /> },
            { id: 'reports', label: 'Report Centre', icon: <Download className="w-4 h-4" /> },
            { id: 'logs', label: 'Security System Logs', icon: <Activity className="w-4 h-4" /> },
            { id: 'settings', label: 'Gateway Settings', icon: <SettingsIcon className="w-4 h-4" /> }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl text-sm font-semibold tracking-wide transition-all ${
                activeTab === item.id
                  ? 'bg-[#0B5ED7] text-white shadow-md border-l-4 border-[#D4AF37]'
                  : 'text-slate-400 hover:bg-[#082A5A] hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-2.5 p-2 bg-[#082A5A]/60 border border-slate-700/50 rounded-xl mb-3">
            <div className="p-1.5 bg-[#D4AF37]/10 rounded-lg text-[#D4AF37]">
              <Shield className="w-4 h-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold leading-none text-slate-200">MASTER ADMIN</p>
              <span className="text-[10px] text-slate-400 truncate block mt-1">Gateway ID: admin</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-rose-950/40 text-rose-300 hover:bg-rose-900/60 hover:text-white border border-rose-900/40 font-bold text-sm transition-all"
          >
            <LogOut className="w-4 h-4" />
            Logout Gateway
          </button>
        </div>
      </aside>

      {/* 2. MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TOP BAR */}
        <header className="h-16 bg-white border-b-2 border-slate-200 px-8 flex items-center justify-between shadow-sm z-10">
          <div className="flex items-center gap-2 text-slate-800">
            <h1 className="text-lg font-black tracking-tight text-[#051C3E]">KUBER SECURITY GATEWAY</h1>
            <span className="px-3 py-1 bg-green-100 text-green-700 text-[10px] font-black rounded-full uppercase tracking-tighter flex items-center gap-1.5"><span className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse" />Encrypted</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Real-time master balance indicator */}
            <div className="flex items-center gap-2.5 px-4 py-1.5 bg-slate-100 border-2 border-slate-200 rounded-xl">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Master Ledger</span>
              <span className="text-sm font-black text-slate-900">₹{(stats?.masterWalletBalance || 0).toLocaleString()}</span>
            </div>

            {/* Notifications Popover */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  if (!showNotifications) handleMarkNotificationsRead();
                }}
                className="relative p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-xl transition-all"
              >
                <Bell className="w-5 h-5" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 border-2 border-white rounded-full animate-pulse" />
                )}
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setShowNotifications(false)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2.5 w-80 bg-white border border-slate-100 shadow-xl rounded-2xl p-4 z-40 max-h-96 overflow-y-auto"
                    >
                      <div className="flex justify-between items-center pb-2 border-b border-slate-100 mb-3">
                        <span className="text-xs font-bold text-slate-900">Notifications History</span>
                        <span className="text-[10px] text-slate-400">Marked read automatically</span>
                      </div>
                      <div className="space-y-2.5">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-4">No new alerts.</p>
                        ) : (
                          notifications.map((notif) => (
                            <div key={notif.id} className="text-xs leading-relaxed p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                              <p className="text-slate-800 font-medium">{notif.message}</p>
                              <span className="text-[9px] text-slate-400 mt-1 block">
                                {new Date(notif.timestamp).toLocaleString()}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* WORKSPACE CONTENT AREA */}
        <main className="flex-1 overflow-y-auto p-8">
          
          {/* ========================================== */}
          {/* A. DASHBOARD VIEW */}
          {/* ========================================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              {/* Quick Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                
                {/* 1. Master Balance */}
                <div className="bg-[#0B5ED7] p-6 rounded-2xl shadow-xl text-white flex flex-col justify-between relative overflow-hidden border-b-4 border-[#D4AF37]">
                  <div className="absolute top-0 right-0 p-4 bg-white/10 rounded-bl-3xl">
                    <Wallet className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider block text-[#FFE066] opacity-90">Master Ledger Balance</span>
                    <h3 className="text-3xl font-black text-white mt-2">₹{(stats?.masterWalletBalance || 0).toLocaleString()}</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-white/15 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-white bg-white/15 px-2.5 py-0.5 rounded-full uppercase tracking-wider">Securely Guarded</span>
                    <button onClick={() => setActiveTab('wallet')} className="text-xs font-black text-[#D4AF37] hover:text-[#FFE066] hover:underline transition-colors">Adjust Balance</button>
                  </div>
                </div>

                {/* 2. Total Agents */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 bg-[#D4AF37]/5 rounded-bl-3xl">
                    <Users className="w-5 h-5 text-[#D4AF37]" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Authorized Agents</span>
                    <h3 className="text-3xl font-black text-slate-900 mt-2">{stats?.totalAgents || 0} Agents</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      {agents.filter(a => a.status === 'Active').length} Active • {agents.filter(a => a.status === 'Inactive').length} Inactive
                    </span>
                    <button onClick={() => setActiveTab('agents')} className="text-xs font-bold text-[#0B5ED7] hover:underline">Manage Agents</button>
                  </div>
                </div>

                {/* 3. Total Transfers */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 bg-emerald-500/5 rounded-bl-3xl">
                    <ArrowUpRight className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Total Allocated Funds</span>
                    <h3 className="text-3xl font-black text-slate-900 mt-2">₹{(stats?.totalFundTransferred || 0).toLocaleString()}</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">Master to Agent Flow</span>
                    <button onClick={() => setActiveTab('transfers')} className="text-xs font-bold text-[#0B5ED7] hover:underline">New Transfer</button>
                  </div>
                </div>

                {/* 4. Total Withdrawals */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 bg-purple-500/5 rounded-bl-3xl">
                    <FileText className="w-5 h-5 text-purple-500" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Total Customer Cashouts</span>
                    <h3 className="text-3xl font-black text-slate-900 mt-2">₹{(stats?.totalWithdrawals || 0).toLocaleString()}</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">Processed Payouts</span>
                    <button onClick={() => setActiveTab('withdrawals')} className="text-xs font-bold text-[#0B5ED7] hover:underline">View Ledger</button>
                  </div>
                </div>
              </div>

              {/* Status Breakdown Panel */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Withdrawal Status Bento Box */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <h4 className="font-extrabold text-slate-800">Financial Performance</h4>
                      <p className="text-xs text-slate-400">Daily Payout Trends & Velocity</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border">
                      <TrendingUp className="w-3.5 h-3.5 text-[#0B5ED7]" /> System Verified
                    </div>
                  </div>

                  {/* PREMIUM NATIVE SVG FINANCIAL CHART */}
                  <div className="h-56 bg-slate-50 rounded-xl p-4 relative overflow-hidden flex flex-col justify-between border border-slate-100">
                    <div className="absolute inset-0 opacity-10">
                      {/* Grid Lines */}
                      <svg width="100%" height="100%">
                        <line x1="0" y1="20%" x2="100%" y2="20%" stroke="#0B5ED7" strokeWidth="1" strokeDasharray="5,5" />
                        <line x1="0" y1="50%" x2="100%" y2="50%" stroke="#0B5ED7" strokeWidth="1" strokeDasharray="5,5" />
                        <line x1="0" y1="80%" x2="100%" y2="80%" stroke="#0B5ED7" strokeWidth="1" strokeDasharray="5,5" />
                      </svg>
                    </div>

                    <div className="flex-1 flex items-end">
                      {/* Interactive custom line drawing for dynamic fintech UI representation */}
                      <svg width="100%" height="100%" className="overflow-visible">
                        <defs>
                          <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0B5ED7" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#0B5ED7" stopOpacity="0.0" />
                          </linearGradient>
                        </defs>
                        {/* Area Fill */}
                        <path
                          d="M 10 140 Q 100 60 200 110 T 400 30 T 600 90 L 600 150 L 10 150 Z"
                          fill="url(#chartGrad)"
                          className="transition-all duration-1000"
                        />
                        {/* Stroke Path */}
                        <path
                          d="M 10 140 Q 100 60 200 110 T 400 30 T 600 90"
                          fill="none"
                          stroke="#0B5ED7"
                          strokeWidth="3.5"
                          strokeLinecap="round"
                          className="transition-all duration-1000"
                        />
                        {/* Glow Circles */}
                        <circle cx="200" cy="110" r="5" fill="#FFFFFF" stroke="#0B5ED7" strokeWidth="2.5" />
                        <circle cx="400" cy="30" r="5" fill="#FFFFFF" stroke="#D4AF37" strokeWidth="2.5" />
                      </svg>
                    </div>

                    <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase tracking-widest pt-2 border-t border-slate-100/10">
                      <span>MON 14</span>
                      <span>WED 16</span>
                      <span>FRI 18</span>
                      <span>TODAY (20)</span>
                    </div>
                  </div>
                </div>

                {/* Status Counter Breakdown */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
                  <div>
                    <h4 className="font-extrabold text-slate-800 mb-4">Cashout Ledger Statuses</h4>
                    <div className="space-y-4">
                      
                      {/* Pending */}
                      <div className="flex justify-between items-center p-3 rounded-xl bg-amber-50 border border-amber-100">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                          <div>
                            <p className="text-xs font-extrabold text-amber-900 leading-none">PENDING</p>
                            <span className="text-[10px] text-amber-500 mt-1 block">{stats?.pendingCount || 0} Transactions</span>
                          </div>
                        </div>
                        <span className="text-xs font-black text-amber-900">₹{(stats?.pendingWithdrawals || 0).toLocaleString()}</span>
                      </div>

                      {/* Processing */}
                      <div className="flex justify-between items-center p-3 rounded-xl bg-blue-50 border border-blue-100">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-[#0B5ED7]" />
                          <div>
                            <p className="text-xs font-extrabold text-[#0B5ED7] leading-none">PROCESSING</p>
                            <span className="text-[10px] text-[#0B5ED7] mt-1 block">{stats?.processingCount || 0} Transactions</span>
                          </div>
                        </div>
                        <span className="text-xs font-black text-[#0B5ED7]">₹{(stats?.processingWithdrawals || 0).toLocaleString()}</span>
                      </div>

                      {/* Success */}
                      <div className="flex justify-between items-center p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <div>
                            <p className="text-xs font-extrabold text-emerald-900 leading-none">SUCCESSFUL</p>
                            <span className="text-[10px] text-emerald-500 mt-1 block">{stats?.successCount || 0} Transactions</span>
                          </div>
                        </div>
                        <span className="text-xs font-black text-emerald-900">₹{(stats?.successfulWithdrawals || 0).toLocaleString()}</span>
                      </div>

                      {/* Failed */}
                      <div className="flex justify-between items-center p-3 rounded-xl bg-rose-50 border border-rose-100">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          <div>
                            <p className="text-xs font-extrabold text-rose-900 leading-none">FAILED</p>
                            <span className="text-[10px] text-rose-500 mt-1 block">{stats?.failedCount || 0} Transactions</span>
                          </div>
                        </div>
                        <span className="text-xs font-black text-rose-900">₹{(stats?.failedWithdrawals || 0).toLocaleString()}</span>
                      </div>

                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* B. MASTER WALLET MANAGEMENT */}
          {/* ========================================== */}
          {activeTab === 'wallet' && (
            <div className="space-y-8">
              <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-8 rounded-2xl border border-slate-800 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-80 h-80 bg-[#0B5ED7]/15 rounded-full filter blur-3xl translate-x-1/3 -translate-y-1/3" />
                <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#D4AF37]/5 rounded-full filter blur-3xl -translate-x-1/3 translate-y-1/3" />
                
                <div className="max-w-md z-10 relative">
                  <div className="flex items-center gap-2.5 mb-2 text-[#D4AF37] font-bold text-xs tracking-widest uppercase">
                    <Shield className="w-4 h-4" /> SECURED INTEGRATED BANKING LEDGER
                  </div>
                  <span className="text-xs text-slate-400">Current Cash Liquidity Reserves</span>
                  <h3 className="text-4xl font-black text-white mt-1">₹{(stats?.masterWalletBalance || 0).toLocaleString()}</h3>
                  
                  <div className="flex items-center gap-4 mt-6">
                    <button
                      onClick={() => setWalletAction('add')}
                      className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm shadow-lg shadow-[#0B5ED7]/20 transition-all"
                    >
                      <Plus className="w-4 h-4" /> Deposit Funds
                    </button>
                    <button
                      onClick={() => setWalletAction('remove')}
                      className="flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-sm border border-slate-700 transition-all"
                    >
                      <MinusIcon className="w-4 h-4" /> Remove Funds
                    </button>
                  </div>
                </div>
              </div>

              {/* Action Form if Triggered */}
              <AnimatePresence>
                {walletAction !== 'none' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm overflow-hidden"
                  >
                    <h4 className="font-extrabold text-slate-900 mb-1">
                      {walletAction === 'add' ? 'Add Reserves to Master Ledger' : 'Deduct Reserves from Master Ledger'}
                    </h4>
                    <p className="text-xs text-slate-400 mb-4">Funds adjustment will reflect immediately on logs.</p>
                    <form onSubmit={handleWalletSubmit} className="flex gap-4 items-end max-w-md">
                      <div className="flex-1">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Amount (INR)</label>
                        <input
                          type="number"
                          required
                          value={walletAmount}
                          onChange={(e) => setWalletAmount(e.target.value)}
                          className="w-full px-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                          placeholder="e.g. 500000"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setWalletAction('none');
                            setWalletAmount('');
                          }}
                          className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm rounded-xl transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="px-5 py-2.5 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm rounded-xl transition-all"
                        >
                          Confirm
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Allocation History Log */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
                <h4 className="font-extrabold text-slate-900 mb-4">Liquidity Allocations (Master to Agent transfers)</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b">
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Transfer ID</th>
                        <th className="py-3 px-4">Recipient Name</th>
                        <th className="py-3 px-4">Recipient ID</th>
                        <th className="py-3 px-4 text-right">Amount Allocated</th>
                        <th className="py-3 px-4 text-center">Security Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {transfers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">No allocations recorded yet.</td>
                        </tr>
                      ) : (
                        transfers.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-3.5 px-4 font-mono text-xs">{item.date} • {item.time}</td>
                            <td className="py-3.5 px-4 font-mono text-xs font-bold text-slate-900">{item.id}</td>
                            <td className="py-3.5 px-4 font-semibold text-slate-900">{item.agentName}</td>
                            <td className="py-3.5 px-4"><span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-bold text-slate-600">{item.agentId}</span></td>
                            <td className="py-3.5 px-4 text-right font-black text-slate-950">₹{item.amount.toLocaleString()}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* C. AGENT MANAGEMENT */}
          {/* ========================================== */}
          {activeTab === 'agents' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Authorized Agent List</h3>
                  <p className="text-xs text-slate-400">Activate, deactivate, reset credentials, or perform ledger resets.</p>
                </div>
                <button
                  onClick={() => {
                    setAgentModal({ open: true, mode: 'create' });
                    setAgentName('');
                    setAgentMobile('');
                    setAgentEmail('');
                    setAgentPassword('');
                    setAgentStatus('Active');
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm shadow-md shadow-[#0B5ED7]/10 transition-all"
                >
                  <Plus className="w-4 h-4" /> Provision Agent
                </button>
              </div>

              {/* List Table */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b">
                        <th className="py-3 px-4">Agent ID</th>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Mobile & Email</th>
                        <th className="py-3 px-4 text-right">Wallet Balance</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {agents.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">No authorized agents found.</td>
                        </tr>
                      ) : (
                        agents.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-4 px-4 font-mono text-xs font-bold text-slate-900">{item.id}</td>
                            <td className="py-4 px-4 font-bold text-slate-900">{item.name}</td>
                            <td className="py-4 px-4">
                              <div className="text-xs">
                                <p className="font-semibold text-slate-800">{item.mobile}</p>
                                <span className="text-slate-400 font-medium">{item.email}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-right font-black text-slate-950">₹{item.balance.toLocaleString()}</td>
                            <td className="py-4 px-4 text-center">
                              <button
                                onClick={async () => {
                                  // Toggle status
                                  const nextStatus = item.status === 'Active' ? 'Inactive' : 'Active';
                                  try {
                                    const res = await fetch(`/api/master/agents/${item.id}`, {
                                      method: 'PUT',
                                      headers: {
                                        'Content-Type': 'application/json',
                                        Authorization: `Bearer ${token}`
                                      },
                                      body: JSON.stringify({ status: nextStatus })
                                    });
                                    if (res.ok) {
                                      addToast('success', `Agent ${item.name} is now ${nextStatus}.`);
                                      fetchData();
                                    }
                                  } catch (e) {
                                    addToast('error', 'Failed to toggle status.');
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                                  item.status === 'Active'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100'
                                }`}
                              >
                                {item.status}
                              </button>
                            </td>
                            <td className="py-4 px-4 text-right">
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => {
                                    setAgentModal({ open: true, mode: 'edit', data: item });
                                    setAgentName(item.name);
                                    setAgentMobile(item.mobile);
                                    setAgentEmail(item.email);
                                    setAgentStatus(item.status);
                                  }}
                                  className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-[#0B5ED7] rounded-lg transition-colors"
                                  title="Edit Profile"
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setPasswordModal({ open: true, agentId: item.id })}
                                  className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-[#D4AF37] rounded-lg transition-colors"
                                  title="Reset Password"
                                >
                                  <Key className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    setDeductAgentId(item.id);
                                    setDeductModal(true);
                                  }}
                                  className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-rose-600 rounded-lg transition-colors"
                                  title="Cut/Deduct Funds"
                                >
                                  <MinusIcon className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteAgent(item.id)}
                                  className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                                  title="Delete Agent"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Modal overlay for create/edit */}
              <AnimatePresence>
                {agentModal.open && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white w-full max-w-md p-6 rounded-2xl border shadow-2xl relative"
                    >
                      <button
                        onClick={() => setAgentModal({ open: false, mode: 'create' })}
                        className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      
                      <h4 className="text-lg font-extrabold text-slate-900 mb-1">
                        {agentModal.mode === 'create' ? 'Provision New Agent Wallet' : 'Modify Agent Credentials'}
                      </h4>
                      <p className="text-xs text-slate-400 mb-6">Assign credentials and roles with cryptographic security.</p>
                      
                      <form onSubmit={handleAgentSubmit} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Full Name</label>
                          <input
                            type="text"
                            required
                            value={agentName}
                            onChange={(e) => setAgentName(e.target.value)}
                            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                            placeholder="e.g. Rohan Sharma"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Mobile Number</label>
                          <input
                            type="tel"
                            required
                            value={agentMobile}
                            onChange={(e) => setAgentMobile(e.target.value)}
                            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                            placeholder="10-digit mobile number"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email Address</label>
                          <input
                            type="email"
                            required
                            value={agentEmail}
                            onChange={(e) => setAgentEmail(e.target.value)}
                            className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                            placeholder="e.g. agent@kuberpay.com"
                          />
                        </div>

                        {agentModal.mode === 'create' && (
                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Password</label>
                            <input
                              type="password"
                              required
                              value={agentPassword}
                              onChange={(e) => setAgentPassword(e.target.value)}
                              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                              placeholder="Create strong password"
                            />
                          </div>
                        )}

                        {agentModal.mode === 'edit' && (
                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Account Status</label>
                            <select
                              value={agentStatus}
                              onChange={(e: any) => setAgentStatus(e.target.value)}
                              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm bg-white"
                            >
                              <option value="Active">Active</option>
                              <option value="Inactive">Inactive</option>
                            </select>
                          </div>
                        )}

                        <div className="pt-4 flex gap-3">
                          <button
                            type="button"
                            onClick={() => setAgentModal({ open: false, mode: 'create' })}
                            className="w-1/2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm rounded-xl transition-all"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="w-1/2 py-2.5 px-4 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm rounded-xl transition-all"
                          >
                            {agentModal.mode === 'create' ? 'Provision Wallet' : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              {/* Password reset modal overlay */}
              <AnimatePresence>
                {passwordModal.open && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white w-full max-w-sm p-6 rounded-2xl border shadow-2xl relative"
                    >
                      <button
                        onClick={() => setPasswordModal({ open: false })}
                        className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      
                      <h4 className="text-lg font-extrabold text-slate-900 mb-1">Reset Agent Password</h4>
                      <p className="text-xs text-slate-400 mb-6">Force reset credential for agent ID {passwordModal.agentId}.</p>
                      
                      <form onSubmit={handleAgentPasswordReset} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">New Password</label>
                          <input
                            type="password"
                            required
                            value={resetPassWordInput}
                            onChange={(e) => setResetPassWordInput(e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                            placeholder="Enter new secure password"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm rounded-xl transition-all"
                        >
                          Reset Credentials
                        </button>
                      </form>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              {/* Fund deduction modal overlay */}
              <AnimatePresence>
                {deductModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white w-full max-w-sm p-6 rounded-2xl border shadow-2xl relative"
                    >
                      <button
                        onClick={() => {
                          setDeductModal(false);
                          setDeductAgentId('');
                          setDeductAmount('');
                        }}
                        className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                      
                      <h4 className="text-lg font-extrabold text-slate-900 mb-1">Deduct Agent Funds</h4>
                      <p className="text-xs text-slate-400 mb-6">
                        Cut funds from an agent's wallet and refund them to the Master Wallet.
                      </p>
                      
                      <form onSubmit={handleFundDeduction} className="space-y-4">
                        {!deductAgentId ? (
                          <div>
                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Select Agent</label>
                            <select
                              required
                              value={deductAgentId}
                              onChange={(e) => setDeductAgentId(e.target.value)}
                              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-sm bg-white"
                            >
                              <option value="">-- Choose Agent --</option>
                              {agents.filter(a => a.status === 'Active' && a.balance > 0).map(a => (
                                <option key={a.id} value={a.id}>
                                  {a.name} ({a.id}) — Balance: ₹{a.balance.toLocaleString()}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div>
                            <p className="text-xs font-bold text-slate-500 mb-2">
                              Agent: <span className="text-slate-900 font-extrabold">{agents.find(a => a.id === deductAgentId)?.name || 'Agent'} ({deductAgentId})</span>
                            </p>
                            <p className="text-xs font-bold text-slate-500 mb-2">
                              Current Balance: <span className="text-slate-900 font-black">₹{(agents.find(a => a.id === deductAgentId)?.balance || 0).toLocaleString()}</span>
                            </p>
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Amount to Deduct (INR)</label>
                          <input
                            type="number"
                            required
                            value={deductAmount}
                            onChange={(e) => setDeductAmount(e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-sm"
                            placeholder="e.g. 5000"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl transition-all"
                        >
                          Deduct & Refund to Master
                        </button>
                      </form>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ========================================== */}
          {/* D. FUND TRANSFERS MODULE */}
          {/* ========================================== */}
          {activeTab === 'transfers' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Fund Transfers (Master → Agent Wallets)</h3>
                  <p className="text-xs text-slate-400">Transfer liquidity down to active agent wallets securely.</p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setDeductAgentId('');
                      setDeductAmount('');
                      setDeductModal(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md shadow-rose-600/10 transition-all"
                  >
                    <MinusIcon className="w-4 h-4" /> Deduct Liquidity
                  </button>
                  <button
                    onClick={() => setTransferModal(true)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm shadow-md shadow-[#0B5ED7]/10 transition-all"
                  >
                    <Plus className="w-4 h-4" /> Transfer Liquidity
                  </button>
                </div>
              </div>

              {/* Historical Log */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b">
                        <th className="py-3 px-4">Allocation ID</th>
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Agent Name</th>
                        <th className="py-3 px-4">Agent ID</th>
                        <th className="py-3 px-4 text-right">Amount Allocations</th>
                        <th className="py-3 px-4 text-center">Security Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {transfers.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">No allocations recorded yet.</td>
                        </tr>
                      ) : (
                        transfers.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-3.5 px-4 font-mono text-xs font-bold text-slate-900">{item.id}</td>
                            <td className="py-3.5 px-4 font-mono text-xs">{item.date} • {item.time}</td>
                            <td className="py-3.5 px-4 font-semibold text-slate-900">{item.agentName}</td>
                            <td className="py-3.5 px-4"><span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-bold text-slate-600">{item.agentId}</span></td>
                            <td className="py-3.5 px-4 text-right font-black text-slate-950">₹{item.amount.toLocaleString()}</td>
                            <td className="py-3.5 px-4 text-center">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                                {item.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Fund Transfer Modal */}
              <AnimatePresence>
                {transferModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-white w-full max-w-md p-6 rounded-2xl border shadow-2xl relative"
                    >
                      <button
                        onClick={() => setTransferModal(false)}
                        className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <h4 className="text-lg font-extrabold text-slate-900 mb-1">Transfer Liquidity Reserves</h4>
                      <p className="text-xs text-slate-400 mb-6">Allocate liquidity down to an Active agent wallet immediately.</p>

                      <form onSubmit={handleFundTransfer} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Select Agent</label>
                          <select
                            required
                            value={transferAgentId}
                            onChange={(e) => setTransferAgentId(e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm bg-white"
                          >
                            <option value="">-- Choose Agent --</option>
                            {agents.filter(a => a.status === 'Active').map(a => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.id}) — Balance: ₹{a.balance.toLocaleString()}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#4c566a] uppercase mb-1.5">Transfer Amount (INR)</label>
                          <input
                            type="number"
                            required
                            value={transferAmount}
                            onChange={(e) => setTransferAmount(e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm"
                            placeholder="e.g. 100000"
                          />
                        </div>

                        <div className="pt-4 flex gap-3">
                          <button
                            type="button"
                            onClick={() => setTransferModal(false)}
                            className="w-1/2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm rounded-xl transition-all"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="w-1/2 py-2.5 px-4 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm rounded-xl transition-all"
                          >
                            Complete Transfer
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ========================================== */}
          {/* E. WITHDRAWAL MANAGEMENT */}
          {/* ========================================== */}
          {activeTab === 'withdrawals' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">Withdrawal Ledger / Approvals</h3>
                <p className="text-xs text-slate-400">View and transition withdrawal statuses with real-time wallet audits.</p>
              </div>

              {/* Search and Filters Bar */}
              <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Filter by Agent</label>
                  <input
                    type="text"
                    value={withdrawalFilterAgent}
                    onChange={(e) => setWithdrawalFilterAgent(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-[#0B5ED7]"
                    placeholder="ID or Agent Name"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Filter by Customer</label>
                  <input
                    type="text"
                    value={withdrawalFilterCustomer}
                    onChange={(e) => setWithdrawalFilterCustomer(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-[#0B5ED7]"
                    placeholder="Customer Name or Mobile"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Filter by Status</label>
                  <select
                    value={withdrawalFilterStatus}
                    onChange={(e) => setWithdrawalFilterStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Processing">Processing</option>
                    <option value="Success">Success</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Filter by Transaction ID</label>
                  <input
                    type="text"
                    value={withdrawalFilterTxn}
                    onChange={(e) => setWithdrawalFilterTxn(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-[#0B5ED7]"
                    placeholder="e.g. TXN10001"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Filter by Date</label>
                  <input
                    type="date"
                    value={withdrawalFilterDate}
                    onChange={(e) => setWithdrawalFilterDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs focus:ring-1 focus:ring-[#0B5ED7]"
                  />
                </div>
              </div>

              {/* Ledger list */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b">
                        <th className="py-3 px-4">Txn ID</th>
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Agent details</th>
                        <th className="py-3 px-4">Customer Details</th>
                        <th className="py-3 px-4">Bank & Account info</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-center">Ledger Status</th>
                        <th className="py-3 px-4 text-right">Transition Status</th>
                        <th className="py-3 px-4 text-center">Slip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {filteredWithdrawals.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">No customer cashouts matched your filters.</td>
                        </tr>
                      ) : (
                        filteredWithdrawals.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-4 px-4 font-mono text-xs font-bold text-slate-900">{item.id}</td>
                            <td className="py-4 px-4 font-mono text-xs leading-tight">{item.date}<br /><span className="text-slate-400">{item.time}</span></td>
                            <td className="py-4 px-4">
                              <div className="text-xs">
                                <p className="font-bold text-slate-900">{item.agentName}</p>
                                <span className="text-slate-400 font-medium">{item.agentId}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="text-xs">
                                <p className="font-bold text-slate-900">{item.customerName}</p>
                                <span className="text-slate-400 font-medium">{item.mobile}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="text-xs leading-tight">
                                <p className="font-bold text-slate-800">{item.bankName}</p>
                                <p className="text-slate-600 font-semibold mt-0.5">A/C: {item.accountNumber}</p>
                                <span className="text-[10px] text-slate-400 font-bold block uppercase mt-0.5">IFSC: {item.ifscCode}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-right font-black text-slate-950">₹{item.amount.toLocaleString()}</td>
                            <td className="py-4 px-4 text-center">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                item.status === 'Pending' ? 'bg-amber-50 text-amber-700 border-amber-100' :
                                item.status === 'Processing' ? 'bg-blue-50 text-[#0B5ED7] border-blue-100' :
                                item.status === 'Success' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                'bg-rose-50 text-rose-700 border-rose-100'
                              }`}>
                                {item.status}
                              </span>
                            </td>
                            <td className="py-4 px-4 text-right">
                              <select
                                value={item.status}
                                onChange={(e) => {
                                  const nextStatus = e.target.value as any;
                                  if (nextStatus === 'Failed' || nextStatus === 'Success') {
                                    setStatusModal({ open: true, txnId: item.id, status: nextStatus });
                                    setStatusFailureReason('');
                                    setStatusUtr(item.utr || '');
                                  } else {
                                    handleUpdateWithdrawalStatus(item.id, nextStatus);
                                  }
                                }}
                                className="px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-1 focus:ring-[#0B5ED7]"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Processing">Processing</option>
                                <option value="Success">Success</option>
                                <option value="Failed">Failed</option>
                              </select>
                            </td>
                            <td className="py-4 px-4 text-center">
                              <button
                                onClick={() => setSelectedSlip(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#051C3E] hover:bg-[#0B5ED7] hover:shadow text-white text-[10px] font-black uppercase tracking-wider rounded-lg transition-all"
                              >
                                <Printer className="w-3.5 h-3.5" /> Slip
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* F. SYSTEM LOGS */}
          {/* ========================================== */}
          {activeTab === 'logs' && (
            <div className="space-y-8">
              <div className="border-b border-slate-200 pb-2 flex gap-4">
                <button className="text-sm font-bold text-slate-900 border-b-2 border-[#0B5ED7] pb-2">Activity History Audit Trails</button>
                <button className="text-sm font-bold text-slate-400 pb-2 hover:text-slate-600 transition-colors">Login History IP Audits</button>
              </div>

              {/* Activity logs list */}
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                  <h4 className="font-extrabold text-slate-900 text-sm">System Auditor Active Logs</h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 uppercase text-[10px] font-bold tracking-wider border-b">
                        <th className="py-3 px-4">Timestamp</th>
                        <th className="py-3 px-4">Actor</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Operation</th>
                        <th className="py-3 px-4">Details</th>
                        <th className="py-3 px-4">IP Address</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-slate-700">
                      {activityLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50/50 transition-colors text-xs">
                          <td className="py-3 px-4 font-mono text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                          <td className="py-3 px-4 font-bold text-slate-900">{log.userName} ({log.userId})</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                              log.role === 'MASTER_ADMIN' ? 'bg-[#0B5ED7]/10 text-[#0B5ED7]' : 'bg-[#D4AF37]/10 text-[#D4AF37]'
                            }`}>
                              {log.role}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{log.activity}</td>
                          <td className="py-3 px-4 text-slate-500">{log.details}</td>
                          <td className="py-3 px-4 font-mono text-slate-400">{log.ipAddress}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* G. REPORT CENTRE */}
          {/* ========================================== */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">Fintech Exports Center</h3>
                <p className="text-xs text-slate-400">Download formatted CSV reports directly for internal bookkeeping.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Export Control Panel Card */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm md:col-span-1 space-y-4">
                  <h4 className="font-extrabold text-slate-900">Compile Export Parameters</h4>
                  
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Select Report Class</label>
                    <select
                      value={reportType}
                      onChange={(e: any) => setReportType(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white"
                    >
                      <option value="daily">Daily Withdrawal Report</option>
                      <option value="weekly">Weekly Withdrawal Report</option>
                      <option value="monthly">Monthly Withdrawal Report</option>
                      <option value="agent">Agent Wise Report</option>
                      <option value="wallet">Wallet Transfers Report</option>
                    </select>
                  </div>

                  {reportType === 'agent' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Select Target Agent</label>
                      <select
                        required
                        value={reportAgentId}
                        onChange={(e) => setReportAgentId(e.target.value)}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white"
                      >
                        <option value="">-- Choose Agent --</option>
                        {agents.map(a => (
                          <option key={a.id} value={a.id}>{a.name} ({a.id})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <button
                    onClick={downloadReport}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-sm rounded-xl transition-all shadow-md shadow-[#0B5ED7]/15"
                  >
                    <Download className="w-4 h-4" /> Download CSV Document
                  </button>
                </div>

                {/* Report Explanatory Bento */}
                <div className="md:col-span-2 space-y-6">
                  <div className="p-6 bg-slate-900 text-white rounded-2xl relative overflow-hidden">
                    <div className="absolute right-0 bottom-0 w-32 h-32 bg-white/5 rounded-full filter blur-xl" />
                    <h4 className="font-extrabold text-white mb-2">Security Compliance Notification</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      All download requests are audited inside activity logs. KUBER PAY ensures compliance with standard financial protection acts. Do not distribute exported ledgers to unauthorized units.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-100 flex items-start gap-3">
                      <div className="p-2 bg-[#0B5ED7]/5 rounded-xl text-[#0B5ED7] shrink-0">
                        <CheckCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">CSV Excel Ready</p>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">All generated CSV sheets are formatted for immediate importing into standard sheets or pivot software.</p>
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-100 flex items-start gap-3">
                      <div className="p-2 bg-[#D4AF37]/5 rounded-xl text-[#D4AF37] shrink-0">
                        <CheckCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-800">Dynamic Date Bounds</p>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">All records dynamically bounds to correct dates relative to UTC-based ledger timestamps.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* H. GATEWAY SETTINGS */}
          {/* ========================================== */}
          {activeTab === 'settings' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Website Settings Form */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-slate-900 mb-2">Website Layout Configurations</h4>
                  <form onSubmit={handleUpdateSettings} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Application Name</label>
                      <input
                        type="text"
                        required
                        value={siteNameInput}
                        onChange={(e) => setSiteNameInput(e.target.value)}
                        className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-[#0B5ED7]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Contact Support Coordinates</label>
                      <input
                        type="text"
                        required
                        value={contactInput}
                        onChange={(e) => setContactInput(e.target.value)}
                        className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-[#0B5ED7]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-xs rounded-xl transition-all"
                    >
                      Save Configurations
                    </button>
                  </form>
                </div>

                {/* Secure Password Update */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                  <h4 className="font-extrabold text-slate-900 mb-2">Change Master Credentials</h4>
                  <form onSubmit={handleChangeMasterPassword} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Current Password</label>
                      <input
                        type="password"
                        required
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-[#0B5ED7]"
                        placeholder="••••••••"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">New Password</label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-[#0B5ED7]"
                        placeholder="Min 6 characters"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Confirm New Password</label>
                      <input
                        type="password"
                        required
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-[#0B5ED7]"
                        placeholder="••••••••"
                      />
                    </div>

                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-[#0B5ED7] hover:bg-[#0a52be] text-white font-bold text-xs rounded-xl transition-all"
                    >
                      Change Master Password
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

        </main>
      </div>

      {selectedSlip && (
        <PaymentSlip
          withdrawal={selectedSlip}
          onClose={() => setSelectedSlip(null)}
        />
      )}

      {/* Status Update Prompt Modal (Success/Failed Override details) */}
      <AnimatePresence>
        {statusModal && statusModal.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-md p-6 rounded-2xl border shadow-2xl relative"
            >
              <button
                onClick={() => setStatusModal(null)}
                className="absolute top-4 right-4 p-1 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>

              <h4 className="text-lg font-extrabold text-slate-900 mb-1 flex items-center gap-2">
                {statusModal.status === 'Success' ? (
                  <span className="text-emerald-600">Mark Transaction Success</span>
                ) : (
                  <span className="text-rose-600">Reject / Fail Payout</span>
                )}
              </h4>
              <p className="text-xs text-slate-400 mb-6">
                Updating status for transaction ID <span className="font-mono font-bold text-slate-700">{statusModal.txnId}</span>.
              </p>

              <div className="space-y-4">
                {statusModal.status === 'Success' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Bank UTR / Reference Number (Optional)</label>
                    <input
                      type="text"
                      value={statusUtr}
                      onChange={(e) => setStatusUtr(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] text-sm uppercase font-mono text-slate-900 bg-white"
                      placeholder="Leave blank to auto-generate"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">If specified, this exact UTR will be printed permanently on the client slip.</p>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Reason for Failure (Required)</label>
                    <textarea
                      required
                      value={statusFailureReason}
                      onChange={(e) => setStatusFailureReason(e.target.value)}
                      rows={3}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 text-sm font-semibold text-slate-900 bg-white"
                      placeholder="e.g. Beneficiary Name Mismatch / Invalid Account"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">This reason will be visible to the Agent and printed on the official failure receipt.</p>
                  </div>
                )}

                <div className="pt-4 flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStatusModal(null)}
                    className="w-1/2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-sm rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (statusModal.status === 'Failed' && !statusFailureReason.trim()) {
                        addToast('error', 'Please provide a failure reason.');
                        return;
                      }
                      handleUpdateWithdrawalStatus(statusModal.txnId, statusModal.status, {
                        failureReason: statusFailureReason,
                        utr: statusUtr
                      });
                      setStatusModal(null);
                    }}
                    className={`w-1/2 py-2.5 px-4 text-white font-bold text-sm rounded-xl transition-all ${
                      statusModal.status === 'Success'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    Confirm Transition
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

// Inline subtraction icon
function MinusIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="5" y1="12" x2="19" y2="12"></line>
    </svg>
  );
}
