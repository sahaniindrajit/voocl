import { useLocation } from "wouter";
import type { Fix } from "@/hooks/use-status";
import { focusFix, openFix } from "@/lib/focus-fix";

/** Runs a fix: in place, or on its page, where it goes to the control. */
export function useFix(): (fix: Fix) => void {
  const [location, navigate] = useLocation();
  return (fix) => {
    if ("act" in fix) fix.act();
    else if (!location.startsWith(fix.href) || !focusFix(fix.target))
      openFix(navigate, fix.href, fix.target);
  };
}
