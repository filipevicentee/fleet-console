// Page body inside the content card, until each section is built.
export default function PagePlaceholder({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-2.5 p-6">
      <h1 className="text-xl text-text-1">{title}</h1>
    </div>
  )
}
