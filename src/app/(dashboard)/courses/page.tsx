import { ArrowRight, BookCopy } from "lucide-react";
import Link from "next/link";
import { CourseMark } from "@/components/shared/course-mark";
import { EmptyState } from "@/components/shared/states";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { courses } from "@/features/academic/seed-data";
import { requireActiveProfile } from "@/lib/auth/session";

export const metadata = { title: "Courses" };
export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const profile = await requireActiveProfile();
  const allowedIds = new Set([
    ...profile.courseIds,
    ...profile.teachingCourseIds,
  ]);
  const visibleCourses = profile.roles.includes("ADMIN")
    ? courses
    : courses.filter((course) => allowedIds.has(course.id));

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="BSCS · Semester 5"
        title="Courses"
        description="Syllabi, weekly topics, resources, assignments and teaching information."
        action={
          <Badge variant="neutral">
            <BookCopy aria-hidden="true" size={13} /> {visibleCourses.length}{" "}
            courses
          </Badge>
        }
      />
      {visibleCourses.length ? (
        <section className="course-grid" aria-label="Enrolled courses">
          {visibleCourses.map((course) => (
            <Link
              href={`/courses/${course.id}`}
              key={course.id}
              className="course-card-link"
            >
              <Card className={`course-card tone-surface-${course.color}`}>
                <div className="course-card-top">
                  <CourseMark code={course.code} color={course.color} />
                  <Badge variant="neutral">
                    {course.credits} credit{course.credits === 1 ? "" : "s"}
                  </Badge>
                </div>
                <span>{course.code}</span>
                <h2>{course.title}</h2>
                <p>{course.description}</p>
                <div className="course-progress">
                  <div>
                    <span>Course progress</span>
                    <strong>{course.progress}%</strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${course.progress}%` }} />
                  </div>
                </div>
                <footer>
                  <div>
                    <strong>{course.teacher}</strong>
                    <span>{course.room}</span>
                  </div>
                  <ArrowRight aria-hidden="true" size={19} />
                </footer>
              </Card>
            </Link>
          ))}
        </section>
      ) : (
        <EmptyState
          title="No course enrollment"
          description="Your account is active, but no course enrollment has been assigned. Contact the administrator."
        />
      )}
    </div>
  );
}
