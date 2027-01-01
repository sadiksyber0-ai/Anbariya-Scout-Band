import {
  createBooking,
  getUser,
  listMyBookings,
  onAuthChange,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
} from './bookings.js';
import {
  checkInAttendance,
  getMyProfile,
  listAllBookings,
  listAttendance,
  setBookingStatus,
} from './roles.js';
import {
  listAnnouncements,
  listMemberResources,
  listPackages,
  listShopItems,
} from './adminPortal.js';

const authStatus = document.getElementById('authStatus');
const authForm = document.getElementById('authForm');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const signUpBtn = document.getElementById('signUpBtn');
const signOutBtn = document.getElementById('signOutBtn');

const bookingForm = document.getElementById('bookingForm');
const packageSelect = bookingForm?.querySelector('select[name="packageTier"]');
const bookingMessage = document.getElementById('bookingMessage');
const myBookingsList = document.getElementById('myBookingsList');

const membersPanel = document.getElementById('membersPanel');
const attendanceForm = document.getElementById('attendanceForm');
const attendanceMsg = document.getElementById('attendanceMsg');
const attendanceList = document.getElementById('attendanceList');

const adminPanel = document.getElementById('adminPanel');
const adminBookings = document.getElementById('adminBookings');
const adminNavLink = document.getElementById('adminNavLink');

const announcementsEl = document.getElementById('announcementsBox');
const shopCatalogEl = document.getElementById('shopCatalog');
const memberResourcesEl = document.getElementById('memberResourcesBox');

function renderBookings(items) {
  if (!myBookingsList) return;
  myBookingsList.innerHTML = '';
  if (!items.length) {
    myBookingsList.innerHTML = '<li>No bookings yet.</li>';
    return;
  }
  for (const b of items) {
    const li = document.createElement('li');
    li.textContent = `${b.event_date} · ${b.event_name} (${b.location}) — GHS ${Number(b.amount_ghs).toLocaleString()} [${b.status}]`;
    myBookingsList.appendChild(li);
  }
}

async function loadLiveCms(role) {
  const packages = await listPackages();
  const activePackages = packages.filter((p) => p.is_active);
  if (packageSelect && activePackages.length) {
    packageSelect.innerHTML = activePackages
      .map(
        (p) =>
          `<option value="${p.code}">${p.title} — GHS ${Number(p.price_ghs).toLocaleString()}</option>`
      )
      .join('');
  }

  const shopItems = await listShopItems();
  if (shopCatalogEl) {
    const activeItems = shopItems.filter((i) => i.is_active);
    shopCatalogEl.innerHTML = activeItems.length
      ? activeItems
          .map(
            (i) =>
              `<li><strong>${i.name}</strong> (${i.item_type}) — GHS ${Number(i.price_ghs).toLocaleString()} · Stock: ${i.stock_qty}</li>`
          )
          .join('')
      : '<li>No catalog items available.</li>';
  }

  const announcements = await listAnnouncements();
  if (announcementsEl) {
    const visible = announcements.filter((a) => {
      if (!a.is_active) return false;
      if (a.audience === 'all') return true;
      if (a.audience === 'members') return role === 'member' || role === 'admin';
      if (a.audience === 'customers') return role === 'customer' || role === 'admin';
      return false;
    });
    announcementsEl.innerHTML = visible.length
      ? visible.map((a) => `<li><strong>${a.title}:</strong> ${a.body}</li>`).join('')
      : '<li>No announcements right now.</li>';
  }

  if (memberResourcesEl) {
    if (role === 'member' || role === 'admin') {
      const resources = await listMemberResources();
      memberResourcesEl.innerHTML = resources.length
        ? resources
            .map(
              (r) =>
                `<li>[${r.category}] <strong>${r.title}</strong> — ${r.notes}${r.resource_url ? ` (<a href="${r.resource_url}" target="_blank" rel="noopener">Open</a>)` : ''}</li>`
            )
            .join('')
        : '<li>No member sheets posted yet.</li>';
    } else {
      memberResourcesEl.innerHTML = '';
    }
  }
}

async function syncRolePanels(user, role) {
  if (membersPanel) membersPanel.hidden = true;
  if (adminPanel) adminPanel.hidden = true;
  if (adminNavLink) adminNavLink.hidden = role !== 'admin';
  if (!user) return;

  if ((role === 'member' || role === 'admin') && membersPanel) {
    membersPanel.hidden = false;
    const rows = await listAttendance();
    attendanceList.innerHTML = rows.length
      ? rows.map((r) => `<li>${r.session_date} · ${r.venue} — ${r.status}</li>`).join('')
      : '<li>No check-ins recorded yet.</li>';
  }

  if (role === 'admin' && adminPanel) {
    adminPanel.hidden = false;
    const bookings = await listAllBookings();
    adminBookings.innerHTML = '';
    for (const b of bookings) {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `
        <span>${b.event_date} · ${b.event_name} (${b.customer_email}) — GHS ${Number(b.amount_ghs).toLocaleString()}</span>
      `;
      const sel = document.createElement('select');
      for (const s of ['pending', 'confirmed', 'completed', 'cancelled']) {
        const opt = new Option(s, s, false, b.status === s);
        sel.appendChild(opt);
      }
      sel.addEventListener('change', async () => {
        await setBookingStatus(b.id, sel.value);
      });
      row.appendChild(sel);
      adminBookings.appendChild(row);
    }
  }
}

async function syncUi(user) {
  const profile = user ? await getMyProfile() : null;
  const role = profile?.role ?? 'guest';

  if (user) {
    authStatus.textContent = `Signed in as ${user.email} (${role})`;
    authForm.hidden = true;
    signOutBtn.hidden = false;
    bookingForm.hidden = false;
    try {
      renderBookings(await listMyBookings());
    } catch (err) {
      bookingMessage.textContent = err.message;
    }
  } else {
    authStatus.textContent = 'Sign in or create an account to request and view bookings.';
    authForm.hidden = false;
    signOutBtn.hidden = true;
    bookingForm.hidden = true;
    renderBookings([]);
  }

  await syncRolePanels(user, role);
  await loadLiveCms(role);
}

authForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  bookingMessage.textContent = '';
  try {
    await signInWithEmail(authEmail.value, authPassword.value);
  } catch (err) {
    bookingMessage.textContent = err.message;
  }
});

signUpBtn?.addEventListener('click', async () => {
  bookingMessage.textContent = '';
  if (!authEmail.value || authPassword.value.length < 6) {
    bookingMessage.textContent = 'Enter an email and a password of at least 6 characters.';
    return;
  }
  try {
    await signUpWithEmail(authEmail.value, authPassword.value);
    bookingMessage.textContent = 'Account created. Check your email if confirmation is enabled, then sign in.';
  } catch (err) {
    bookingMessage.textContent = err.message;
  }
});

signOutBtn?.addEventListener('click', async () => {
  bookingMessage.textContent = '';
  await signOutUser();
});

bookingForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  bookingMessage.textContent = '';
  const fd = new FormData(bookingForm);
  try {
    const created = await createBooking({
      eventName: fd.get('eventName'),
      eventDate: fd.get('eventDate'),
      location: fd.get('location'),
      packageTier: fd.get('packageTier'),
    });
    bookingMessage.textContent = `Booking submitted (${created.status}) — GHS ${Number(created.amount_ghs).toLocaleString()}.`;
    bookingForm.reset();
    renderBookings(await listMyBookings());
  } catch (err) {
    bookingMessage.textContent = err.message;
  }
});

attendanceForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(attendanceForm);
  try {
    await checkInAttendance(fd.get('sessionDate'), fd.get('status'));
    attendanceMsg.textContent = 'Attendance saved.';
    await syncUi(await getUser());
  } catch (err) {
    attendanceMsg.textContent = err.message;
  }
});

await syncUi(await getUser());
onAuthChange(syncUi);