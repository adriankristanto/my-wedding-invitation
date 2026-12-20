import { useLayoutEffect, useRef } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { SubmissionNotice } from "../hooks/useSubmission";
import type { InviteOutletContext } from "../hooks/useInviteContext";

type Props = {
  notices: SubmissionNotice[];
  onDismiss: (notice: SubmissionNotice) => void;
  paths: InviteOutletContext["paths"];
};

export default function InviteNotification({
  notices,
  paths,
  onDismiss
}: Props) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const destinations = {
    rsvp: paths.details + "#rsvp",
    wish: paths.confirmed + "#wishes",
    avatar: paths.avatar
  };
  const isCurrentPage = (to: string) =>
    to.split(/[?#]/)[0] === pathname.replace(/\/$/, "");
  const onFormPage = (notice: SubmissionNotice) =>
    isCurrentPage(destinations[notice.source]);

  const notice =
    notices.find((n) => !n.error) ?? notices.find(onFormPage) ?? notices[0];
  const inEditor = isCurrentPage(paths.avatar);
  const footer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!inEditor || !notice || !footer.current) return;
    // Keep the visible Save button above the sticky notice on short screens.
    const save = document
      .querySelector("#avatar-form button")
      ?.getBoundingClientRect();
    if (!save || !save.height || save.top >= window.innerHeight) return;
    const overlap = save.bottom - footer.current.getBoundingClientRect().top;
    if (overlap > 0) window.scrollBy({ top: overlap + 4, behavior: "instant" });
  }, [inEditor, notice]);

  if (!notice) return null;
  const { source, error } = notice;
  const Icon = error ? CircleAlert : CircleCheck;
  const actionClass =
    "flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl px-[6px] whitespace-nowrap shrink-0 @max-[14rem]:col-start-2 @max-[14rem]:row-start-2 @max-[14rem]:justify-self-start @max-[14rem]:px-0 font-bold text-rosegold underline underline-offset-4 focus-visible:outline-2";
  return (
    <div
      ref={footer}
      className={`z-15 mx-auto @container ${
        inEditor
          ? "avatar-notification sticky bottom-0 order-last w-full max-w-md bg-ink px-[12px] pt-[8px] pb-[max(8px,env(safe-area-inset-bottom))]"
          : "pointer-events-none fixed inset-x-[12px] top-[calc(3.5rem+8px)] max-w-[min(26rem,100vw-24px)]"
      }`}
    >
      <div
        key={source + (error ? "-error" : "-success")}
        className="invite-notice pointer-events-auto mx-auto flex max-h-[calc(100dvh-3.5rem-16px)] w-fit max-w-[min(26rem,100%)] items-center gap-x-[6px] overflow-y-auto rounded-2xl border border-white/25 bg-ink py-[4px] pr-[4px] pl-[12px] @max-[14rem]:grid @max-[14rem]:grid-cols-[auto_1fr_auto] @max-[14rem]:items-start text-sm font-medium text-white shadow-lg"
        data-error={error}
      >
        <Icon
          aria-hidden="true"
          className={
            error
              ? "size-[20px] shrink-0 @max-[14rem]:mt-[10px] text-rosegold"
              : "size-[20px] shrink-0 @max-[14rem]:mt-[10px] text-emerald-300"
          }
        />
        <p
          role={error ? "alert" : "status"}
          className="min-w-0 wrap-anywhere @max-[14rem]:col-start-2 @max-[14rem]:row-start-1"
        >
          {t(
            error
              ? `notifications.${source}Error`
              : `notifications.${source}Saved`
          )}
        </p>
        {error &&
          (onFormPage(notice) ? (
            <button
              type="submit"
              form={source + "-form"}
              className={actionClass}
            >
              {t("errors.retry")}
            </button>
          ) : (
            <Link className={actionClass} to={destinations[source]}>
              {t("notifications.review")}
            </Link>
          ))}
        <button
          type="button"
          onClick={() => onDismiss(notice)}
          aria-label={t("notifications.dismiss")}
          className="grid @max-[14rem]:row-start-1 @max-[14rem]:col-start-3 size-[44px] shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-2"
        >
          <X aria-hidden="true" className="size-[20px]" />
        </button>
      </div>
    </div>
  );
}
