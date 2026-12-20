import { useCallback } from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * Leave a screen the way Back would. If the app was opened straight onto
 * this screen there is nothing to go back to, so `fallback` replaces it.
 * Either way the screen does not stay in the history, so the system back
 * button can never bounce into it again (say, back into Cooking mode after
 * pressing Stop cooking).
 */
export function useGoBack(fallback: string): () => void {
  const navigate = useNavigate();
  const { key } = useLocation();
  return useCallback(() => {
    if (key === "default") void navigate(fallback, { replace: true });
    else void navigate(-1);
  }, [navigate, key, fallback]);
}
