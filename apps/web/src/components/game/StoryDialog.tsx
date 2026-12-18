import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useMemories } from "../../stores/useMemories";
import { memories, type Memory } from "../../game/story";

type Props = { label: string; onClose: () => void; children: ReactNode };

export function StoryDialog({ label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto h-dvh max-h-none w-full max-w-md overflow-y-auto overscroll-contain bg-transparent p-0 text-[#353548] backdrop:bg-black/55"
    >
      <div className="flex min-h-full flex-col justify-center">{children}</div>
    </dialog>
  );
}

export function FoundMemory({
  id,
  onClose
}: {
  id: Memory;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const count = useMemories(
    ({ found }) => memories.filter((memory) => found.includes(memory)).length
  );
  const title = t(id === "kiss" ? "game.secretFound" : "game.discovered");
  return (
    <StoryDialog label={title} onClose={onClose}>
      <button
        type="button"
        className="press-fade flex min-h-dvh w-full cursor-pointer items-center justify-center px-[5.5%] py-6"
        onClick={onClose}
      >
        <span className="block rounded-3xl border-2 border-neutral-300 bg-white px-6 py-6 text-center shadow-lg">
          <span className="mb-2 block text-[10px] font-extrabold tracking-[.25em] text-muted uppercase">
            {t("game.found", {
              number: String(count).padStart(2, "0"),
              total: String(memories.length).padStart(2, "0")
            })}
          </span>
          <strong className="block text-base font-extrabold">{title}</strong>
          <span className="mx-auto mt-2 block max-w-72 text-xs leading-relaxed font-semibold text-ink">
            {t("game.discoverHint")}
          </span>
          <span className="mt-4 block text-[11px] font-bold text-muted">
            {t("game.continue")}
          </span>
        </span>
      </button>
    </StoryDialog>
  );
}
