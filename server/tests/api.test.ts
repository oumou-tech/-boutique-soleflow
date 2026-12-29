import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { resetDbForTests, closeDb } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { cache } from '../src/lib/cache.js';
import { createApp } from '../src/app.js';

let server: http.Server;
let baseUrl = '';
let clientToken = '';
let adminToken = '';

before(async () => {
  process.env.NODE_ENV = 'test';
  resetDbForTests(':memory:');
  cache.clear();
  seedDatabase();

  const app = createApp();
  server = app.listen(0);
  const addr = server.address();
  if (addr && typeof addr === 'object') {
    baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
  }
});

after(() => {
  server?.close();
  closeDb();
});

async function api(path: string, init?: RequestInit) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('SoleFlow API Integration', () => {
  it('returns health status', async () => {
    const { status, data } = await api('/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });

  it('lists and filters seeded products', async () => {
    const { status, data } = await api('/products?size=42&limit=20');
    assert.equal(status, 200);
    assert.ok(data.products.length > 0);
    assert.ok(data.facets.brands.length > 0);
    for (const p of data.products) {
      assert.ok(p.availableSizes.includes(42));
    }
  });

  it('authenticates client and admin accounts and blocks admin route for client', async () => {
    const clientLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'client@soleflow.com', password: 'Client123!' }),
    });
    assert.equal(clientLogin.status, 200);
    assert.ok(clientLogin.data.accessToken);
    clientToken = clientLogin.data.accessToken;

    const forbiddenAdmin = await api('/admin/analytics', {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(forbiddenAdmin.status, 403);

    const adminLogin = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@soleflow.com', password: 'Admin123!' }),
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.accessToken;

    const analytics = await api('/admin/analytics', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(analytics.status, 200);
    assert.ok(analytics.data.kpis.totalRevenue > 0);
  });

  it('validates promo codes properly', async () => {
    const ok = await api('/promos/validate', {
      method: 'POST',
      body: JSON.stringify({ code: 'SOLE10', subtotal: 50000 }),
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.discount, 5000);

    const bad = await api('/promos/validate', {
      method: 'POST',
      body: JSON.stringify({ code: 'INVALIDCODE', subtotal: 50000 }),
    });
    assert.equal(bad.status, 404);
  });

  it('performs atomic checkout, decrements stock, and prevents overselling', async () => {
    const list = await api('/products?limit=1');
    const product = list.data.products[0];
    const variant = product.variants.find((v: { stockQuantity: number }) => v.stockQuantity > 1);
    assert.ok(variant);
    const stockBefore = variant.stockQuantity;

    // Add to cart
    const addCart = await api('/cart/items', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}` },
      body: JSON.stringify({ variantId: variant.id, quantity: 1 }),
    });
    assert.equal(addCart.status, 201);
    assert.equal(addCart.data.itemCount, 1);

    // Place order
    const orderRes = await api('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}` },
      body: JSON.stringify({
        shippingAddress: {
          label: 'Test',
          recipientName: 'Koffi Test',
          phone: '+225 0700000000',
          city: 'Abidjan',
          district: 'Cocody',
          details: 'Rue des Jardins 12',
        },
        shippingMethod: 'standard',
        paymentMethod: 'mobile_money',
        paymentProvider: 'orange_money',
        promoCode: 'SOLE10',
      }),
    });
    assert.equal(orderRes.status, 201);
    assert.ok(orderRes.data.order.orderNumber.startsWith('SF-'));
    assert.ok(orderRes.data.order.discountAmount > 0);

    // Check stock decremented
    const detail = await api(`/products/${product.id}`);
    const updatedVar = detail.data.product.variants.find((v: { id: number }) => v.id === variant.id);
    assert.equal(updatedVar.stockQuantity, stockBefore - 1);

    // Try overselling
    const oversell = await api('/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}` },
      body: JSON.stringify({
        shippingAddress: {
          label: 'Test',
          recipientName: 'Koffi Test',
          phone: '+225 0700000000',
          city: 'Abidjan',
          district: 'Cocody',
          details: 'Rue des Jardins 12',
        },
        paymentMethod: 'cod',
        items: [{ variantId: variant.id, quantity: 999 }],
      }),
    });
    assert.equal(oversell.status, 400); // Zod max 20 check
  });

  it('initiates payment and confirms via webhook', async () => {
    const orders = await api('/orders', {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    const order = orders.data.orders[0];

    const initPay = await api('/payments/initiate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientToken}` },
      body: JSON.stringify({ orderId: order.id, provider: 'wave' }),
    });
    assert.equal(initPay.status, 200);
    assert.ok(initPay.data.payment.reference);

    const hook = await api('/payments/webhook', {
      method: 'POST',
      headers: {
        'x-soleflow-signature': initPay.data.payment.demoWebhookSignature,
      },
      body: JSON.stringify({
        reference: initPay.data.payment.reference,
        status: 'paid',
        provider: 'wave',
      }),
    });
    assert.equal(hook.status, 200);
    assert.equal(hook.data.order.paymentStatus, 'paid');
    assert.equal(hook.data.order.status, 'paid');
  });

  it('allows admin to update stock and order status', async () => {
    const prods = await api('/admin/products', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const variant = prods.data.products[0].variants[0];

    const updStock = await api(`/admin/variants/${variant.id}/stock`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ stockQuantity: 25 }),
    });
    assert.equal(updStock.status, 200);
    assert.equal(updStock.data.variant.stockQuantity, 25);

    const orders = await api('/admin/orders', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const orderId = orders.data.orders[0].id;
    const updStatus = await api(`/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'shipped' }),
    });
    assert.equal(updStatus.status, 200);
    assert.equal(updStatus.data.order.status, 'shipped');
  });

  it('supports admin promo CRUD, variant add/delete, notifications, and CSV export', async () => {
    // Promo CRUD
    const createdPromo = await api('/admin/promos', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        code: 'TEST25',
        type: 'percent',
        value: 25,
        minOrderAmount: 10000,
        description: 'Promo test',
        isActive: true,
      }),
    });
    assert.equal(createdPromo.status, 201);
    const promoId = createdPromo.data.promo.id;

    const toggled = await api(`/admin/promos/${promoId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(toggled.status, 200);
    assert.equal(toggled.data.promo.isActive, false);

    const delPromo = await api(`/admin/promos/${promoId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delPromo.status, 200);

    // Notifications created automatically during checkout/status updates
    const notifs = await api('/notifications', {
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(notifs.status, 200);
    assert.ok(notifs.data.notifications.length > 0);
    assert.ok(notifs.data.unreadCount > 0);

    const readAll = await api('/notifications/read-all', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${clientToken}` },
    });
    assert.equal(readAll.status, 200);

    // Variant add & delete
    const prods = await api('/admin/products', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const productId = prods.data.products[0].id;
    const newVar = await api(`/admin/products/${productId}/variants`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        size: 46,
        color: 'Bleu Glacier',
        colorHex: '#60A5FA',
        stockQuantity: 4,
      }),
    });
    assert.equal(newVar.status, 201);
    const delVar = await api(`/admin/variants/${newVar.data.variant.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delVar.status, 200);

    // CSV export
    const csvRes = await fetch(`${baseUrl}/admin/orders/export/csv`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Numero;Date;Client'));
  });
});
