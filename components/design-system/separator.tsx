import { Sample, Section, StateRow } from "@/components/design-system/section"
import { Separator } from "@/components/ui/separator"

export function SeparatorPanel() {
  return (
    <Section id="separator" title="Separator" description="horizontal · vertical">
      <StateRow label="horizontal" className="w-full flex-col items-stretch">
        <Sample name="Separator" className="w-full">
          <div className="flex w-full max-w-sm flex-col gap-2">
            <p className="text-sm">Above</p>
            <Separator />
            <p className="text-sm">Below</p>
          </div>
        </Sample>
      </StateRow>
      <StateRow label="vertical" className="h-8">
        <Sample name="Separator">
          <div className="flex h-8 items-center gap-2">
            <span className="text-sm">Left</span>
            <Separator orientation="vertical" />
            <span className="text-sm">Right</span>
          </div>
        </Sample>
      </StateRow>
    </Section>
  )
}
