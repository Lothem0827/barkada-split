import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert"
import { Sample, Section, StateRow } from "@/components/design-system/section"
import { Button } from "@/components/ui/button"

export function AlertPanel() {
  return (
    <Section
      id="alert"
      title="Alert"
      description="default · destructive · success · warning"
    >
      <StateRow label="default" className="w-full flex-col items-stretch">
        <Sample name="Alert" className="w-full">
          <Alert>
            <AlertTitle>Default</AlertTitle>
            <AlertDescription>Trip balance updated.</AlertDescription>
            <AlertAction>
              <Button size="sm" variant="outline">
                OK
              </Button>
            </AlertAction>
          </Alert>
        </Sample>
      </StateRow>
      <StateRow label="destructive" className="w-full flex-col items-stretch">
        <Sample name="Alert" className="w-full">
          <Alert variant="destructive">
            <AlertTitle>Destructive</AlertTitle>
            <AlertDescription>Could not save expense.</AlertDescription>
          </Alert>
        </Sample>
      </StateRow>
      <StateRow label="success" className="w-full flex-col items-stretch">
        <Sample name="Alert" className="w-full">
          <Alert className="border-transparent bg-alert-success text-alert-success-foreground">
            <AlertTitle>Success</AlertTitle>
            <AlertDescription className="text-alert-success-foreground">
              Expense saved and shared with the group.
            </AlertDescription>
          </Alert>
        </Sample>
      </StateRow>
      <StateRow label="warning" className="w-full flex-col items-stretch">
        <Sample name="Alert" className="w-full">
          <Alert className="border-transparent bg-alert-warning text-alert-warning-foreground">
            <AlertTitle>Warning</AlertTitle>
            <AlertDescription className="text-alert-warning-foreground">
              Some members have not settled yet.
            </AlertDescription>
          </Alert>
        </Sample>
      </StateRow>
    </Section>
  )
}
