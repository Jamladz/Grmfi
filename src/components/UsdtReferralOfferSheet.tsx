import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Users,
  Share2,
  Copy,
  Check,
  CheckCircle2,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';
import { doc, setDoc, increment, serverTimestamp, collection } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { triggerHaptic, openTelegramLink, getTelegramUser } from '../lib/telegram';

interface UsdtReferralOfferSheetProps {
  isOpen: boolean;
  userProfile: any;
  onClose: () => void;
  onOpenProfileVault: () => void;
}

const BOT_MINIAPP_BASE_URL = 'https://t.me/Grmf_fibot/Grmf';
const OFFER_SHOW_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
const USDT_LOGO_URL = 'https://cryptologos.cc/logos/tether-usdt-logo.png';

export function shouldOpenUsdtOffer24h(userId?: string, userProfile?: any): boolean {
  try {
    if (userProfile?.taskProgress?.usdt_invite_5_offer?.status === 'claimed') {
      return false;
    }
    const now = Date.now();
    const key = userId ? `grmf_usdt_offer_24h_${userId}` : 'grmf_usdt_offer_24h_default';
    const localSaved = Number(localStorage.getItem(key)) || 0;
    const profileSaved = Number(userProfile?.lastUsdtOfferShownAt) || 0;
    const lastShown = Math.max(localSaved, profileSaved);
    if (lastShown > 0 && now - lastShown < OFFER_SHOW_COOLDOWN_MS) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export function markUsdtOfferShown24h(userId?: string): void {
  try {
    const now = Date.now();
    const key = userId ? `grmf_usdt_offer_24h_${userId}` : 'grmf_usdt_offer_24h_default';
    localStorage.setItem(key, String(now));
    localStorage.setItem('grmf_usdt_offer_24h_default', String(now));
  } catch {}
}

export const UsdtReferralOfferSheet: React.FC<UsdtReferralOfferSheetProps> = ({
  isOpen,
  userProfile,
  onClose,
  onOpenProfileVault
}) => {
  const [copied, setCopied] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimSuccess, setClaimSuccess] = useState(false);

  if (typeof document === 'undefined') return null;

  const totalReferrals = Math.max(
    Number(userProfile?.referralsCount) || 0,
    Number(userProfile?.inviteCount) || 0,
    Number(userProfile?.flashInvite5NewCount) || 0,
    Array.isArray(userProfile?.invitedUsers) ? userProfile.invitedUsers.length : 0
  );
  const progressCount = Math.min(5, totalReferrals);
  const isClaimed =
    claimSuccess ||
    userProfile?.taskProgress?.usdt_invite_5_offer?.status === 'claimed' ||
    Boolean(userProfile?.usdtOffer5Claimed);
  const isReadyToClaim = progressCount >= 5 && !isClaimed;

  const tgUser = getTelegramUser();
  const canonicalRefCode = tgUser?.id
    ? `tg_${tgUser.id}`
    : userProfile?.telegramId
      ? `tg_${userProfile.telegramId}`
      : userProfile?.id || auth.currentUser?.uid || 'user';
  const personalInviteLink = `${BOT_MINIAPP_BASE_URL}?startapp=${encodeURIComponent(canonicalRefCode)}`;

  const handleCopyInviteLink = () => {
    triggerHaptic('light');
    try {
      navigator.clipboard.writeText(personalInviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleShareTelegram = () => {
    triggerHaptic('medium');
    const shareText = `Join GRMF Fi on TON and claim your welcome bonus + 3 USDT referral reward!`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(personalInviteLink)}&text=${encodeURIComponent(shareText)}`;
    openTelegramLink(shareUrl);
  };

  const handleClaim3Usdt = async () => {
    if (!isReadyToClaim || isClaiming) return;
    triggerHaptic('medium');

    const targetId =
      userProfile?.id ||
      localStorage.getItem('grmf_persistent_doc_id') ||
      auth.currentUser?.uid;
    if (!targetId) return;

    setIsClaiming(true);
    try {
      const nowTs = Date.now();
      const userRef = doc(db, 'users', targetId);
      const txId = `tx_usdt_offer5_${targetId}_${nowTs}`;
      const txRef = doc(collection(db, 'transactions'), txId);

      // Optimistic local cache update
      try {
        const cached = localStorage.getItem('grmf_cached_profile');
        if (cached) {
          const parsed = JSON.parse(cached);
          parsed.usdtOfferBalance = (Number(parsed.usdtOfferBalance) || 0) + 3;
          parsed.usdtOffer5Claimed = true;
          parsed.taskProgress = parsed.taskProgress || {};
          parsed.taskProgress.usdt_invite_5_offer = {
            status: 'claimed',
            claimedAt: nowTs,
            completedAt: nowTs
          };
          localStorage.setItem('grmf_cached_profile', JSON.stringify(parsed));
          window.dispatchEvent(new CustomEvent('grmf_local_profile_updated', { detail: parsed }));
        }
      } catch {}

      await setDoc(
        userRef,
        {
          usdtOfferBalance: increment(3),
          usdtOffer5Claimed: true,
          taskProgress: {
            usdt_invite_5_offer: {
              status: 'claimed',
              claimedAt: nowTs,
              completedAt: nowTs
            }
          },
          lastActiveAt: serverTimestamp(),
          lastActiveTimestamp: nowTs
        },
        { merge: true }
      );

      await setDoc(
        txRef,
        {
          id: txId,
          userId: targetId,
          telegramId: userProfile?.telegramId ? String(userProfile.telegramId) : null,
          username: userProfile?.username || userProfile?.telegramUsername || 'User',
          source: 'usdt_5_referrals_offer',
          amount: 3,
          symbol: 'USDT',
          timestamp: nowTs,
          createdAt: serverTimestamp()
        },
        { merge: true }
      );

      triggerHaptic('success');
      setClaimSuccess(true);
    } catch (err) {
      console.error('Failed to claim 3 USDT offer:', err);
      triggerHaptic('error');
    } finally {
      setIsClaiming(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[135] flex items-end justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              triggerHaptic('light');
              markUsdtOfferShown24h(userProfile?.id);
              onClose();
            }}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-xs"
          />

          {/* 50% Half-Page Tether USDT Green Bottom-to-Top Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
            className="relative z-10 w-full max-w-md min-h-[50dvh] max-h-[64dvh] bg-gradient-to-b from-[#0E7A5F] via-[#0B664F] to-[#084B3A] text-white rounded-t-[28px] border-t border-emerald-400/35 shadow-2xl flex flex-col justify-between overflow-hidden px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))]"
          >
            {/* Subtle Radial Tether Glow */}
            <div className="absolute -top-16 -right-16 w-44 h-44 bg-[#26A17B]/35 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-16 w-44 h-44 bg-emerald-400/15 rounded-full blur-3xl pointer-events-none" />

            {/* Top Drag Handle & Header */}
            <div className="relative z-10 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />

              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 border border-white/15 text-emerald-100 text-[11px] font-extrabold">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                  <span>USDT Referral Reward Offer</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    markUsdtOfferShown24h(userProfile?.id);
                    onClose();
                  }}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center Reward Hero & 5/5 Progress */}
            <div className="relative z-10 flex flex-col items-center text-center my-auto py-2">
              <div className="w-14 h-14 rounded-full bg-white p-1.5 shadow-lg mb-2.5 flex items-center justify-center">
                <img
                  src={USDT_LOGO_URL}
                  alt="USDT"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="flex items-baseline justify-center gap-1.5 font-mono tabular-nums">
                <span className="text-3xl font-extrabold text-white tracking-tight">
                  +3.00
                </span>
                <span className="text-sm font-extrabold text-emerald-200">
                  USDT
                </span>
              </div>

              <p className="text-xs text-emerald-100/90 font-medium mt-1 max-w-xs">
                Invite <strong className="text-white font-extrabold">5/5 friends</strong> to receive <strong className="text-white font-extrabold">3 USDT</strong> directly in your Profile USDT Offer Vault.
              </p>

              {/* 5-Slot Progress Card */}
              <div className="w-full bg-black/20 border border-white/15 rounded-2xl p-3.5 mt-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold text-emerald-100 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Referral Progress</span>
                  </span>
                  <span className="font-mono tabular-nums font-extrabold text-white">
                    {progressCount} / 5 Friends
                  </span>
                </div>

                {/* 5 Segmented Milestone Bars */}
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((step) => {
                    const reached = progressCount >= step;
                    return (
                      <div
                        key={step}
                        className={`h-2.5 rounded-full transition-all ${
                          reached
                            ? 'bg-emerald-300 shadow-xs shadow-emerald-300/50'
                            : 'bg-white/15'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Fixed Action Buttons */}
            <div className="relative z-10 shrink-0 pt-2 flex flex-col gap-2">
              {isClaimed ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    markUsdtOfferShown24h(userProfile?.id);
                    onOpenProfileVault();
                  }}
                  className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-white text-[#0B664F] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0E7A5F]" />
                  <span>3 USDT Claimed · Open Profile to Withdraw</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              ) : isReadyToClaim ? (
                <button
                  type="button"
                  disabled={isClaiming}
                  onClick={handleClaim3Usdt}
                  className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-white hover:bg-emerald-50 text-[#0B664F] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0E7A5F]" />
                  <span>{isClaiming ? 'Claiming 3.00 USDT...' : 'Claim 3.00 USDT Reward (5/5 Complete)'}</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShareTelegram}
                    className="flex-1 min-h-[46px] py-3 px-4 rounded-2xl bg-white hover:bg-emerald-50 text-[#0B664F] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Invite Friends ({5 - progressCount} Left)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="min-h-[46px] px-3.5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0"
                    title="Copy Referral Link"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-200" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
