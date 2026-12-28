import { useEffect, useRef, useState, useMemo } from "react";
import { Check, ChevronDown } from "lucide-react";

export type Option = { label: string; value: string | number; color?: string };

// White ring keeps any colour readable, and separates the dots when several overlap
const Dot = ({ color }: { color: string }) => (
  <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-bg" style={{ backgroundColor: color }} />
);

type Props = {
  options: Option[];
  value: string | number | "" | null | undefined | Array<string | number>;
  onChange: (v: string | number | Array<string | number>) => void;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  multiple?: boolean;
};

export default function Dropdown({
  options,
  value,
  onChange,
  placeholder,
  searchable = false,
  disabled = false,
  multiple = false
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onEsc);
    };
  }, []);

  const selectedArray: (string | number)[] = useMemo(() => {
    if (Array.isArray(value)) return value as (string | number)[];
    if (value === null || value === undefined || value === "") return [];
    return [value as string | number];
  }, [value]);


  const selectedOptions = useMemo(
    () => options.filter((o) => selectedArray.map(String).includes(String(o.value))),
    [options, selectedArray]
  );

  const filtered = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, searchable, query]);

  // Nothing chosen and no placeholder: the first option, greyed, says what the list holds.
  const emptyText = placeholder ?? options[0]?.label ?? "";

  const labelText = useMemo(() => {
    if (multiple) {
      if (selectedOptions.length === 0) return emptyText;
      if (selectedOptions.length === 1) return selectedOptions[0].label;
      return `${selectedOptions.length} selected`;
    } else {
      return selectedOptions[0]?.label ?? emptyText;
    }
  }, [multiple, selectedOptions, emptyText]);

  const toggle = (val: string | number) => {
    if (!multiple) {
      onChange(val);
      setOpen(false);
      setQuery("");
      return;
    }
    const exists = selectedArray.map(String).includes(String(val));
    const next = exists
      ? selectedArray.filter((v) => String(v) !== String(val))
      : [...selectedArray, val];
    onChange(next);
  };

  const isSelected = (val: string | number) =>
    val === "" ? !selectedArray.length : selectedArray.map(String).includes(String(val));

  return (
    <div ref={ref} className="relative select-none">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={`flex h-8 justify-between items-center w-full px-3 cursor-pointer border border-border rounded-lg bg-bg hover:bg-hover focus:outline-none focus:ring-2 focus:ring-active focus:border-accent transition text-sm disabled:cursor-not-allowed disabled:opacity-70`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {selectedOptions.some((o) => o.color) && (
            <span className="flex items-center -space-x-1 shrink-0">
              {selectedOptions.slice(0, 3).map((o) => o.color && <Dot key={String(o.value)} color={o.color} />)}
            </span>
          )}
          <span className={`truncate ${selectedOptions.length ? "" : "text-text-3"}`}>
            {labelText}
          </span>
        </span>
        <ChevronDown className={`size-4 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </button>

      <div
        className={`z-50 flex flex-col gap-0.5 w-full absolute right-0 mt-2 rounded-lg bg-bg shadow-md border border-border p-1 transition-[opacity,scale,visibility] origin-top ${open ? "opacity-100 scale-100" : "opacity-0 scale-95 pointer-events-none invisible"
          }`}
      >
        {searchable && (
          <div className="mb-0.5">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault(); // it would send the form around the list
                if (query.trim() && filtered.length) toggle(filtered[0].value);
              }}
              placeholder="Search..."
              className="w-full rounded-md border border-border bg-bg px-2 py-1.5 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-active focus:border-accent transition"
            />
          </div>
        )}

        <div className="flex flex-col gap-0.5 max-h-48 overflow-auto">
          {filtered.length === 0 ? (
            <div className="px-2 py-1.5 text-base sm:text-sm text-text-3">No results</div>
          ) : (
            filtered.map((o) => {
              const sel = isSelected(o.value);
              return (<button
                key={String(o.value)}
                type="button"
                onClick={() => toggle(o.value)}
                className={`flex items-center justify-between px-2 py-1.5 hover:bg-hover rounded-md w-full transition cursor-pointer text-base sm:text-sm`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {o.color && <Dot color={o.color} />}
                  <span className="truncate">{o.label}</span>
                </span>
                {sel && <Check className="size-4 shrink-0" />}
              </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  );
}