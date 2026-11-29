import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Send,
  Image as ImageIcon,
  MessageSquare,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  KeyRound,
  Rocket,
  DollarSign,
  ListTodo,
  Trophy,
  Users,
  ArrowLeftRight,
  User as UserIcon,
  Navigation
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { triggerHaptic, getRawTelegramInitData } from '../lib/telegram';
import { DeepLinkDestination } from '../lib/referrals';

interface AdminUserNotificationSheetProps {
  user: {
    id: string;
    telegramId: string | null;
    displayName: string;
    telegramHandle: string | null;
    photoUrl: string | null;
  } | null;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

const DEFAULT_MINIAPP_URL = 'https://t.me/Grmf_fibot/Grmf';
const DEFAULT_PHOTO_URL = 'https://cryptologos.cc/logos/toncoin-ton-logo.png';

interface DeepLinkRouteConfig {
  id: DeepLinkDestination;
  label: string;
  labelAr: string;
  url: string;
  defaultButtonText: string;
  defaultPhotoUrl: string;
  badgeColor: string;
  buildTemplateText: (displayName: string) => string;
}

const DEEP_LINK_ROUTES: DeepLinkRouteConfig[] = [
  {
    id: 'presale',
    label: 'Presale Hub',
    labelAr: 'البيع المسبق',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_presale`,
    defaultButtonText: '🚀 Join GRMF Presale Now',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/toncoin-ton-logo.png',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
    buildTemplateText: (name) =>
      `🚀 <b>GRMF Official Public Presale is Live!</b>\n\nHello <b>${name}</b>!\nSecure your GRMF allocation at the fixed rate <b>1 TON = 500 GRMF</b> with <b>100% instant unlock at TGE</b> and priority listing weight.\n\nTap below to open the Presale page directly:`
  },
  {
    id: 'usdt_offer',
    label: '3 USDT Offer',
    labelAr: 'أوفر 3 USDT',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_usdt_offer`,
    defaultButtonText: '💵 Claim 3.00 USDT Offer',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/tether-usdt-logo.png',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
    buildTemplateText: (name) =>
      `💵 <b>3.00 USDT Referral Offer Live!</b>\n\nHello <b>${name}</b>!\nInvite 5/5 new friends to GRMF Fi and claim <b>+3.00 USDT</b> directly in your Profile Vault.`
  },
  {
    id: 'tasks',
    label: 'Daily Tasks',
    labelAr: 'المهام اليومية',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_tasks`,
    defaultButtonText: '⚡ Open Daily Missions',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/toncoin-ton-logo.png',
    badgeColor: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
    buildTemplateText: (name) =>
      `⚡ <b>24-Hour Daily Missions & Check-In Ready!</b>\n\nHello <b>${name}</b>!\nYour daily on-chain check-in (+100 GRMF) and Mystery Box rewards are ready to claim inside GRMF Fi.`
  },
  {
    id: 'airdrop',
    label: 'Airdrop & Boosters',
    labelAr: 'الإيردروب والمعززات',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_airdrop`,
    defaultButtonText: '🏆 Boost Your TGE Airdrop',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/toncoin-ton-logo.png',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
    buildTemplateText: (name) =>
      `🏆 <b>Maximize Your TGE Listing Allocation!</b>\n\nHello <b>${name}</b>!\nActivate your On-Chain Multiplier Booster Pass to multiply your final TGE share up to <b>6.5x</b> with 100% instant unlock.`
  },
  {
    id: 'referrals',
    label: 'Friends Hub',
    labelAr: 'صفحة الإحالات',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_referrals`,
    defaultButtonText: '👥 Invite Friends & Earn',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/tether-usdt-logo.png',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
    buildTemplateText: (name) =>
      `👥 <b>Invite Friends & Unlock Milestone Chests!</b>\n\nHello <b>${name}</b>!\nShare your personal invite link to earn instant GRMF bonuses, XP, and 3.00 USDT referral rewards.`
  },
  {
    id: 'swap',
    label: 'DEX Swap',
    labelAr: 'المبادلة Swap',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_swap`,
    defaultButtonText: '🔄 Swap Tokens on DEX',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/toncoin-ton-logo.png',
    badgeColor: 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200',
    buildTemplateText: (name) =>
      `🔄 <b>GRMF Fi DEX Swap Missions Active!</b>\n\nHello <b>${name}</b>!\nComplete your one-time DEX Swap pairs (GRAM, USDT, NOT, DOGS, HMSTR) to boost your wallet score before TGE.`
  },
  {
    id: 'profile',
    label: 'Profile & Withdraw',
    labelAr: 'الملف والسحب',
    url: `${DEFAULT_MINIAPP_URL}?startapp=nav_profile`,
    defaultButtonText: '💼 Open Profile & USDT Vault',
    defaultPhotoUrl: 'https://cryptologos.cc/logos/tether-usdt-logo.png',
    badgeColor: 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100',
    buildTemplateText: (name) =>
      `💼 <b>Check Your Profile Portfolio & USDT Vault!</b>\n\nHello <b>${name}</b>!\nReview your Wealth Rank, portfolio balances, and USDT withdrawal status directly in your Profile.`
  }
];

/**
 * Direct fallback delivery to official Telegram Bot API (api.telegram.org supports browser CORS)
 * Used when the app is hosted on a static CDN/Pages host where /api/* is not routed to Express.
 */
async function sendDirectViaTelegramBotApi(
  targetTelegramId: string,
  text: string,
  botToken: string,
  options: {
    photoUrl?: string;
    buttonText?: string;
    buttonUrl?: string;
  }
): Promise<{ ok: boolean; error?: string; errorCode?: number }> {
  const cleanPhotoUrl = typeof options.photoUrl === 'string' ? options.photoUrl.trim() : '';
  const cleanBtnText = options.buttonText?.trim() || '🚀 Open GRMF Fi Mini App';
  const cleanBtnUrl = options.buttonUrl?.trim() || DEFAULT_MINIAPP_URL;

  const replyMarkup = {
    inline_keyboard: [
      [
        {
          text: cleanBtnText,
          url: cleanBtnUrl
        }
      ]
    ]
  };

  if (cleanPhotoUrl && /^https?:\/\/.+/i.test(cleanPhotoUrl)) {
    const resp = await fetch(
      `https://api.telegram.org/bot${botToken.trim()}/sendPhoto`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: targetTelegramId,
          photo: cleanPhotoUrl,
          caption: text,
          parse_mode: 'HTML',
          reply_markup: replyMarkup
        })
      }
    );
    const data: any = await resp.json();
    if (resp.ok && data?.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      errorCode: data?.error_code || resp.status,
      error: data?.description || `Telegram sendPhoto failed (${resp.status})`
    };
  }

  const resp = await fetch(
    `https://api.telegram.org/bot${botToken.trim()}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: targetTelegramId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
        reply_markup: replyMarkup
      })
    }
  );
  const data: any = await resp.json();
  if (resp.ok && data?.ok) {
    return { ok: true };
  }
  return {
    ok: false,
    errorCode: data?.error_code || resp.status,
    error: data?.description || `Telegram sendMessage failed (${resp.status})`
  };
}

export const AdminUserNotificationSheet: React.FC<AdminUserNotificationSheetProps> = ({
  user,
  onClose,
  onSuccess
}) => {
  const [selectedDestination, setSelectedDestination] = useState<DeepLinkDestination>('presale');
  const [photoUrl, setPhotoUrl] = useState(DEFAULT_PHOTO_URL);
  const [messageText, setMessageText] = useState('');
  const [buttonText, setButtonText] = useState('🚀 Join GRMF Presale Now');
  const [buttonUrl, setButtonUrl] = useState(`${DEFAULT_MINIAPP_URL}?startapp=nav_presale`);
  const [savedBotToken, setSavedBotToken] = useState<string>(() => {
    try {
      return localStorage.getItem('grmf_admin_bot_token') || '';
    } catch {
      return '';
    }
  });
  const [showBotTokenSetup, setShowBotTokenSetup] = useState(false);
  const [botTokenInput, setBotTokenInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [imagePreviewError, setImagePreviewError] = useState(false);

  // Sync saved Bot Token from Firestore global/bot_config once on open
  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'global', 'bot_config'))
      .then((snap) => {
        if (snap.exists()) {
          const tokenFromDb = snap.data()?.botToken;
          if (typeof tokenFromDb === 'string' && tokenFromDb.trim().includes(':')) {
            setSavedBotToken(tokenFromDb.trim());
            try {
              localStorage.setItem('grmf_admin_bot_token', tokenFromDb.trim());
            } catch {}
          }
        }
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      const defaultRoute = DEEP_LINK_ROUTES[0]; // Presale Hub by default
      setFeedback(null);
      setImagePreviewError(false);
      setSelectedDestination(defaultRoute.id);
      setPhotoUrl(defaultRoute.defaultPhotoUrl);
      setButtonText(defaultRoute.defaultButtonText);
      setButtonUrl(defaultRoute.url);
      setMessageText(defaultRoute.buildTemplateText(user.displayName));
    }
  }, [user?.id]);

  useEffect(() => {
    const onTokenSync = (e: any) => {
      const nextToken = typeof e?.detail === 'string' ? e.detail : '';
      setSavedBotToken(nextToken);
      setBotTokenInput(nextToken);
    };
    window.addEventListener('grmf_bot_token_changed', onTokenSync);
    return () => window.removeEventListener('grmf_bot_token_changed', onTokenSync);
  }, []);

  if (typeof document === 'undefined') return null;

  const activeRouteConfig =
    DEEP_LINK_ROUTES.find((r) => r.id === selectedDestination) || DEEP_LINK_ROUTES[0];

  const handleSelectDestination = (route: DeepLinkRouteConfig, applyFullTemplate: boolean) => {
    triggerHaptic('light');
    setSelectedDestination(route.id);
    setButtonUrl(route.url);
    setButtonText(route.defaultButtonText);
    if (applyFullTemplate && user) {
      setPhotoUrl(route.defaultPhotoUrl);
      setImagePreviewError(false);
      setMessageText(route.buildTemplateText(user.displayName));
    }
  };

  const getRouteIcon = (id: DeepLinkDestination) => {
    switch (id) {
      case 'presale':
        return <Rocket className="w-3.5 h-3.5" />;
      case 'usdt_offer':
        return <DollarSign className="w-3.5 h-3.5" />;
      case 'tasks':
        return <ListTodo className="w-3.5 h-3.5" />;
      case 'airdrop':
        return <Trophy className="w-3.5 h-3.5" />;
      case 'referrals':
        return <Users className="w-3.5 h-3.5" />;
      case 'swap':
        return <ArrowLeftRight className="w-3.5 h-3.5" />;
      case 'profile':
      default:
        return <UserIcon className="w-3.5 h-3.5" />;
    }
  };

  const handleSaveBotToken = async (tokenValue: string) => {
    const clean = tokenValue.trim();
    if (!clean.includes(':')) {
      setFeedback({ type: 'error', text: 'Invalid BotFather token format (expected 123456:ABC-DEF...).' });
      return false;
    }
    triggerHaptic('success');
    setSavedBotToken(clean);
    setShowBotTokenSetup(false);
    try {
      localStorage.setItem('grmf_admin_bot_token', clean);
      window.dispatchEvent(new CustomEvent('grmf_bot_token_changed', { detail: clean }));
    } catch {}
    try {
      await fetch('/api/telegram/bot-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', botToken: clean })
      });
    } catch {}
    try {
      await setDoc(
        doc(db, 'global', 'bot_config'),
        { botToken: clean, updatedAt: Date.now() },
        { merge: true }
      );
    } catch {}
    setFeedback({ type: 'success', text: 'Telegram Bot Token saved successfully.' });
    return true;
  };

  const handleDeleteBotToken = async () => {
    triggerHaptic('medium');
    setSavedBotToken('');
    setBotTokenInput('');
    try {
      localStorage.removeItem('grmf_admin_bot_token');
      window.dispatchEvent(new CustomEvent('grmf_bot_token_changed', { detail: '' }));
    } catch {}
    try {
      await fetch('/api/telegram/bot-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', botToken: '' })
      });
    } catch {}
    try {
      await setDoc(
        doc(db, 'global', 'bot_config'),
        { botToken: '', updatedAt: Date.now() },
        { merge: true }
      );
    } catch {}
    setFeedback({ type: 'success', text: 'Telegram Bot Token removed. You can add a new token anytime.' });
  };

  const handleSendIndividualNotification = async () => {
    if (!user || !user.telegramId || isSending) return;
    triggerHaptic('medium');
    setFeedback(null);

    if (!messageText.trim()) {
      setFeedback({ type: 'error', text: 'Please enter the notification text/caption.' });
      return;
    }

    let activeToken = savedBotToken.trim();
    if (showBotTokenSetup && botTokenInput.trim()) {
      const ok = await handleSaveBotToken(botTokenInput);
      if (!ok) return;
      activeToken = botTokenInput.trim();
    }

    const finalButtonUrl = buttonUrl.trim() || activeRouteConfig.url || DEFAULT_MINIAPP_URL;
    const finalButtonText = buttonText.trim() || activeRouteConfig.defaultButtonText || '🚀 Open GRMF Fi Mini App';

    const rawInitData = getRawTelegramInitData();
    setIsSending(true);

    try {
      // 1. First attempt delivery through backend /api/telegram/send-message
      let serverHandled = false;
      let serverMissingToken = false;

      try {
        const response = await fetch('/api/telegram/send-message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: rawInitData || '',
            targetTelegramId: user.telegramId,
            text: messageText.trim(),
            photoUrl: photoUrl.trim(),
            buttonText: finalButtonText,
            buttonUrl: finalButtonUrl,
            ...(activeToken ? { botToken: activeToken } : {})
          })
        });

        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await response.json();
          if (response.ok && data?.ok) {
            serverHandled = true;
            triggerHaptic('success');
            const successMsg = `1-to-1 notification (${activeRouteConfig.label}) delivered to ${user.displayName}`;
            setFeedback({ type: 'success', text: successMsg });
            onSuccess?.(successMsg);
            return;
          }

          if (data?.code === 'MISSING_BOT_TOKEN' || String(data?.error || '').includes('TELEGRAM_BOT_TOKEN')) {
            serverMissingToken = true;
          } else if (data?.error) {
            if (!activeToken) {
              triggerHaptic('error');
              setFeedback({ type: 'error', text: data.error });
              return;
            }
          }
        }
      } catch {
        // Server endpoint unreachable (e.g., static CDN host) -> fallback to direct Telegram Bot API
      }

      // 2. Fallback: Direct delivery via official Telegram Bot API if token is linked
      if (!serverHandled) {
        if (!activeToken) {
          setShowBotTokenSetup(true);
          setFeedback({
            type: 'error',
            text: serverMissingToken
              ? 'Please paste your Telegram Bot Token from @BotFather once below to enable Bot notifications.'
              : 'Please link your Telegram Bot Token from @BotFather once below to send notifications.'
          });
          return;
        }

        const directResult = await sendDirectViaTelegramBotApi(
          String(user.telegramId).replace(/^tg_/, '').trim(),
          messageText.trim(),
          activeToken,
          {
            photoUrl: photoUrl.trim(),
            buttonText: finalButtonText,
            buttonUrl: finalButtonUrl
          }
        );

        if (directResult.ok) {
          const nowTs = Date.now();
          await setDoc(
            doc(db, 'users', `tg_${String(user.telegramId).replace(/^tg_/, '').trim()}`),
            {
              lastBotMessageSentAt: nowTs,
              lastAdminNotificationSentAt: nowTs
            },
            { merge: true }
          ).catch(() => {});

          triggerHaptic('success');
          const successMsg = `1-to-1 notification (${activeRouteConfig.label}) delivered to ${user.displayName}`;
          setFeedback({ type: 'success', text: successMsg });
          onSuccess?.(successMsg);
        } else {
          if (directResult.errorCode === 401) {
            setShowBotTokenSetup(true);
          }
          triggerHaptic('error');
          setFeedback({
            type: 'error',
            text: directResult.error || 'Telegram Bot API rejected the message.'
          });
        }
      }
    } catch (err: any) {
      triggerHaptic('error');
      setFeedback({
        type: 'error',
        text: err?.message || 'Failed to reach Telegram Bot API.'
      });
    } finally {
      setIsSending(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {user && (
        <div className="fixed inset-0 z-[145] flex items-end justify-center">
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

          {/* Bottom-to-Top 1-to-1 Telegram Bot Notification Composer Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340, mass: 0.8 }}
            className="relative z-10 w-full max-w-lg max-h-[88dvh] bg-white rounded-t-[28px] border-t border-slate-200/80 shadow-2xl flex flex-col justify-between overflow-hidden px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))]"
          >
            {/* Top Drag Handle & Header */}
            <div className="shrink-0 pb-2.5 border-b border-slate-100">
              <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-2.5" />

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-200/60 text-[#0088CC] flex items-center justify-center shrink-0">
                    <Send className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-extrabold text-slate-900 truncate">
                        Send 1-to-1 Smart Notification
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold shrink-0">
                        Deep-Link Ready
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium truncate">
                      Recipient: <strong className="text-slate-800">{user.displayName}</strong> · TG ID:{' '}
                      <span className="font-mono">{user.telegramId}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setBotTokenInput(savedBotToken);
                      setShowBotTokenSetup(!showBotTokenSetup);
                    }}
                    title="Configure BotFather Token"
                    className={`h-8 px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                      savedBotToken
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{savedBotToken ? 'Bot Linked' : 'Link Bot'}</span>
                  </button>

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
            </div>

            {/* Scrollable Form & Live Preview */}
            <div className="flex-1 overflow-y-auto no-scrollbar py-3 flex flex-col gap-3">
              {/* Bot Token Manager Box (Save, Replace, or Delete Token Anytime) */}
              {showBotTokenSetup && (
                <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-3.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                      <span>Telegram Bot Token (@BotFather)</span>
                    </span>
                    <span className="text-[10px] font-bold text-amber-700">
                      {savedBotToken ? 'Active · Can Replace or Delete' : 'No Token Linked'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      placeholder="Paste Bot Token (e.g. 7123456789:AAH...)"
                      value={botTokenInput}
                      onChange={(e) => setBotTokenInput(e.target.value)}
                      className="flex-1 min-w-[180px] min-h-[38px] px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-amber-600"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveBotToken(botTokenInput)}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      Save Token
                    </button>
                    {(savedBotToken || botTokenInput) && (
                      <button
                        type="button"
                        onClick={handleDeleteBotToken}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        Delete Token
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Smart Deep-Link Destination & Template Selector */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-[#0088CC]" />
                    <span>Target Page on Open (وجهة فتح التطبيق تلقائياً):</span>
                  </span>
                  <span className="text-[10px] font-mono font-bold text-[#0088CC] bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                    Opens: {activeRouteConfig.label} ({activeRouteConfig.labelAr})
                  </span>
                </div>

                {/* 7 Deep-Link Destination Chips */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {DEEP_LINK_ROUTES.map((route) => {
                    const isSelected = selectedDestination === route.id;
                    return (
                      <button
                        key={route.id}
                        type="button"
                        onClick={() => handleSelectDestination(route, true)}
                        className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border flex items-center gap-1.5 transition-all cursor-pointer text-left ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : `${route.badgeColor}`
                        }`}
                      >
                        <span className="shrink-0">{getRouteIcon(route.id)}</span>
                        <div className="min-w-0 leading-tight">
                          <span className="block truncate">{route.label}</span>
                          <span
                            className={`block text-[9.5px] font-bold truncate ${
                              isSelected ? 'text-sky-300' : 'opacity-75'
                            }`}
                          >
                            {route.labelAr}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className="text-[10.5px] text-slate-500 font-medium leading-snug">
                  Selecting any card above automatically updates the notification template and sets the deep link so the Mini App opens directly on <strong className="text-slate-800">{activeRouteConfig.label} ({activeRouteConfig.labelAr})</strong>.
                </p>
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

              {/* Photo URL Input */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#0088CC]" />
                    <span>Image URL (Direct Link https://...)</span>
                  </span>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="text-[11px] font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Clear Image
                    </button>
                  )}
                </label>
                <input
                  type="url"
                  placeholder="https://example.com/banner.png (Leave empty for text-only)"
                  value={photoUrl}
                  onChange={(e) => {
                    setPhotoUrl(e.target.value);
                    setImagePreviewError(false);
                  }}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0088CC]"
                />
              </div>

              {/* Message Caption / Text Input */}
              <div className="flex flex-col gap-1">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#0088CC]" />
                  <span>Notification Text / Caption (HTML Supported)</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Write your personalized notification message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs text-slate-900 font-medium focus:outline-none focus:border-[#0088CC] resize-none"
                />
              </div>

              {/* Inline Button Text & Deep-Link Mini App URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Open Mini App Button Label
                  </label>
                  <input
                    type="text"
                    placeholder="🚀 Join GRMF Presale Now"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0088CC]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                    <span>Deep-Link Target URL</span>
                    <span className="text-[10px] font-mono text-emerald-600 font-extrabold">
                      ?startapp=nav_{selectedDestination}
                    </span>
                  </label>
                  <input
                    type="url"
                    placeholder="https://t.me/Grmf_fibot/Grmf?startapp=nav_presale"
                    value={buttonUrl}
                    onChange={(e) => setButtonUrl(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0088CC]"
                  />
                </div>
              </div>

              {/* Telegram Bot Message Live Preview */}
              <div className="bg-slate-900 text-white rounded-2xl p-3.5 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400 flex-wrap gap-1">
                  <span className="font-bold text-sky-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Telegram Bot Preview</span>
                  </span>
                  <span className="text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                    Opens App On: {activeRouteConfig.label} ({activeRouteConfig.labelAr})
                  </span>
                </div>

                <div className="bg-slate-800/90 rounded-xl p-3 border border-slate-700/70 flex flex-col gap-2">
                  {photoUrl.trim() && !imagePreviewError && (
                    <div className="w-full h-24 rounded-lg bg-slate-900/60 overflow-hidden flex items-center justify-center border border-slate-700/50">
                      <img
                        src={photoUrl.trim()}
                        alt="Preview"
                        referrerPolicy="no-referrer"
                        onError={() => setImagePreviewError(true)}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="text-xs text-slate-100 whitespace-pre-line leading-relaxed break-words">
                    {messageText.replace(/<[^>]*>/g, '') || 'Your notification text will appear here...'}
                  </div>
                </div>

                {/* Inline Keyboard Button Preview */}
                <div className="w-full py-2 px-3 rounded-xl bg-[#0088CC]/25 border border-[#0088CC]/40 text-sky-200 text-xs font-extrabold flex items-center justify-center gap-1.5">
                  <span>{buttonText || activeRouteConfig.defaultButtonText}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            {/* Bottom Fixed Send Action Button */}
            <div className="shrink-0 pt-2.5 border-t border-slate-100">
              <button
                type="button"
                disabled={isSending || !messageText.trim()}
                onClick={handleSendIndividualNotification}
                className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-[#0088CC] hover:bg-[#0077B5] disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {isSending
                    ? `Sending (${activeRouteConfig.label}) to ${user.displayName}...`
                    : `Send Notification (${activeRouteConfig.labelAr}) to ${user.displayName}`}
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
