export interface Env {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
  TELEGRAM_BOT_TOKEN?: string;
}

interface VerifiedTelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  allows_write_to_pm?: boolean;
  photo_url?: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256(key: string | ArrayBuffer, data: string): Promise<ArrayBuffer> {
  const enc = new TextEncoder();
  const keyData = typeof key === 'string' ? enc.encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return crypto.subtle.sign('HMAC', cryptoKey, enc.encode(data));
}

async function validateTelegramInitDataWebCrypto(
  rawInitData: string | undefined | null,
  botToken: string | undefined
): Promise<{
  valid: boolean;
  user: VerifiedTelegramUser | null;
  reason?: string;
}> {
  if (!rawInitData || typeof rawInitData !== 'string' || !rawInitData.trim()) {
    return { valid: false, user: null, reason: 'Missing initData string' };
  }
  if (!botToken || !botToken.trim() || botToken === 'MY_TELEGRAM_BOT_TOKEN') {
    return { valid: false, user: null, reason: 'TELEGRAM_BOT_TOKEN is not configured' };
  }

  try {
    const urlParams = new URLSearchParams(rawInitData);
    const receivedHash = urlParams.get('hash');
    if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
      return { valid: false, user: null, reason: 'Missing or malformed initData hash' };
    }

    const pairs: string[] = [];
    urlParams.forEach((value, key) => {
      if (key !== 'hash') {
        pairs.push(`${key}=${value}`);
      }
    });
    pairs.sort((a, b) => a.localeCompare(b));
    const dataCheckString = pairs.join('\n');

    const secretKey = await hmacSha256('WebAppData', botToken.trim());
    const calculatedBuf = await hmacSha256(secretKey, dataCheckString);
    const calculatedHex = bytesToHex(new Uint8Array(calculatedBuf));

    if (calculatedHex.toLowerCase() !== receivedHash.toLowerCase()) {
      return { valid: false, user: null, reason: 'Invalid initData cryptographic signature' };
    }

    const userRaw = urlParams.get('user');
    if (!userRaw) {
      return { valid: false, user: null, reason: 'Missing user payload in initData' };
    }

    const parsedUser = JSON.parse(userRaw) as VerifiedTelegramUser;
    return { valid: true, user: parsedUser };
  } catch (err: any) {
    return { valid: false, user: null, reason: err?.message || 'Failed to parse initData' };
  }
}

async function sendTelegramBotNotification(
  telegramUserId: string | number,
  text: string,
  botToken: string,
  options?: {
    photoUrl?: string;
    buttonText?: string;
    buttonUrl?: string;
  }
): Promise<{ ok: boolean; messageId?: number; errorDescription?: string; errorCode?: number }> {
  const cleanPhotoUrl = typeof options?.photoUrl === 'string' ? options.photoUrl.trim() : '';
  const cleanBtnText =
    typeof options?.buttonText === 'string' && options.buttonText.trim()
      ? options.buttonText.trim()
      : '🚀 Open GRMF Fi Mini App';
  const cleanBtnUrl =
    typeof options?.buttonUrl === 'string' && options.buttonUrl.trim()
      ? options.buttonUrl.trim()
      : 'https://t.me/Grmfdex_bot?startapp=ref_tg_1368899842';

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
    const photoResp = await fetch(
      `https://api.telegram.org/bot${botToken.trim()}/sendPhoto`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: telegramUserId,
          photo: cleanPhotoUrl,
          caption: text,
          parse_mode: 'HTML',
          reply_markup: replyMarkup
        })
      }
    );
    const photoData: any = await photoResp.json();
    if (photoResp.ok && photoData?.ok) {
      return { ok: true, messageId: photoData.result?.message_id };
    }
    return {
      ok: false,
      errorCode: photoData?.error_code || photoResp.status,
      errorDescription: photoData?.description || `Telegram sendPhoto error (${photoResp.status})`
    };
  }

  const msgResp = await fetch(
    `https://api.telegram.org/bot${botToken.trim()}/sendMessage`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: telegramUserId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
        reply_markup: replyMarkup
      })
    }
  );
  const msgData: any = await msgResp.json();
  if (msgResp.ok && msgData?.ok) {
    return { ok: true, messageId: msgData.result?.message_id };
  }
  return {
    ok: false,
    errorCode: msgData?.error_code || msgResp.status,
    errorDescription: msgData?.description || `Telegram sendMessage error (${msgResp.status})`
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Dynamic TonConnect Manifest with CORS support for all TON wallets
    if (url.pathname === '/tonconnect-manifest.json') {
      const manifest = {
        url: url.origin,
        name: 'GRMF Fi',
        iconUrl: 'https://raw.githubusercontent.com/ton-community/ton-connect/main/assets/icon.png',
        termsOfUseUrl: url.origin,
        privacyPolicyUrl: url.origin
      };

      return new Response(JSON.stringify(manifest, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...corsHeaders,
          'Cache-Control': 'public, max-age=300'
        }
      });
    }

    // Health check endpoint
    if (url.pathname === '/api/health') {
      return new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    // POST /api/telegram/write-access
    if (url.pathname === '/api/telegram/write-access' && request.method === 'POST') {
      try {
        const body: any = await request.json();
        const { initData, requestedStatus, sendWelcomeNotification, botToken: bodyBotToken } = body || {};
        const botToken = env.TELEGRAM_BOT_TOKEN || bodyBotToken;

        const validation = await validateTelegramInitDataWebCrypto(initData, botToken);
        if (!validation.valid || !validation.user) {
          return new Response(
            JSON.stringify({ ok: false, error: validation.reason || 'Invalid Telegram initData' }),
            { status: 401, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }

        const verifiedAllowed = requestedStatus === 'allowed' || requestedStatus === true;
        let welcomeMessageSent = false;

        if (verifiedAllowed && sendWelcomeNotification && botToken) {
          const sendRes = await sendTelegramBotNotification(
            validation.user.id,
            `✅ <b>GRMF Fi Notifications Enabled!</b>\n\nYou have granted write access permission. You will now receive official updates, referral alerts, and airdrop notifications directly here.`,
            botToken
          );
          welcomeMessageSent = sendRes.ok;
        }

        return new Response(
          JSON.stringify({
            ok: true,
            telegramUserId: validation.user.id,
            writeAccessGranted: verifiedAllowed,
            writeAccessStatus: verifiedAllowed ? 'allowed' : 'declined',
            welcomeMessageSent
          }),
          { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
        );
      } catch (err: any) {
        return new Response(
          JSON.stringify({ ok: false, error: err?.message || 'Error processing write-access' }),
          { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
        );
      }
    }

    // POST /api/telegram/send-message (1-to-1 Individual Admin Notification)
    if (url.pathname === '/api/telegram/send-message' && request.method === 'POST') {
      try {
        const body: any = await request.json();
        const {
          initData,
          targetTelegramId,
          text,
          photoUrl,
          buttonText,
          buttonUrl,
          botToken: bodyBotToken
        } = body || {};
        const botToken = env.TELEGRAM_BOT_TOKEN || bodyBotToken;

        if (!text || typeof text !== 'string' || !text.trim()) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Message text is required' }),
            { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }

        if (!botToken || !botToken.trim()) {
          return new Response(
            JSON.stringify({
              ok: false,
              code: 'MISSING_BOT_TOKEN',
              error: 'TELEGRAM_BOT_TOKEN is not configured'
            }),
            { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }

        if (initData) {
          const validation = await validateTelegramInitDataWebCrypto(initData, botToken);
          if (validation.valid && validation.user) {
            const caller = validation.user;
            const isCallerAdmin =
              typeof caller.username === 'string' &&
              caller.username.toLowerCase().replace(/^@/, '') === 'sekanedr_is';
            const recipientId = targetTelegramId
              ? String(targetTelegramId).replace(/^tg_/, '').trim()
              : String(caller.id);

            if (recipientId !== String(caller.id) && !isCallerAdmin) {
              return new Response(
                JSON.stringify({ ok: false, error: 'Forbidden: Only admin can message other users' }),
                { status: 403, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
              );
            }
          }
        }

        const recipientId = String(targetTelegramId || '').replace(/^tg_/, '').trim();
        if (!recipientId) {
          return new Response(
            JSON.stringify({ ok: false, error: 'Target Telegram User ID is required' }),
            { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }

        const sendRes = await sendTelegramBotNotification(recipientId, text.trim(), botToken, {
          photoUrl,
          buttonText,
          buttonUrl
        });

        if (!sendRes.ok) {
          return new Response(
            JSON.stringify({
              ok: false,
              errorCode: sendRes.errorCode,
              error: sendRes.errorDescription || 'Failed to send via Telegram Bot API'
            }),
            { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }

        return new Response(
          JSON.stringify({
            ok: true,
            recipientTelegramId: recipientId,
            messageId: sendRes.messageId
          }),
          { status: 200, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
        );
      } catch (err: any) {
        return new Response(
          JSON.stringify({ ok: false, error: err?.message || 'Error sending Telegram message' }),
          { status: 500, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
        );
      }
    }

    // Serve static SPA assets from ./dist
    return env.ASSETS.fetch(request);
  }
};
