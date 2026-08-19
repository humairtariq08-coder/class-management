import { Library } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { FileUploader } from "@/components/storage/file-uploader";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { courses, resources } from "@/features/academic/seed-data";
import { ResourceLibrary } from "@/features/resources/resource-library";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { isR2Configured } from "@/lib/r2/environment";
import { getResourcePageData } from "@/server/repositories/resources";

export const metadata = { title: "Resources" };

export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const profile = await requireActiveProfile();
  const persistentData = isDatabaseConfigured()
    ? await getResourcePageData(getDatabase(), profile.id)
    : null;
  const data = persistentData ?? {
    courses,
    resources: resources.map((resource) => ({
      ...resource,
      documentId: null,
      externalUrl: null,
    })),
    uploadCourseIds: [] as string[],
  };
  const uploadIds = new Set(data.uploadCourseIds);
  const uploadCourses = data.courses.filter((course) =>
    uploadIds.has(course.id),
  );
  const canManageResources = profile.roles.some((role) =>
    ["CR", "TEACHER", "ADMIN"].includes(role),
  );
  const storageConfigured = isDatabaseConfigured() && isR2Configured();
  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Course library"
        title="Resources"
        description="Find syllabi, notes, slides, lab manuals, past papers and assignment material."
        action={
          <Badge variant="neutral">
            <Library aria-hidden="true" size={13} />{" "}
            {data.resources.filter((item) => !item.archived).length} active
            files
          </Badge>
        }
      />
      {canManageResources && storageConfigured && uploadCourses.length ? (
        <FileUploader courses={uploadCourses} />
      ) : canManageResources && !storageConfigured ? (
        <Card className="empty-state">
          <h2>Private storage not configured</h2>
          <p>
            Add the server-only R2 variables and database connection in Vercel
            before uploading course files.
          </p>
        </Card>
      ) : null}
      <ResourceLibrary courses={data.courses} resources={data.resources} />
    </div>
  );
}
