import { Library } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { courses, resources } from "@/features/academic/seed-data";
import { ResourceLibrary } from "@/features/resources/resource-library";

export const metadata = { title: "Resources" };

export default function ResourcesPage() {
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Course library"
        title="Resources"
        description="Find syllabi, notes, slides, lab manuals, past papers and assignment material."
        action={
          <Badge variant="neutral">
            <Library aria-hidden="true" size={13} />{" "}
            {resources.filter((item) => !item.archived).length} active files
          </Badge>
        }
      />
      <ResourceLibrary courses={courses} resources={resources} />
    </div>
  );
}
