import {
  ArrowLeft,
  BookOpen,
  Download,
  FileClock,
  Mail,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseMark } from "@/components/shared/course-mark";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  announcements,
  getAssignments,
  getCourse,
  resources,
} from "@/features/academic/seed-data";
import {
  formatAcademicDate,
  readableCategory,
} from "@/features/academic/presentation";
import { requireCourseProfile } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  await requireCourseProfile(courseId);
  const course = getCourse(courseId);
  if (!course) notFound();
  const courseResources = resources.filter(
    (item) => item.courseId === course.id && !item.archived,
  );
  const courseAssignments = getAssignments().filter(
    (item) => item.courseId === course.id,
  );
  const courseAnnouncements = announcements.filter(
    (item) => item.scope === course.code,
  );
  const activeSyllabus = course.syllabusVersions.find((item) => item.active)!;

  return (
    <div className="page-stack course-detail-page">
      <Link className="back-link" href="/courses">
        <ArrowLeft aria-hidden="true" size={16} /> All courses
      </Link>
      <header className={`course-hero tone-surface-${course.color}`}>
        <CourseMark code={course.code} color={course.color} />
        <div>
          <span>
            {course.code} · {course.credits} credits
          </span>
          <h1>{course.title}</h1>
          <p>{course.description}</p>
        </div>
        <Badge variant="success">{course.progress}% complete</Badge>
      </header>
      <nav className="anchor-nav" aria-label="Course page sections">
        <a href="#overview">Overview</a>
        <a href="#syllabus">Syllabus</a>
        <a href="#topics">Weekly topics</a>
        <a href="#resources">Resources</a>
        <a href="#assignments">Assignments</a>
        <a href="#announcements">Announcements</a>
        <a href="#teacher">Teacher</a>
      </nav>

      <section className="course-detail-grid">
        <Card className="detail-section" id="overview">
          <div className="detail-heading">
            <span className="section-icon">
              <BookOpen aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Overview</h2>
              <p>Your progress through this course</p>
            </div>
          </div>
          <div className="large-progress">
            <strong>{course.progress}%</strong>
            <div className="progress-track">
              <span style={{ width: `${course.progress}%` }} />
            </div>
            <p>
              {course.topics.filter((topic) => topic.completed).length} of{" "}
              {course.topics.length} listed topics completed
            </p>
          </div>
        </Card>

        <Card className="detail-section" id="syllabus">
          <div className="detail-heading">
            <span className="section-icon">
              <FileClock aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Syllabus</h2>
              <p>Active version and history</p>
            </div>
          </div>
          <article className="syllabus-active">
            <div>
              <Badge>Active · v{activeSyllabus.version}</Badge>
              <h3>{activeSyllabus.fileName}</h3>
              <p>
                Uploaded {formatAcademicDate(activeSyllabus.uploadedAt)} by{" "}
                {activeSyllabus.uploader}
              </p>
            </div>
            <Button variant="outline" disabled>
              <Download aria-hidden="true" size={16} /> Phase 4
            </Button>
          </article>
          <div className="version-history">
            {course.syllabusVersions.map((version) => (
              <div key={version.id}>
                <span>Version {version.version}</span>
                <strong>{version.fileName}</strong>
                <small>{formatAcademicDate(version.uploadedAt)}</small>
              </div>
            ))}
          </div>
        </Card>

        <Card className="detail-section full-detail" id="topics">
          <div className="detail-heading">
            <span className="section-icon">
              <BookOpen aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Weekly topics</h2>
              <p>Structured course outline</p>
            </div>
          </div>
          <ol className="topic-list">
            {course.topics.map((topic) => (
              <li
                className={topic.completed ? "completed" : ""}
                key={topic.week}
              >
                <span>{topic.completed ? "✓" : topic.week}</span>
                <div>
                  <small>Week {topic.week}</small>
                  <strong>{topic.title}</strong>
                </div>
                <Badge variant={topic.completed ? "success" : "neutral"}>
                  {topic.completed ? "Completed" : "Upcoming"}
                </Badge>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="detail-section" id="resources">
          <div className="detail-heading">
            <span className="section-icon">
              <BookOpen aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Resources</h2>
              <p>{courseResources.length} available items</p>
            </div>
          </div>
          <div className="detail-list">
            {courseResources.map((resource) => (
              <div key={resource.id}>
                <div>
                  <strong>{resource.title}</strong>
                  <span>
                    {readableCategory(resource.category)} · {resource.fileType}
                  </span>
                </div>
                <Badge variant="neutral">{resource.size}</Badge>
              </div>
            ))}
          </div>
        </Card>

        <Card className="detail-section" id="assignments">
          <div className="detail-heading">
            <span className="section-icon">
              <FileClock aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Assignments</h2>
              <p>Published work</p>
            </div>
          </div>
          <div className="detail-list">
            {courseAssignments.length ? (
              courseAssignments.map((assignment) => (
                <div key={assignment.id}>
                  <div>
                    <strong>{assignment.title}</strong>
                    <span>
                      Due {formatAcademicDate(assignment.deadline)} ·{" "}
                      {assignment.totalMarks} marks
                    </span>
                  </div>
                  <Badge
                    variant={
                      assignment.status === "CLOSED" ? "neutral" : "warning"
                    }
                  >
                    {assignment.status.toLowerCase()}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="detail-empty">
                No assignments published for this course.
              </p>
            )}
          </div>
        </Card>

        <Card className="detail-section" id="announcements">
          <div className="detail-heading">
            <span className="section-icon">
              <BookOpen aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Announcements</h2>
              <p>Course-specific updates</p>
            </div>
          </div>
          <div className="detail-list">
            {courseAnnouncements.length ? (
              courseAnnouncements.map((announcement) => (
                <div key={announcement.id}>
                  <div>
                    <strong>{announcement.title}</strong>
                    <span>
                      {announcement.author} ·{" "}
                      {formatAcademicDate(announcement.publishedAt)}
                    </span>
                  </div>
                  <Badge
                    variant={
                      announcement.priority === "IMPORTANT"
                        ? "warning"
                        : "neutral"
                    }
                  >
                    {announcement.priority.toLowerCase()}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="detail-empty">No course-specific announcements.</p>
            )}
          </div>
        </Card>

        <Card className="detail-section" id="teacher">
          <div className="detail-heading">
            <span className="section-icon">
              <UserRound aria-hidden="true" size={18} />
            </span>
            <div>
              <h2>Teacher information</h2>
              <p>Primary course contact</p>
            </div>
          </div>
          <div className="teacher-card">
            <span className="avatar large" aria-hidden="true">
              {course.teacher
                .split(" ")
                .slice(-2)
                .map((part) => part[0])
                .join("")}
            </span>
            <div>
              <strong>{course.teacher}</strong>
              <span>{course.teacherTitle}</span>
              <a href={`mailto:${course.teacherEmail}`}>
                <Mail aria-hidden="true" size={14} /> {course.teacherEmail}
              </a>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
