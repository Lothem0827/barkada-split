import { PreviewFrame, Sample, Section, StateRow } from "@/components/design-system/section"
import { GreetingBlock } from "@/components/ui/greeting-block"

export function GreetingBlockPanel() {
  return (
    <Section
      id="greeting-block"
      title="Greeting block"
      description="avatar · good morning · name"
    >
      <StateRow label="default">
        <PreviewFrame className="border-0 bg-surface">
          <Sample name="GreetingBlock">
            <GreetingBlock name="Mel Rose" />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
