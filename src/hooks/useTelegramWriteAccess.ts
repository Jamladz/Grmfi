import { useState, useCallback, useEffect } from 'react';
import {
  getRawTelegramInitData,
  getTelegramUser,
  requestTelegramWriteAccess,
  triggerHaptic
} from '../lib/telegram';
import { db } from '../lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

export type WriteAccessState = 'idle' | 'requesting' | 'allowed' | 'declined' | 'unsupported';

function getLocalWriteAccessSaved(tgId?: string | number | null, docId?: string | null): boolean {
  try {
    if (tgId && localStorage.getItem(`grmf_write_access_allowed_tg_${tgId}`) === 'true') {
      return true;
    }
    if (docId && localStorage.getItem(`grmf_write_access_allowed_${docId}`) === 'true') {
      return true;
    }
    if (localStorage.getItem('grmf_write_access_allowed_global') === 'true') {
      return true;
    }
    const webApp = (window as any).Telegram?.WebApp;
    if (webApp?.initDataUnsafe?.user?.allows_write_to_pm === true) {
      return true;
    }
  } catch {}
  return false;
}

function saveLocalWriteAccessPermanent(tgId?: string | number | null, docId?: string | null): void {
  try {
    if (tgId) {
      localStorage.setItem(`grmf_write_access_allowed_tg_${tgId}`, 'true');
    }
    if (docId) {
      localStorage.setItem(`grmf_write_access_allowed_${docId}`, 'true');
    }
    localStorage.setItem('grmf_write_access_allowed_global', 'true');

    // Also update local cached profile so UI immediately reflects permanent write access across tabs
    const cached = localStorage.getItem('grmf_cached_profile');
    if (cached) {
      const parsed = JSON.parse(cached);
      parsed.writeAccessGranted = true;
      parsed.allowsWriteToPm = true;
      parsed.writeAccessStatus = 'allowed';
      localStorage.setItem('grmf_cached_profile', JSON.stringify(parsed));
      window.dispatchEvent(new CustomEvent('grmf_local_profile_updated', { detail: parsed }));
    }
  } catch {}
}

export function useTelegramWriteAccess(userProfile?: any) {
  const tgUser = getTelegramUser();
  const activeTgId = tgUser?.id || userProfile?.telegramId || null;
  const activeDocId =
    (activeTgId ? `tg_${activeTgId}` : null) ||
    userProfile?.id ||
    (typeof window !== 'undefined' ? localStorage.getItem('grmf_persistent_doc_id') : null);

  const [status, setStatus] = useState<WriteAccessState>(() => {
    if (
      userProfile?.writeAccessGranted === true ||
      userProfile?.allowsWriteToPm === true ||
      getLocalWriteAccessSaved(activeTgId, activeDocId)
    ) {
      return 'allowed';
    }
    if (userProfile?.writeAccessStatus === 'declined') {
      return 'declined';
    }
    return 'idle';
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Keep status permanently 'allowed' once granted
  useEffect(() => {
    const isPermGranted =
      userProfile?.writeAccessGranted === true ||
      userProfile?.allowsWriteToPm === true ||
      getLocalWriteAccessSaved(activeTgId, activeDocId);

    if (isPermGranted) {
      setStatus('allowed');
      saveLocalWriteAccessPermanent(activeTgId, activeDocId);
    } else if (userProfile?.writeAccessStatus === 'declined' && status === 'idle') {
      setStatus('declined');
    }
  }, [
    userProfile?.writeAccessGranted,
    userProfile?.allowsWriteToPm,
    userProfile?.writeAccessStatus,
    activeTgId,
    activeDocId,
    status
  ]);

  // Automatically sync permanent permission to Firestore & server if granted in Telegram or localStorage
  useEffect(() => {
    const webApp = (window as any).Telegram?.WebApp;
    const signedAllowsWrite = webApp?.initDataUnsafe?.user?.allows_write_to_pm === true;
    const locallySaved = getLocalWriteAccessSaved(activeTgId, activeDocId);

    if ((signedAllowsWrite || locallySaved) && activeDocId && !userProfile?.writeAccessGranted) {
      saveLocalWriteAccessPermanent(activeTgId, activeDocId);

      // Persist directly to Firestore user document so Admin Console always sees this user as Notification-Enabled
      setDoc(
        doc(db, 'users', activeDocId),
        {
          ...(activeTgId ? { telegramId: Number(activeTgId), telegramIdStr: String(activeTgId) } : {}),
          ...(tgUser?.username ? { telegramUsername: tgUser.username } : {}),
          ...(tgUser?.first_name ? { firstName: tgUser.first_name } : {}),
          writeAccessGranted: true,
          writeAccessStatus: 'allowed',
          allowsWriteToPm: true,
          writeAccessUpdatedAt: Date.now(),
          lastActiveAt: serverTimestamp()
        },
        { merge: true }
      ).catch(() => {});

      const rawInitData = getRawTelegramInitData();
      if (rawInitData) {
        fetch('/api/telegram/write-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: rawInitData,
            requestedStatus: 'allowed',
            sendWelcomeNotification: false
          })
        }).catch(() => {});
      }
    }
  }, [activeTgId, activeDocId, userProfile?.writeAccessGranted, tgUser?.username, tgUser?.first_name]);

  /**
   * Must ONLY be called inside an explicit user click handler.
   * Calls official Telegram.WebApp.requestWriteAccess() to display Telegram's native popup.
   * Once allowed, permanently stores writeAccessGranted = true in Firestore and localStorage.
   */
  const requestPermission = useCallback(async (): Promise<boolean> => {
    triggerHaptic('light');
    setErrorMessage(null);

    // If already permanently granted, keep it granted
    if (
      status === 'allowed' ||
      userProfile?.writeAccessGranted === true ||
      userProfile?.allowsWriteToPm === true ||
      getLocalWriteAccessSaved(activeTgId, activeDocId)
    ) {
      saveLocalWriteAccessPermanent(activeTgId, activeDocId);
      setStatus('allowed');
      return true;
    }

    setStatus('requesting');

    const nativeResult = await requestTelegramWriteAccess();

    if (nativeResult === 'unsupported') {
      setStatus('unsupported');
      return false;
    }

    const isAllowed = nativeResult === 'allowed';
    const rawInitData = getRawTelegramInitData();
    const tgId = activeTgId;
    const targetDocId = activeDocId;

    if (isAllowed) {
      saveLocalWriteAccessPermanent(tgId, targetDocId);
      setStatus('allowed');
    }

    // 1. Always persist directly to Firestore user document so permission stays permanently saved
    if (targetDocId) {
      try {
        await setDoc(
          doc(db, 'users', targetDocId),
          {
            ...(tgId ? { telegramId: Number(tgId), telegramIdStr: String(tgId) } : {}),
            ...(tgUser?.username ? { telegramUsername: tgUser.username } : {}),
            ...(tgUser?.first_name ? { firstName: tgUser.first_name } : {}),
            writeAccessGranted: isAllowed,
            writeAccessStatus: isAllowed ? 'allowed' : 'declined',
            allowsWriteToPm: isAllowed,
            writeAccessUpdatedAt: Date.now(),
            lastActiveAt: serverTimestamp()
          },
          { merge: true }
        );
      } catch (e) {}
    }

    // 2. Also notify backend for welcome message & server verification
    if (rawInitData) {
      try {
        await fetch('/api/telegram/write-access', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: rawInitData,
            telegramUserId: tgId || null,
            requestedStatus: isAllowed ? 'allowed' : 'declined',
            sendWelcomeNotification: isAllowed
          })
        });
      } catch (err) {
        // Non-blocking
      }
    }

    setStatus(isAllowed ? 'allowed' : 'declined');
    triggerHaptic(isAllowed ? 'success' : 'warning');
    return isAllowed;
  }, [
    status,
    userProfile?.writeAccessGranted,
    userProfile?.allowsWriteToPm,
    activeTgId,
    activeDocId,
    tgUser?.username,
    tgUser?.first_name
  ]);

  /**
   * Sends a private message via the server's official Bot API sendMessage endpoint.
   */
  const sendBotMessage = useCallback(
    async (text: string, targetTelegramId?: string | number): Promise<{ ok: boolean; error?: string }> => {
      const rawInitData = getRawTelegramInitData();
      try {
        const response = await fetch('/api/telegram/send-message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            initData: rawInitData || '',
            targetTelegramId,
            text
          })
        });
        const data = await response.json();
        if (response.ok && data?.ok) {
          return { ok: true };
        }
        return { ok: false, error: data?.error || 'Failed to send message' };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Network error' };
      }
    },
    []
  );

  return {
    status,
    isAllowed: status === 'allowed',
    isDeclined: status === 'declined',
    isRequesting: status === 'requesting',
    errorMessage,
    requestPermission,
    sendBotMessage
  };
}
