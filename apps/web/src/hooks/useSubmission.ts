import { useEffect, useRef, useState } from "react";
import type { SubmissionState } from "./useInviteContext";

type Source = "rsvp" | "wish" | "avatar";

export type SubmissionNotice = {
  source: Source;
  error: boolean;
  dismiss: () => void;
};

export function useSubmission<T>(
  source: Source,
  save: (payload: T) => Promise<void>
) {
  const [state, setState] = useState<SubmissionState<T>>({ status: "idle" });
  const [notice, setNotice] = useState<SubmissionNotice | null>(null);
  const pending = useRef(false);

  // Expire even if another form's persistent error is taking priority.
  // An old success should never reappear when that error is dismissed.
  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = window.setTimeout(notice.dismiss, 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function clearError() {
    if (state.status === "error") {
      setState({ status: "idle" });
      setNotice(null);
    }
  }

  async function submit(payload: T) {
    if (pending.current) return false;
    pending.current = true;
    setNotice(null);
    setState({ status: "submitting", payload });
    let error = false;
    try {
      await save(payload);
    } catch {
      error = true;
    } finally {
      pending.current = false;
    }

    setState(error ? { status: "error", payload } : { status: "idle" });
    // Dismissing feedback must never discard a failed draft or clear a later result.
    const result: SubmissionNotice = {
      source,
      error,
      dismiss: () =>
        setNotice((current) => (current === result ? null : current))
    };
    setNotice(result);
    return !error;
  }

  return { state, submit, clearError, notice };
}
