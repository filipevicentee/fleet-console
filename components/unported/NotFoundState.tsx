import PageTitleBreadcrumbs from "./PageTitleBreadcrumbs";
import EmptyState from "./EmptyState";

export default function NotFoundState({ title, message, icon }: { title: string; message: string; icon: React.ReactNode }) {
  return (
    <div className="p-4 sm:p-6 min-h-full bg-bg-color transition">
      <div className="flex flex-col gap-4 w-full">
        <PageTitleBreadcrumbs title={title} />
        <EmptyState bordered icon={icon} title={`${title} inválido`} description={message} />
      </div>
    </div>
  );
}