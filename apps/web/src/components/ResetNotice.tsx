import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { isExperienceOutdated, watchExperienceChanges } from "../experience";

export default function ResetNotice({ failed }: { failed: boolean }) {
  const { t } = useTranslation();
  const outdated = useSyncExternalStore(
    watchExperienceChanges,
    isExperienceOutdated
  );
  const [dismissed, setDismissed] = useState<string>();
  const ref = useRef<HTMLDialogElement>(null);
  const message = outdated ? "outdated" : failed ? "failed" : undefined;
  const visible = message && message !== dismissed;

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !visible) return;
    dialog.showModal();
    return () => dialog.close();
  }, [visible]);

  if (!visible) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby="reset-message"
      onCancel={() => setDismissed(message)}
      className="m-auto w-[min(22rem,90vw)] rounded-3xl bg-surface p-6 text-center text-ink shadow-xl backdrop:bg-black/55"
    >
      <p id="reset-message" className="text-sm leading-relaxed">
        {outdated ? t("reset.outdated") : t("reset.failed")}
      </p>
      <button
        type="button"
        className="mt-5 min-h-11 w-full cursor-pointer rounded-2xl border-2 border-rosegold bg-ink px-4 py-3 text-sm font-bold text-surface"
        onClick={() => window.location.reload()}
      >
        {outdated ? t("errors.reload") : t("errors.retry")}
      </button>
      <button
        type="button"
        className="mt-2 min-h-11 w-full cursor-pointer rounded-2xl border-2 border-ink px-4 py-3 text-sm font-bold"
        onClick={() => setDismissed(message)}
      >
        {outdated ? t("reset.continue") : t("game.continue")}
      </button>
    </dialog>
  );
}
