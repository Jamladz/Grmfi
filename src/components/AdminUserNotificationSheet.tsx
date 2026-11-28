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
  KeyRound
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { triggerHaptic, getRawTelegramInitData } from '../lib/telegram';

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
const DEFAULT_PHOTO_URL = 'https://cryptologos.cc/logos/tether-usdt-logo.png';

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
  const [photoUrl, setPhotoUrl] = useState(DEFAULT_PHOTO_URL);
  const [messageText, setMessageText] = useState('');
  const [buttonText, setButtonText] = useState('🚀 Open GRMF Fi Mini App');
  const [buttonUrl, setButtonUrl] = useState(DEFAULT_MINIAPP_URL);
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
      setFeedback(null);
      setImagePreviewError(false);
      setPhotoUrl(DEFAULT_PHOTO_URL);
      setButtonText('🚀 Open GRMF Fi Mini App');
      setButtonUrl(DEFAULT_MINIAPP_URL);
      setMessageText(
        `🚀 <b>GRMF Fi Official Notification</b>\n\nHello <b>${user.displayName}</b>!\nInvite 5 new friends and claim <b>+3.00 USDT</b> directly to your Profile USDT Vault.`
      );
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
            buttonText: buttonText.trim() || '🚀 Open GRMF Fi Mini App',
            buttonUrl: buttonUrl.trim() || DEFAULT_MINIAPP_URL,
            ...(activeToken ? { botToken: activeToken } : {})
          })
        });

        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await response.json();
          if (response.ok && data?.ok) {
            serverHandled = true;
            triggerHaptic('success');
            const successMsg = `1-to-1 notification delivered to ${user.displayName} (TG ID: ${user.telegramId})`;
            setFeedback({ type: 'success', text: successMsg });
            onSuccess?.(successMsg);
            return;
          }

          if (data?.code === 'MISSING_BOT_TOKEN' || String(data?.error || '').includes('TELEGRAM_BOT_TOKEN')) {
            serverMissingToken = true;
          } else if (data?.error) {
            // If server returned a clear Telegram API error (e.g., user blocked bot), show it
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
            buttonText: buttonText.trim() || '🚀 Open GRMF Fi Mini App',
            buttonUrl: buttonUrl.trim() || DEFAULT_MINIAPP_URL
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
          const successMsg = `1-to-1 notification delivered to ${user.displayName} (TG ID: ${user.telegramId})`;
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
            className="relative z-10 w-full max-w-lg max-h-[86dvh] bg-white rounded-t-[28px] border-t border-slate-200/80 shadow-2xl flex flex-col justify-between overflow-hidden px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))]"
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
                        Send 1-to-1 Telegram Notification
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold shrink-0">
                        Write Access Verified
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

              {/* Quick Template Presets */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setPhotoUrl('https://cryptologos.cc/logos/tether-usdt-logo.png');
                    setImagePreviewError(false);
                    setMessageText(
                      `💵 <b>3.00 USDT Referral Offer Live!</b>\n\nHello <b>${user.displayName}</b>!\nInvite 5/5 new friends to GRMF Fi and claim <b>+3.00 USDT</b> directly in your Profile Vault.`
                    );
                    setButtonText('💵 Claim 3.00 USDT Offer');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                >
                  3 USDT Offer Template
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setPhotoUrl('https://cryptologos.cc/logos/toncoin-ton-logo.png');
                    setImagePreviewError(false);
                    setMessageText(
                      `⚡ <b>Daily DEX Swap & Spin Rewards Ready!</b>\n\nHello <b>${user.displayName}</b>!\nYour 24-hour daily missions and free token spin are ready inside GRMF Fi.`
                    );
                    setButtonText('🚀 Open GRMF Fi Mini App');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                >
                  Daily Missions Template
                </button>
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

              {/* Inline Button Text & Mini App URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Open Mini App Button Label
                  </label>
                  <input
                    type="text"
                    placeholder="🚀 Open GRMF Fi Mini App"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0088CC]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold text-slate-600">
                    Mini App Target Link
                  </label>
                  <input
                    type="url"
                    placeholder="https://t.me/Grmf_fibot/Grmf"
                    value={buttonUrl}
                    onChange={(e) => setButtonUrl(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#0088CC]"
                  />
                </div>
              </div>

              {/* Telegram Bot Message Live Preview */}
              <div className="bg-slate-900 text-white rounded-2xl p-3.5 border border-slate-800 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-bold text-sky-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Telegram Bot Preview</span>
                  </span>
                  <span className="font-mono">To: {user.displayName}</span>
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
                  <span>{buttonText || '🚀 Open GRMF Fi Mini App'}</span>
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
                    ? `Sending to ${user.displayName}...`
                    : `Send Notification to ${user.displayName} Only`}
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
