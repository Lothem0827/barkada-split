"use client"

import { useState } from "react"
import { CheckIcon, InboxIcon, SearchIcon, StarIcon } from "lucide-react"

import { Section, StateRow } from "@/components/design-system/section"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { Label } from "@/components/ui/label"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const BUTTON_VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
  "brand",
  "inverse",
  "brandLink",
] as const

const BUTTON_SIZES = ["default", "xs", "sm", "lg", "touch", "cta", "dock", "icon"] as const

const BADGE_VARIANTS = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "link",
  "success",
  "owe",
  "owed",
] as const

export function UiGallery() {
  const [amount, setAmount] = useState("250")
  const [checked, setChecked] = useState(true)
  const [switched, setSwitched] = useState(true)
  const [toggled, setToggled] = useState(true)
  const [method, setMethod] = useState("even")
  const [methodLg, setMethodLg] = useState("even")
  const [toggleGroup, setToggleGroup] = useState(["a"])
  const [toggleGroupSm, setToggleGroupSm] = useState(["1"])

  return (
    <>
      <Section id="button" title="Button" description="variants × sizes + disabled / invalid">
        {BUTTON_VARIANTS.map((variant) => (
          <StateRow key={variant} label={variant}>
            {BUTTON_SIZES.map((size) => (
              <Button
                key={size}
                variant={variant}
                size={size}
                className={size === "cta" || size === "dock" ? "max-w-40" : undefined}
              >
                {size === "icon" ? <StarIcon /> : size}
              </Button>
            ))}
          </StateRow>
        ))}
        <StateRow label="states">
          <Button disabled>disabled</Button>
          <Button aria-invalid>aria-invalid</Button>
        </StateRow>
      </Section>

      <Section id="badge" title="Badge">
        <StateRow label="variants">
          {BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </StateRow>
      </Section>

      <Section id="alert" title="Alert">
        <Alert>
          <AlertTitle>Default</AlertTitle>
          <AlertDescription>Trip balance updated.</AlertDescription>
          <AlertAction>
            <Button size="xs" variant="outline">
              OK
            </Button>
          </AlertAction>
        </Alert>
        <Alert variant="destructive">
          <AlertTitle>Destructive</AlertTitle>
          <AlertDescription>Could not save expense.</AlertDescription>
        </Alert>
      </Section>

      <Section id="avatar" title="Avatar">
        <StateRow label="sizes">
          <Avatar size="sm">
            <AvatarFallback>SM</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarFallback>DF</AvatarFallback>
          </Avatar>
          <Avatar size="lg">
            <AvatarImage src="/icon-192.png" alt="" />
            <AvatarFallback>LG</AvatarFallback>
            <AvatarBadge />
          </Avatar>
        </StateRow>
        <StateRow label="group">
          <AvatarGroup>
            <Avatar>
              <AvatarFallback>C</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>M</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>J</AvatarFallback>
            </Avatar>
            <AvatarGroupCount>+2</AvatarGroupCount>
          </AvatarGroup>
        </StateRow>
      </Section>

      <Section id="card" title="Card">
        <Card>
          <CardHeader>
            <CardTitle>Default card</CardTitle>
            <CardDescription>Header, content, footer</CardDescription>
            <CardAction>
              <Button size="xs" variant="ghost">
                Edit
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>Body copy for the card.</CardContent>
          <CardFooter>
            <Button size="sm">Continue</Button>
          </CardFooter>
        </Card>
        <Card size="sm">
          <CardHeader>
            <CardTitle>Small card</CardTitle>
            <CardDescription>size=&quot;sm&quot;</CardDescription>
          </CardHeader>
          <CardContent>Tighter spacing.</CardContent>
        </Card>
      </Section>

      <Section id="checkbox-switch-toggle" title="Checkbox · Switch · Toggle">
        <StateRow label="checkbox">
          <Label className="flex items-center gap-2">
            <Checkbox checked={checked} onCheckedChange={(v) => setChecked(v === true)} />
            checked
          </Label>
          <Label className="flex items-center gap-2">
            <Checkbox checked={false} />
            unchecked
          </Label>
          <Label className="flex items-center gap-2 opacity-50">
            <Checkbox disabled checked />
            disabled
          </Label>
        </StateRow>
        <StateRow label="switch">
          <Switch checked={switched} onCheckedChange={setSwitched} />
          <Switch size="sm" checked={!switched} onCheckedChange={(v) => setSwitched(!v)} />
          <Switch disabled checked />
        </StateRow>
        <StateRow label="toggle">
          <Toggle pressed={toggled} onPressedChange={setToggled}>
            default
          </Toggle>
          <Toggle variant="outline" size="sm" pressed>
            outline sm
          </Toggle>
          <Toggle size="lg" disabled>
            disabled
          </Toggle>
        </StateRow>
        <StateRow label="toggle-group">
          <ToggleGroup value={toggleGroup} onValueChange={setToggleGroup}>
            <ToggleGroupItem value="a">A</ToggleGroupItem>
            <ToggleGroupItem value="b">B</ToggleGroupItem>
            <ToggleGroupItem value="c">C</ToggleGroupItem>
          </ToggleGroup>
          <ToggleGroup variant="outline" size="sm" value={toggleGroupSm} onValueChange={setToggleGroupSm}>
            <ToggleGroupItem value="1">1</ToggleGroupItem>
            <ToggleGroupItem value="2">2</ToggleGroupItem>
          </ToggleGroup>
        </StateRow>
      </Section>

      <Section id="input-field" title="Input · Textarea · Field · Label">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="ds-input">Default</FieldLabel>
            <Input id="ds-input" placeholder="₱0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="ds-disabled">Disabled</FieldLabel>
            <Input id="ds-disabled" disabled value="locked" />
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="ds-invalid">Invalid</FieldLabel>
            <Input id="ds-invalid" aria-invalid placeholder="bad" />
            <FieldError>Need a valid amount</FieldError>
          </Field>
          <Field orientation="horizontal">
            <FieldLabel>Horizontal</FieldLabel>
            <Input placeholder="value" />
          </Field>
          <FieldSet>
            <FieldLegend>Note</FieldLegend>
            <FieldDescription>Optional expense note</FieldDescription>
            <Textarea placeholder="textarea" rows={3} />
          </FieldSet>
        </FieldGroup>
      </Section>

      <Section id="input-group" title="InputGroup">
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <InputGroupText>₱</InputGroupText>
          </InputGroupAddon>
          <InputGroupInput placeholder="0.00" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="xs">Clear</InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput placeholder="Search" />
        </InputGroup>
      </Section>

      <Section id="select" title="Select">
        <StateRow label="sizes">
          <Select value={method} onValueChange={(value) => value && setMethod(value)}>
            <SelectTrigger size="sm" className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="even">Even</SelectItem>
              <SelectItem value="item">Item</SelectItem>
              <SelectItem value="exclude">Exclude</SelectItem>
            </SelectContent>
          </Select>
          <Select value={methodLg} onValueChange={(value) => value && setMethodLg(value)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="even">Even</SelectItem>
              <SelectItem value="item">Item</SelectItem>
              <SelectItem value="libre">Libre</SelectItem>
            </SelectContent>
          </Select>
        </StateRow>
      </Section>

      <Section id="tabs" title="Tabs">
        <Tabs defaultValue="a">
          <TabsList variant="default">
            <TabsTrigger value="a">Gastos</TabsTrigger>
            <TabsTrigger value="b">Hatian</TabsTrigger>
            <TabsTrigger value="c" disabled>
              Locked
            </TabsTrigger>
          </TabsList>
          <TabsContent value="a">Default list</TabsContent>
          <TabsContent value="b">Second panel</TabsContent>
        </Tabs>
        <Tabs defaultValue="x">
          <TabsList variant="line">
            <TabsTrigger value="x">Line A</TabsTrigger>
            <TabsTrigger value="y">Line B</TabsTrigger>
          </TabsList>
          <TabsContent value="x">Line variant</TabsContent>
          <TabsContent value="y">Line B panel</TabsContent>
        </Tabs>
      </Section>

      <Section id="item" title="Item">
        <ItemGroup>
          <Item variant="default">
            <ItemMedia variant="icon">
              <InboxIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>Default</ItemTitle>
              <ItemDescription>With icon media</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button size="xs" variant="ghost">
                Open
              </Button>
            </ItemActions>
          </Item>
          <Item variant="outline" size="sm">
            <ItemMedia variant="default">
              <CheckIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>Outline sm</ItemTitle>
              <ItemDescription>Compact row</ItemDescription>
            </ItemContent>
          </Item>
          <Item variant="muted" size="xs">
            <ItemContent>
              <ItemTitle>Muted xs</ItemTitle>
            </ItemContent>
          </Item>
        </ItemGroup>
      </Section>

      <Section id="empty" title="Empty">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <InboxIcon />
            </EmptyMedia>
            <EmptyTitle>No gastos yet</EmptyTitle>
            <EmptyDescription>Add the first expense for this lakad.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button size="sm">Add expense</Button>
          </EmptyContent>
        </Empty>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="default">
              <StarIcon className="size-8 text-muted-foreground" />
            </EmptyMedia>
            <EmptyTitle>Default media</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </Section>

      <Section id="progress" title="Progress">
        <Progress value={0}>
          <ProgressLabel>0%</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Progress value={40}>
          <ProgressLabel>40%</ProgressLabel>
          <ProgressValue />
        </Progress>
        <Progress value={100}>
          <ProgressLabel>100%</ProgressLabel>
          <ProgressValue />
        </Progress>
      </Section>

      <Section id="separator" title="Separator">
        <StateRow label="horizontal" className="w-full flex-col items-stretch">
          <p className="text-sm">Above</p>
          <Separator />
          <p className="text-sm">Below</p>
        </StateRow>
        <StateRow label="vertical" className="h-8">
          <span className="text-sm">Left</span>
          <Separator orientation="vertical" />
          <span className="text-sm">Right</span>
        </StateRow>
      </Section>

      <Section id="drawer-dialog" title="Drawer · AlertDialog">
        <StateRow label="overlays">
          <Drawer>
            <DrawerTrigger render={<Button variant="outline" />}>Open drawer</DrawerTrigger>
            <DrawerContent className="mx-auto">
              <DrawerHeader>
                <DrawerTitle>Sample drawer</DrawerTitle>
                <DrawerDescription>Swipe or close to dismiss.</DrawerDescription>
              </DrawerHeader>
              <div className="px-4 py-3 text-sm">Drawer body</div>
              <DrawerFooter>
                <DrawerClose render={<Button size="cta" variant="outline" />}>Close</DrawerClose>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
          <AlertDialog>
            <AlertDialogTrigger render={<Button variant="destructive" />}>
              Open alert dialog
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete expense?</AlertDialogTitle>
                <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </StateRow>
      </Section>

      <Section id="toast" title="Toast">
        <StateRow label="types">
          {(
            [
              ["success", "Saved"],
              ["info", "Heads up"],
              ["warning", "Almost"],
              ["error", "Failed"],
              ["loading", "Working…"],
            ] as const
          ).map(([type, title]) => (
            <Button
              key={type}
              size="sm"
              variant="outline"
              onClick={() => toast.add({ type, title, timeout: type === "loading" ? 2500 : 1800 })}
            >
              {type}
            </Button>
          ))}
        </StateRow>
      </Section>
    </>
  )
}
