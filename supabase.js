import { supabase } from './supabaseClient.js';

export async function signUpCustomer({ email, password, fullName }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName } // handle_new_user() forces role = 'customer'
    }
  });
  if (error) throw error;
  return data;
}

export async function signIn({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut(redirectTo = './index.html') {
  await supabase.auth.signOut();
  window.location.replace(redirectTo);
}

export async function getSessionAndProfile() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { session: null, profile: null };

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, full_name, scout_code, role')
    .eq('id', session.user.id)
    .single();

  if (error) return { session, profile: null };
  return { session, profile };
}

export async function requireRole(allowedRoles, redirectTo = './index.html') {
  const { session, profile } = await getSessionAndProfile();
  if (!session || !profile || !allowedRoles.includes(profile.role)) {
    window.location.replace(redirectTo);
    return null;
  }
  return { session, profile };
}

export async function applyNavVisibility() {
  const { profile } = await getSessionAndProfile();
  const role = profile?.role ?? 'guest';

  document.querySelectorAll('[data-requires-role]').forEach((el) => {
    const allowed = el.dataset.requiresRole.split(',').map((s) => s.trim());
    el.hidden = !allowed.includes(role);
  });

  const authBtn = document.querySelector('[data-auth-action]');
  const badge = document.querySelector('[data-user-badge]');
  if (badge) {
    badge.textContent = profile
      ? `${profile.full_name} (${profile.role})`
      : 'Guest';
  }
  if (authBtn) {
    authBtn.textContent = profile ? 'Sign Out' : 'Sign In';
  }
}