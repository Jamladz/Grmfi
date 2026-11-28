import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Wallet
} from 'lucide-react';
import { useTonWallet } from '@tonconnect/ui-react';
import { Address } from '@ton/core';
import { doc, setDoc, increment, serverTimestamp, collection } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { triggerHaptic } from '../lib/telegram';

interface UsdtOfferWithdrawSheetProps {
  isOpen: boolean;
  availableUsdt: number;
  userProfile: any;
  onClose: () => void;
}

const USDT_LOGO_URL = 'https://cryptologos.cc/logos/tether-usdt-logo.png';

export const UsdtOfferWithdrawSheet: React.FC<UsdtOfferWithdrawSheetProps> = ({
  isOpen,
  availableUsdt,
  userProfile,
  onClose
}) => {
  const tonWallet = useTonWallet();
  const [recipientAddress, setRecipientAddress] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const connectedTonAddress = (() => {
    const rawAddr = tonWallet?.account?.address;
    if (!rawAddr) return '';
    try {
      return Address.parse(rawAddr).toString({ bounceable: false });
    } catch {
      return rawAddr;
    }
  })();

  useEffect(() => {
    if (isOpen) {
      setFeedback(null);
      if (connectedTonAddress && !recipientAddress) {
        setRecipientAddress(connectedTonAddress);
      }
      if (availableUsdt > 0) {
        setWithdrawAmount(String(availableUsdt));
      } else {
        setWithdrawAmount('');
      }
    }
  }, [isOpen, connectedTonAddress, availableUsdt]);

  if (typeof document === 'undefined') return null;

  const handleSubmitWithdraw = async () => {
    triggerHaptic('medium');
    setFeedback(null);

    const amountNum = parseFloat(withdrawAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setFeedback({ type: 'error', text: 'Please enter a valid USDT amount to withdraw.' });
      return;
    }
    if (amountNum > availableUsdt) {
      setFeedback({ type: 'error', text: `Insufficient USDT Offer balance. Available: ${availableUsdt.toFixed(2)} USDT.` });
      return;
    }
    if (!recipientAddress.trim() || recipientAddress.trim().length < 15) {
      setFeedback({ type: 'error', text: 'Please enter a valid TON wallet address (UQ... or EQ...).' });
      return;
    }

    const targetId =
      userProfile?.id ||
      localStorage.getItem('grmf_persistent_doc_id') ||
      auth.currentUser?.uid;

    if (!targetId) {
      setFeedback({ type: 'error', text: 'User profile session is not ready.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const nowTs = Date.now();
      const reqId = `wd_usdt_${targetId}_${nowTs}`;
      const reqRef = doc(collection(db, 'withdrawal_requests'), reqId);
      const userRef = doc(db, 'users', targetId);

      // Optimistic local profile update
      try {
        const cached = localStorage.getItem('grmf_cached_profile');
        if (cached) {
          const parsed = JSON.parse(cached);
          parsed.usdtOfferBalance = Math.max(0, (Number(parsed.usdtOfferBalance) || availableUsdt) - amountNum);
          localStorage.setItem('grmf_cached_profile', JSON.stringify(parsed));
          window.dispatchEvent(new CustomEvent('grmf_local_profile_updated', { detail: parsed }));
        }
      } catch {}

      await setDoc(
        reqRef,
        {
          id: reqId,
          userId: targetId,
          username: userProfile?.username || userProfile?.telegramUsername || 'User',
          telegramId: userProfile?.telegramId ? String(userProfile.telegramId) : null,
          amount: amountNum,
          currency: 'USDT',
          source: 'usdt_referral_offer',
          recipientAddress: recipientAddress.trim(),
          status: 'pending',
          createdAt: serverTimestamp(),
          createdTimestamp: nowTs,
          updatedAt: serverTimestamp(),
          updatedTimestamp: nowTs
        },
        { merge: true }
      );

      await setDoc(
        userRef,
        {
          usdtOfferBalance: increment(-amountNum),
          lastActiveAt: serverTimestamp(),
          lastActiveTimestamp: nowTs
        },
        { merge: true }
      );

      triggerHaptic('success');
      setFeedback({
        type: 'success',
        text: `Withdrawal request for ${amountNum.toFixed(2)} USDT submitted! Pending Admin review & on-chain transfer.`
      });
      setWithdrawAmount('');
    } catch (err) {
      console.error('USDT withdrawal request error:', err);
      triggerHaptic('error');
      setFeedback({ type: 'error', text: 'Failed to submit withdrawal request. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[140] flex items-end justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          {/* Bottom-to-Top USDT Withdrawal Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
            className="relative z-10 w-full max-w-md min-h-[52dvh] max-h-[68dvh] bg-white rounded-t-[28px] border-t border-slate-200/80 shadow-2xl flex flex-col justify-between px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))]"
          >
            {/* Top Drag Handle & Header */}
            <div className="shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-2.5" />

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-[#26A17B]/10 p-1.5 flex items-center justify-center shrink-0">
                    <img
                      src={USDT_LOGO_URL}
                      alt="USDT"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Withdraw Offer USDT
                    </h3>
                    <p className="text-[11px] text-slate-500 font-medium">
                      TON Network (USDT Jetton) · Admin Verified
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                  }}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Available Balance & Inputs */}
            <div className="flex flex-col gap-3 my-auto py-3">
              {/* Green USDT Balance Summary Box */}
              <div className="bg-gradient-to-r from-[#0E7A5F] to-[#169470] text-white rounded-2xl p-3.5 flex items-center justify-between shadow-xs">
                <div>
                  <span className="text-[11px] font-bold text-emerald-100 block">
                    Available Offer Balance
                  </span>
                  <div className="flex items-baseline gap-1.5 font-mono tabular-nums mt-0.5">
                    <span className="text-2xl font-extrabold text-white">
                      {availableUsdt.toFixed(2)}
                    </span>
                    <span className="text-xs font-extrabold text-emerald-200">
                      USDT
                    </span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-white/15 border border-white/20 text-[11px] font-extrabold text-white">
                  5/5 Referral Reward
                </span>
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* TON Wallet Address Input */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-700">
                    TON Wallet Address
                  </label>
                  {connectedTonAddress && recipientAddress !== connectedTonAddress && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setRecipientAddress(connectedTonAddress);
                      }}
                      className="text-[11px] font-bold text-[#0E7A5F] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Wallet className="w-3 h-3" />
                      <span>Use Connected TON</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="Enter TON Wallet Address (UQ... or EQ...)"
                  value={recipientAddress}
                  onChange={(e) => setRecipientAddress(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0E7A5F]"
                />
              </div>

              {/* Withdrawal Amount Input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Amount to Withdraw (USDT)
                </label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    placeholder="0.00 USDT"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="w-full min-h-[44px] pl-3.5 pr-16 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-[#0E7A5F]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setWithdrawAmount(String(availableUsdt));
                    }}
                    className="absolute right-2 px-2.5 py-1 rounded-lg bg-[#0E7A5F]/15 hover:bg-[#0E7A5F]/25 text-[11px] font-extrabold text-[#0E7A5F] cursor-pointer"
                  >
                    MAX
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Fixed Submit Button */}
            <div className="shrink-0 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isSubmitting || availableUsdt <= 0}
                onClick={handleSubmitWithdraw}
                className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-[#0E7A5F] hover:bg-[#0B664F] disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all active:scale-95 cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Submitting Withdrawal Request...'
                    : availableUsdt > 0
                      ? `Confirm Withdraw (${withdrawAmount || availableUsdt} USDT)`
                      : 'Complete 5/5 Referrals to Unlock 3 USDT'}
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
