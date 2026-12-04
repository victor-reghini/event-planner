import { getDateParts } from "../labels.ts";

interface DateStampProps {
  isoDate: string;
  size?: "sm" | "md";
  highlight?: boolean;
}

export function DateStamp({
  isoDate,
  size = "md",
  highlight = false,
}: DateStampProps) {
  const { day, monthShort } = getDateParts(isoDate);
  const dim = size === "sm" ? "w-11 h-12" : "w-14 h-14";

  return (
    <div
      className={`${dim} shrink-0 flex flex-col items-center justify-center border tabular-nums`}
      style={{
        borderColor: highlight ? "var(--accent)" : "var(--border-control)",
        backgroundColor: highlight ? "var(--accent)" : "var(--bg-subtle)",
        color: highlight ? "var(--accent-fg)" : "var(--text-primary)",
        borderRadius: "4px",
      }}
      aria-label={`Data ${isoDate}`}
    >
      <span
        className="text-[10px] font-bold tracking-wider leading-none"
        style={{
          color: highlight ? "var(--accent-fg)" : "var(--text-secondary)",
        }}
      >
        {monthShort}
      </span>
      <span className="font-display text-lg font-semibold leading-tight mt-0.5">
        {day}
      </span>
    </div>
  );
}
