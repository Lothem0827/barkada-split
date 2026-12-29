import { useContext, useEffect, useRef, useState } from "react"
import { DocsContext } from "@storybook/addon-docs/blocks"

type StoryEntry = {
  type: string
  id: string
  name: string
  title: string
  importPath: string
  componentPath?: string
}

type OverviewComponent = {
  label: string
  storyId: string
}

function componentLabel(entry: StoryEntry) {
  const file = entry.componentPath
    ?.split("/")
    .pop()
    ?.replace(/\.tsx?$/, "")
  const name = file ?? entry.title.split("/").pop() ?? entry.title
  return name
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

function StoryPreview({ storyId }: { storyId: string }) {
  const context = useContext(DocsContext)
  const elementRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string>()

  useEffect(() => {
    let active = true
    let cleanup: (() => Promise<void>) | undefined

    context
      .loadStory(storyId)
      .then((story) => {
        if (!active || !elementRef.current) return
        cleanup = context.renderStoryToElement(
          story,
          elementRef.current,
          {
            showMain: () => setError(undefined),
            showError: ({ title, description }) =>
              setError(`${title} - ${description}`),
            showException: (exception) => setError(String(exception)),
          },
          { autoplay: false, forceInitialArgs: false }
        )
      })
      .catch((reason) => {
        if (active) setError(String(reason))
      })

    return () => {
      active = false
      if (cleanup) Promise.resolve().then(cleanup)
    }
  }, [context, storyId])

  return (
    <div className="sb-story sb-unstyled">
      {error ? <p className="p-3 text-xs text-destructive">{error}</p> : null}
      <div ref={elementRef} hidden={Boolean(error)} />
    </div>
  )
}

function OverviewCard({ label, storyId }: { label: string; storyId: string }) {
  return (
    <article className="group relative w-[402px] max-w-full overflow-hidden rounded-xl border border-border bg-card text-card-foreground transition-colors hover:border-primary">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground group-hover:text-primary">
          Open
        </span>
      </div>
      <div
        aria-hidden
        className="pointer-events-none overflow-hidden [&_.min-h-screen]:min-h-0!"
      >
        <StoryPreview storyId={storyId} />
      </div>
      <a
        href={`${window.location.pathname.replace(/\/[^/]*$/, "/")}?path=/story/${storyId}`}
        target="_top"
        aria-label={`Open ${label}`}
        className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </article>
  )
}

export function ComponentOverview() {
  const [components, setComponents] = useState<OverviewComponent[]>([])

  useEffect(() => {
    let active = true

    fetch("./index.json")
      .then((response) => response.json())
      .then((index: { entries: Record<string, StoryEntry> }) => {
        if (!active) return
        const byFile = new Map<string, StoryEntry[]>()
        for (const entry of Object.values(index.entries)) {
          if (entry.type !== "story") continue
          const group = byFile.get(entry.importPath) ?? []
          group.push(entry)
          byFile.set(entry.importPath, group)
        }
        const next = Array.from(byFile.values())
          .map(
            (entries) =>
              entries.find((entry) => entry.name === "Default") ?? entries[0]
          )
          .map((entry) => ({
            label: componentLabel(entry),
            storyId: entry.id,
          }))
          .sort((a, b) => a.label.localeCompare(b.label))
        setComponents(next)
      })
      .catch(() => undefined)

    return () => {
      active = false
    }
  }, [])

  return (
    <div className="flex flex-wrap gap-4">
      {components.map((component) => (
        <OverviewCard key={component.storyId} {...component} />
      ))}
    </div>
  )
}
