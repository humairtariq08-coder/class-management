import type { CourseColor, SubmissionState } from "@/features/academic/types";

export type AssignmentSubmissionView = {
  id: string;
  slug: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  courseColor: CourseColor;
  title: string;
  description: string;
  deadline: string;
  totalMarks: number;
  status: "PUBLISHED" | "CLOSED";
  lateAllowed: boolean;
  lateDeadline: string | null;
  allowedFormats: string[];
  maxFileSizeBytes: number;
  multipleFilesAllowed: boolean;
  resubmissionAllowed: boolean;
  maxVersions: number;
  canSubmit: boolean;
  submission: {
    id: string;
    state: SubmissionState;
    activeVersion: number;
    submittedAt: string;
    latestReceiptId: string | null;
    grade: number | null;
    feedback: string | null;
    gradedAt: string | null;
  } | null;
};

export type TeacherSubmissionView = {
  assignmentId: string;
  assignmentTitle: string;
  courseCode: string;
  submissionId: string;
  studentName: string;
  registrationNumber: string | null;
  state: SubmissionState;
  submittedAt: string | null;
  activeVersion: number | null;
  receiptId: string | null;
  isLate: boolean;
  fileCount: number;
  totalBytes: number;
  totalMarks: number;
  grade: number | null;
  feedback: string | null;
  canGrade: boolean;
};

export type AssignmentSubmissionPageData = {
  assignments: AssignmentSubmissionView[];
  teacherSubmissions: TeacherSubmissionView[];
  reviewAssignments: Array<{ id: string; label: string }>;
};

export type SubmissionReceiptView = {
  receiptId: string;
  submissionId: string;
  student: {
    id: string;
    name: string;
    registrationNumber: string | null;
  };
  assignment: {
    id: string;
    title: string;
    courseCode: string;
  };
  version: number;
  submittedAt: string;
  timing: "ON_TIME" | "LATE";
  files: Array<{
    documentId: string;
    originalName: string;
    contentType: string;
    sizeBytes: number;
    checksumSha256: string | null;
  }>;
};
