"use client"

import { InteractiveRow, Sample, Section, StateRow } from "@/components/design-system/section"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export function TabsPanel() {
  return (
    <Section id="tabs" title="Tabs" description="default · line">
      <InteractiveRow className="w-full flex-col items-stretch">
        <Sample name="Tabs" className="w-full">
          <Tabs defaultValue="a">
            <TabsList>
              <TabsTrigger value="a">Gastos</TabsTrigger>
              <TabsTrigger value="b">Hatian</TabsTrigger>
              <TabsTrigger value="c" disabled>
                Locked
              </TabsTrigger>
            </TabsList>
            <TabsContent value="a">Default list</TabsContent>
            <TabsContent value="b">Second panel</TabsContent>
          </Tabs>
        </Sample>
      </InteractiveRow>
      <StateRow label="line" className="w-full flex-col items-stretch">
        <Sample name="Tabs" className="w-full">
          <Tabs defaultValue="x">
            <TabsList variant="line">
              <TabsTrigger value="x">Line A</TabsTrigger>
              <TabsTrigger value="y">Line B</TabsTrigger>
            </TabsList>
            <TabsContent value="x">Line variant</TabsContent>
            <TabsContent value="y">Line B panel</TabsContent>
          </Tabs>
        </Sample>
      </StateRow>
    </Section>
  )
}
