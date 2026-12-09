"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Calendar, Check, Clock, MapPin, Minus, Phone, Plus, Send, Ship, Users } from "lucide-react";
import { useBooking } from "./BookingProvider";
import { Reveal, Swap } from "./Motion";
import {
  buildMessage,
  depositAmount,
  clampGuests,
  formatBaht,
  formatDate,
  isFutureOrToday,
  isOnDays,
  todayIso,
  tripPrice,
  whatsappLink,
  type MessageLabels,
} from "@/lib/booking";
import { MAX_GUESTS } from "@/constants/site";
import type { Locale } from "@/lib/i18n";

export interface BookingPanelProps {
  lang: Locale;
  tours: { id: string; title: string; summary: string; hours?: string; price: number; image: string; fixedPickups?: string[]; unit?: string; departures?: string[]; included?: number; extra?: number; max?: number; open?: boolean; days?: number[]; confirm?: string }[];
  pickups: { id: string; name: string; hint: string; courseOnly?: boolean; deposit?: boolean }[];
  boats: { max: number; name: string; image: string }[];
  /** Place a private boat can stop at for free on request. */
  extraStop: string;
  contact: { lineUrl: string; whatsappUrl: string; phoneHref: string };
  text: {
    eyebrow: string;
    title: string;
    subtitle: string;
    tour: string;
    date: string;
    guests: string;
    pickup: string;
    name: string;
    namePlaceholder: string;
    summary: string;
    suggested: string;
    total: string;
    perTrip: string;
    confirm: string;
    depositLabel: string;
    departure: string;
    line: string;
    lineHint: string;
    whatsapp: string;
    call: string;
    copied: string;
    copyFailed: string;
    pickDate: string;
    offDay: string;
    addStop: string;
    addStopHint: string;
    pickTour: string;
    tooMany: string;
    decrease: string;
    increase: string;
    message: MessageLabels;
  };
}

type Copy = { state: "copied" | "failed"; message: string } | null;

export default function BookingPanel({ lang, tours, pickups, boats, extraStop, contact, text }: BookingPanelProps) {
  const { tourId, setTourId, pickupId, setPickupId } = useBooking();
  const [date, setDate] = useState("");
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [departureId, setDepartureId] = useState("");
  const [wantsStop, setWantsStop] = useState(false);
  const [copy, setCopy] = useState<Copy>(null);
  const dateRef = useRef<HTMLInputElement>(null);

  const tour = tours.find((t) => t.id === tourId);
  // A course with its own pier offers only that one.
  const pickupChoices = tour?.fixedPickups ? pickups.filter((p) => tour.fixedPickups?.includes(p.id)) : pickups.filter((p) => !p.courseOnly);
  const pickup = pickupChoices.find((p) => p.id === pickupId) ?? (tour?.fixedPickups ? pickupChoices[0] : undefined);
  const perUnit = tour?.unit ?? text.perTrip;
  const departure = tour?.departures ? (tour.departures.includes(departureId) ? departureId : tour.departures[0]) : undefined;
  const maxGuests = tour?.max ?? MAX_GUESTS;
  // An open course has no "more than max" step; its counter just stops at max.
  const overflow = !tour?.open;
  const tooMany = overflow && guests > maxGuests;
  const atLimit = tooMany || (!overflow && guests >= maxGuests);
  // A reminder only: public holidays are also running days.
  const offDay = Boolean(tour?.days && isFutureOrToday(date) && !isOnDays(date, tour.days));
  const guestsLabel = tooMany ? `${maxGuests}+` : String(guests);
  // A join tour shares one boat, so there is nothing to suggest.
  const boat = tooMany || tour?.departures ? undefined : boats.find((b) => guests <= b.max);
  // Private boats only; a join tour keeps its set route.
  const canAddStop = Boolean(tour && !tour.departures);
  const dateLabel = date ? formatDate(date, lang) : "—";
  const total = tour && !tooMany ? tripPrice(tour.price, guests, tour.included, tour.extra) : null;
  const priceLabel = total === null ? "—" : formatBaht(total);
  const depositLabel = total !== null && pickup?.deposit ? formatBaht(depositAmount(total)) : undefined;

  const message = buildMessage({
        labels: text.message,
        tour: tour?.title ?? "—",
        date: dateLabel,
        guests: guestsLabel,
        pickup: pickup?.name ?? "—",
        name,
        price: tour && !tooMany ? total === null ? "—" : `${formatBaht(total)}${tour?.departures ? "" : ` ${perUnit}`}` : "—",
        boat: boat?.name,
        deposit: depositLabel,
        departure,
        extra: canAddStop && wantsStop ? extraStop : undefined,
      });

  function validate(): boolean {
    if (!tour) {
      setError(text.pickTour);
      return false;
    }
    if (!isFutureOrToday(date)) {
      setError(text.pickDate);
      dateRef.current?.focus();
      return false;
    }
    setError("");
    return true;
  }

  function onLineClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!validate()) {
      e.preventDefault();
      return;
    }
    // The link opens LINE by itself; copy the message while it does.
    navigator.clipboard
      .writeText(message)
      .then(() => setCopy({ state: "copied", message }))
      .catch(() => setCopy({ state: "failed", message }));
  }

  // Only show the copy result while it still matches what is on screen.
  const copyResult = copy?.message === message ? copy.state : null;
  const dateInvalid = error === text.pickDate;

  return (
    <section id="book" className="section bg-mist">
      <div className="container-page">
        <Reveal>
          <p className="eyebrow">{text.eyebrow}</p>
          <h2 className="section-title">{text.title}</h2>
          <p className="section-sub">{text.subtitle}</p>
        </Reveal>

        <div className="mt-9 grid items-start gap-5 lg:grid-cols-[1.25fr_1fr] lg:gap-8">
          {/* Form */}
          <div className="space-y-7 rounded-lg border border-line bg-white p-5 sm:p-7">
            <fieldset>
              <legend className="mb-3 flex items-center gap-2 font-semibold">
                <Ship className="h-5 w-5 text-brand" aria-hidden /> {text.tour}
              </legend>
              <div className="grid gap-2">
                {tours.map((t) => (
                  <label
                    key={t.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border p-3 transition-colors focus-within:outline-2 focus-within:outline-accent ${
                      t.id === tourId ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-line hover:bg-sand/50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <input
                        type="radio"
                        name="tour"
                        value={t.id}
                        checked={t.id === tourId}
                        onChange={() => setTourId(t.id)}
                        className="h-4 w-4 shrink-0 accent-brand"
                      />
                      <span className="min-w-0">
                        <span className="block font-medium leading-snug">{t.title}</span>
                        <span className="block text-sm text-muted">{t.summary}</span>
                        {t.hours && (
                          <span className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden /> {t.hours}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="whitespace-nowrap font-semibold text-brand-dark">{formatBaht(t.price)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-7 sm:grid-cols-2">
              <div>
                <label htmlFor="date" className="mb-3 flex items-center gap-2 font-semibold">
                  <Calendar className="h-5 w-5 text-brand" aria-hidden /> {text.date}
                </label>
                <input
                  id="date"
                  ref={dateRef}
                  type="date"
                  value={date}
                  aria-invalid={dateInvalid}
                  aria-describedby={dateInvalid ? "date-error" : undefined}
                  onFocus={(e) => {
                    e.currentTarget.min = todayIso();
                  }}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setError("");
                  }}
                  className={`h-12 w-full min-w-0 rounded-md border bg-white px-4 text-base ${
                    dateInvalid ? "border-red-600 ring-1 ring-red-600" : "border-line"
                  }`}
                />
                {dateInvalid && (
                  <p id="date-error" role="alert" className="mt-2 text-sm font-medium text-red-700">
                    {error}
                  </p>
                )}
                {!dateInvalid && offDay && (
                  <p role="status" className="mt-2 text-sm font-medium text-amber-800">
                    {text.offDay}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-3 flex items-center gap-2 font-semibold">
                  <Users className="h-5 w-5 text-brand" aria-hidden /> {text.guests}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={text.decrease}
                    disabled={guests <= 1}
                    onClick={() => setGuests((g) => clampGuests(g - 1, maxGuests, overflow))}
                    className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-line bg-white hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-5 w-5" aria-hidden />
                  </button>
                  <output aria-live="polite" className="w-12 text-center text-2xl font-bold tabular-nums">
                    {guestsLabel}
                  </output>
                  <button
                    type="button"
                    aria-label={text.increase}
                    disabled={atLimit}
                    onClick={() => setGuests((g) => clampGuests(g + 1, maxGuests, overflow))}
                    className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-line bg-white hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-5 w-5" aria-hidden />
                  </button>
                </div>
              </div>
            </div>

            {tour?.departures && (
              <fieldset>
                <legend className="mb-3 font-semibold">{text.departure}</legend>
                <div className="flex flex-wrap gap-2">
                  {tour.departures.map((d) => (
                    <label
                      key={d}
                      className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors focus-within:outline-2 focus-within:outline-accent ${
                        d === departure ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-sand"
                      }`}
                    >
                      <input type="radio" name="departure" value={d} checked={d === departure} onChange={() => setDepartureId(d)} className="sr-only" />
                      {d}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <fieldset>
              <legend className="mb-3 flex items-center gap-2 font-semibold">
                <MapPin className="h-5 w-5 text-brand" aria-hidden /> {text.pickup}
              </legend>
              <div className="flex flex-wrap gap-2">
                {pickupChoices.map((p) => (
                  <label
                    key={p.id}
                    className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors focus-within:outline-2 focus-within:outline-accent ${
                      p.id === pickup?.id ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-sand"
                    }`}
                  >
                    <input
                      type="radio"
                      name="pickup"
                      value={p.id}
                      checked={p.id === pickup?.id}
                      onChange={() => setPickupId(p.id)}
                      className="sr-only"
                    />
                    {p.name}
                  </label>
                ))}
              </div>
              {pickup && <p className="mt-2 text-sm text-muted">{pickup.hint}</p>}
            </fieldset>

            {canAddStop && (
              <label className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-3 transition-colors hover:bg-sand/50 focus-within:outline-2 focus-within:outline-accent">
                <input
                  type="checkbox"
                  checked={wantsStop}
                  onChange={(e) => setWantsStop(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-brand"
                />
                <span>
                  <span className="block font-medium">{text.addStop}</span>
                  <span className="text-sm text-muted">{text.addStopHint}</span>
                </span>
              </label>
            )}

            <div>
              <label htmlFor="name" className="mb-2 block text-sm font-medium text-muted">
                {text.name}
              </label>
              <input
                id="name"
                type="text"
                autoComplete="given-name"
                value={name}
                maxLength={60}
                placeholder={text.namePlaceholder}
                onChange={(e) => setName(e.target.value)}
                className="h-12 w-full rounded-md border border-line bg-white px-4 text-base"
              />
            </div>
          </div>

          {/* Summary + send */}
          <aside className="overflow-hidden rounded-lg border border-line bg-white lg:sticky lg:top-20">
            {tour && (
              <div className="relative aspect-[16/7] overflow-hidden">
                <Swap swapKey={tour.id} className="absolute inset-0">
                  <Image src={tour.image} alt="" fill sizes="(min-width:1024px) 440px, 100vw" className="object-cover" />
                </Swap>
              </div>
            )}
            <div className="p-5 sm:p-6">
              <p className="text-sm font-medium text-muted">{text.summary}</p>
              <h3 className="mt-1 text-lg font-semibold leading-snug">{tour?.title ?? "—"}</h3>

              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{text.message.date}</dt>
                  <dd className="text-right font-medium">{dateLabel}</dd>
                </div>
                {departure && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">{text.departure}</dt>
                    <dd className="text-right font-medium">{departure}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{text.message.guests}</dt>
                  <dd className="text-right font-medium">{guestsLabel}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">{text.message.pickup}</dt>
                  <dd className="text-right font-medium">{pickup?.name}</dd>
                </div>
              </dl>

              {boat ? (
                <div aria-live="polite" className="mt-4 flex items-center gap-3 rounded-md bg-sand/60 p-2.5">
                  <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded">
                    <Swap swapKey={boat.name} className="absolute inset-0">
                      <Image src={boat.image} alt="" fill sizes="80px" className="object-cover" />
                    </Swap>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted">{text.suggested}</p>
                    <Swap swapKey={boat.name}>
                      <p className="font-semibold leading-snug">{boat.name}</p>
                    </Swap>
                  </div>
                </div>
              ) : tooMany ? (
                <p aria-live="polite" className="mt-4 rounded-md bg-sand/60 p-3 text-sm font-medium text-accent">
                  {text.tooMany.replace("{max}", String(maxGuests))}
                </p>
              ) : null}

              <div className="mt-4 flex items-baseline justify-between border-t border-line pt-4">
                <span className="text-sm text-muted">{text.total}</span>
                <Swap swapKey={`${tour?.id}-${priceLabel}`} className="text-2xl font-semibold text-brand-dark">
                  {priceLabel} {!tour?.departures && <span className="text-sm font-normal text-muted">{perUnit}</span>}
                </Swap>
              </div>
              {depositLabel && (
                <div className="mt-2 flex items-baseline justify-between rounded-md bg-sand/60 px-3 py-2 text-sm">
                  <span className="font-medium text-accent">{text.depositLabel}</span>
                  <span className="font-semibold text-brand-dark">{depositLabel}</span>
                </div>
              )}
              <p className="mt-1 text-sm text-muted">{tour?.confirm ?? text.confirm}</p>

              {error && !dateInvalid && (
                <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="mt-5 grid gap-3">
                <a
                  href={contact.lineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onLineClick}
                  className="btn btn-line w-full"
                >
                  <Send className="h-5 w-5" aria-hidden /> {text.line}
                </a>
                <p className="-mt-1 text-center text-sm text-muted">{text.lineHint}</p>

                {copyResult && (
                  <p
                    role="status"
                    className={`flex items-center justify-center gap-2 text-sm font-medium ${
                      copyResult === "copied" ? "text-brand-dark" : "text-accent"
                    }`}
                  >
                    {copyResult === "copied" && <Check className="h-4 w-4" aria-hidden />}
                    {copyResult === "copied" ? text.copied : text.copyFailed}
                  </p>
                )}
                {copyResult === "failed" && (
                  <pre className="select-all whitespace-pre-wrap rounded-xl bg-sand/60 p-3 font-sans text-sm">
                    {message}
                  </pre>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={whatsappLink(contact.whatsappUrl, message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (!validate()) e.preventDefault();
                    }}
                    className="btn btn-ghost"
                  >
                    {text.whatsapp}
                  </a>
                  <a href={contact.phoneHref} className="btn btn-ghost">
                    <Phone className="h-4 w-4" aria-hidden /> {text.call}
                  </a>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
