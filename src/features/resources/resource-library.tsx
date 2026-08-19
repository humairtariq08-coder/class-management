"use client";

import { Archive, Download, FileText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { CourseMark } from "@/components/shared/course-mark";
import { EmptyState } from "@/components/shared/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { readableCategory } from "@/features/academic/presentation";
import type { ResourceCategory } from "@/features/academic/types";
import type {
  ResourceCourseOption,
  ResourceListItem,
} from "@/features/resources/types";

const categories: Array<ResourceCategory | "ALL"> = [
  "ALL",
  "SYLLABUS",
  "LECTURE_SLIDES",
  "NOTES",
  "LAB_MANUAL",
  "BOOK",
  "PAST_PAPER",
  "ASSIGNMENT_MATERIAL",
  "USEFUL_LINK",
  "OTHER",
];

export function ResourceLibrary({
  courses,
  resources,
}: {
  courses: ResourceCourseOption[];
  resources: ResourceListItem[];
}) {
  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState("ALL");
  const [category, setCategory] = useState<ResourceCategory | "ALL">("ALL");
  const [sort, setSort] = useState<"newest" | "title">("newest");

  const filteredResources = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return resources
      .filter(
        (resource) => courseId === "ALL" || resource.courseId === courseId,
      )
      .filter(
        (resource) => category === "ALL" || resource.category === category,
      )
      .filter(
        (resource) =>
          !normalizedQuery ||
          resource.title.toLowerCase().includes(normalizedQuery),
      )
      .sort((a, b) =>
        sort === "title"
          ? a.title.localeCompare(b.title)
          : b.uploadedAt.localeCompare(a.uploadedAt),
      );
  }, [category, courseId, query, resources, sort]);

  return (
    <>
      <Card className="filter-bar">
        <label className="search-field">
          <span className="sr-only">Search resources</span>
          <Search aria-hidden="true" size={18} />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search notes, slides, manuals…"
          />
        </label>
        <label>
          <span>Course</span>
          <select
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
          >
            <option value="ALL">All courses</option>
            {courses.map((course) => (
              <option value={course.id} key={course.id}>
                {course.code}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Category</span>
          <select
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as ResourceCategory | "ALL")
            }
          >
            <option value="ALL">All categories</option>
            {categories.slice(1).map((item) => (
              <option value={item} key={item}>
                {readableCategory(item)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Sort</span>
          <select
            value={sort}
            onChange={(event) =>
              setSort(event.target.value as "newest" | "title")
            }
          >
            <option value="newest">Newest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
      </Card>

      <p className="result-count" aria-live="polite">
        {filteredResources.length} resource
        {filteredResources.length === 1 ? "" : "s"}
      </p>
      {filteredResources.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No resources found"
          description="Try another course, category, or search term."
        />
      ) : (
        <div className="resource-library-list">
          {filteredResources.map((resource) => {
            const course = courses.find(
              (item) => item.id === resource.courseId,
            );
            if (!course) return null;
            return (
              <Card
                className={
                  resource.archived ? "resource-row archived" : "resource-row"
                }
                key={resource.id}
              >
                <CourseMark code={course.code} color={course.color} />
                <div className="resource-main">
                  <div className="resource-labels">
                    <Badge variant="neutral">
                      {readableCategory(resource.category)}
                    </Badge>
                    {resource.archived ? (
                      <Badge variant="warning">
                        <Archive aria-hidden="true" size={12} /> Archived
                      </Badge>
                    ) : null}
                  </div>
                  <h2>{resource.title}</h2>
                  <p>
                    {course.code} · {resource.fileType} · {resource.size}
                  </p>
                  <small>Uploaded by {resource.uploadedBy}</small>
                </div>
                <span className="file-glyph">
                  <FileText aria-hidden="true" size={20} />
                </span>
                {resource.documentId || resource.externalUrl ? (
                  <Button asChild variant="outline">
                    <a
                      href={
                        resource.documentId
                          ? `/api/storage/documents/${resource.documentId}/download`
                          : resource.externalUrl!
                      }
                      {...(resource.externalUrl
                        ? { target: "_blank", rel: "noreferrer" }
                        : {})}
                    >
                      <Download aria-hidden="true" size={16} /> Download
                    </a>
                  </Button>
                ) : (
                  <Button variant="outline" disabled>
                    <Download aria-hidden="true" size={16} /> Unavailable
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
