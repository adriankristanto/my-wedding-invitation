import { useEffect, useRef, useState } from "react";
import type { SubmissionState } from "./useInviteContext";

type Source = "rsvp" | "wish" | "avatar";

export type SubmissionNotice = {
  source: Source;
  error: boolean;
  conflict?: boolean;
};

export function useSubmissionNotices() {
  const [notices, setNotices] = useState<SubmissionNotice[]>([]);

  function dismiss(notice: SubmissionNotice) {
    setNotices((current) => current.filter((item) => item !== notice));
  }

  function update(
    source: Source,
    result: "success" | "error" | "clear" | "conflict"
  ) {
    setNotices((current) => {
      if (result === "clear") {
        return current.some((item) => item.source === source)
          ? current.filter((item) => item.source !== source)
          : current;
      }
      // A new result replaces old successes. Other forms' failures remain
      // available after the latest result is dismissed.
      return [
        {
          source,
          error: result !== "success",
          conflict: result === "conflict"
        },
        ...current.filter((item) => item.error && item.source !== source)
      ];
    });
  }

  const latest = notices[0];
  useEffect(() => {
    if (!latest || latest.error) return;
    const timer = window.setTimeout(() => dismiss(latest), 4000);
    return () => window.clearTimeout(timer);
  }, [latest]);

  return { notices, dismiss, update };
}

export function useSubmission<T>(
  source: Source,
  updateNotice: ReturnType<typeof useSubmissionNotices>["update"],
  save: (payload: T) => Promise<void | { conflict: T }>
) {
  const [state, setState] = useState<SubmissionState<T>>({ status: "idle" });
  const pending = useRef(false);

  // The token-keyed invitation owns the draft, so following a Review link
  // can unmount the form without losing the guest's edits.
  function edit(payload: T) {
    if (pending.current) return;
    setState({ status: "draft", payload });
    updateNotice(source, "clear");
  }

  async function submit(payload: T) {
    if (pending.current) return false;
    pending.current = true;
    updateNotice(source, "clear");
    setState({ status: "submitting", payload });
    try {
      const result = await save(payload);
      if (result) {
        setState({ status: "draft", payload: result.conflict });
        updateNotice(source, "conflict");
        return false;
      }
      setState({ status: "idle" });
      updateNotice(source, "success");
      return true;
    } catch {
      setState({ status: "error", payload });
      updateNotice(source, "error");
      return false;
    } finally {
      pending.current = false;
    }
  }

  return { state, submit, edit };
}
