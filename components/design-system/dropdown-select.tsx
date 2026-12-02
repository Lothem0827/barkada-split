import { Sample, Section, StateRow, PreviewFrame } from "@/components/design-system/section"
import { DropdownSelect } from "@/components/ui/dropdown-select"

export function DropdownSelectPanel() {
  return (
    <Section id="dropdown-select" title="Dropdown select" description="closed pill">
      <StateRow label="default">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="DropdownSelect">
            <DropdownSelect />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
