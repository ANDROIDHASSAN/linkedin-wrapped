// "Sign in with Google" through Clerk (#54). Signing in unlocks the upload box.
// Clerk's script loads only after "Sign in" is pressed (or on a later visit if you signed in before).
// Your LinkedIn file still never leaves the browser: sign-in only tells Clerk who you are.
// ponytail: the lock is in the browser only (there is no server yet); the v2 Worker checks tokens for real.

// Public by design: a publishable key is meant to sit in frontend code. The secret key never goes here.
const PUBLISHABLE_KEY = "pk_test_c2Vuc2libGUtdnVsdHVyZS05NzA2LmNsZXJrLmFjY291bnRzLmRldiQ";
const DOMAIN = atob(PUBLISHABLE_KEY.split("_")[2]).slice(0, -1); // Clerk's Frontend API, e.g. x.clerk.accounts.dev
const FLAG = "lw-signed-in"; // only "was signed in last time", so we know to load Clerk again
// Storage can be blocked (private modes, strict settings): then we just don't remember, the page still works.
const remember = (on) => { try { on ? localStorage.setItem(FLAG, "1") : localStorage.removeItem(FLAG); } catch {} };
const remembered = () => { try { return localStorage.getItem(FLAG) === "1"; } catch { return false; } };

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

// A short-lived Clerk session token for our own API (api/_auth.js checks it), or null when signed out.
export const getToken = async () => (ready ? (await ready.catch(() => null))?.session?.getToken() ?? null : null);

export const isSignedIn = () => document.documentElement.classList.contains("signed-in");

let signIn = () => {};
export const openSignIn = () => signIn();

// buttons: every "Sign in" button. slot: where Clerk's account menu goes. onUser: called with {name, photoUrl} or null.
// <html> gets class "signed-in", so CSS shows the right parts (.needs-in / .needs-out).
export function initAuth({ buttons, slot, onUser }) {
  const render = (clerk) => {
    const user = clerk.user;
    document.documentElement.classList.toggle("signed-in", Boolean(user));
    if (user) {
      remember(true);
      if (!slot.childElementCount) clerk.mountUserButton(slot);
      onUser({ name: user.fullName, photoUrl: user.hasImage ? user.imageUrl : null });
    } else {
      remember(false);
      if (slot.childElementCount) clerk.unmountUserButton(slot);
      onUser(null);
    }
  };

  signIn = async (button) => {
    if (button) button.disabled = true;
    try {
      const clerk = await loadClerk(render);
      if (clerk.user) return;
      // Google sends the person back with a full page load. Set the flag now so that load starts Clerk
      // and picks up the new session, instead of showing "Continue with Google" a second time.
      // A sign-in that is cancelled costs one extra Clerk load on the next visit, which clears the flag.
      remember(true);
      clerk.openSignIn();
    } catch (err) {
      console.error(err);
      if (button) button.textContent = "Sign-in unavailable, try again";
    } finally {
      if (button) button.disabled = false;
    }
  };
  for (const button of buttons) button.addEventListener("click", () => signIn(button));
  if (remembered()) loadClerk(render).catch(console.error);
}
