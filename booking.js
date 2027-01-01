import { supabase } from './supabaseClient.js';

export const PACKAGE_PRICES_GHS = {
  ceremonial_unit: 2500,
  escort_parade: 3800,
  full_mass_band: 5500,
};

export async function getUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user ?? null;
}

export function onAuthChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });
  return () => data.subscription.unsubscribe();
}

export async function signInWithEmail(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signUpWithEmail(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data.user;
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function createBooking({ eventName, eventDate, location, packageTier }) {
  const user = await getUser();
  if (!user) {
    throw new Error('Sign in first to submit a booking.');
  }

  const amountGhs = PACKAGE_PRICES_GHS[packageTier];
  if (!amountGhs) {
    throw new Error('Invalid package selected.');
  }

  const { data, error } = await supabase
    .from('bookings')
    .insert({
      user_id: user.id,
      customer_email: user.email ?? '',
      event_name: eventName.trim(),
      event_date: eventDate,
      location: location.trim(),
      package_tier: packageTier,
      amount_ghs: amountGhs,
      status: 'pending',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function listMyBookings() {
  const { data, error } = await supabase
    .from('bookings')
    .select('id, event_name, event_date, location, package_tier, amount_ghs, status, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}