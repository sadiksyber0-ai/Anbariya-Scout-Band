import { supabase } from './supabaseClient.js';

// --- Packages & Prices (GHS) ---
export async function listPackages() {
  const { data, error } = await supabase
    .from('site_packages')
    .select('id, code, title, description, price_ghs, deposit_percent, is_active, sort_order')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function upsertPackage(pkg) {
  const { data, error } = await supabase
    .from('site_packages')
    .upsert(
      {
        code: pkg.code.trim(),
        title: pkg.title.trim(),
        description: (pkg.description ?? '').trim(),
        price_ghs: Number(pkg.price_ghs) || 0,
        deposit_percent: Math.min(100, Math.max(0, Number(pkg.deposit_percent) || 0)),
        is_active: Boolean(pkg.is_active),
        sort_order: Number(pkg.sort_order) || 0,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'code' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

// --- Forms & T-Shirt Catalog ---
export async function listShopItems() {
  const { data, error } = await supabase
    .from('shop_items')
    .select('id, sku, name, item_type, price_ghs, stock_qty, is_active')
    .order('name', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function upsertShopItem(item) {
  const { data, error } = await supabase
    .from('shop_items')
    .upsert(
      {
        sku: item.sku.trim(),
        name: item.name.trim(),
        item_type: item.item_type,
        price_ghs: Number(item.price_ghs) || 0,
        stock_qty: Math.max(0, Number(item.stock_qty) || 0),
        is_active: Boolean(item.is_active),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'sku' }
    )
    .select()
    .single();
  if (error) throw error;
  return data;
}

// --- Finance Ledger (Forms, T-shirts, Monthly Dues, Bookings, Expenses) ---
export async function listFinanceEntries() {
  const { data, error } = await supabase
    .from('finance_entries')
    .select('*')
    .order('entry_date', { ascending: false })
    .limit(300);
  if (error) throw error;
  return data ?? [];
}

export async function addFinanceEntry(entry) {
  const payload = {
    entry_type: entry.entry_type,
    category: entry.category,
    member_id: entry.member_id || null,
    payer_or_payee: entry.payer_or_payee.trim(),
    reference_code: (entry.reference_code ?? '').trim() || null,
    amount_ghs: Math.max(0, Number(entry.amount_ghs) || 0),
    entry_date: entry.entry_date || new Date().toISOString().slice(0, 10),
    notes: (entry.notes ?? '').trim(),
  };

  const { data, error } = await supabase
    .from('finance_entries')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;

  // Optional: decrement T-shirt/form stock if SKU is noted in reference_code
  if (payload.entry_type === 'income' && payload.reference_code) {
    const { data: item } = await supabase
      .from('shop_items')
      .select('id, stock_qty')
      .eq('sku', payload.reference_code)
      .maybeSingle();
    if (item && item.stock_qty > 0) {
      await supabase
        .from('shop_items')
        .update({ stock_qty: item.stock_qty - 1, updated_at: new Date().toISOString() })
        .eq('id', item.id);
    }
  }

  return data;
}

export function summarizeFinances(entries) {
  const totals = {
    income: 0,
    expense: 0,
    net: 0,
    form_fee: 0,
    tshirt_sale: 0,
    monthly_dues: 0,
    booking: 0,
  };

  for (const row of entries) {
    const amt = Number(row.amount_ghs) || 0;
    if (row.entry_type === 'income') {
      totals.income += amt;
      if (totals[row.category] !== undefined) totals[row.category] += amt;
    } else {
      totals.expense += amt;
      if (totals[row.category] !== undefined) totals[row.category] -= amt;
    }
  }
  totals.net = totals.income - totals.expense;
  return totals;
}

// --- Announcements & Member Resources ---
export async function listAnnouncements() {
  const { data, error } = await supabase
    .from('site_announcements')
    .select('id, audience, title, body, is_active, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function saveAnnouncement(ann) {
  const row = {
    audience: ann.audience,
    title: ann.title.trim(),
    body: ann.body.trim(),
    is_active: ann.is_active ?? true,
    updated_at: new Date().toISOString(),
  };
  if (ann.id) row.id = ann.id;

  const { data, error } = await supabase
    .from('site_announcements')
    .upsert(row)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function listMemberResources() {
  const { data, error } = await supabase
    .from('member_resources')
    .select('id, title, category, notes, resource_url, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function saveMemberResource(res) {
  const row = {
    title: res.title.trim(),
    category: res.category,
    notes: (res.notes ?? '').trim(),
    resource_url: (res.resource_url ?? '').trim() || null,
    updated_at: new Date().toISOString(),
  };
  if (res.id) row.id = res.id;

  const { data, error } = await supabase
    .from('member_resources')
    .upsert(row)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// --- Member Roles & Bookings ---
export async function listProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, role, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function updateProfileRole(userId, role) {
  const { error } = await supabase
    .from('profiles')
    .update({ role })
    .eq('id', userId);
  if (error) throw error;
}