"use client";

import { useEffect, useState } from "react";
import { applyTheme, readTheme, type ThemeChoice } from "./theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "시스템" },
  { value: "light", label: "라이트" },
  { value: "dark", label: "다크" },
];

export function ThemeToggle() {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  useEffect(() => setChoice(readTheme()), []);

  return (
    <fieldset className="inline-flex rounded-full border border-line p-0.5 text-sm">
      <legend className="sr-only">화면 테마</legend>
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          className={`cursor-pointer rounded-full px-3 py-1 ${
            choice === option.value ? "bg-fg text-bg font-semibold" : "text-muted"
          }`}
        >
          <input
            type="radio"
            name="theme"
            value={option.value}
            checked={choice === option.value}
            onChange={() => {
              applyTheme(option.value);
              setChoice(option.value);
            }}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}
