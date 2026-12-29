"use client"

import { Sample, Section, StateRow } from "@/components/design-system/section"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"

const TOAST_TYPES = [
  ["success", "Saved"],
  ["info", "Heads up"],
  ["warning", "Almost"],
  ["error", "Failed"],
  ["loading", "Working…"],
] as const

export function ToastPanel() {
  return (
    <Section id="toast" title="Toast" description="success · info · warning · error · loading">
      <StateRow label="types">
        {TOAST_TYPES.map(([type, title]) => (
          <Sample key={type} name="Button">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                toast.add({
                  type,
                  title,
                  timeout: type === "loading" ? 2500 : 1800,
                })
              }
            >
              {type}
            </Button>
          </Sample>
        ))}
      </StateRow>
    </Section>
  )
}
