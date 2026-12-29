"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export function FormControlsPanel() {
  const [amount, setAmount] = useState("250")

  return (
    <Section
      id="input-field"
      title="Input · Textarea · Field · Label"
      description="interactive · disabled · invalid · horizontal · textarea"
    >
      <InteractiveRow className="w-full flex-col items-stretch">
        <FieldGroup className="max-w-sm">
          <Sample name="Field" className="w-full">
            <Field>
              <FieldLabel htmlFor="ds-input">Amount</FieldLabel>
              <Input
                id="ds-input"
                inputMode="decimal"
                placeholder="₱0.00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              <FieldDescription>Enter the total expense.</FieldDescription>
            </Field>
          </Sample>
        </FieldGroup>
      </InteractiveRow>
      <StateRow label="disabled" className="w-full flex-col items-stretch">
        <FieldGroup className="max-w-sm">
          <Sample name="Input" className="w-full">
            <Field>
              <FieldLabel htmlFor="ds-disabled">Disabled</FieldLabel>
              <Input id="ds-disabled" disabled value="locked" readOnly />
            </Field>
          </Sample>
        </FieldGroup>
      </StateRow>
      <StateRow label="invalid" className="w-full flex-col items-stretch">
        <FieldGroup className="max-w-sm">
          <Sample name="FieldError" className="w-full">
            <Field data-invalid>
              <FieldLabel htmlFor="ds-invalid">Invalid</FieldLabel>
              <Input id="ds-invalid" aria-invalid placeholder="bad" />
              <FieldError>Need a valid amount</FieldError>
            </Field>
          </Sample>
        </FieldGroup>
      </StateRow>
      <StateRow label="horizontal" className="w-full flex-col items-stretch">
        <FieldGroup className="max-w-sm">
          <Sample name="Field" className="w-full">
            <Field orientation="horizontal">
              <FieldLabel htmlFor="ds-horizontal">Label</FieldLabel>
              <Input id="ds-horizontal" placeholder="value" />
            </Field>
          </Sample>
        </FieldGroup>
      </StateRow>
      <StateRow label="label" className="w-full flex-col items-stretch">
        <Label>
          <span>Standalone label</span>
        </Label>
      </StateRow>
      <StateRow label="textarea" className="w-full flex-col items-stretch">
        <FieldGroup className="max-w-sm">
          <FieldSet>
            <FieldLegend>Note</FieldLegend>
            <FieldDescription>Optional expense note</FieldDescription>
            <Sample name="Textarea" className="w-full">
              <Textarea placeholder="textarea" rows={3} />
            </Sample>
          </FieldSet>
        </FieldGroup>
      </StateRow>
    </Section>
  )
}
