/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Withdrawal } from '../types';
import {
  X,
  Share2,
  Download,
  Copy,
  Check,
  CheckCircle2,
  Home,
  ShieldCheck,
  Building2,
  Calendar,
  Hash,
  CreditCard,
  User,
  Activity
} from 'lucide-react';
import KuberLogo from './KuberLogo';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

interface PaymentSlipProps {
  withdrawal: Withdrawal;
  onClose: () => void;
}

export default function PaymentSlip({ withdrawal, onClose }: PaymentSlipProps) {
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [animatedAmount, setAnimatedAmount] = useState(0);

  const finalUtr = withdrawal.utr || 'KUBR' + Math.floor(100000000000 + Math.random() * 900000000000);

  // Smooth counting animation for the amount
  useEffect(() => {
    const target = withdrawal.amount || 0;
    const duration = 800; // ms
    const steps = 30;
    const stepTime = duration / steps;
    const increment = target / steps;
    let current = 0;

    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setAnimatedAmount(target);
        clearInterval(timer);
      } else {
        setAnimatedAmount(current);
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [withdrawal.amount]);

  // Always display Indian Standard Time (Asia/Kolkata)
  const formatISTDateTime = () => {
    try {
      let dateObj: Date;
      if (withdrawal.date) {
        if (withdrawal.time) {
          dateObj = new Date(`${withdrawal.date}T${withdrawal.time}`);
        } else {
          dateObj = new Date(withdrawal.date);
        }
      } else {
        dateObj = new Date();
      }

      if (isNaN(dateObj.getTime())) {
        dateObj = new Date();
      }

      const formatted = dateObj.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });

      return `${formatted} IST`;
    } catch (e) {
      return new Date().toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      }) + " IST";
    }
  };

  const getFormattedText = () => {
    return `========= KUBER PAY TRANSACTION SLIP =========
Status : SUCCESS
Transaction ID : ${withdrawal.id}
Account Number : ${withdrawal.accountNumber}
IFSC Code : ${withdrawal.ifscCode}
UTR Number : ${finalUtr}
Date & Time : ${formatISTDateTime()}
Account Holder : ${withdrawal.accountHolderName}
Amount : ₹${withdrawal.amount.toLocaleString('en-IN')}.00
Payment Mode : ${withdrawal.paymentMode || 'IMPS'}
------------------------------------------------
Secure • Fast • Trusted | Powered by KUBER PAY
================================================`;
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(getFormattedText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    const shareText = getFormattedText();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KUBER PAY Transaction Receipt',
          text: shareText
        });
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      } catch (err) {
        handleCopyText();
      }
    } else {
      handleCopyText();
    }
  };

  const handleDownloadPDF = async () => {
    setGenerating(true);
    try {
      const element = document.getElementById('kuber-receipt-print');
      if (!element) return;

      const canvas = await html2canvas(element, {
        scale: 3,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let position = 15;
      if (imgHeight < pageHeight - 30) {
        position = (pageHeight - imgHeight) / 2;
      }

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      pdf.save(`KUBERPAY_Receipt_${withdrawal.id}.pdf`);
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      window.print();
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-md overflow-y-auto cursor-pointer animate-in fade-in duration-200"
    >
      {/* CSS Keyframe Animations for Pop-in & Slide effects */}
      <style>{`
        @keyframes popIn {
          0% { transform: scale(0.3); opacity: 0; }
          70% { transform: scale(1.1); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes slideUpFade {
          0% { transform: translateY(20px); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }
        .animate-pop-in {
          animation: popIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        .animate-slide-up {
          animation: slideUpFade 0.4s ease-out forwards;
        }

        @media print {
          body * {
            visibility: hidden !important;
            background: none !important;
          }
          #kuber-receipt-print, #kuber-receipt-print * {
            visibility: visible !important;
          }
          #kuber-receipt-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background-color: white !important;
          }
        }
      `}</style>

      {/* Main Container Card */}
      <div className="relative w-full max-w-md cursor-default my-auto">
        <div className="w-full bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden relative print:shadow-none print:border-none">
          
          {/* Prominent Corner Close Button (Top Right 'X') */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 z-50 p-2.5 bg-white/20 hover:bg-white/40 text-white hover:text-white rounded-full transition-all cursor-pointer flex items-center justify-center active:scale-90 print:hidden backdrop-blur-md border border-white/30"
            title="Close Slip"
            aria-label="Close"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* PRINTABLE RECEIPT BLOCK */}
          <div id="kuber-receipt-print" className="bg-white text-slate-800 relative">

            {/* 1. GREEN GRADIENT HEADER WITH OFFICIAL KUBER PAY BRANDING */}
            <div className="bg-gradient-to-r from-[#16a34a] to-[#22c55e] text-white pt-8 pb-10 px-6 text-center flex flex-col items-center relative select-none">
              
              {/* Official KUBER PAY Logo */}
              <div className="flex flex-col items-center gap-1.5 mb-5">
                <div className="bg-white p-2.5 rounded-2xl shadow-xl border border-white/20">
                  <KuberLogo variant="favicon" size={56} />
                </div>
                <div className="flex flex-col items-center">
                  <span className="font-sans text-xl sm:text-2xl font-black tracking-tight text-white drop-shadow-sm">
                    KUBER <span className="text-yellow-300">PAY</span>
                  </span>
                  <span className="text-[9px] font-extrabold tracking-[0.25em] text-emerald-100 uppercase mt-0.5">
                    Secure • Fast • Trusted
                  </span>
                </div>
              </div>

              {/* Animated White Circle Success Checkmark Icon */}
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-xl mb-3 animate-pop-in border-4 border-emerald-100">
                <CheckCircle2 className="w-10 h-10 text-[#16a34a]" />
              </div>

              {/* Success Banner Text */}
              <h2 className="text-sm sm:text-base font-bold tracking-wide text-white/95">
                Transaction Successfully Done
              </h2>

              {/* Large Bold Centered Amount Display */}
              <h1 className="text-4xl sm:text-5xl font-black text-white mt-2 tracking-tight drop-shadow-sm select-all">
                ₹{Math.floor(animatedAmount).toLocaleString('en-IN')}.00
              </h1>
            </div>

            {/* 2. TRANSACTION DETAILS CARD */}
            <div className="-mt-5 px-5 pb-6">
              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-xl border border-slate-100 space-y-4 animate-slide-up">
                
                {/* Transaction ID */}
                <div className="flex justify-between items-center py-2.5 border-b border-slate-100 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <Hash className="w-4 h-4 text-emerald-600" />
                    Transaction ID
                  </span>
                  <span className="text-slate-900 font-bold font-mono text-right select-all uppercase">
                    {withdrawal.id}
                  </span>
                </div>

                {/* Account Number */}
                <div className="flex justify-between items-center py-2.5 border-b border-slate-100 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-emerald-600" />
                    Account Number
                  </span>
                  <span className="text-slate-900 font-bold font-mono text-right select-all">
                    {withdrawal.accountNumber}
                  </span>
                </div>

                {/* IFSC Code */}
                <div className="flex justify-between items-center py-2.5 border-b border-slate-100 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-emerald-600" />
                    IFSC Code
                  </span>
                  <span className="text-slate-900 font-bold font-mono text-right select-all uppercase">
                    {withdrawal.ifscCode}
                  </span>
                </div>

                {/* UTR Number */}
                <div className="flex justify-between items-center py-2.5 border-b border-slate-100 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    UTR Number
                  </span>
                  <span className="text-slate-900 font-bold font-mono text-right select-all">
                    {finalUtr}
                  </span>
                </div>

                {/* Date & Time (Indian Standard Time Asia/Kolkata) */}
                <div className="flex justify-between items-center py-2.5 border-b border-slate-100 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    Date & Time
                  </span>
                  <span className="text-slate-900 font-bold text-right text-xs sm:text-sm select-all">
                    {formatISTDateTime()}
                  </span>
                </div>

                {/* Account Holder */}
                <div className="flex justify-between items-center py-2.5 border-b border-slate-100 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <User className="w-4 h-4 text-emerald-600" />
                    Account Holder
                  </span>
                  <span className="text-slate-900 font-bold text-right select-all uppercase">
                    {withdrawal.accountHolderName}
                  </span>
                </div>

                {/* Status */}
                <div className="flex justify-between items-center pt-2 text-sm">
                  <span className="text-slate-500 font-medium flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-600" />
                    Status
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-black rounded-full uppercase tracking-wider">
                    <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
                    SUCCESS
                  </span>
                </div>

              </div>

              {/* Security Tagline Footer */}
              <div className="mt-4 text-center">
                <p className="text-[11px] font-semibold text-slate-400 tracking-wide uppercase">
                  Powered by KUBER PAY Gateway Protection
                </p>
              </div>
            </div>

          </div>

          {/* 3. ACTION BUTTONS AT BOTTOM */}
          <div className="p-5 bg-slate-50 border-t border-slate-100 print:hidden space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              
              {/* Download PDF */}
              <button
                disabled={generating}
                onClick={handleDownloadPDF}
                className="flex items-center justify-center gap-2 px-3 py-3 bg-[#16a34a] hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all active:scale-95 shadow-md shadow-emerald-600/20 disabled:bg-slate-300 disabled:shadow-none cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{generating ? 'Downloading...' : 'Download PDF'}</span>
              </button>

              {/* Share Slip */}
              <button
                onClick={handleShare}
                className="flex items-center justify-center gap-2 px-3 py-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs font-bold transition-all active:scale-95 shadow-xs cursor-pointer"
              >
                {shared ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span className="text-emerald-600">Shared!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-slate-600" />
                    <span>Share Slip</span>
                  </>
                )}
              </button>

              {/* Back to Home / Close */}
              <button
                onClick={onClose}
                className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-3 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all active:scale-95 shadow-md shadow-slate-900/20 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Back to Home</span>
              </button>

            </div>

            {/* Secondary Copy Text Button */}
            <button
              onClick={handleCopyText}
              className="w-full py-2 text-center text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-600">Details Copied to Clipboard</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Transaction Details</span>
                </>
              )}
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
