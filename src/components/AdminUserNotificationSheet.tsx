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
  UserCheck
} from 'lucide-react';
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

export const AdminUserNotificationSheet: React.FC<AdminUserNotificationSheetProps> = ({
  user,
  onClose,
  onSuccess
}) => {
  const [photoUrl, setPhotoUrl] = useState(DEFAULT_PHOTO_URL);
  const [messageText, setMessageText] = useState('');
  const [buttonText, setButtonText] = useState('🚀 Open GRMF Fi Mini App');
  const [buttonUrl, setButtonUrl] = useState(DEFAULT_MINIAPP_URL);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [imagePreviewError, setImagePreviewError] = useState(false);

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

  if (typeof document === 'undefined') return null;

  const handleSendIndividualNotification = async () => {
    if (!user || !user.telegramId || isSending) return;
    triggerHaptic('medium');
    setFeedback(null);

    if (!messageText.trim()) {
      setFeedback({ type: 'error', text: 'Please enter the notification text/caption.' });
      return;
    }

    const rawInitData = getRawTelegramInitData();
    if (!rawInitData) {
      setFeedback({
        type: 'error',
        text: 'Please open the Admin Console inside the Telegram Mini App so your Admin initData signature can be verified.'
      });
      return;
    }

    setIsSending(true);
    try {
      const response = await fetch('/api/telegram/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: rawInitData,
          targetTelegramId: user.telegramId,
          text: messageText.trim(),
          photoUrl: photoUrl.trim(),
          buttonText: buttonText.trim() || '🚀 Open GRMF Fi Mini App',
          buttonUrl: buttonUrl.trim() || DEFAULT_MINIAPP_URL
        })
      });

      const data = await response.json();
      if (response.ok && data?.ok) {
        triggerHaptic('success');
        const successMsg = `1-to-1 notification delivered to ${user.displayName} (TG ID: ${user.telegramId})`;
        setFeedback({ type: 'success', text: successMsg });
        onSuccess?.(successMsg);
      } else {
        triggerHaptic('error');
        setFeedback({
          type: 'error',
          text: data?.error || 'Failed to deliver notification via Telegram Bot API.'
        });
      }
    } catch (err) {
      triggerHaptic('error');
      setFeedback({
        type: 'error',
        text: 'Network error while communicating with Telegram Bot API.'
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
            className="relative z-10 w-full max-w-lg max-h-[85dvh] bg-white rounded-t-[28px] border-t border-slate-200/80 shadow-2xl flex flex-col justify-between overflow-hidden px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,12px))]"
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
                      <span className="font-mono">{user.telegramId}</span> (Individual Send Only)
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
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Form & Live Preview */}
            <div className="flex-1 overflow-y-auto no-scrollbar py-3 flex flex-col gap-3">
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
