/**
 * Renders the app navbar into #navbar-root on every logged-in page and
 * wires up the logout button. Also refreshes the visible credit balance.
 */
function renderNavbar(active) {
  const root = document.getElementById('navbar-root');
  if (!root) return;
  const user = Auth.getUser();

  const links = [
    { href: 'dashboard.html', label: 'Dashboard', key: 'dashboard' },
    { href: 'browse.html', label: 'Browse Skills', key: 'browse' },
    { href: 'bookings.html', label: 'My Sessions', key: 'bookings' },
    { href: 'profile.html', label: 'Profile', key: 'profile' },
  ];
  if (user && user.role === 'admin') {
    links.push({ href: 'admin.html', label: 'Admin', key: 'admin' });
  }

  root.innerHTML = `
    <nav class="navbar">
      <div class="container">
        <a href="dashboard.html" class="brand"><span class="pin-dot"></span> SkillSwap</a>
        <div class="nav-links">
          ${links.map((l) => `<a href="${l.href}" class="${l.key === active ? 'active' : ''}">${l.label}</a>`).join('')}
          <span class="credit-pill" id="nav-credits">${user ? user.credits : 0} credits</span>
          <button class="btn btn-ghost btn-sm" id="logout-btn" style="color:#F1EADB">Log out</button>
        </div>
      </div>
    </nav>
  `;

  document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await Api.logout(); } catch (e) { /* ignore */ }
    Auth.clear();
    window.location.href = 'login.html';
  });
}

async function refreshNavCredits() {
  try {
    const { user } = await Api.me();
    Auth.setSession({ user });
    const pill = document.getElementById('nav-credits');
    if (pill) pill.textContent = `${user.credits} credits`;
  } catch (e) { /* silent */ }
}
