import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Sample, Section, StateRow } from "@/components/design-system/section"
import { Button } from "@/components/ui/button"

export function CardPanel() {
  return (
    <Section id="card" title="Card" description="default · sm">
      <StateRow label="default" className="w-full flex-col items-stretch">
        <Sample name="Card" className="w-full">
          <Card>
            <CardHeader>
              <CardTitle>Default card</CardTitle>
              <CardDescription>Header, content, footer</CardDescription>
              <CardAction>
                <Button size="sm" variant="ghost">
                  Edit
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>Body copy for the card.</CardContent>
            <CardFooter>
              <Button size="sm">Continue</Button>
            </CardFooter>
          </Card>
        </Sample>
      </StateRow>
      <StateRow label="sm" className="w-full flex-col items-stretch">
        <Sample name="Card" className="w-full">
          <Card size="sm">
            <CardHeader>
              <CardTitle>Small card</CardTitle>
              <CardDescription>size=&quot;sm&quot;</CardDescription>
            </CardHeader>
            <CardContent>Tighter spacing.</CardContent>
          </Card>
        </Sample>
      </StateRow>
    </Section>
  )
}
