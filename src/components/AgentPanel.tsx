/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Wallet,
  ArrowUpRight,
  Send,
  History,
  ShieldCheck,
  Search,
  Bell,
  LogOut,
  X,
  Printer,
  Copy,
  CheckCircle2,
  Calendar,
  KeyRound,
  FileCheck2,
  Lock,
  ChevronDown,
  RefreshCw,
  Download,
  Plus,
  Edit,
  Trash2,
  Eye,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import KuberLogo from './KuberLogo';
import { Withdrawal, AppNotification } from '../types';
import PaymentSlip from './PaymentSlip';

interface AgentPanelProps {
  token: string;
  onLogout: () => void;
  addToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export default function AgentPanel({ token, onLogout, addToast }: AgentPanelProps) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'withdrawal' | 'history' | 'security'>('dashboard');

  // Stats & Dynamic State
  const [stats, setStats] = useState<any>(null);
  const [transactions, setTransactions] = useState<Withdrawal[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  
  // Withdrawal Form Inputs
  const [customerName, setCustomerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [paymentMode, setPaymentMode] = useState<'Bank Transfer' | 'IMPS' | 'NEFT' | 'RTGS'>('IMPS');

  // Search & Filters for History
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');

  // Security Form
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Transaction Success State
  const [lastReceipt, setLastReceipt] = useState<Withdrawal | null>(null);

  // Selected Slip for Modal View
  const [selectedSlip, setSelectedSlip] = useState<Withdrawal | null>(null);

  // Beneficiary Management States
  const [beneficiaries, setBeneficiaries] = useState<any[]>([]);
  const [withdrawalStep, setWithdrawalStep] = useState<'list' | 'add' | 'pay'>('list');
  const [selectedBeneficiary, setSelectedBeneficiary] = useState<any | null>(null);
  const [benMobile, setBenMobile] = useState('');
  const [benAccountHolderName, setBenAccountHolderName] = useState('');
  const [benAccountNumber, setBenAccountNumber] = useState('');
  const [benConfirmAccountNumber, setBenConfirmAccountNumber] = useState('');
  const [benIfscCode, setBenIfscCode] = useState('');
  const [benIsVerified, setBenIsVerified] = useState(false);
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState<string | null>(null);
  const [searchBeneficiaryQuery, setSearchBeneficiaryQuery] = useState('');
  const [viewingBeneficiary, setViewingBeneficiary] = useState<any | null>(null);

  // States
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Fetch Agent Stats & Ledger
  const fetchAgentData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      
      const [statsRes, txnsRes, notifsRes, bensRes] = await Promise.all([
        fetch('/api/agent/dashboard', { headers }),
        fetch(`/api/agent/transactions?filter=${dateFilter}&search=${searchQuery}`, { headers }),
        fetch('/api/notifications', { headers }),
        fetch('/api/agent/beneficiaries', { headers })
      ]);

      const statsData = await statsRes.json();
      const txnsData = await txnsRes.json();
      const notifsData = await notifsRes.json();
      const bensData = await bensRes.json();

      if (statsData.success) setStats(statsData.stats);
      if (txnsData.success) setTransactions(txnsData.transactions);
      if (notifsData.success) setNotifications(notifsData.notifications);
      if (bensData.success) setBeneficiaries(bensData.beneficiaries);
    } catch (e) {
      console.error(e);
      addToast('error', 'Failed to synchronize ledger feeds.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgentData();
  }, [token, dateFilter, searchQuery]);

  // --- Beneficiary Handlers ---
  const getBankNameFromIfsc = (ifsc: string) => {
    const prefix = ifsc.trim().slice(0, 4).toUpperCase();
    switch (prefix) {
      case 'SBIN': return 'State Bank of India';
      case 'HDFC': return 'HDFC Bank';
      case 'ICIC': return 'ICICI Bank';
      case 'UTIB': return 'Axis Bank';
      case 'BARB': return 'Bank of Baroda';
      case 'PUNB': return 'Punjab National Bank';
      case 'KKBK': return 'Kotak Mahindra Bank';
      case 'ANDB': return 'Andhra Bank';
      case 'CNRB': return 'Canara Bank';
      case 'IDIB': return 'Indian Bank';
      case 'IOBA': return 'Indian Overseas Bank';
      case 'YESB': return 'YES Bank';
      case 'INDB': return 'IndusInd Bank';
      default: return 'Online Bank Settlement';
    }
  };

  const handleVerifyBeneficiary = () => {
    if (!benMobile || !benAccountHolderName || !benAccountNumber || !benConfirmAccountNumber || !benIfscCode) {
      addToast('error', 'All fields are mandatory.');
      return;
    }

    if (benMobile.length !== 10 || isNaN(Number(benMobile))) {
      addToast('error', 'Mobile Number must be exactly 10 digits.');
      return;
    }

    if (benAccountNumber !== benConfirmAccountNumber) {
      addToast('error', 'Account Number and Confirm Account Number must match.');
      return;
    }

    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
    if (!ifscRegex.test(benIfscCode)) {
      addToast('error', 'IFSC Code must be in a valid format (e.g. SBIN0001234).');
      return;
    }

    // Run duplicate check on the client side too
    const duplicateExists = beneficiaries.some(b => 
      b.id !== editingBeneficiaryId &&
      b.accountNumber.trim() === benAccountNumber.trim() && 
      b.ifscCode.trim().toUpperCase() === benIfscCode.trim().toUpperCase()
    );
    if (duplicateExists) {
      addToast('error', 'Duplicate beneficiary with the same Account Number and IFSC Code.');
      return;
    }

    setBenIsVerified(true);
    const bank = getBankNameFromIfsc(benIfscCode);
    addToast('success', `Verified: Beneficiary bank coordinates successfully routing to ${bank}.`);
  };

  const handleSaveBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!benMobile || !benAccountHolderName || !benAccountNumber || !benConfirmAccountNumber || !benIfscCode) {
      addToast('error', 'All fields are mandatory.');
      return;
    }

    if (benMobile.length !== 10 || isNaN(Number(benMobile))) {
      addToast('error', 'Mobile Number must be exactly 10 digits.');
      return;
    }

    if (benAccountNumber !== benConfirmAccountNumber) {
      addToast('error', 'Account Number and Confirm Account Number must match.');
      return;
    }

    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/i;
    if (!ifscRegex.test(benIfscCode)) {
      addToast('error', 'IFSC Code must be in a valid format (e.g. SBIN0001234).');
      return;
    }

    const body = {
      mobile: benMobile,
      accountHolderName: benAccountHolderName,
      accountNumber: benAccountNumber,
      confirmAccountNumber: benConfirmAccountNumber,
      ifscCode: benIfscCode
    };

    setSubmitting(true);
    try {
      const isEditing = !!editingBeneficiaryId;
      const url = isEditing ? `/api/agent/beneficiaries/${editingBeneficiaryId}` : '/api/agent/beneficiaries';
      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body)
      });

      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', isEditing ? 'Beneficiary Updated Successfully' : 'Beneficiary Added Successfully');
        // Clear beneficiary form states
        setBenMobile('');
        setBenAccountHolderName('');
        setBenAccountNumber('');
        setBenConfirmAccountNumber('');
        setBenIfscCode('');
        setBenIsVerified(false);
        setEditingBeneficiaryId(null);
        // Back to list
        setWithdrawalStep('list');
        fetchAgentData();
      } else {
        addToast('error', data.message || 'Failed to save beneficiary.');
      }
    } catch (err) {
      addToast('error', 'Network error while saving beneficiary.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditBeneficiary = (ben: any) => {
    setBenMobile(ben.mobile);
    setBenAccountHolderName(ben.accountHolderName);
    setBenAccountNumber(ben.accountNumber);
    setBenConfirmAccountNumber(ben.accountNumber);
    setBenIfscCode(ben.ifscCode);
    setBenIsVerified(true);
    setEditingBeneficiaryId(ben.id);
    setWithdrawalStep('add');
  };

  const handleDeleteBeneficiary = async (benId: string) => {
    if (!window.confirm('Are you sure you want to delete this beneficiary?')) {
      return;
    }

    try {
      const response = await fetch(`/api/agent/beneficiaries/${benId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', 'Beneficiary Deleted Successfully');
        fetchAgentData();
      } else {
        addToast('error', data.message || 'Failed to delete beneficiary.');
      }
    } catch (err) {
      addToast('error', 'Network error while deleting beneficiary.');
    }
  };

  const handleSelectBeneficiary = (ben: any) => {
    setSelectedBeneficiary(ben);
    setCustomerName(ben.accountHolderName);
    setMobile(ben.mobile);
    setAccountHolderName(ben.accountHolderName);
    setAccountNumber(ben.accountNumber);
    setConfirmAccountNumber(ben.accountNumber);
    setIfscCode(ben.ifscCode);
    setBankName(getBankNameFromIfsc(ben.ifscCode));
    setAmount('');
    setRemarks('');
    setPaymentMode('IMPS');
    setWithdrawalStep('pay');
  };

  // Handle Cashout submission
  const handleWithdrawalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Field required checks
    if (!customerName || !mobile || !bankName || !accountHolderName || !accountNumber || !confirmAccountNumber || !ifscCode || !amount) {
      addToast('error', 'Please fill out all required withdrawal inputs.');
      return;
    }

    if (accountNumber !== confirmAccountNumber) {
      addToast('error', 'Account numbers do not match.');
      return;
    }

    if (isNaN(Number(amount)) || Number(amount) <= 0) {
      addToast('error', 'Amount must be a valid positive number.');
      return;
    }

    if (Number(amount) > (stats?.walletBalance || 0)) {
      addToast('error', `Insufficient wallet balance. Max available: ₹${(stats?.walletBalance || 0).toLocaleString()}`);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/agent/withdrawal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          customerName,
          mobile,
          bankName,
          accountHolderName,
          accountNumber,
          confirmAccountNumber,
          ifscCode,
          amount: Number(amount),
          remarks,
          paymentMode
        })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        addToast('success', data.message);
        setLastReceipt(data.withdrawal);
        setSelectedSlip(data.withdrawal); // Pop open the beautiful payment slip automatically
        
        // Reset Inputs
        setCustomerName('');
        setMobile('');
        setBankName('');
        setAccountHolderName('');
        setAccountNumber('');
        setConfirmAccountNumber('');
        setIfscCode('');
        setAmount('');
        setRemarks('');
        
        fetchAgentData();
      } else {
        addToast('error', data.message || 'Withdrawal request declined.');
      }
    } catch (err) {
      addToast('error', 'Transactional gateway connection failure.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle password updates
  const handlePasswordUpdate = async (e: React.FormEvent) => {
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
        addToast('error', data.message || 'Credential update declined.');
      }
    } catch (err) {
      addToast('error', 'Unable to connect to security gateway.');
    }
  };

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

  // Helper to copy text to clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    addToast('success', 'Transaction ID copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <KuberLogo variant="login" showTagline={false} />
        <div className="mt-8 flex items-center gap-3 bg-white px-5 py-3 rounded-full border border-slate-100 shadow-md">
          <div className="w-5 h-5 border-2 border-[#0B5ED7] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-semibold text-slate-600">Connecting Authorized Workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* LEFT BRAND SIDEBAR */}
      <aside className="w-full md:w-64 bg-[#051C3E] text-white flex flex-col border-r-4 border-[#D4AF37] shadow-xl z-20 shrink-0">
        <div className="p-6 border-b border-slate-800 flex justify-between items-center md:block">
          <KuberLogo variant="dashboard" />
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {[
            { id: 'dashboard', label: 'Agent Workspace', icon: <Wallet className="w-4 h-4" /> },
            { id: 'withdrawal', label: 'Payout Cashout', icon: <Send className="w-4 h-4" /> },
            { id: 'history', label: 'Transaction History', icon: <History className="w-4 h-4" /> },
            { id: 'security', label: 'Security Portal', icon: <KeyRound className="w-4 h-4" /> }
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
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold leading-none text-slate-200">AUTHORIZED AGENT</p>
              <span className="text-[10px] text-slate-400 truncate block mt-1">ID: AGT1001</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-rose-950/40 text-rose-300 hover:bg-rose-900/60 hover:text-white border border-rose-900/40 font-bold text-sm transition-all"
          >
            <LogOut className="w-4 h-4" />
            Logout Session
          </button>
        </div>
      </aside>

      {/* RIGHT MAIN PANEL */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* UPPER TOP BAR */}
        <header className="h-16 bg-white border-b-2 border-slate-200 px-8 flex items-center justify-between shadow-sm z-10 shrink-0">
          <div className="flex items-center gap-2 text-slate-800">
            <h1 className="text-sm md:text-base font-black tracking-tight text-[#051C3E]">AGENT DISBURSEMENT DESK</h1>
            <span className="px-3 py-1 bg-green-100 text-green-700 text-[10px] font-black rounded-full uppercase tracking-tighter flex items-center gap-1.5"><span className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse" />Portal Online</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Dynamic Wallet Balance Refresher */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 border-2 border-slate-200 rounded-xl">
              <span className="text-[10px] font-black text-slate-500 uppercase">Available Wallet</span>
              <span className="text-xs md:text-sm font-black text-slate-900">₹{(stats?.walletBalance || 0).toLocaleString()}</span>
              <button onClick={fetchAgentData} className="p-1 text-slate-400 hover:text-slate-600 transition-colors" title="Sync Ledger">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Notification alert Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  if (!showNotifications) handleMarkNotificationsRead();
                }}
                className="relative p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-xl transition-all"
              >
                <Bell className="w-4 h-4 md:w-5 md:h-5" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#D4AF37] border-2 border-white rounded-full animate-pulse" />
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
                        <span className="text-xs font-bold text-slate-900">Notifications</span>
                        <span className="text-[10px] text-slate-400">Marked read on view</span>
                      </div>
                      <div className="space-y-2.5">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-slate-400 text-center py-4">No recent dispatches.</p>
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

        {/* WORKSPACE CENTRAL MAIN */}
        <main className="flex-1 overflow-y-auto p-8">

          {/* ========================================== */}
          {/* A. WORKSPACE DASHBOARD */}
          {/* ========================================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              
              {/* Dynamic Metrics grids */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                
                {/* Available Balance */}
                <div className="bg-[#0B5ED7] p-6 rounded-2xl shadow-xl text-white flex flex-col justify-between relative overflow-hidden border-b-4 border-[#D4AF37]">
                  <div className="absolute top-0 right-0 p-4 bg-white/10 rounded-bl-3xl">
                    <Wallet className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider block text-[#FFE066] opacity-90">Wallet Balance</span>
                    <h3 className="text-3xl font-black text-white mt-2">₹{(stats?.walletBalance || 0).toLocaleString()}</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-white/15 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-white bg-white/15 px-2.5 py-0.5 rounded-full uppercase tracking-wider">Disbursement Ready</span>
                    <button onClick={() => setActiveTab('withdrawal')} className="text-xs font-black text-[#D4AF37] hover:text-[#FFE066] hover:underline transition-colors">New Cashout</button>
                  </div>
                </div>

                {/* Today's payouts */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 bg-purple-500/5 rounded-bl-3xl">
                    <ArrowUpRight className="w-5 h-5 text-purple-500" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Today's Payouts</span>
                    <h3 className="text-3xl font-black text-slate-800 mt-2">₹{(stats?.todayWithdrawal || 0).toLocaleString()}</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full uppercase tracking-wider">Active Speed Meter</span>
                    <span className="text-[10px] font-bold text-slate-400">Restores at midnight</span>
                  </div>
                </div>

                {/* Total Cashouts processed */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 bg-[#D4AF37]/5 rounded-bl-3xl">
                    <FileCheck2 className="w-5 h-5 text-[#D4AF37]" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Total Disbursed</span>
                    <h3 className="text-3xl font-black text-slate-800 mt-2">₹{(stats?.totalWithdrawal || 0).toLocaleString()}</h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-wider">Net Success Volume</span>
                    <button onClick={() => setActiveTab('history')} className="text-xs font-bold text-[#0B5ED7] hover:underline">View Ledger</button>
                  </div>
                </div>

                {/* Transactions velocity */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 bg-emerald-500/5 rounded-bl-3xl">
                    <ShieldCheck className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Completed Cashouts</span>
                    <h3 className="text-xl font-black text-slate-800 mt-2 leading-tight">
                      {stats?.successfulTransactions || 0} Success <span className="text-rose-500 text-xs font-black block">({stats?.failedTransactions || 0} Failed)</span>
                    </h3>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 rounded-full uppercase tracking-wider">Secure Settlement</span>
                    <span className="text-[10px] text-slate-400 font-bold">Real-time status synced</span>
                  </div>
                </div>

              </div>

              {/* Layout for Quick Cashout & Recent Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Link to Cashout Form Panel */}
                <div className="lg:col-span-2 bg-gradient-to-br from-[#0B5ED7] to-blue-800 text-white p-8 rounded-3xl relative overflow-hidden shadow-xl">
                  <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/15 rounded-full filter blur-3xl translate-x-1/3 -translate-y-1/2" />
                  <div className="max-w-md relative z-10 space-y-4">
                    <span className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest bg-white/10 px-3 py-1 rounded-full border border-white/10">Instant Cashout Gateway</span>
                    <h3 className="text-3xl font-black leading-tight">Disburse client withdrawals instantly</h3>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      Initialize secure bank payout orders with direct wallet settlement. Automatic safety checks ensure balance protection and block dual transactions.
                    </p>
                    <button
                      onClick={() => setActiveTab('withdrawal')}
                      className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D4AF37] text-slate-950 font-bold text-sm shadow-md shadow-[#D4AF37]/10 hover:bg-[#ffe066] transition-all"
                    >
                      <Send className="w-4 h-4" /> Open Payout Terminal
                    </button>
                  </div>
                </div>

                {/* Account Status / Security Bento */}
                <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col justify-between">
                  <div>
                    <h4 className="font-black text-slate-900 mb-2">Endpoint Security Info</h4>
                    <p className="text-xs text-slate-400 leading-relaxed mb-4">Your connection coordinates are cryptographically tracked for banking compliance audits.</p>
                    
                    <div className="space-y-3">
                      <div className="p-3 bg-slate-50 border-2 border-slate-100 rounded-xl flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500">Node Status</span>
                        <span className="text-xs font-black text-emerald-700 flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Active (Live)</span>
                      </div>
                      <div className="p-3 bg-slate-50 border-2 border-slate-100 rounded-xl flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500">Cryptographic Seal</span>
                        <span className="text-xs font-black text-slate-800">AES-256 HMAC</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t mt-4 flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-400">Need credentials update?</span>
                    <button onClick={() => setActiveTab('security')} className="text-[#0B5ED7] hover:underline">Change Password</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================== */}
          {/* B. CUSTOMER WITHDRAWAL FORM */}
          {/* ========================================== */}
          {activeTab === 'withdrawal' && (
            <div className="space-y-8 max-w-4xl mx-auto">
              
              {/* Header section with steps navigation */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-5 rounded-2xl border-2 border-slate-200 shadow-sm">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="w-3 h-3 bg-[#0B5ED7] rounded-full" />
                    Payout & Cashout Desk
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage beneficiaries and execute real-time safe withdrawals.
                  </p>
                </div>
                
                {/* Navigation Breadcrumb / Step Indicator */}
                <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
                  <button 
                    disabled={withdrawalStep === 'list'}
                    onClick={() => {
                      setWithdrawalStep('list');
                      setSelectedBeneficiary(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black tracking-wide transition-all ${
                      withdrawalStep === 'list'
                        ? 'bg-white text-[#051C3E] shadow-sm border border-slate-200'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Beneficiaries
                  </button>
                  <span className="text-slate-300 font-bold">/</span>
                  <button 
                    disabled={withdrawalStep !== 'pay'}
                    onClick={() => {
                      if (selectedBeneficiary) setWithdrawalStep('pay');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black tracking-wide transition-all ${
                      withdrawalStep === 'pay'
                        ? 'bg-[#0B5ED7] text-white shadow-sm'
                        : 'text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    Make Payment
                  </button>
                </div>
              </div>

              {/* If last cashout was successful, show visual receipt first */}
              <AnimatePresence>
                {lastReceipt && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white border-2 border-dashed border-slate-200 rounded-2xl p-6 shadow-xl max-w-md mx-auto text-center relative overflow-hidden"
                  >
                    <div className="absolute top-0 inset-x-0 h-2.5 bg-gradient-to-r from-[#0B5ED7] to-[#D4AF37]" />
                    <button
                      onClick={() => setLastReceipt(null)}
                      className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:bg-slate-50"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div className="w-12 h-12 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>

                    <h4 className="text-lg font-black text-slate-900 leading-none">TRANSACTION COMPLETED</h4>
                    <span className="text-[10px] text-slate-400 font-bold tracking-widest uppercase block mt-1">Settlement Receipt</span>

                    {/* Receipt Details block */}
                    <div className="mt-6 border-y border-dashed py-4 space-y-2 text-xs text-left text-slate-600">
                      <div className="flex justify-between"><span className="text-slate-400 font-semibold">Transaction ID</span><span className="font-mono font-bold text-slate-900 flex items-center gap-1">{lastReceipt.id} <button onClick={() => copyToClipboard(lastReceipt.id)} className="p-0.5 hover:bg-slate-50 rounded"><Copy className="w-3 h-3 text-slate-400" /></button></span></div>
                      <div className="flex justify-between"><span className="text-slate-400 font-semibold">Date & Time</span><span className="font-medium">{lastReceipt.date} • {lastReceipt.time}</span></div>
                      <div className="flex justify-between"><span className="text-slate-400 font-semibold">Beneficiary Name</span><span className="font-bold text-slate-900">{lastReceipt.customerName}</span></div>
                      <div className="flex justify-between"><span className="text-slate-400 font-semibold">Target Account</span><span className="font-mono font-bold text-slate-800">A/C ...{lastReceipt.accountNumber.slice(-4)}</span></div>
                      <div className="flex justify-between"><span className="text-slate-400 font-semibold">IFSC Code</span><span className="font-mono font-bold text-slate-800 uppercase">{lastReceipt.ifscCode}</span></div>
                      <div className="flex justify-between pt-2 border-t border-dashed mt-2"><span className="text-slate-500 font-bold">Disbursed Amount</span><span className="text-base font-black text-[#0B5ED7]">₹{lastReceipt.amount.toLocaleString()}</span></div>
                    </div>

                    <div className="mt-6 space-y-3">
                      <button
                        onClick={() => setSelectedSlip(lastReceipt)}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#D4AF37] hover:bg-[#ffe066] text-slate-950 text-xs font-black rounded-xl transition-all shadow-md"
                      >
                        <Printer className="w-4 h-4" /> View Official Kuber Slip
                      </button>
                      <div className="flex gap-3">
                        <button
                          onClick={() => setSelectedSlip(lastReceipt)}
                          className="w-1/2 flex items-center justify-center gap-1.5 py-2 px-3 border rounded-xl text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 transition-all"
                        >
                          <Download className="w-3.5 h-3.5" /> Save PDF
                        </button>
                        <button
                          onClick={() => setLastReceipt(null)}
                          className="w-1/2 py-2 px-3 bg-[#0B5ED7] hover:bg-[#0a52be] text-white text-xs font-bold rounded-xl transition-all"
                        >
                          New Cashout
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* A. BENEFICIARY LIST VIEW */}
              {!lastReceipt && withdrawalStep === 'list' && (
                <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-xl overflow-hidden">
                  <div className="p-6 bg-[#051C3E] text-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b-4 border-[#D4AF37]">
                    <div>
                      <h4 className="font-black text-lg">Saved Beneficiaries</h4>
                      <p className="text-xs text-slate-400">Select a beneficiary to initiate a secure real-time payout.</p>
                    </div>
                    <button
                      onClick={() => {
                        setBenMobile('');
                        setBenAccountHolderName('');
                        setBenAccountNumber('');
                        setBenConfirmAccountNumber('');
                        setBenIfscCode('');
                        setBenIsVerified(false);
                        setEditingBeneficiaryId(null);
                        setWithdrawalStep('add');
                      }}
                      className="px-4 py-2.5 bg-[#D4AF37] hover:bg-[#ffe066] text-slate-950 text-xs font-black rounded-xl transition-all shadow-md flex items-center gap-2 font-bold"
                    >
                      <Plus className="w-4 h-4" /> Add Beneficiary
                    </button>
                  </div>

                  <div className="p-6 space-y-4">
                    {/* Search bar for Beneficiaries */}
                    <div className="relative w-full">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Search className="w-4 h-4 text-slate-400" />
                      </div>
                      <input
                        type="text"
                        value={searchBeneficiaryQuery}
                        onChange={(e) => setSearchBeneficiaryQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 border-2 border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] bg-white text-slate-950"
                        placeholder="Search beneficiaries by Mobile, Account Holder Name, or A/C Number..."
                      />
                    </div>

                    {/* Table View */}
                    <div className="overflow-x-auto border-2 border-slate-200 rounded-xl">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b-2 border-slate-200">
                            <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider">Account Holder</th>
                            <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider">Mobile Number</th>
                            <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider">Routing / Bank</th>
                            <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider text-center">Status</th>
                            <th className="px-4 py-3 font-black text-slate-500 uppercase tracking-wider text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {beneficiaries.filter(b => {
                            const query = searchBeneficiaryQuery.toLowerCase().trim();
                            if (!query) return true;
                            return (
                              b.accountHolderName.toLowerCase().includes(query) ||
                              b.mobile.includes(query) ||
                              b.accountNumber.includes(query) ||
                              b.ifscCode.toLowerCase().includes(query)
                            );
                          }).length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                                {beneficiaries.length === 0 ? (
                                  <div className="space-y-2">
                                    <p className="font-bold">No saved beneficiaries found.</p>
                                    <p className="text-[11px] text-slate-300">Add a beneficiary first to enable secure withdrawal payments.</p>
                                  </div>
                                ) : (
                                  <p className="font-bold">No beneficiaries matching search query.</p>
                                )}
                              </td>
                            </tr>
                          ) : (
                            beneficiaries.filter(b => {
                              const query = searchBeneficiaryQuery.toLowerCase().trim();
                              if (!query) return true;
                              return (
                                b.accountHolderName.toLowerCase().includes(query) ||
                                b.mobile.includes(query) ||
                                b.accountNumber.includes(query) ||
                                b.ifscCode.toLowerCase().includes(query)
                              );
                            }).map((ben) => (
                              <tr key={ben.id} className="hover:bg-slate-50/50 transition-colors">
                                <td className="px-4 py-3.5 font-bold text-slate-900">
                                  <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 border flex items-center justify-center font-black">
                                      {ben.accountHolderName.charAt(0).toUpperCase()}
                                    </div>
                                    <div>
                                      <p className="font-black text-slate-950 text-xs">{ben.accountHolderName}</p>
                                      <p className="text-[10px] text-slate-400 font-mono">A/C ...{ben.accountNumber.slice(-4)}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3.5 font-mono font-bold text-slate-600">{ben.mobile}</td>
                                <td className="px-4 py-3.5">
                                  <p className="font-bold text-slate-800 text-[11px]">{getBankNameFromIfsc(ben.ifscCode)}</p>
                                  <span className="text-[10px] font-mono font-semibold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded uppercase">{ben.ifscCode}</span>
                                </td>
                                <td className="px-4 py-3.5 text-center">
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-green-50 text-green-700 text-[10px] font-black rounded-full uppercase border border-green-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Verified
                                  </span>
                                </td>
                                <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                                  <button
                                    onClick={() => handleSelectBeneficiary(ben)}
                                    className="px-3 py-1.5 bg-[#0B5ED7] hover:bg-blue-700 text-white text-xs font-black rounded-lg transition-all shadow-sm inline-flex items-center gap-1 font-bold"
                                    title="Process payment transfer"
                                  >
                                    <Send className="w-3 h-3" /> Pay Funds
                                  </button>
                                  <button
                                    onClick={() => setViewingBeneficiary(ben)}
                                    className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-slate-800 rounded-lg border border-slate-200 inline-block"
                                    title="View credentials"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleEditBeneficiary(ben)}
                                    className="p-1.5 hover:bg-amber-50 text-slate-500 hover:text-amber-700 rounded-lg border border-slate-200 inline-block"
                                    title="Edit beneficiary details"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteBeneficiary(ben.id)}
                                    className="p-1.5 hover:bg-rose-50 text-rose-400 hover:text-rose-600 rounded-lg border border-slate-200 inline-block"
                                    title="Remove beneficiary"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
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

              {/* B. ADD/EDIT BENEFICIARY FORM */}
              {!lastReceipt && withdrawalStep === 'add' && (
                <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-xl overflow-hidden">
                  <div className="p-6 bg-[#051C3E] text-white flex justify-between items-center border-b-4 border-[#D4AF37]">
                    <div>
                      <h4 className="font-black text-lg">
                        {editingBeneficiaryId ? 'Modify Beneficiary Record' : 'Register New Beneficiary'}
                      </h4>
                      <p className="text-xs text-slate-400">Register and verify the customer bank account details correctly before transfers.</p>
                    </div>
                    <button
                      onClick={() => setWithdrawalStep('list')}
                      className="p-2 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <form onSubmit={handleSaveBeneficiary} className="p-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Left Column Fields */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Account Holder Full Name</label>
                          <input
                            type="text"
                            required
                            value={benAccountHolderName}
                            onChange={(e) => {
                              setBenAccountHolderName(e.target.value);
                              setBenIsVerified(false);
                            }}
                            className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-bold bg-white text-slate-950"
                            placeholder="Exact Bank Registered Name"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Customer Mobile Number</label>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            value={benMobile}
                            onChange={(e) => {
                              setBenMobile(e.target.value.replace(/\D/g, ''));
                              setBenIsVerified(false);
                            }}
                            className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-mono font-bold bg-white text-slate-950"
                            placeholder="10-digit mobile number"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">IFSC Code (11 alphanumeric)</label>
                          <input
                            type="text"
                            required
                            maxLength={11}
                            value={benIfscCode}
                            onChange={(e) => {
                              setBenIfscCode(e.target.value.toUpperCase());
                              setBenIsVerified(false);
                            }}
                            className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-mono uppercase font-bold bg-white text-slate-950"
                            placeholder="e.g. SBIN0001234"
                          />
                        </div>
                      </div>

                      {/* Right Column Fields */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Bank Account Number</label>
                          <input
                            type="password"
                            required
                            value={benAccountNumber}
                            onChange={(e) => {
                              setBenAccountNumber(e.target.value.replace(/\D/g, ''));
                              setBenIsVerified(false);
                            }}
                            className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-mono font-bold bg-white text-slate-950"
                            placeholder="Enter bank account number"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Confirm Bank Account Number</label>
                          <input
                            type="text"
                            required
                            value={benConfirmAccountNumber}
                            onChange={(e) => {
                              setBenConfirmAccountNumber(e.target.value.replace(/\D/g, ''));
                              setBenIsVerified(false);
                            }}
                            className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-mono font-bold bg-white text-slate-950"
                            placeholder="Re-enter account number"
                          />
                        </div>

                        {/* IFSC Auto Resolution Bank Output Indicator */}
                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 block uppercase">Routing Bank</span>
                            <span className="font-extrabold text-slate-800 text-[11px]">
                              {benIfscCode.length >= 4 ? getBankNameFromIfsc(benIfscCode) : 'Enter IFSC to route'}
                            </span>
                          </div>
                          {benIsVerified && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-100 text-green-800 text-[10px] font-black rounded-full uppercase border border-green-200">
                              <CheckCircle2 className="w-3 h-3 text-green-600" /> Verified
                            </span>
                          )}
                        </div>
                      </div>

                    </div>

                    <div className="flex flex-wrap gap-4 items-center justify-end pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setWithdrawalStep('list')}
                        className="py-3 px-6 border-2 rounded-xl text-xs font-black uppercase tracking-wider text-slate-600 bg-white hover:bg-slate-50 transition-all font-bold"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleVerifyBeneficiary}
                        className="py-3 px-6 bg-[#D4AF37] hover:bg-[#ffe066] text-slate-950 text-xs font-black rounded-xl transition-all shadow-md uppercase tracking-wider font-bold"
                      >
                        Verify Beneficiary
                      </button>
                      <button
                        type="submit"
                        disabled={submitting || (!benIsVerified && !editingBeneficiaryId)}
                        title={(!benIsVerified && !editingBeneficiaryId) ? "Please click Verify Beneficiary first" : "Save and add to database"}
                        className="py-3 px-8 bg-[#0B5ED7] hover:bg-blue-700 disabled:bg-slate-400 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg active:scale-[0.98] border-b-4 border-[#D4AF37] font-bold"
                      >
                        {submitting ? 'Saving...' : 'Save Beneficiary'}
                      </button>
                    </div>

                  </form>
                </div>
              )}

              {/* C. PAY FUNDS TO SELECTED SAVED BENEFICIARY FORM */}
              {!lastReceipt && withdrawalStep === 'pay' && selectedBeneficiary && (
                <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-xl overflow-hidden">
                  <div className="p-6 bg-[#051C3E] text-white flex justify-between items-center border-b-4 border-[#D4AF37]">
                    <div>
                      <h4 className="font-black text-lg">Send Money / Process Payout</h4>
                      <p className="text-xs text-slate-400">Transfer funds immediately and securely to verified saved beneficiary.</p>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="text-[10px] text-[#D4AF37] font-black uppercase tracking-wider">Liquidity Shield Balance</span>
                      <span className="text-lg font-black text-white">₹{(stats?.walletBalance || 0).toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Selected Beneficiary Summary Block */}
                  <div className="bg-slate-50 p-6 border-b border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Beneficiary Name</span>
                      <span className="text-sm font-black text-[#051C3E] mt-0.5 block">{selectedBeneficiary.accountHolderName}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Mobile Number</span>
                      <span className="text-sm font-mono font-bold text-slate-700 mt-0.5 block">{selectedBeneficiary.mobile}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Target Bank Account</span>
                      <span className="text-sm font-mono font-bold text-slate-700 mt-0.5 block">
                        A/C ...{selectedBeneficiary.accountNumber.slice(-4)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Bank & IFSC</span>
                      <span className="text-sm font-bold text-slate-700 mt-0.5 block">
                        {getBankNameFromIfsc(selectedBeneficiary.ifscCode)}
                      </span>
                      <span className="text-[9px] font-mono font-semibold text-slate-400 bg-white px-1 border border-slate-200 rounded uppercase inline-block mt-1">
                        {selectedBeneficiary.ifscCode}
                      </span>
                    </div>
                  </div>

                  <form onSubmit={handleWithdrawalSubmit} className="p-8 space-y-6">
                    {/* Amount, Mode & Remarks Input Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Transfer Amount (INR)</label>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500 font-extrabold text-sm">₹</span>
                          <input
                            type="number"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full pl-8 pr-3.5 py-2.5 border-2 border-slate-300 rounded-xl focus:outline-none focus:border-[#0B5ED7] text-base font-black text-slate-900 bg-white"
                            placeholder="Amount to send"
                          />
                        </div>
                        <span className="text-[9px] text-slate-400 font-bold block mt-1">Fee: ₹0.00 (Standard Tier free route)</span>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Payment Channel Mode</label>
                        <select
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value as any)}
                          className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-bold bg-white text-slate-900"
                        >
                          <option value="IMPS">IMPS (Immediate Payment)</option>
                          <option value="NEFT">NEFT (Electronic Funds Transfer)</option>
                          <option value="RTGS">RTGS (Real Time Settlement)</option>
                          <option value="Bank Transfer">Bank Transfer (Direct Account)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Disbursement Remarks</label>
                        <input
                          type="text"
                          value={remarks}
                          onChange={(e) => setRemarks(e.target.value)}
                          className="w-full px-3.5 py-2.5 border-2 border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] text-sm font-bold bg-white text-slate-950"
                          placeholder="Payout remarks (e.g. family help)"
                        />
                      </div>
                    </div>

                    <div className="flex gap-4 items-center justify-end pt-4 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setWithdrawalStep('list');
                          setSelectedBeneficiary(null);
                        }}
                        className="py-3 px-6 border-2 rounded-xl text-xs font-black uppercase tracking-wider text-slate-600 bg-white hover:bg-slate-50 transition-all font-bold"
                      >
                        Back to List
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="flex items-center gap-2 py-3 px-8 bg-[#0B5ED7] hover:bg-blue-700 disabled:bg-slate-400 text-white font-black text-sm rounded-xl transition-all shadow-lg active:scale-[0.98] border-b-4 border-[#D4AF37] font-bold"
                      >
                        {submitting ? 'Processing Payout...' : 'Process Payment'}
                      </button>
                    </div>

                  </form>
                </div>
              )}

            </div>
          )}

          {/* ========================================== */}
          {/* C. TRANSACTION HISTORY */}
          {/* ========================================== */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">Settled Disbursements Ledger</h3>
                <p className="text-xs text-slate-400">Search and audit your customer cashouts real-time.</p>
              </div>

              {/* Filtering Controls */}
              <div className="bg-white p-5 rounded-2xl border-2 border-slate-200 shadow-sm flex flex-col sm:flex-row gap-4 items-center justify-between">
                <div className="flex items-center gap-1.5 bg-slate-100 border-2 border-slate-200 p-1 rounded-xl w-full sm:w-auto">
                  {[
                    { id: 'all', label: 'All History' },
                    { id: 'today', label: 'Today' },
                    { id: 'week', label: 'This Week' },
                    { id: 'month', label: 'This Month' }
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      onClick={() => setDateFilter(btn.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black tracking-wide transition-all ${
                        dateFilter === btn.id
                          ? 'bg-white text-slate-950 shadow-md border-2 border-slate-200'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-72">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border-2 border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7] bg-white text-slate-950"
                    placeholder="Search Txn ID, Name, Mobile..."
                  />
                </div>
              </div>

              {/* Transactions Ledger table list */}
              <div className="bg-white rounded-2xl border-2 border-slate-200 shadow-md overflow-hidden flex flex-col">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-500 uppercase text-[10px] font-black tracking-widest border-b-2 border-slate-200 sticky top-0">
                        <th className="py-4 px-4">Txn ID</th>
                        <th className="py-4 px-4">Date & Time</th>
                        <th className="py-4 px-4">Customer Details</th>
                        <th className="py-4 px-4">Bank Details</th>
                        <th className="py-4 px-4 text-right">Amount</th>
                        <th className="py-4 px-4 text-center">Security Status</th>
                        <th className="py-4 px-4 text-center">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-slate-100 text-slate-700">
                      {transactions.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-slate-400 text-xs font-bold">No records found matching filters.</td>
                        </tr>
                      ) : (
                        transactions.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-4 px-4 font-mono text-xs font-black text-slate-900">{item.id}</td>
                            <td className="py-4 px-4 font-mono text-xs leading-tight font-bold">{item.date}<br /><span className="text-slate-400 font-medium">{item.time}</span></td>
                            <td className="py-4 px-4">
                              <div className="text-xs">
                                <p className="font-black text-slate-900">{item.customerName}</p>
                                <span className="text-slate-400 font-bold">{item.mobile}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="text-xs leading-tight">
                                <p className="font-black text-slate-800">{item.bankName}</p>
                                <span className="text-[10px] text-slate-400 font-black block mt-1 uppercase tracking-wider">A/C: ...{item.accountNumber.slice(-4)}</span>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-right font-black text-slate-950">₹{item.amount.toLocaleString()}</td>
                            <td className="py-4 px-4 text-center">
                              <span className={`px-3 py-1 text-[10px] font-black rounded-full uppercase tracking-tighter border-2 ${
                                item.status === 'Pending' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                                item.status === 'Processing' ? 'bg-blue-100 text-[#0B5ED7] border-blue-200' :
                                item.status === 'Success' ? 'bg-green-100 text-green-700 border-green-200' :
                                'bg-red-100 text-red-700 border-red-200'
                              }`}>
                                {item.status}
                              </span>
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
          {/* D. SECURITY PORTAL */}
          {/* ========================================== */}
          {activeTab === 'security' && (
            <div className="max-w-md mx-auto">
              <div className="bg-white p-6 rounded-2xl border-2 border-slate-200 shadow-xl space-y-6">
                <div className="flex items-center gap-3 pb-4 border-b-2 border-slate-100">
                  <div className="p-2.5 bg-[#0B5ED7]/5 text-[#0B5ED7] rounded-xl shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900">Credential Key Center</h4>
                    <p className="text-xs text-slate-400">Regularly update credentials to ensure maximum protection.</p>
                  </div>
                </div>

                <form onSubmit={handlePasswordUpdate} className="space-y-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Old Password</label>
                    <input
                      type="password"
                      required
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      className="w-full px-3.5 py-2 border-2 border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7]"
                      placeholder="••••••••"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">New Password</label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2 border-2 border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7]"
                      placeholder="••••••••"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2 border-2 border-slate-200 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#0B5ED7] focus:border-[#0B5ED7]"
                      placeholder="••••••••"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0B5ED7] hover:bg-blue-700 text-white font-black text-sm rounded-xl transition-all shadow-md border-b-4 border-[#D4AF37] uppercase tracking-wider"
                  >
                    Change Agent Password
                  </button>
                </form>
              </div>
            </div>
          )}

        </main>
      </div>

      {selectedSlip && (
        <PaymentSlip
          withdrawal={selectedSlip}
          onClose={() => {
            setSelectedSlip(null);
            setLastReceipt(null);
          }}
        />
      )}

      {/* Viewing Beneficiary Credentials Modal */}
      {viewingBeneficiary && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl max-w-md w-full border-2 border-slate-200 overflow-hidden shadow-2xl"
          >
            <div className="p-6 bg-[#051C3E] text-white flex justify-between items-center border-b-4 border-[#D4AF37]">
              <div>
                <h4 className="font-black text-base">Beneficiary Verification Details</h4>
                <p className="text-[10px] text-slate-400">Secure banking coordinate review</p>
              </div>
              <button
                onClick={() => setViewingBeneficiary(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-2.5">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">Account Holder Name:</span>
                  <span className="font-extrabold text-slate-950 text-right">{viewingBeneficiary.accountHolderName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">Mobile Number:</span>
                  <span className="font-mono font-bold text-slate-800">{viewingBeneficiary.mobile}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">Bank Name:</span>
                  <span className="font-bold text-slate-800">{getBankNameFromIfsc(viewingBeneficiary.ifscCode)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">Account Number:</span>
                  <span className="font-mono font-black text-slate-950 select-all">{viewingBeneficiary.accountNumber}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-bold">IFSC Routing Code:</span>
                  <span className="font-mono font-black text-[#0B5ED7] uppercase bg-blue-50 border border-blue-100 px-2 py-0.5 rounded">{viewingBeneficiary.ifscCode}</span>
                </div>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  onClick={() => {
                    handleEditBeneficiary(viewingBeneficiary);
                    setViewingBeneficiary(null);
                  }}
                  className="w-1/2 py-2 px-3 border-2 border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-black rounded-xl uppercase tracking-wider transition-all font-bold"
                >
                  Edit Details
                </button>
                <button
                  onClick={() => {
                    handleSelectBeneficiary(viewingBeneficiary);
                    setViewingBeneficiary(null);
                  }}
                  className="w-1/2 py-2 px-3 bg-[#0B5ED7] hover:bg-blue-700 text-white text-xs font-black rounded-xl uppercase tracking-wider transition-all shadow-md font-bold"
                >
                  Pay Beneficiary
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
