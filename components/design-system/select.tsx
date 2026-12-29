"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export function SelectPanel() {
  const [method, setMethod] = useState("even")
  const [methodSm, setMethodSm] = useState("even")

  return (
    <Section id="select" title="Select" description="sm · default">
      <InteractiveRow>
        <Sample name="Select">
          <Select
            value={methodSm}
            onValueChange={(value) => value && setMethodSm(value)}
          >
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="even">Even</SelectItem>
              <SelectItem value="item">Item</SelectItem>
              <SelectItem value="exclude">Exclude</SelectItem>
            </SelectContent>
          </Select>
        </Sample>
        <Sample name="Select">
          <Select
            value={method}
            onValueChange={(value) => value && setMethod(value)}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="even">Even</SelectItem>
              <SelectItem value="item">Item</SelectItem>
              <SelectItem value="libre">Libre</SelectItem>
            </SelectContent>
          </Select>
        </Sample>
      </InteractiveRow>
      <StateRow label="disabled">
        <Sample name="Select">
          <Select value="even" disabled>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="even">Even</SelectItem>
            </SelectContent>
          </Select>
        </Sample>
      </StateRow>
    </Section>
  )
}
