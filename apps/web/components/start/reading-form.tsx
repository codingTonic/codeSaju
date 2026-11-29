"use client";

import { CONCERN_KINDS, CONCERN_LABELS, CONCERN_TEXT_MAX, koreanToday } from "@paseo/content";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useId, useMemo, useState } from "react";
import { createApiClient } from "@/lib/client/api";
import {
  checkForm,
  concernLength,
  EMPTY_FORM,
  type FieldKey,
  type FormState,
  toFormState,
} from "@/lib/client/form";
import { forgetReading, loadInput, loadSession, sameInput, saveInput } from "@/lib/client/storage";

const FIELD_FOCUS: Record<FieldKey, string> = {
  name: "f-name",
  birthDate: "f-year",
  calendar: "f-calendar-solar",
  time: "f-time",
  gender: "f-gender-female",
  concernKind: "f-concern-none",
  concernText: "f-concern-text",
};

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1));

const inputClass =
  "min-h-12 w-full rounded-2xl border border-line bg-surface px-4 text-base text-fg placeholder:text-muted/70 aria-[invalid=true]:border-el-fire";

function Choice({
  id,
  name,
  checked,
  onChange,
  children,
  describedBy,
}: {
  id: string;
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  describedBy?: string | undefined;
}) {
  return (
    <label
      htmlFor={id}
      className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[15px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-fg ${
        checked ? "border-fg bg-fg font-semibold text-bg" : "border-line bg-surface"
      }`}
    >
      <input
        id={id}
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="sr-only"
        aria-describedby={describedBy}
      />
      {children}
    </label>
  );
}

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-2 flex items-start gap-2 text-sm font-semibold">
      <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-el-fire" />
      {message}
    </p>
  );
}

export function ReadingForm() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const counterId = useId();

  useEffect(() => {
    const saved = loadInput();
    if (saved) setForm(toFormState(saved));
  }, []);

  const check = useMemo(() => checkForm(form, koreanToday()), [form]);
  const error = submitted && !check.ok ? check : null;
  const errorFor = (field: FieldKey) => (error?.field === field ? error.message : null);
  const invalid = (field: FieldKey) => error?.field === field;
  const describe = (field: FieldKey, hint?: string) =>
    [invalid(field) ? `${field}-error` : null, hint ?? null].filter(Boolean).join(" ") || undefined;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const days = form.calendar === "lunar" ? 30 : 31;
  const textLength = concernLength(form.concernText);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!check.ok) {
      const target = document.getElementById(check.field ? FIELD_FOCUS[check.field] : "f-name");
      target?.focus();
      return;
    }
    setBusy(true);
    // 입력을 바꿨으면 서버에 만들어 둔 이전 풀이는 지우고 새로 시작한다(같은 풀이 안에서만 동의를 한 번 받는다).
    const previous = loadInput();
    const session = loadSession();
    if (session && (!previous || !sameInput(previous, check.body))) {
      createApiClient()
        .deleteReading(session.id, session.token)
        .catch(() => undefined);
      forgetReading(session.id);
    }
    saveInput(check.body);
    router.push("/result");
  }

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-9">
      <div>
        <label htmlFor="f-name" className="block text-base font-semibold">
          별명
        </label>
        <p id="f-name-hint" className="mt-1 text-sm text-muted">
          결과에서 부를 이름이에요. 실명이 아니어도 돼요. (1~20자)
        </p>
        <input
          id="f-name"
          className={`${inputClass} mt-3`}
          value={form.name}
          onChange={(e) => update("name", e.target.value)}
          maxLength={20}
          autoComplete="nickname"
          aria-invalid={invalid("name")}
          aria-describedby={describe("name", "f-name-hint")}
        />
        <FieldError id="name-error" message={errorFor("name")} />
      </div>

      <fieldset>
        <legend className="text-base font-semibold">생년월일</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          <Choice
            id="f-calendar-solar"
            name="calendar"
            checked={form.calendar === "solar"}
            onChange={() => setForm((p) => ({ ...p, calendar: "solar", isLeapMonth: false }))}
            describedBy={describe("calendar")}
          >
            양력
          </Choice>
          <Choice
            id="f-calendar-lunar"
            name="calendar"
            checked={form.calendar === "lunar"}
            onChange={() => update("calendar", "lunar")}
            describedBy={describe("calendar")}
          >
            음력
          </Choice>
        </div>
        <FieldError id="calendar-error" message={errorFor("calendar")} />
        <div className="mt-3 grid grid-cols-[1.4fr_1fr_1fr] gap-2">
          <div>
            <label htmlFor="f-year" className="text-sm text-muted">
              년
            </label>
            <input
              id="f-year"
              className={`${inputClass} mt-1`}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              placeholder="예: 1995"
              value={form.year}
              onChange={(e) => update("year", e.target.value.replace(/[^0-9]/g, ""))}
              aria-invalid={invalid("birthDate")}
              aria-describedby={describe("birthDate")}
              autoComplete="bday-year"
            />
          </div>
          <div>
            <label htmlFor="f-month" className="text-sm text-muted">
              월
            </label>
            <select
              id="f-month"
              className={`${inputClass} mt-1`}
              value={form.month}
              onChange={(e) => update("month", e.target.value)}
              aria-invalid={invalid("birthDate")}
              autoComplete="bday-month"
            >
              <option value="">선택</option>
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}월
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-day" className="text-sm text-muted">
              일
            </label>
            <select
              id="f-day"
              className={`${inputClass} mt-1`}
              value={form.day}
              onChange={(e) => update("day", e.target.value)}
              aria-invalid={invalid("birthDate")}
              autoComplete="bday-day"
            >
              <option value="">선택</option>
              {Array.from({ length: days }, (_, i) => String(i + 1)).map((d) => (
                <option key={d} value={d}>
                  {d}일
                </option>
              ))}
            </select>
          </div>
        </div>
        {form.calendar === "lunar" && (
          <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 size-5 accent-current"
              checked={form.isLeapMonth}
              onChange={(e) => update("isLeapMonth", e.target.checked)}
            />
            <span>
              윤달이에요
              <span className="block text-sm text-muted">
                음력에서 몇 해에 한 번 같은 달이 한 번 더 들어가는데, 그 두 번째 달에 태어났다면 골라 주세요.
              </span>
            </span>
          </label>
        )}
        <FieldError id="birthDate-error" message={errorFor("birthDate")} />
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold">태어난 시각</legend>
        <p id="f-time-hint" className="mt-1 text-sm text-muted">
          모르면 &lsquo;몰라요&rsquo;를 골라 주세요. 시각의 두 글자(시주)만 빼고 계산해요.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label htmlFor="f-time" className="sr-only">
            태어난 시각
          </label>
          <input
            id="f-time"
            type="time"
            step={60}
            className={`${inputClass} max-w-48 disabled:opacity-50`}
            value={form.timeUnknown ? "" : form.time}
            disabled={form.timeUnknown}
            onChange={(e) => update("time", e.target.value)}
            aria-invalid={invalid("time")}
            aria-describedby={describe("time", "f-time-hint")}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-5 accent-current"
              checked={form.timeUnknown}
              onChange={(e) => update("timeUnknown", e.target.checked)}
            />
            몰라요
          </label>
        </div>
        <FieldError id="time-error" message={errorFor("time")} />
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold">성별</legend>
        <p id="f-gender-hint" className="mt-1 text-sm text-muted">
          10년마다 바뀌는 큰 운의 흐름(대운)이 어느 쪽으로 흘러가는지 계산할 때 필요해요.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Choice
            id="f-gender-female"
            name="gender"
            checked={form.gender === "female"}
            onChange={() => update("gender", "female")}
            describedBy={describe("gender", "f-gender-hint")}
          >
            여성
          </Choice>
          <Choice
            id="f-gender-male"
            name="gender"
            checked={form.gender === "male"}
            onChange={() => update("gender", "male")}
            describedBy={describe("gender", "f-gender-hint")}
          >
            남성
          </Choice>
        </div>
        <FieldError id="gender-error" message={errorFor("gender")} />
      </fieldset>

      <fieldset>
        <legend className="text-base font-semibold">
          요즘 고민 <span className="font-normal text-muted">(골라도 되고 안 골라도 돼요)</span>
        </legend>
        <p className="mt-1 text-sm text-muted">
          고르면 카드 한 장이 그 고민의 방향을 보여 주고, 책은 그 고민에 맞춘 장을 더해요.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Choice
            id="f-concern-none"
            name="concernKind"
            checked={form.concernKind === ""}
            onChange={() => update("concernKind", "")}
          >
            고르지 않음
          </Choice>
          {CONCERN_KINDS.map((kind) => (
            <Choice
              key={kind}
              id={`f-concern-${kind}`}
              name="concernKind"
              checked={form.concernKind === kind}
              onChange={() => update("concernKind", kind)}
            >
              {CONCERN_LABELS[kind]}
            </Choice>
          ))}
        </div>
        <FieldError id="concernKind-error" message={errorFor("concernKind")} />
        {form.concernKind !== "" && (
          <div className="mt-4">
            <label htmlFor="f-concern-text" className="block font-semibold">
              고민 글 <span className="font-normal text-muted">(쓰지 않아도 돼요)</span>
            </label>
            <p id="f-concern-text-hint" className="mt-1 text-sm text-muted">
              10~600자. 비워 두면 고민 종류만으로 풀이해요. 글은 책을 쓸 때만 쓰고, 영상에는 넣지 않아요. 다른
              사람의 이름이나 연락처는 적지 말아 주세요.
            </p>
            <textarea
              id="f-concern-text"
              className={`${inputClass} mt-3 min-h-36 py-3 leading-relaxed`}
              value={form.concernText}
              onChange={(e) => update("concernText", e.target.value)}
              aria-invalid={invalid("concernText")}
              aria-describedby={describe("concernText", `f-concern-text-hint ${counterId}`)}
            />
            <p
              id={counterId}
              className={`mt-1 text-right text-sm ${textLength > CONCERN_TEXT_MAX ? "font-semibold text-fg" : "text-muted"}`}
              aria-live="polite"
            >
              {textLength} / {CONCERN_TEXT_MAX}자
            </p>
            <FieldError id="concernText-error" message={errorFor("concernText")} />
          </div>
        )}
      </fieldset>

      <div className="border-t border-line pt-6">
        {error && error.field === null && <FieldError id="form-error" message={error.message} />}
        <button
          type="submit"
          disabled={busy}
          className="min-h-12 w-full rounded-full bg-accent px-6 text-base font-semibold text-on-accent disabled:opacity-60"
        >
          카드 보기
        </button>
        <p className="mt-3 text-sm text-muted">
          입력한 내용은 이 탭에만 잠시 담아 두고, 카드는 이 기기에서 계산해요. 탭을 닫으면 사라져요.
        </p>
      </div>
    </form>
  );
}
