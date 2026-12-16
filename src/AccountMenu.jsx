import { useEffect, useRef, useState } from "react";
import AccountPanel from "./AccountPanel.jsx";
import { supabase } from "./supabaseClient.js";

export default function AccountMenu({
                                      open,
                                      onOpenChange,
                                      preferences,
                                      onTogglePlatform,
                                      onChangeMaxRating,
                                      onChangeHideUnrated,
                                    }) {
  const [user, setUser] = useState(null);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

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

  useEffect(() => {
    if (!open) return;

    panelRef.current?.querySelector("input, button")?.focus();

    function onPointerDown(event) {
      if (!menuRef.current?.contains(event.target)) onOpenChange(false);
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        onOpenChange(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onOpenChange]);

  const name = user?.user_metadata?.username || "Account";

  return (
      <div className="account-menu" ref={menuRef}>
        <button
            ref={triggerRef}
            type="button"
            className="account-menu-trigger"
            aria-expanded={open}
            aria-controls="account-menu-panel"
            onClick={() => onOpenChange(!open)}
        >
          {user ? name : "Sign in"}
        </button>

        {open && (
            <div
                id="account-menu-panel"
                className="account-menu-panel"
                ref={panelRef}
                role="region"
                aria-label="Account and viewing preferences"
            >
              <AccountPanel
                  preferences={preferences}
                  onTogglePlatform={onTogglePlatform}
                  onChangeMaxRating={onChangeMaxRating}
                  onChangeHideUnrated={onChangeHideUnrated}
              />
            </div>
        )}
      </div>
  );
}
