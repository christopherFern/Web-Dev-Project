import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient.js";
import {
  AGE_RATING_OPTIONS,
  STREAMING_PLATFORMS,
} from "./useUserPreferences.js";

const usernameRule = /^[A-Za-z0-9_]{3,24}$/;

export default function AccountPanel({
                                       preferences,
                                       onTogglePlatform,
                                       onChangeMaxRating,
                                       onChangeHideUnrated,
                                     }) {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function submitAccount(event) {
    event.preventDefault();
    if (!supabase || busy) return;

    const cleanName = username.trim();

    if (mode === "sign-up" && !usernameRule.test(cleanName)) {
      setMessage("Username must be 3–24 letters, numbers, or underscores.");
      return;
    }

    setBusy(true);
    setMessage("");

    const result =
      mode === "sign-up"
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { username: cleanName },
              emailRedirectTo: window.location.origin,
            },
          })
        : await supabase.auth.signInWithPassword({ email, password });

    setBusy(false);

    if (result.error) {
      setMessage(result.error.message);
    } else if (mode === "sign-up") {
      setMessage("Check your email to confirm your account, then sign in.");
      setMode("sign-in");
      setPassword("");
    } else {
      setPassword("");
      setMessage("");
    }
  }

  async function saveUsername(event) {
    event.preventDefault();

    const cleanName = username.trim();

    if (!usernameRule.test(cleanName)) {
      setMessage("Username must be 3–24 letters, numbers, or underscores.");
      return;
    }

    setBusy(true);
    setMessage("");

    const { data, error } = await supabase.auth.updateUser({
      data: { username: cleanName },
    });

    setBusy(false);

    if (error) {
      setMessage(error.message);
    } else {
      setUser(data.user);
      setEditingName(false);
      setMessage("Username saved. It will appear on new reviews.");
    }
  }

  async function signOut() {
    setBusy(true);
    const { error } = await supabase.auth.signOut();
    setBusy(false);
    setMessage(error ? error.message : "");
  }

  const savedName = user?.user_metadata?.username;

  return (
    <div className="mv-card mv-account">
      <span className="mv-card-icon" aria-hidden="true">
        ✦
      </span>

      <h3>Your account</h3>

      {!supabase ? (
        <p role="alert">Account sign-in is not configured.</p>
      ) : user ? (
        <>
          <p className="mv-muted">
            Signed in as <strong>{savedName || user.email}</strong>
          </p>

          {!savedName && (
            <p className="mv-hint">
              Choose a username before posting a review.
            </p>
          )}

          {editingName || !savedName ? (
            <form className="mv-form" onSubmit={saveUsername}>
              <label htmlFor="mv-username-edit">Review username</label>
              <input
                id="mv-username-edit"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="nickname"
                minLength={3}
                maxLength={24}
                pattern="[A-Za-z0-9_]{3,24}"
                required
                placeholder="e.g. movie_fan"
              />
              <button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save username"}
              </button>
            </form>
          ) : (
            <button
              className="mv-secondary"
              type="button"
              onClick={() => {
                setUsername(savedName);
                setEditingName(true);
                setMessage("");
              }}
            >
              Change username
            </button>
          )}

          <button
            className="mv-link-button"
            type="button"
            onClick={signOut}
            disabled={busy}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <p className="mv-muted">Sign in to add your voice.</p>

          <form className="mv-form" onSubmit={submitAccount}>
            {mode === "sign-up" && (
              <>
                <label htmlFor="mv-signup-username">Username</label>
                <input
                  id="mv-signup-username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="nickname"
                  minLength={3}
                  maxLength={24}
                  pattern="[A-Za-z0-9_]{3,24}"
                  placeholder="e.g. movie_fan"
                  required
                />
              </>
            )}

            <label htmlFor="mv-email">Email</label>
            <input
              id="mv-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <label htmlFor="mv-password">Password</label>
            <input
              id="mv-password"
              type="password"
              autoComplete={
                mode === "sign-up" ? "new-password" : "current-password"
              }
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "sign-up"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <button
            className="mv-link-button"
            type="button"
            onClick={() => {
              setMode(mode === "sign-up" ? "sign-in" : "sign-up");
              setMessage("");
            }}
          >
            {mode === "sign-up"
              ? "Already have an account? Sign in"
              : "New here? Create an account"}
          </button>
        </>
      )}

      {message && (
        <p className="mv-message" role="status">
          {message}
        </p>
      )}

      {preferences && (
          <div className="mv-preferences-section">
            <h4 className="mv-pref-heading">Viewing Preferences</h4>

            <div className="mv-pref-group">
              <label className="mv-pref-label" htmlFor="mv-age-rating-select">
                Max Age Rating
              </label>
              <select
                  id="mv-age-rating-select"
                  className="mv-pref-select"
                  value={preferences.maxAgeRating}
                  onChange={(e) => onChangeMaxRating?.(e.target.value)}
              >
                {AGE_RATING_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                ))}
              </select>

              {preferences.maxAgeRating !== "all" && (
                  <label className="mv-pref-checkbox">
                    <input
                        type="checkbox"
                        checked={preferences.hideUnrated}
                        onChange={(e) => onChangeHideUnrated?.(e.target.checked)}
                    />
                    <span>Also hide unrated / TBA movies</span>
                  </label>
              )}
            </div>

            <div className="mv-pref-group">
              <span className="mv-pref-label">My Streaming Platforms</span>
              <p className="mv-pref-hint">
                Highlights movies included with your subscriptions.
              </p>
              <div className="mv-platform-grid">
                {STREAMING_PLATFORMS.map((platform) => {
                  const selected = preferences.streamingPlatforms.includes(
                      platform.id,
                  );
                  return (
                      <button
                          key={platform.id}
                          type="button"
                          className={`mv-platform-pill ${selected ? "is-selected" : ""}`}
                          aria-pressed={selected}
                          onClick={() => onTogglePlatform?.(platform.id)}
                      >
                        {platform.label}
                      </button>
                  );
                })}
              </div>
            </div>
          </div>
      )}
    </div>
  );
}
