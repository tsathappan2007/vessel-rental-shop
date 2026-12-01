const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
require('dotenv').config();
const { calculateRentalDays } = require('./rentalDuration');

const FONT_PATH  = path.join(__dirname, '../fonts/NotoSansTamil-Regular.ttf');
const LOGO_PATH  = path.join(__dirname, '../assets/logo.png');

const hasTamilFont = fs.existsSync(FONT_PATH);
const hasLogo      = fs.existsSync(LOGO_PATH);

const generatePDFBuffer = (booking) => {
  return new Promise((resolve, reject) => {
    try {
      const shopName    = process.env.SHOP_NAME    || 'Amman Vessels Rental Shop';
      const shopPhone   = process.env.SHOP_PHONE   || '+91 9443401815';
      const shopAddress = process.env.SHOP_ADDRESS || '110 N-1, Manthoppu Street, Devakottai - 630302';

      const PAGE_W    = 595.28;
      const PAGE_H    = 841.89;
      const LEFT      = 36;
      const RIGHT     = PAGE_W - 36; // 559.28
      const CONTENT_W = RIGHT - LEFT; // 523.28
      const FOOTER_Y  = PAGE_H - 36;

      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        autoFirstPage: true,
        bufferPages: false,
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      if (hasTamilFont) {
        doc.registerFont('NotoSansTamil', FONT_PATH);
      }

      const font = (bold = false) => {
        if (hasTamilFont) {
          doc.font('NotoSansTamil');
        } else {
          doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
        }
      };

      const txt = (str, x, y, opts = {}) => {
        doc.text(String(str || ''), x, y, { lineBreak: false, ...opts });
      };

      // ── 1. HEADER BANNER (Dark Slate + Gold Accent) ─────────────
      const HEADER_H = 82;
      doc.rect(0, 0, PAGE_W, HEADER_H).fill('#0f172a');
      // Gold accent line at bottom of header
      doc.rect(0, HEADER_H - 3, PAGE_W, 3).fill('#d97706');

      // Logo
      let textLeft = LEFT;
      if (hasLogo) {
        try {
          doc.image(LOGO_PATH, LEFT, 13, { width: 54, height: 54 });
          textLeft = LEFT + 64;
        } catch {
          textLeft = LEFT;
        }
      }

      // Shop Information
      doc.fillColor('#ffffff').fontSize(16);
      font(true);
      txt(shopName, textLeft, 18);

      doc.fontSize(8.5);
      if (shopAddress) {
        doc.fillColor('#94a3b8');
        font(true);
        txt('Address: ', textLeft, 40);
        doc.fillColor('#cbd5e1');
        font(false);
        txt(shopAddress, textLeft + 42, 40);
      }

      if (shopPhone) {
        doc.fillColor('#d97706');
        font(true);
        txt('Phone: ', textLeft, 54);
        doc.fillColor('#fbbf24');
        font(false);
        txt(shopPhone, textLeft + 35, 54);
      }

      // "RENTAL SLIP" Badge on Top Right
      const BADGE_W = 88;
      const BADGE_H = 22;
      const BADGE_X = RIGHT - BADGE_W;
      const BADGE_Y = 27;
      doc.roundedRect(BADGE_X, BADGE_Y, BADGE_W, BADGE_H, 11).fill('#1e293b');
      doc.roundedRect(BADGE_X, BADGE_Y, BADGE_W, BADGE_H, 11).strokeColor('#d97706').lineWidth(0.8).stroke();
      doc.fillColor('#fbbf24').fontSize(8);
      font(true);
      txt('RENTAL SLIP', BADGE_X, BADGE_Y + 6, { width: BADGE_W, align: 'center' });

      // ── 2. DOCUMENT METADATA ROW ────────────────────────────────
      let y = 96;
      doc.fillColor('#94a3b8').fontSize(7.5);
      font(true);
      txt('DOCUMENT', LEFT, y);
      y += 11;

      doc.fillColor('#0f172a').fontSize(15);
      font(true);
      txt('TAX & RENTAL INVOICE', LEFT, y);

      // Booking Number Badge on Right
      const BNUM_W = 92;
      const BNUM_H = 20;
      const BNUM_X = RIGHT - BNUM_W;
      doc.roundedRect(BNUM_X, y - 9, BNUM_W, BNUM_H, 6).fill('#fef3c7');
      doc.roundedRect(BNUM_X, y - 9, BNUM_W, BNUM_H, 6).strokeColor('#fcd34d').lineWidth(0.8).stroke();
      doc.fillColor('#92400e').fontSize(9.5);
      font(true);
      txt(booking.bookingNumber || 'N/A', BNUM_X, y - 4, { width: BNUM_W, align: 'center' });

      y += 18;
      doc.fillColor('#64748b').fontSize(8.5);
      font(false);
      txt(
        `Issue Date: ${new Date(booking.createdAt || Date.now()).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}`,
        LEFT,
        y
      );

      doc.fillColor('#475569');
      txt(`Status: ${booking.status || 'Booked'}`, BNUM_X, y, { width: BNUM_W, align: 'center' });

      y += 14;
      doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor('#e2e8f0').lineWidth(0.8).stroke();
      y += 8;

      // ── 3. CUSTOMER & SCHEDULE CARD ─────────────────────────────
      const SCHED_H = 40;
      doc.roundedRect(LEFT, y, CONTENT_W, SCHED_H, 8).fill('#f8fafc');
      doc.roundedRect(LEFT, y, CONTENT_W, SCHED_H, 8).strokeColor('#e2e8f0').lineWidth(0.8).stroke();

      const col1 = LEFT + 12;
      const col2 = LEFT + 142;
      const col3 = LEFT + 272;
      const col4 = LEFT + 402;

      // Labels
      doc.fillColor('#94a3b8').fontSize(7.5);
      font(true);
      txt('Billed To', col1, y + 6);
      txt('Contact Number', col2, y + 6);
      txt('Event Date', col3, y + 6);
      txt('Return Date', col4, y + 6);

      // Values
      doc.fillColor('#0f172a').fontSize(9);
      font(true);
      txt(booking.customerName || '—', col1, y + 19, { width: 120 });
      txt(booking.phone || '—', col2, y + 19, { width: 120 });
      txt(
        booking.eventDate
          ? new Date(booking.eventDate).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : '—',
        col3,
        y + 19,
        { width: 120 }
      );
      const rentalDays = Math.max(
        1,
        Number(booking.rentalDays || calculateRentalDays(booking.eventDate, booking.returnDate))
      );
      const returnDateStr = booking.returnDate
        ? new Date(booking.returnDate).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'Not specified';
      txt(
        rentalDays > 1 && booking.returnDate ? `${returnDateStr} (${rentalDays} Days)` : returnDateStr,
        col4,
        y + 19,
        { width: 120 }
      );

      y += SCHED_H + 8;

      if (booking.address) {
        doc.roundedRect(LEFT, y, CONTENT_W, 20, 6).fill('#f8fafc');
        doc.roundedRect(LEFT, y, CONTENT_W, 20, 6).strokeColor('#e2e8f0').lineWidth(0.6).stroke();
        doc.fillColor('#64748b').fontSize(7.5);
        font(true);
        txt('Address:', LEFT + 10, y + 6);
        doc.fillColor('#0f172a').fontSize(8);
        font(false);
        txt(booking.address, LEFT + 52, y + 6, { width: CONTENT_W - 64 });
        y += 26;
      } else {
        y += 4;
      }

      // ── 4. ITEMS TABLE ──────────────────────────────────────────
      const TBL_COL = {
        idx:      { x: LEFT + 8,   w: 22 },
        name:     { x: LEFT + 32,  w: 220 },
        booked:   { x: LEFT + 254, w: 64 },
        returned: { x: LEFT + 320, w: 64 },
        rate:     { x: LEFT + 386, w: 64 },
        subtotal: { x: LEFT + 452, w: 64 },
      };

      const TH_HEIGHT = 20;
      const drawTableHeader = (currY) => {
        doc.roundedRect(LEFT, currY, CONTENT_W, TH_HEIGHT, 6).fill('#f1f5f9');
        doc.fillColor('#475569').fontSize(7.5);
        font(true);
        txt('#',                           TBL_COL.idx.x,      currY + 5, { width: TBL_COL.idx.w });
        txt('Vessel / Utensil Description',TBL_COL.name.x,     currY + 5, { width: TBL_COL.name.w });
        txt('Qty Booked',                  TBL_COL.booked.x,   currY + 5, { width: TBL_COL.booked.w,   align: 'center' });
        txt('Qty Returned',                TBL_COL.returned.x, currY + 5, { width: TBL_COL.returned.w, align: 'center' });
        txt('Rate / Unit',                 TBL_COL.rate.x,     currY + 5, { width: TBL_COL.rate.w,     align: 'right' });
        txt('Subtotal',                    TBL_COL.subtotal.x, currY + 5, { width: TBL_COL.subtotal.w, align: 'right' });
        return currY + TH_HEIGHT;
      };

      y = drawTableHeader(y);

      const ROW_HEIGHT = 18;
      const items = booking.items || [];
      let grandTotal = 0;

      for (let i = 0; i < items.length; i++) {
        // If near page bottom, paginate cleanly
        if (y + ROW_HEIGHT > PAGE_H - 180) {
          doc.addPage();
          y = 36;
          y = drawTableHeader(y);
        }

        const item      = items[i];
        const unitPrice = Number(item.pricePerUnit || item.itemId?.pricePerUnit || 0);
        const rowTotal  = unitPrice * item.quantity;
        grandTotal     += rowTotal;

        const rowBg = i % 2 === 0 ? '#ffffff' : '#f8fafc';
        doc.rect(LEFT, y, CONTENT_W, ROW_HEIGHT).fill(rowBg);

        doc.fillColor('#64748b').fontSize(8);
        font(false);
        txt(String(i + 1), TBL_COL.idx.x, y + 4, { width: TBL_COL.idx.w });

        doc.fillColor('#0f172a');
        font(true);
        txt(item.itemName || 'Utensil Item', TBL_COL.name.x, y + 4, { width: TBL_COL.name.w });

        doc.fillColor('#334155');
        txt(String(item.quantity), TBL_COL.booked.x, y + 4, { width: TBL_COL.booked.w, align: 'center' });

        doc.fillColor('#64748b');
        font(false);
        txt(String(item.returnedQuantity || 0), TBL_COL.returned.x, y + 4, { width: TBL_COL.returned.w, align: 'center' });

        doc.fillColor('#475569');
        txt(unitPrice > 0 ? `Rs. ${unitPrice}` : '—', TBL_COL.rate.x, y + 4, { width: TBL_COL.rate.w, align: 'right' });

        doc.fillColor('#0f172a');
        font(true);
        txt(rowTotal > 0 ? `Rs. ${rowTotal.toLocaleString('en-IN')}` : '—', TBL_COL.subtotal.x, y + 4, {
          width: TBL_COL.subtotal.w,
          align: 'right',
        });

        // Bottom separator
        doc.moveTo(LEFT, y + ROW_HEIGHT).lineTo(RIGHT, y + ROW_HEIGHT).strokeColor('#f1f5f9').lineWidth(0.5).stroke();
        y += ROW_HEIGHT;
      }

      y += 8;

      // ── 5. FINANCIAL SETTLEMENT & RENTAL TERMS ────────────────────
      const dailyTotal     = grandTotal;
      const totalAmount    = Number(booking.totalAmount    || dailyTotal * rentalDays || 0);
      const advanceAmount  = Number(booking.advanceAmount  || 0);
      const receivedAmount = Number(booking.receivedAmount || 0);
      const balance        = totalAmount - advanceAmount - receivedAmount;

      const finRowCount =
        2 +
        (rentalDays > 1 && dailyTotal > 0 ? 1 : 0) +
        (receivedAmount > 0 ? 1 : 0);
      const CARD_W = 225;
      const CARD_H = finRowCount * 14 + 32;

      // Check if room is available on current page
      if (y + CARD_H + 60 > FOOTER_Y) {
        doc.addPage();
        y = 36;
      }

      doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor('#e2e8f0').lineWidth(0.8).stroke();
      y += 8;

      // Left Column: Rental Terms
      const termsX = LEFT;
      const termsW = CONTENT_W - CARD_W - 18;

      doc.fillColor('#475569').fontSize(7.5);
      font(true);
      txt('RENTAL TERMS', termsX, y);

      doc.fillColor('#64748b').fontSize(7.5);
      font(false);
      doc.text(
        'All vessels must be thoroughly cleaned and returned on or before the agreed return date. Any missing, damaged, or unreturned utensils will be assessed and billed against the security deposit.',
        termsX,
        y + 11,
        { width: termsW, lineBreak: true, lineGap: 1.5 }
      );

      if (booking.notes) {
        const notesY = y + 36;
        doc.roundedRect(termsX, notesY, termsW, 18, 4).fill('#f8fafc');
        doc.roundedRect(termsX, notesY, termsW, 18, 4).strokeColor('#e2e8f0').lineWidth(0.6).stroke();
        doc.fillColor('#334155').fontSize(7);
        txt(`Notes: ${booking.notes}`, termsX + 6, notesY + 5, { width: termsW - 12 });
      }

      // Right Column: Financial Box
      const cardX = RIGHT - CARD_W;
      const cardY = y;
      doc.roundedRect(cardX, cardY, CARD_W, CARD_H, 8).fill('#f8fafc');
      doc.roundedRect(cardX, cardY, CARD_W, CARD_H, 8).strokeColor('#e2e8f0').lineWidth(0.8).stroke();

      let fy = cardY + 7;
      const printFinRow = (label, valStr, valColor = '#0f172a', boldVal = true) => {
        doc.fillColor('#475569').fontSize(8);
        font(false);
        txt(label, cardX + 10, fy, { width: 118 });

        doc.fillColor(valColor).fontSize(8.5);
        font(boldVal);
        txt(valStr, cardX + 120, fy, { width: 95, align: 'right' });
        fy += 14;
      };

      if (rentalDays > 1 && dailyTotal > 0) {
        printFinRow(`Per-Day × ${rentalDays} Days:`, `Rs. ${dailyTotal.toLocaleString('en-IN')} × ${rentalDays}`, '#64748b', false);
      }
      printFinRow('Total Rental Tariff:', `Rs. ${totalAmount.toLocaleString('en-IN')}`);
      if (advanceAmount > 0) {
        printFinRow('Advance Deposit Paid:', `Rs. ${advanceAmount.toLocaleString('en-IN')}`, '#047857');
      } else if (booking.advancePaymentStatus === 'Pending Verification' && booking.submittedAdvanceAmount > 0) {
        printFinRow('UPI Advance (Pending):', `Rs. ${Number(booking.submittedAdvanceAmount).toLocaleString('en-IN')}`, '#d97706');
      } else {
        printFinRow('Advance Deposit Paid:', 'Rs. 0', '#64748b');
      }
      if (receivedAmount > 0) {
        printFinRow('Post-Return Collection:', `Rs. ${receivedAmount.toLocaleString('en-IN')}`, '#1d4ed8');
      }

      doc.moveTo(cardX + 8, fy).lineTo(cardX + CARD_W - 8, fy).strokeColor('#cbd5e1').lineWidth(0.6).stroke();
      fy += 4;

      // Balance Due row
      doc.fillColor('#0f172a').fontSize(8.5);
      font(true);
      txt('Balance Due:', cardX + 10, fy);

      const balColor = balance > 0 ? '#b91c1c' : '#047857';
      doc.fillColor(balColor).fontSize(9);
      font(true);
      const balStr = `Rs. ${Math.max(0, balance).toLocaleString('en-IN')}${balance <= 0 ? ' (Settled)' : ''}`;
      txt(balStr, cardX + 90, fy, { width: 115, align: 'right' });

      // ── 6. SIGNATURES & SEAL ────────────────────────────────────
      const sigY = Math.max(cardY + CARD_H + 18, FOOTER_Y - 42);

      // Customer Signature
      doc.moveTo(LEFT, sigY).lineTo(LEFT + 140, sigY).strokeColor('#94a3b8').lineWidth(0.8).dash(3, { space: 2 }).stroke();
      doc.undash();
      doc.fillColor('#475569').fontSize(8);
      font(true);
      txt('Customer Signature', LEFT, sigY + 5);

      // Authorized Signatory
      const authX = RIGHT - 140;
      doc.moveTo(authX, sigY).lineTo(RIGHT, sigY).strokeColor('#94a3b8').lineWidth(0.8).dash(3, { space: 2 }).stroke();
      doc.undash();
      doc.fillColor('#475569').fontSize(8);
      font(true);
      txt('Authorized Signatory / Seal', authX, sigY + 5, { width: 140, align: 'right' });

      // ── 7. PINNED FOOTER ────────────────────────────────────────
      doc.moveTo(LEFT, FOOTER_Y).lineTo(RIGHT, FOOTER_Y).strokeColor('#e2e8f0').lineWidth(0.8).stroke();
      doc.fillColor('#94a3b8').fontSize(7.5);
      font(false);
      txt(
        `Thank you for choosing ${shopName}! For bookings & inquiries: ${shopPhone}`,
        LEFT,
        FOOTER_Y + 7,
        { align: 'center', width: CONTENT_W }
      );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = { generatePDFBuffer };
