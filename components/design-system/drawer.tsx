"use client"

import { InteractiveRow, Sample, Section } from "@/components/design-system/section"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

export function DrawerPanel() {
  return (
    <Section id="drawer" title="Drawer" description="bottom sheet">
      <InteractiveRow>
        <Sample name="Drawer">
          <Drawer>
            <DrawerTrigger render={<Button variant="outline" />}>
              Open drawer
            </DrawerTrigger>
            <DrawerContent className="mx-auto">
              <DrawerHeader>
                <DrawerTitle>Sample drawer</DrawerTitle>
                <DrawerDescription>Swipe or close to dismiss.</DrawerDescription>
              </DrawerHeader>
              <div className="px-4 py-3 text-sm">Drawer body</div>
              <DrawerFooter>
                <DrawerClose render={<Button className="w-full" size="lg" variant="outline" />}>
                  Close
                </DrawerClose>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
        </Sample>
      </InteractiveRow>
    </Section>
  )
}
