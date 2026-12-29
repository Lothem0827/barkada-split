import { DesignIcon } from "@/components/design-system/icons"
import { Sample, Section, StateRow } from "@/components/design-system/section"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Button } from "@/components/ui/button"

export function EmptyPanel() {
  return (
    <Section id="empty" title="Empty" description="icon · default media">
      <StateRow label="icon" className="w-full flex-col items-stretch">
        <Sample name="Empty" className="w-full">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <DesignIcon name="expenses" />
              </EmptyMedia>
              <EmptyTitle>No gastos yet</EmptyTitle>
              <EmptyDescription>
                Add the first expense for this lakad.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm">Add expense</Button>
            </EmptyContent>
          </Empty>
        </Sample>
      </StateRow>
      <StateRow label="default media" className="w-full flex-col items-stretch">
        <Sample name="Empty" className="w-full">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="default">
                <DesignIcon name="search" className="size-8 text-muted-foreground" />
              </EmptyMedia>
              <EmptyTitle>No matching expenses</EmptyTitle>
            </EmptyHeader>
          </Empty>
        </Sample>
      </StateRow>
    </Section>
  )
}
