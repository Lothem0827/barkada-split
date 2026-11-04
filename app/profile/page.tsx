"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { ProfileSheet } from "@/components/barkada/profile-sheet"
import { useBarkada } from "@/lib/store"

export default function ProfilePage() {
  const router = useRouter()
  const { state } = useBarkada()

  useEffect(() => {
    if (!state.onboarded) router.replace("/onboarding")
  }, [state.onboarded, router])

  if (!state.onboarded) return null
  return <ProfileSheet />
}
