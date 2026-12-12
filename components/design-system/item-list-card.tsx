import {
  PreviewFrame,
  Sample,
  Section,
  StateRow,
} from "@/components/design-system/section"
import { ItemListCard } from "@/components/ui/item-list-card"

const ITEMS = [
  { id: "choco-tops-1", name: "Choco Tops", cents: 8800 },
  { id: "kandie-milk", name: "Kandie Milk", cents: 5900 },
  { id: "choco-tops-2", name: "Choco Tops", cents: 5000 },
]

const CHIPS = [
  { id: "treat", label: "Treat for Mel", variant: "success" as const },
  { id: "carl", label: "Carl • ₱25" },
  { id: "mel", label: "Mel • ₱25" },
  { id: "pals", label: "Pals • ₱25" },
]

export function ItemListCardPanel() {
  return (
    <Section
      id="item-list-card"
      title="Item list card"
      description="itemized expense summary"
    >
      <StateRow label="itemized">
        <PreviewFrame className="w-full max-w-md border-0 bg-gray-100">
          <Sample name="ItemListCard" className="w-full">
            <ItemListCard items={ITEMS} totalCents={300_00} chips={CHIPS} />
          </Sample>
        </PreviewFrame>
      </StateRow>
    </Section>
  )
}
