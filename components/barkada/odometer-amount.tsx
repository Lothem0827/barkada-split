"use client"

import { useState } from "react"

import { amountCentsVariants, amountWholeVariants } from "@/components/barkada/amount-display"
import { pesoParts } from "@/lib/calc"
import { cn } from "cn"

const DIGITS_PER_REEL = 10

function digitChars(value: string) {
  return value.replace(/[^\d]/g, "").split("")
}

/**
 * One reel of 0-9. The strip is rotated so the previous digit sits at the top
 * and the target digit is always ahead of it, so a carry (9 -> 0) keeps rolling
 * forward instead of snapping back.
 */
function Digit({
  from,
  to,
  direction,
  tick,
}: {
  from: number
  to: number
  direction: "up" | "down"
  tick: number
}) {
  const start = ((from % 10) + 10) % 10
  const end = ((to % 10) + 10) % 10
  const step = direction === "up" ? 1 : -1
  const travel = direction === "up" ? (end - start + 10) % 10 : (start - end + 10) % 10
  const cells = Array.from({ length: DIGITS_PER_REEL + 1 }, (_, index) => ((start + step * index) % 10 + 10) % 10)

  return (
    <span aria-hidden className="odometer-digit">
      <span
        key={tick}
        className="odometer-reel flex flex-col"
        style={
          {
            "--odometer-from": "translateY(0em)",
            "--odometer-to": `translateY(-${travel}em)`,
          } as React.CSSProperties
        }
      >
        {cells.map((digit, index) => (
          <span key={index} className="odometer-cell flex items-center justify-center">
            {digit}
          </span>
        ))}
      </span>
    </span>
  )
}

/**
 * Amount that rolls digit by digit instead of snapping, so a change to the trip
 * total is noticeable. Motion is skipped under prefers-reduced-motion.
 */
export function OdometerAmount({
  cents,
  size = "default",
  wholeClassName,
  centsClassName,
  className,
  ...props
}: {
  cents: number
  size?: "lg" | "default" | "sm"
  wholeClassName?: string
  centsClassName?: string
  className?: string
} & Omit<React.ComponentProps<"span">, "children">) {
  const [tracked, setTracked] = useState({ value: cents, prev: cents, tick: 0 })
  if (tracked.value !== cents) {
    setTracked({ value: cents, prev: tracked.value, tick: tracked.tick + 1 })
  }

  const direction = cents >= tracked.prev ? "up" : "down"
  const parts = pesoParts(cents)
  const prevParts = pesoParts(tracked.prev)
  const wholeChars = Array.from(parts.whole)
  const prevDigits = digitChars(prevParts.whole)
  const centsDigits = digitChars(parts.cents)
  const prevCentsDigits = digitChars(prevParts.cents)

  function prevDigitAt(list: string[], index: number, total: number) {
    return Number(list[list.length - total + index] ?? "0")
  }

  let digitIndex = -1

  return (
    <span
      data-slot="odometer-amount"
      className={cn("inline-flex items-end font-display font-semibold tabular-nums", className)}
      aria-label={`${parts.sign}${parts.whole}${parts.cents}`}
      {...props}
    >
      <span className={cn("inline-flex items-end", amountWholeVariants({ size }), wholeClassName)}>
        {parts.sign}
        {wholeChars.map((char, charIndex) => {
          if (!/\d/.test(char)) {
            return <span key={`p-${charIndex}`}>{char}</span>
          }
          digitIndex += 1
          return (
            <Digit
              key={`w-${wholeChars.length - charIndex}`}
              from={prevDigitAt(prevDigits, digitIndex, digitChars(parts.whole).length)}
              to={Number(char)}
              direction={direction}
              tick={tracked.tick}
            />
          )
        })}
      </span>
      {centsDigits.length ? (
        <span className={cn("inline-flex items-end", amountCentsVariants({ size }), centsClassName)}>
          <span>.</span>
          {centsDigits.map((digit, index) => (
            <Digit
              key={`c-${centsDigits.length - index}`}
              from={prevDigitAt(prevCentsDigits, index, centsDigits.length)}
              to={Number(digit)}
              direction={direction}
              tick={tracked.tick}
            />
          ))}
        </span>
      ) : null}
    </span>
  )
}
