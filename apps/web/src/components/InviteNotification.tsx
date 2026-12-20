import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import type { SubmissionNotice } from "../hooks/useSubmission";
import type { InviteOutletContext } from "../hooks/useInviteContext";

type Props = {
  notices: (SubmissionNotice | null)[];
  paths: InviteOutletContext["paths"];
};

export default function InviteNotification({ notices, paths }: Props) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const destinations = {
    rsvp: paths.details + "#rsvp",
    wish: paths.confirmed + "#wishes",
    avatar: paths.avatar
  };
  const onFormPage = (notice: SubmissionNotice) =>
    destinations[notice.source].split(/[?#]/)[0] ===
    pathname.replace(/\/$/, "");

  // Show one result at a time. Give the visible form's failure first priority.
  const notice =
    notices.find((n) => n?.error && onFormPage(n)) ??
    notices.find((n) => n?.error) ??
    notices.find((n) => n !== null);
  if (!notice) return null;
  const { source, error, dismiss } = notice;
  const Icon = error ? CircleAlert : CircleCheck;
  const actionClass =
    "flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl px-[6px] whitespace-nowrap shrink-0 @max-[14rem]:col-start-2 @max-[14rem]:row-start-2 @max-[14rem]:justify-self-start @max-[14rem]:px-0 font-bold text-rosegold underline underline-offset-4 focus-visible:outline-2";
  return (
    <div className="pointer-events-none fixed inset-x-[12px] top-[calc(3.5rem+8px)] z-15 mx-auto max-w-[min(26rem,100vw-24px)] @container">
      <div
        key={source + (error ? "-error" : "-success")}
        className="invite-notice pointer-events-auto mx-auto flex max-h-[calc(100dvh-3.5rem-16px)] w-fit max-w-full items-center gap-x-[6px] overflow-y-auto rounded-2xl border border-white/25 bg-ink py-[4px] pr-[4px] pl-[12px] @max-[14rem]:grid @max-[14rem]:grid-cols-[auto_1fr_auto] @max-[14rem]:items-start text-sm font-medium text-white shadow-lg"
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
          onClick={dismiss}
          aria-label={t("notifications.dismiss")}
          className="grid @max-[14rem]:row-start-1 @max-[14rem]:col-start-3 size-[44px] shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-white/10 focus-visible:outline-2"
        >
          <X aria-hidden="true" className="size-[20px]" />
        </button>
      </div>
    </div>
  );
}
