"use client";
import { useRef } from "react";

export type TabItem<K extends string> = { key: K; label: string };

export const tabId = (prefix: string, key: string) => `${prefix}-tab-${key}`;
export const tabPanelId = (prefix: string, key: string) => `${prefix}-panel-${key}`;

/**
 * An ARIA tab list: one tab stop, ←/→ wrap around, Home/End jump to the ends.
 * Panels use tabPanelId(prefix, key) and point back with tabId(prefix, key).
 */
export function TabList<K extends string>({ label, idPrefix, tabs, selected, onSelect, className, disabled = false }: {
  label: string;
  idPrefix: string;
  tabs: TabItem<K>[];
  selected: K;
  onSelect: (key: K) => void;
  className?: string;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function move(index: number) {
    onSelect(tabs[index].key);
    refs.current[index]?.focus();
  }
  return (
    <div className={className} role="tablist" aria-label={label}>
      {tabs.map(({ key, label: tabLabel }, index) => (
        <button
          type="button"
          role="tab"
          key={key}
          id={tabId(idPrefix, key)}
          aria-selected={selected === key}
          aria-controls={tabPanelId(idPrefix, key)}
          tabIndex={selected === key ? 0 : -1}
          disabled={disabled}
          ref={(node) => {
            refs.current[index] = node;
          }}
          className={selected === key ? "active" : undefined}
          onClick={() => onSelect(key)}
          onKeyDown={(event) => {
            const last = tabs.length - 1;
            const next = { Home: 0, End: last, ArrowLeft: index === 0 ? last : index - 1, ArrowRight: index === last ? 0 : index + 1 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            move(next);
          }}
        >
          {tabLabel}
        </button>
      ))}
    </div>
  );
}
