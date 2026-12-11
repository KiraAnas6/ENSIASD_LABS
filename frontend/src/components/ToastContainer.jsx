import { LuCheck, LuInfo, LuX } from "react-icons/lu";

const TOAST_STYLES = {
  success: {
    icon: LuCheck,
    iconStyle: "bg-available/10 text-available",
    borderStyle: "border-l-available",
    defaultTitle: "Success",
  },
  error: {
    icon: LuX,
    iconStyle: "bg-out-of-service/10 text-out-of-service",
    borderStyle: "border-l-out-of-service",
    defaultTitle: "Something went wrong",
  },
  info: {
    icon: LuInfo,
    iconStyle: "bg-button/10 text-button",
    borderStyle: "border-l-button",
    defaultTitle: "Information",
  },
};

const ToastContainer = ({ toasts = [], onDismiss }) => {
  return (
    <div
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 top-4 z-[100] mx-auto flex max-h-[calc(100dvh-2rem)] w-full max-w-sm flex-col gap-3 overflow-y-auto px-4 sm:left-auto sm:right-5 sm:mx-0 sm:px-0"
    >
      {toasts.map((toast) => {
        const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const Icon = style.icon;
        const title = toast.title || style.defaultTitle;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-border border-l-4 bg-surface p-4 shadow-lg ${style.borderStyle}`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.iconStyle}`}
            >
              <Icon aria-hidden="true" className="h-5 w-5" />
            </div>

            <div
              role={toast.type === "error" ? "alert" : "status"}
              aria-atomic="true"
              className="min-w-0 flex-1"
            >
              <p className="break-words text-sm font-semibold text-heading">
                {title}
              </p>

              {toast.message && (
                <p className="mt-1 break-words text-sm leading-relaxed text-text">
                  {toast.message}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss?.(toast.id)}
              aria-label={`Dismiss notification: ${title}`}
              className="shrink-0 cursor-pointer rounded-lg p-1.5 text-text transition-colors hover:bg-background hover:text-heading"
            >
              <LuX aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;