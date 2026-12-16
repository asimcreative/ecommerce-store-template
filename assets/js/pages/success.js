// Order confirmation: reads the order saved at checkout (success.html?order=SS-...)
// and shows next steps for the chosen payment method, the receipt and a
// WhatsApp link with the order summary.

import { loadAll, showLoadError } from '../data.js';
import { readOrder } from '../storage.js';
import { orderMessage, formatMobile } from '../lib/checkout.js';
import { formatPKR } from '../lib/money.js';
import { productArt } from '../lib/art.js';
import { escapeHtml } from '../ui.js';

const params = new URLSearchParams(location.search);
const order = readOrder(params.get('order'));

function steps(order, settings) {
  const total = formatPKR(order.totals.total);
  const phone = formatMobile(order.customer.phone);
  const byPayment = {
    cod: [
      `We call ${phone} to confirm your order.`,
      'Your parcel is packed and handed to the courier within one working day.',
      `It arrives in ${order.delivery}. Pay ${total} in cash to the rider.`,
    ],
    bank: [
      `Transfer ${total} to the account below. Use ${order.number} as the reference.`,
      `Send the receipt on WhatsApp to ${formatMobile(settings.whatsapp)} with your order number.`,
      `We dispatch once the payment is confirmed. Delivery takes ${order.delivery}.`,
    ],
    wallet: [
      `We send a payment request for ${total} to ${phone}.`,
      'Approve it in your JazzCash or Easypaisa app.',
      `We dispatch as soon as it is paid. Delivery takes ${order.delivery}.`,
    ],
  };
  return byPayment[order.payment.id] || byPayment.cod;
}

function render([products, settings]) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const firstName = order.customer.name.split(/\s+/)[0];
  document.title = `Order ${order.number} placed · Sitara Store`;
  document.getElementById('success-lead').textContent = `${firstName}, keep this order number for any questions about your delivery.`;
  document.getElementById('order-number').textContent = order.number;
  document.getElementById('next-steps').innerHTML = steps(order, settings).map((s) => `<li><span>${escapeHtml(s)}</span></li>`).join('');

  if (order.payment.id === 'bank') {
    document.getElementById('payment-box').innerHTML = `<div class="bank-box"><dl class="details-list">
      <dt>Account title</dt><dd>${escapeHtml(settings.bank.title)}</dd>
      <dt>Bank</dt><dd>${escapeHtml(settings.bank.bank)}</dd>
      <dt>IBAN</dt><dd>${escapeHtml(settings.bank.iban)}</dd>
      <dt>Amount</dt><dd>${formatPKR(order.totals.total)}</dd>
    </dl></div>`;
  }

  const whatsapp = document.getElementById('whatsapp-link');
  whatsapp.href = `https://wa.me/${encodeURIComponent(settings.whatsapp)}?text=${encodeURIComponent(orderMessage(order, settings.name))}`;
  whatsapp.target = '_blank';
  whatsapp.rel = 'noopener';

  document.getElementById('receipt-lines').innerHTML = order.lines.map((line, i) => {
    const product = byId.get(line.productId);
    const hex = product?.colors.find((c) => c.name === line.color)?.hex;
    return `<li class="mini-line">
      <span class="thumb">${productArt({ art: product?.art, color: hex, uid: `rc-${i}` })}<span class="q" aria-hidden="true">${line.qty}</span></span>
      <span><span class="name">${escapeHtml(line.name)}</span><br><span class="sub">${line.qty} x ${escapeHtml([line.color, line.size].filter(Boolean).join(', '))}</span></span>
      <span>${formatPKR(line.lineTotal)}</span>
    </li>`;
  }).join('');

  const t = order.totals;
  document.getElementById('receipt-totals').innerHTML = `
    <dt>Subtotal</dt><dd>${formatPKR(t.subtotal)}</dd>
    ${t.discount ? `<dt>Discount (${escapeHtml(t.coupon)})</dt><dd>-${formatPKR(t.discount)}</dd>` : ''}
    <dt>Delivery</dt><dd>${t.shipping ? formatPKR(t.shipping) : 'Free'}</dd>
    ${t.paymentFee ? `<dt>Cash on delivery fee</dt><dd>${formatPKR(t.paymentFee)}</dd>` : ''}
    <dt>Payment</dt><dd>${escapeHtml(order.payment.label)}</dd>
    <dt class="total">Total</dt><dd class="total">${formatPKR(t.total)}</dd>`;

  const a = order.address;
  document.getElementById('receipt-address').innerHTML = `
    <dt>Name</dt><dd>${escapeHtml(order.customer.name)}</dd>
    <dt>Mobile</dt><dd>${escapeHtml(formatMobile(order.customer.phone))}</dd>
    ${order.customer.email ? `<dt>Email</dt><dd>${escapeHtml(order.customer.email)}</dd>` : ''}
    <dt>Address</dt><dd>${escapeHtml(a.line)}, ${escapeHtml(a.city)}${a.postal ? ` ${escapeHtml(a.postal)}` : ''}</dd>
    ${order.notes ? `<dt>Notes</dt><dd>${escapeHtml(order.notes)}</dd>` : ''}
    <dt>Placed</dt><dd>${escapeHtml(new Date(order.placedAt).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }))}</dd>`;

  document.getElementById('success-details').hidden = false;
}

document.querySelector('[data-action="print"]').addEventListener('click', () => window.print());

if (!order) {
  document.title = 'Order not found · Sitara Store';
  document.getElementById('success-title').textContent = 'Order confirmation';
  document.getElementById('success-lead').hidden = true;
  document.getElementById('order-number').hidden = true;
  document.querySelector('.success-hero .tick').hidden = true;
  document.getElementById('success-missing').hidden = false;
} else {
  loadAll(['products', 'store']).then(render).catch(showLoadError);
}
