import type { CourseColor, ResourceCategory } from "@/features/academic/types";
import type { QuotaState } from "@/features/storage/policy";

export type ResourceCourseOption = {
  id: string;
  code: string;
  title: string;
  color: CourseColor;
};

export type ResourceListItem = {
  id: string;
  courseId: string;
  title: string;
  category: ResourceCategory;
  fileType: string;
  size: string;
  uploadedAt: string;
  uploadedBy: string;
  archived: boolean;
  documentId: string | null;
  externalUrl: string | null;
};

export type CourseStorageUsage = {
  courseId: string;
  usedBytes: number;
  limitBytes: number;
  state: QuotaState;
};
