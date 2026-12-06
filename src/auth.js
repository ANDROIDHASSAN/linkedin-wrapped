// Optional "Sign in with Google" through Clerk (#54). Making your Wrapped never needs it.
// Clerk's script loads only after "Sign in" is pressed (or on a later visit if you signed in before),
// so people who never sign in load nothing from Clerk. Your LinkedIn file still never leaves the browser.

// Public by design: a publishable key is meant to sit in frontend code. The secret key never goes here.
const PUBLISHABLE_KEY = "pk_test_c2Vuc2libGUtdnVsdHVyZS05NzA2LmNsZXJrLmFjY291bnRzLmRldiQ";
const DOMAIN = atob(PUBLISHABLE_KEY.split("_")[2]).slice(0, -1); // Clerk's Frontend API, e.g. x.clerk.accounts.dev
const FLAG = "lw-signed-in"; // only "was signed in last time", so we know to load Clerk again

function addScript(src, attrs = {}) {
  return new Promise((resolve, reject) => {
    const s = Object.assign(document.createElement("script"), { src, async: true, crossOrigin: "anonymous", onload: resolve });
    s.onerror = () => reject(new Error(`Couldn't load ${src}`));
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    document.head.append(s);
  });
}

let ready; // one load per page, however many times the button is pressed
function loadClerk(onChange) {
  ready ??= (async () => {
    await addScript(`https://${DOMAIN}/npm/@clerk/ui@1/dist/ui.browser.js`);
    await addScript(`https://${DOMAIN}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, { "data-clerk-publishable-key": PUBLISHABLE_KEY });
    const clerk = window.Clerk;
    await clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
    clerk.addListener(() => onChange(clerk));
    onChange(clerk);
    return clerk;
  })();
  ready.catch(() => { ready = null; }); // a failed load can be retried
  return ready;
}

// button: "Sign in with Google". slot: where Clerk's account menu goes. onUser: called with {name, photoUrl} or null.
export function initAuth({ button, slot, onUser }) {
  const render = (clerk) => {
    const user = clerk.user;
    button.hidden = Boolean(user);
    if (user) {
      localStorage.setItem(FLAG, "1");
      if (!slot.childElementCount) clerk.mountUserButton(slot);
      onUser({ name: user.fullName, photoUrl: user.hasImage ? user.imageUrl : null });
    } else {
      localStorage.removeItem(FLAG);
      if (slot.childElementCount) clerk.unmountUserButton(slot);
      onUser(null);
    }
  };

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const clerk = await loadClerk(render);
      if (!clerk.user) clerk.openSignIn();
    } catch (err) {
      console.error(err);
      button.textContent = "Sign-in unavailable, try again";
    } finally {
      button.disabled = false;
    }
  });
  if (localStorage.getItem(FLAG)) loadClerk(render).catch(console.error);
}
