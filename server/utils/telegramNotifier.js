const https = require('https');

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTelegramConfig() {
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatIds = (process.env.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return { botToken, chatIds };
}

function isTelegramConfigured() {
  const { botToken, chatIds } = getTelegramConfig();
  return Boolean(botToken && chatIds.length > 0);
}

function postToTelegram(botToken, chatId, text) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });

    const req = https.request(
      {
        hostname: 'api.telegram.org',
        path: `/bot${botToken}/sendMessage`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 5000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(body);
          } else {
            reject(new Error(`Telegram API ${res.statusCode}: ${body}`));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Telegram API request timed out after 5s'));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function sendTelegramMessage(htmlText) {
  const { botToken, chatIds } = getTelegramConfig();
  if (!botToken || chatIds.length === 0) {
    return { sent: false, reason: 'Telegram is not configured (missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID)' };
  }

  const results = await Promise.allSettled(
    chatIds.map((chatId) => postToTelegram(botToken, chatId, htmlText))
  );

  const succeeded = results.filter((r) => r.status === 'fulfilled').length;
  const failed = results.filter((r) => r.status === 'rejected');

  if (failed.length > 0) {
    failed.forEach((f) => console.error('Telegram alert error:', f.reason?.message || f.reason));
  }

  return {
    sent: succeeded > 0,
    succeeded,
    failedCount: failed.length,
    error: succeeded === 0 && failed[0] ? failed[0].reason?.message : undefined,
  };
}

function formatDateIn(dateVal) {
  if (!dateVal) return 'Not specified';
  try {
    return new Date(dateVal).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateVal);
  }
}

async function sendNewBookingAlert(booking, { createdByAdmin = false } = {}) {
  if (!isTelegramConfigured()) return { sent: false, reason: 'not_configured' };

  const primaryClientUrl = (process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .find(Boolean);

  const sourceLabel = createdByAdmin ? '🛠 Admin Entry' : '🌐 Online Customer Booking';
  const itemLines = (booking.items || [])
    .slice(0, 15)
    .map((it) => `• ${escapeHtml(it.itemName)} × <b>${Number(it.quantity) || 1}</b>`)
    .join('\n');
  const moreCount = (booking.items || []).length > 15 ? `\n• ...and ${(booking.items || []).length - 15} more items` : '';

  let paymentLine = `💳 Payment: <b>Pay at Store / None</b>`;
  if (booking.advancePaymentStatus === 'Pending Verification') {
    paymentLine = `⏳ UPI Advance: <b>₹${Number(booking.submittedAdvanceAmount || 0).toLocaleString('en-IN')}</b> (Pending Approval)\n🔢 UTR: <code>${escapeHtml(booking.upiTransactionRef || 'N/A')}</code>`;
  } else if (Number(booking.advanceAmount || 0) > 0) {
    paymentLine = `✅ Advance Paid: <b>₹${Number(booking.advanceAmount).toLocaleString('en-IN')}</b> (${escapeHtml(booking.paymentMode || 'Cash')})`;
  }

  let shortageLine = '';
  if (booking.shortageItems && booking.shortageItems.length > 0) {
    const shortList = booking.shortageItems
      .slice(0, 5)
      .map((s) => `${escapeHtml(s.itemName)} (-${s.shortageQty})`)
      .join(', ');
    shortageLine = `\n⚠️ <b>Shortage Notice:</b> ${shortList}`;
  }

  const addressLine = booking.address ? `\n📍 Address: ${escapeHtml(booking.address)}` : '';
  const gmapsLine =
    booking.gmapsLink && /^https?:\/\//i.test(booking.gmapsLink)
      ? `\n🗺 <a href="${escapeHtml(booking.gmapsLink)}">Open Google Maps Location</a>`
      : '';
  const notesLine = booking.notes ? `\n📝 Notes: ${escapeHtml(booking.notes)}` : '';
  const linkLine = primaryClientUrl
    ? `\n\n🔗 <a href="${escapeHtml(primaryClientUrl)}/bookings/${booking._id}">Open Booking in Admin</a>`
    : '';

  const text = [
    `🔔 <b>New Booking: ${escapeHtml(booking.bookingNumber || 'NEW')}</b>`,
    `${sourceLabel}`,
    ``,
    `👤 Customer: <b>${escapeHtml(booking.customerName)}</b>`,
    `📞 Phone: <code>${escapeHtml(booking.phone)}</code>${addressLine}${gmapsLine}`,
    `🎉 Event: ${escapeHtml(booking.eventType || 'General')} (${formatDateIn(booking.eventDate)})`,
    booking.returnDate ? `↩️ Return: ${formatDateIn(booking.returnDate)}` : null,
    Number(booking.rentalDays || 1) > 1 ? `⏱ Duration: <b>${Number(booking.rentalDays)} Days</b>` : null,
    ``,
    `🍲 <b>Vessels:</b>`,
    `${itemLines}${moreCount}`,
    ``,
    `💰 Total Tariff: <b>₹${Number(booking.totalAmount || 0).toLocaleString('en-IN')}</b>`,
    paymentLine + shortageLine + notesLine + linkLine,
  ]
    .filter((line) => line !== null)
    .join('\n');

  return sendTelegramMessage(text);
}

async function sendBalancePaymentAlert(booking) {
  if (!isTelegramConfigured()) return { sent: false, reason: 'not_configured' };

  const primaryClientUrl = (process.env.CLIENT_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .find(Boolean);

  const isUpi = booking.balancePaymentStatus === 'Pending Verification';
  const header = isUpi
    ? `💳 <b>Balance UPI Payment Pending Approval: ${escapeHtml(booking.bookingNumber || '')}</b>`
    : `🏪 <b>Pay in Store Selected: ${escapeHtml(booking.bookingNumber || '')}</b>`;

  const amountLine = isUpi
    ? `⏳ Submitted UPI Balance: <b>₹${Number(booking.submittedBalanceAmount || 0).toLocaleString('en-IN')}</b>\n🔢 UTR: <code>${escapeHtml(booking.balanceUpiTransactionRef || 'N/A')}</code>`
    : `💵 Customer opted to pay remaining balance of <b>₹${Number(booking.submittedBalanceAmount || 0).toLocaleString('en-IN')}</b> in store.`;

  const linkLine = primaryClientUrl
    ? `\n\n🔗 <a href="${escapeHtml(primaryClientUrl)}/bookings/${booking._id}">Review Booking in Admin</a>`
    : '';

  const text = [
    header,
    ``,
    `👤 Customer: <b>${escapeHtml(booking.customerName)}</b>`,
    `📞 Phone: <code>${escapeHtml(booking.phone)}</code>`,
    `📦 Status: <b>${escapeHtml(booking.status)}</b>`,
    amountLine + linkLine,
  ].join('\n');

  return sendTelegramMessage(text);
}

module.exports = {
  escapeHtml,
  isTelegramConfigured,
  sendTelegramMessage,
  sendNewBookingAlert,
  sendBalancePaymentAlert,
};
