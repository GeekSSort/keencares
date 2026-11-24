"use client"

import ErrorScreen from "@modules/common/components/error-screen"

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <ErrorScreen error={error} retry={retry} compact />
}
