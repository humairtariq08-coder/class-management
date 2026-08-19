export type CourseColor =
  "indigo" | "cyan" | "emerald" | "amber" | "rose" | "violet";

export type ClassType = "LECTURE" | "LAB";

export type Weekday =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export type ScheduleExceptionType =
  | "CANCELLED"
  | "RESCHEDULED"
  | "ROOM_CHANGED"
  | "EXTRA_CLASS"
  | "ONLINE_CLASS"
  | "TEACHER_CHANGED";

export type SubmissionState =
  | "NOT_SUBMITTED"
  | "UPLOADING"
  | "SUBMITTED"
  | "RESUBMITTED"
  | "LATE"
  | "GRADED"
  | "RETURNED"
  | "FAILED";

export type ResourceCategory =
  | "SYLLABUS"
  | "LECTURE_SLIDES"
  | "NOTES"
  | "LAB_MANUAL"
  | "BOOK"
  | "PAST_PAPER"
  | "ASSIGNMENT_MATERIAL"
  | "USEFUL_LINK"
  | "OTHER";

export interface StudentProfile {
  name: string;
  registrationNumber: string;
  program: string;
  semester: string;
  section: string;
  email: string;
  role: "STUDENT";
}

export interface SyllabusVersion {
  id: string;
  version: number;
  fileName: string;
  uploadedAt: string;
  uploader: string;
  active: boolean;
}

export interface SyllabusTopic {
  week: number;
  title: string;
  completed: boolean;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  description: string;
  teacher: string;
  teacherTitle: string;
  teacherEmail: string;
  room: string;
  credits: number;
  progress: number;
  color: CourseColor;
  syllabusVersions: SyllabusVersion[];
  topics: SyllabusTopic[];
}

export interface ScheduleEntry {
  id: string;
  courseId: string;
  weekday: Weekday;
  startTime: string;
  endTime: string;
  room: string;
  teacher: string;
  type: ClassType;
}

export interface ScheduleException {
  id: string;
  originalScheduleId: string | null;
  affectedDate: string;
  type: ScheduleExceptionType;
  newDate?: string;
  newStartTime?: string;
  newEndTime?: string;
  newRoom?: string;
  newTeacher?: string;
  courseId?: string;
  reason: string;
  creator: string;
  createdAt: string;
  notificationState: "SENT" | "PENDING";
}

export interface ScheduleOccurrence extends ScheduleEntry {
  date: string;
  exception?: ScheduleException;
  effectiveStartTime: string;
  effectiveEndTime: string;
  effectiveRoom: string;
  effectiveTeacher: string;
  status: "SCHEDULED" | ScheduleExceptionType;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description: string;
  publishedAt: string;
  deadline: string;
  totalMarks: number;
  status: "PUBLISHED" | "CLOSED";
  submissionState: SubmissionState;
  lateAllowed: boolean;
  lateDeadline?: string;
  allowedFormats: string[];
}

export interface Resource {
  id: string;
  courseId: string;
  title: string;
  category: ResourceCategory;
  fileType: string;
  size: string;
  uploadedAt: string;
  uploadedBy: string;
  archived: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  author: string;
  scope: string;
  publishedAt: string;
  pinned: boolean;
  read: boolean;
}
