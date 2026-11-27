"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Warning } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeMessenger } from "@/lib/messenger";
import { createClient } from "@/lib/supabase/client";

type ProfileFormProps = {
  userId: string;
  initialDisplayName: string | null;
  initialMessengerUrl: string | null;
};

type Errors = { display_name?: string; messenger_url?: string };

export function ProfileForm({
  userId,
  initialDisplayName,
  initialMessengerUrl,
}: ProfileFormProps) {
  const router = useRouter();
  const uid = React.useId();
  const nameId = `${uid}-display-name`;
  const messengerId = `${uid}-messenger`;

  const [displayName, setDisplayName] = React.useState(initialDisplayName ?? "");
  const [messenger, setMessenger] = React.useState(initialMessengerUrl ?? "");
  const [errors, setErrors] = React.useState<Errors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const summaryRef = React.useRef<HTMLDivElement>(null);
  const [focusTick, setFocusTick] = React.useState(0);

  React.useEffect(() => {
    if (focusTick > 0) summaryRef.current?.focus();
  }, [focusTick]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setSaved(false);
    setFormError(null);

    const next: Errors = {};
    const name = displayName.trim();
    if (!name) next.display_name = "Enter a display name.";
    else if (name.length > 60)
      next.display_name = "Display name must be 60 characters or fewer.";

    const normalized = normalizeMessenger(messenger);
    if (!normalized.ok) next.messenger_url = normalized.error;

    setErrors(next);
    if (Object.keys(next).length > 0 || !normalized.ok) {
      setFocusTick((n) => n + 1);
      return;
    }

    setPending(true);
    const { error } = await createClient()
      .from("profiles")
      .upsert(
        { id: userId, display_name: name, messenger_url: normalized.url },
        { onConflict: "id" },
      );
    setPending(false);

    if (error) {
      setFormError("Could not save your profile. Please try again.");
      setFocusTick((n) => n + 1);
      return;
    }

    setMessenger(normalized.url);
    setDisplayName(name);
    setSaved(true);
    router.refresh();
  }

  const items = (
    [
      ["display_name", nameId, "Display name"],
      ["messenger_url", messengerId, "Messenger link"],
    ] as const
  ).filter(([key]) => errors[key]);
  const showSummary = items.length > 0 || formError !== null;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid gap-5 pb-24"
      aria-busy={pending}
    >
      {showSummary && (
        <div
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive"
        >
          <p className="flex items-center gap-2 font-medium">
            <Warning className="size-5 shrink-0" weight="bold" aria-hidden />
            {formError ?? "Please fix the following before saving."}
          </p>
          {items.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {items.map(([key, id, label]) => (
                <li key={key}>
                  <a
                    href={`#${id}`}
                    className="underline underline-offset-2"
                    onClick={(event) => {
                      event.preventDefault();
                      document.getElementById(id)?.focus();
                    }}
                  >
                    {label}
                  </a>
                  : {errors[key]}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor={nameId}>
          Display name
          <span aria-hidden className="text-destructive"> *</span>
        </Label>
        <Input
          id={nameId}
          autoComplete="name"
          maxLength={60}
          value={displayName}
          aria-invalid={!!errors.display_name}
          aria-describedby={errors.display_name ? `${nameId}-error` : undefined}
          onChange={(e) => {
            setDisplayName(e.target.value);
            setSaved(false);
            setErrors((prev) => ({ ...prev, display_name: undefined }));
          }}
        />
        {errors.display_name && (
          <p id={`${nameId}-error`} className="text-sm text-destructive">
            {errors.display_name}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={messengerId}>
          Messenger link
          <span aria-hidden className="text-destructive"> *</span>
        </Label>
        <Input
          id={messengerId}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          placeholder="m.me/yourname or facebook.com/yourname"
          value={messenger}
          aria-invalid={!!errors.messenger_url}
          aria-describedby={`${messengerId}-hint${errors.messenger_url ? ` ${messengerId}-error` : ""}`}
          onChange={(e) => {
            setMessenger(e.target.value);
            setSaved(false);
            setErrors((prev) => ({ ...prev, messenger_url: undefined }));
          }}
        />
        <p id={`${messengerId}-hint`} className="text-xs text-muted-foreground">
          Buyers tap this to message you. It is saved as an m.me link and used on
          every listing unless you set a different one on that listing.
        </p>
        {errors.messenger_url && (
          <p id={`${messengerId}-error`} className="text-sm text-destructive">
            {errors.messenger_url}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : "Save profile"}
        </Button>
        <p
          role="status"
          aria-live="polite"
          className="flex items-center gap-1.5 text-sm text-primary"
        >
          {saved && (
            <>
              <CheckCircle className="size-5" weight="fill" aria-hidden />
              Profile saved
            </>
          )}
        </p>
      </div>
    </form>
  );
}
