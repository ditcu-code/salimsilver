import RootDocument from "@/components/layout/root-document"

export { metadata, viewport } from "@/components/layout/root-document"
export const dynamic = "force-static"

export default function StandaloneLayout({
  children
}: {
  children: React.ReactNode
}) {
  return <RootDocument locale="en">{children}</RootDocument>
}
