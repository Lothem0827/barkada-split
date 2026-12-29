"use client"

import { useState } from "react"

import {
  InteractiveRow,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

export function SelectionControlsPanel() {
  const [checked, setChecked] = useState(true)
  const [switched, setSwitched] = useState(true)
  const [toggled, setToggled] = useState(true)
  const [group, setGroup] = useState(["a"])
  const [groupSm, setGroupSm] = useState(["1"])

  return (
    <Section
      id="checkbox-switch-toggle"
      title="Checkbox · Switch · Toggle · ToggleGroup"
      description="interactive · sizes · variants · disabled"
    >
      <InteractiveRow>
        <Sample name="Checkbox">
          <Label>
            <Checkbox
              checked={checked}
              onCheckedChange={(value) => setChecked(value === true)}
            />
            checked
          </Label>
        </Sample>
      </InteractiveRow>
      <InteractiveRow>
        <Sample name="Switch">
          <Switch checked={switched} onCheckedChange={setSwitched} />
        </Sample>
      </InteractiveRow>
      <InteractiveRow>
        <Sample name="Toggle">
          <Toggle pressed={toggled} onPressedChange={setToggled}>
            pinned
          </Toggle>
        </Sample>
      </InteractiveRow>
      <InteractiveRow>
        <Sample name="ToggleGroup">
          <ToggleGroup value={group} onValueChange={setGroup}>
            <ToggleGroupItem value="a">A</ToggleGroupItem>
            <ToggleGroupItem value="b">B</ToggleGroupItem>
            <ToggleGroupItem value="c">C</ToggleGroupItem>
          </ToggleGroup>
        </Sample>
      </InteractiveRow>
      <StateRow label="checkbox">
        <Sample name="Checkbox">
          <Checkbox checked={false} aria-label="unchecked" />
        </Sample>
        <Sample name="Checkbox">
          <Checkbox disabled checked aria-label="disabled checked" />
        </Sample>
        <Sample name="Checkbox">
          <Checkbox disabled aria-label="disabled" />
        </Sample>
      </StateRow>
      <StateRow label="switch">
        <Sample name="Switch">
          <Switch checked={false} aria-label="off" />
        </Sample>
        <Sample name="Switch">
          <Switch size="sm" checked aria-label="small" />
        </Sample>
        <Sample name="Switch">
          <Switch disabled checked aria-label="disabled" />
        </Sample>
      </StateRow>
      <StateRow label="toggle">
        <Sample name="Toggle">
          <Toggle variant="outline" size="sm" pressed>
            outline sm
          </Toggle>
        </Sample>
        <Sample name="Toggle">
          <Toggle size="lg">lg</Toggle>
        </Sample>
        <Sample name="Toggle">
          <Toggle size="lg" disabled>
            disabled
          </Toggle>
        </Sample>
      </StateRow>
      <StateRow label="toggle-group">
        <Sample name="ToggleGroup">
          <ToggleGroup
            variant="outline"
            size="sm"
            value={groupSm}
            onValueChange={setGroupSm}
          >
            <ToggleGroupItem value="1">1</ToggleGroupItem>
            <ToggleGroupItem value="2">2</ToggleGroupItem>
          </ToggleGroup>
        </Sample>
      </StateRow>
    </Section>
  )
}
