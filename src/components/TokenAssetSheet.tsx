import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Clock
} from 'lucide-react';
import { Token } from '../types';
import { triggerHaptic } from '../lib/telegram';

interface TokenAssetSheetProps {
  token: Token | null;
  balance: number;
  userProfile?: any;
  onClose: () => void;
  onSwapToken: (symbol: string) => void;
}

export const TokenAssetSheet: React.FC<TokenAssetSheetProps> = ({
  token,
  balance,
  onClose,
  onSwapToken
}) => {
  const [comingSoonFeature, setComingSoonFeature] = useState<'Send' | 'Receive' | null>(null);

  useEffect(() => {
    setComingSoonFeature(null);
  }, [token?.id]);

  if (typeof document === 'undefined') return null;

  const usdValue = token ? balance * (token.priceUsd || 0) : 0;

  return createPortal(
    <AnimatePresence>
      {token && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center">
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
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs"
          />

          {/* 50% Half-Page Bottom-to-Top Sheet Surface */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
            className="relative z-10 w-full max-w-md h-[52dvh] min-h-[370px] max-h-[440px] bg-white rounded-t-[28px] border-t border-slate-200/80 shadow-2xl flex flex-col justify-between px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))]"
          >
            {/* Top Drag Handle & Header */}
            <div className="shrink-0">
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-2.5" />

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-900">
                    {token.name}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-400">
                    ${token.priceUsd < 0.01 ? token.priceUsd.toFixed(4) : token.priceUsd.toFixed(2)}
                  </span>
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

            {/* Center Token Logo, Balance & Valuation */}
            <div className="flex flex-col items-center justify-center text-center my-auto py-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center overflow-hidden border-2 border-slate-100 shadow-md mb-2.5 shrink-0 ${token.iconBg}`}
              >
                {token.iconUrl ? (
                  <img
                    src={token.iconUrl}
                    alt={token.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-white font-extrabold text-xl">
                    {token.symbol[0]}
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-center gap-1.5 font-mono tabular-nums">
                <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                  {balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                </span>
                <span className="text-sm font-extrabold text-[#0088CC]">
                  {token.symbol}
                </span>
              </div>

              <span className="text-xs font-mono tabular-nums font-semibold text-slate-400 mt-0.5">
                ≈ ${usdValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
              </span>

              {/* Clean Fixed-Height Status Slot for Coming Soon Notice */}
              <div className="h-7 mt-2 flex items-center justify-center">
                {comingSoonFeature ? (
                  <motion.div
                    key={comingSoonFeature}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-700 text-[11px] font-bold"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#0088CC]" />
                    <span>{comingSoonFeature} {token.symbol} will be available after TGE</span>
                  </motion.div>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400">
                    TON Blockchain · Jetton Asset
                  </span>
                )}
              </div>
            </div>

            {/* Docked Bottom Action Bar: Send (Coming Soon), Receive (Coming Soon), Swap */}
            <div className="shrink-0 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-3 gap-2.5">
                {/* Send Button (Coming Soon) */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setComingSoonFeature('Send');
                  }}
                  className="h-[74px] px-2.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/80 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-200/80 text-slate-600 flex items-center justify-center shrink-0">
                    <ArrowUpRight className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-extrabold text-slate-700 leading-none">
                    Send
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 leading-none">
                    Coming Soon
                  </span>
                </button>

                {/* Receive Button (Coming Soon) */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setComingSoonFeature('Receive');
                  }}
                  className="h-[74px] px-2.5 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/80 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-200/80 text-slate-600 flex items-center justify-center shrink-0">
                    <ArrowDownLeft className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-extrabold text-slate-700 leading-none">
                    Receive
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 leading-none">
                    Coming Soon
                  </span>
                </button>

                {/* Swap Button (Active) */}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('medium');
                    onSwapToken(token.symbol);
                  }}
                  className="h-[74px] px-2.5 py-2.5 rounded-2xl bg-[#0088CC] hover:bg-[#0077B5] text-white shadow-sm shadow-[#0088CC]/20 flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-extrabold text-white leading-none">
                    Swap
                  </span>
                  <span className="text-[10px] font-bold text-sky-100 leading-none">
                    Instant DEX
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
