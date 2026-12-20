import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  pending: string | null;
  children: ReactNode;
};

// Keep the normal label in the layout while saving. It can span more lines
// than the pending message on narrow screens or with enlarged text.
export default function SubmitLabel({ pending, children }: Props) {
  return (
    <>
      <span className={pending ? "invisible" : "inline-block"}>{children}</span>
      {pending && (
        <span className="absolute inset-0 flex items-center justify-center gap-2 tracking-normal">
          <LoaderCircle
            aria-hidden="true"
            className="size-4 shrink-0 motion-safe:animate-spin"
          />
          {pending}
        </span>
      )}
    </>
  );
}
