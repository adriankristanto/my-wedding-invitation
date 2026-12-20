import { useTranslation } from "react-i18next";

type Props = {
  field: "message" | "dietary";
  count: number;
  limit: number;
  error: string | null;
};

export default function FieldFeedback({ field, count, limit, error }: Props) {
  const { t } = useTranslation();
  const messages = [
    t("errors.textTooLong", { count: limit }),
    t("errors.textTooLarge"),
    ...(field === "message" ? [t("confirmed.wishValidationError")] : [])
  ];

  return (
    <div className="@container mt-1 text-xs">
      <div className="flex items-start gap-x-2 @max-[12rem]:flex-col">
        <div
          className={`grid min-w-0 flex-1 @max-[12rem]:flex-auto wrap-anywhere font-medium ${field === "message" ? "text-red-700" : "text-rosegold"}`}
        >
          {/* Overlap the possible messages so the row fits the longest translation,
            including at enlarged text sizes. Only the active error is announced. */}
          {messages.map((message) => (
            <span
              key={message}
              aria-hidden="true"
              data-text={message}
              className="invisible col-start-1 row-start-1 before:content-[attr(data-text)]"
            />
          ))}
          {error && (
            <span
              id={field + "-error"}
              role="alert"
              className="col-start-1 row-start-1"
            >
              {error}
            </span>
          )}
        </div>
        <span
          id={field + "-count"}
          className={`ml-auto text-right tabular-nums ${field === "message" ? "text-muted" : "text-surface/65"}`}
          style={{ minWidth: String(limit).length * 2 + 1 + "ch" }}
        >
          {count}/{limit}
        </span>
      </div>
    </div>
  );
}
