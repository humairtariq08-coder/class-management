import type { ClassSyncDatabase } from "./connection";
import {
  announcements,
  assignments,
  auditLogs,
  batches,
  classSchedules,
  courseEnrollments,
  courses,
  courseTeachers,
  departments,
  profiles,
  programs,
  resources,
  roles,
  scheduleExceptions,
  sectionMembers,
  sections,
  semesters,
  storageQuotas,
  submissions,
  submissionVersions,
  syllabi,
  syllabusTopics,
  userRoles,
} from "./schema";

export const seedIds = {
  people: {
    admin: "10000000-0000-4000-8000-000000000001",
    cr: "10000000-0000-4000-8000-000000000002",
    teacherA: "10000000-0000-4000-8000-000000000003",
    teacherB: "10000000-0000-4000-8000-000000000004",
    students: [
      "10000000-0000-4000-8000-000000000005",
      "10000000-0000-4000-8000-000000000006",
      "10000000-0000-4000-8000-000000000007",
      "10000000-0000-4000-8000-000000000008",
      "10000000-0000-4000-8000-000000000009",
    ],
  },
  roles: {
    student: "20000000-0000-4000-8000-000000000001",
    cr: "20000000-0000-4000-8000-000000000002",
    teacher: "20000000-0000-4000-8000-000000000003",
    admin: "20000000-0000-4000-8000-000000000004",
  },
  department: "30000000-0000-4000-8000-000000000001",
  program: "30000000-0000-4000-8000-000000000002",
  batch: "30000000-0000-4000-8000-000000000003",
  semester: "30000000-0000-4000-8000-000000000004",
  section: "30000000-0000-4000-8000-000000000005",
  courses: [
    "40000000-0000-4000-8000-000000000001",
    "40000000-0000-4000-8000-000000000002",
    "40000000-0000-4000-8000-000000000003",
    "40000000-0000-4000-8000-000000000004",
    "40000000-0000-4000-8000-000000000005",
  ],
  schedules: [
    "50000000-0000-4000-8000-000000000001",
    "50000000-0000-4000-8000-000000000002",
    "50000000-0000-4000-8000-000000000003",
    "50000000-0000-4000-8000-000000000004",
    "50000000-0000-4000-8000-000000000005",
    "50000000-0000-4000-8000-000000000006",
    "50000000-0000-4000-8000-000000000007",
  ],
  assignments: [
    "70000000-0000-4000-8000-000000000001",
    "70000000-0000-4000-8000-000000000002",
    "70000000-0000-4000-8000-000000000003",
    "70000000-0000-4000-8000-000000000004",
  ],
} as const;

const at = (value: string) => new Date(value);

export async function seedDatabase(db: ClassSyncDatabase): Promise<void> {
  const studentIds = seedIds.people.students;
  const memberIds = [seedIds.people.cr, ...studentIds];

  await db.transaction(async (tx) => {
    await tx
      .insert(profiles)
      .values([
        {
          id: seedIds.people.admin,
          email: "admin@classsync.local",
          fullName: "Ayesha Khan",
          accountState: "ACTIVE",
        },
        {
          id: seedIds.people.cr,
          email: "cr@classsync.local",
          fullName: "Hamza Ahmed",
          registrationNumber: "CS-2024-001",
          accountState: "ACTIVE",
        },
        {
          id: seedIds.people.teacherA,
          email: "sara.iqbal@classsync.local",
          fullName: "Dr. Sara Iqbal",
          accountState: "ACTIVE",
        },
        {
          id: seedIds.people.teacherB,
          email: "usman.ali@classsync.local",
          fullName: "Engr. Usman Ali",
          accountState: "ACTIVE",
        },
        ...studentIds.map((id, index) => ({
          id,
          email: `student${index + 1}@classsync.local`,
          fullName: [
            "Fatima Noor",
            "Bilal Raza",
            "Mariam Siddiqui",
            "Ali Hassan",
            "Zainab Malik",
          ][index]!,
          registrationNumber: `CS-2024-00${index + 2}`,
          accountState: "ACTIVE" as const,
        })),
      ])
      .onConflictDoNothing();

    await tx
      .insert(roles)
      .values([
        { id: seedIds.roles.student, code: "STUDENT", name: "Student" },
        {
          id: seedIds.roles.cr,
          code: "CR",
          name: "Class Representative",
        },
        { id: seedIds.roles.teacher, code: "TEACHER", name: "Teacher" },
        { id: seedIds.roles.admin, code: "ADMIN", name: "Administrator" },
      ])
      .onConflictDoNothing();

    await tx
      .insert(userRoles)
      .values([
        {
          profileId: seedIds.people.admin,
          roleId: seedIds.roles.admin,
          assignedBy: seedIds.people.admin,
        },
        {
          profileId: seedIds.people.cr,
          roleId: seedIds.roles.student,
          assignedBy: seedIds.people.admin,
        },
        {
          profileId: seedIds.people.cr,
          roleId: seedIds.roles.cr,
          assignedBy: seedIds.people.admin,
        },
        {
          profileId: seedIds.people.teacherA,
          roleId: seedIds.roles.teacher,
          assignedBy: seedIds.people.admin,
        },
        {
          profileId: seedIds.people.teacherB,
          roleId: seedIds.roles.teacher,
          assignedBy: seedIds.people.admin,
        },
        ...studentIds.map((profileId) => ({
          profileId,
          roleId: seedIds.roles.student,
          assignedBy: seedIds.people.admin,
        })),
      ])
      .onConflictDoNothing();

    await tx
      .insert(departments)
      .values({
        id: seedIds.department,
        code: "CS",
        name: "Computer Science",
      })
      .onConflictDoNothing();
    await tx
      .insert(programs)
      .values({
        id: seedIds.program,
        departmentId: seedIds.department,
        code: "BSCS",
        name: "Bachelor of Science in Computer Science",
      })
      .onConflictDoNothing();
    await tx
      .insert(batches)
      .values({
        id: seedIds.batch,
        programId: seedIds.program,
        label: "Fall 2024",
        startYear: 2024,
      })
      .onConflictDoNothing();
    await tx
      .insert(semesters)
      .values({
        id: seedIds.semester,
        batchId: seedIds.batch,
        number: 5,
        name: "Semester 5",
        state: "ACTIVE",
        startsOn: "2026-07-27",
        endsOn: "2026-12-18",
      })
      .onConflictDoNothing();
    await tx
      .insert(sections)
      .values({
        id: seedIds.section,
        semesterId: seedIds.semester,
        name: "A",
        timezone: "Asia/Karachi",
      })
      .onConflictDoNothing();

    await tx
      .insert(sectionMembers)
      .values(
        memberIds.map((profileId) => ({
          sectionId: seedIds.section,
          profileId,
          isRepresentative: profileId === seedIds.people.cr,
        })),
      )
      .onConflictDoNothing();

    const courseRows = [
      [
        "data-structures",
        "CS-301",
        "Data Structures",
        "DS",
        4,
        "indigo",
        "C-201",
      ],
      [
        "database-systems",
        "CS-305",
        "Database Systems",
        "DB",
        4,
        "cyan",
        "Lab-2",
      ],
      [
        "operating-systems",
        "CS-307",
        "Operating Systems",
        "OS",
        4,
        "emerald",
        "C-204",
      ],
      [
        "computer-networks",
        "CS-309",
        "Computer Networks",
        "CN",
        3,
        "amber",
        "C-202",
      ],
      [
        "software-engineering",
        "CS-311",
        "Software Engineering",
        "SE",
        3,
        "rose",
        "C-203",
      ],
    ] as const;
    await tx
      .insert(courses)
      .values(
        courseRows.map((row, index) => ({
          id: seedIds.courses[index],
          programId: seedIds.program,
          semesterId: seedIds.semester,
          sectionId: seedIds.section,
          slug: row[0],
          code: row[1],
          title: row[2],
          shortTitle: row[3],
          description: `${row[2]} concepts, practice, and assessed coursework.`,
          credits: row[4],
          color: row[5],
          room: row[6],
          progress: 42 + index * 6,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(courseTeachers)
      .values(
        seedIds.courses.map((courseId, index) => ({
          courseId,
          teacherId:
            index < 3 ? seedIds.people.teacherA : seedIds.people.teacherB,
        })),
      )
      .onConflictDoNothing();
    await tx
      .insert(courseEnrollments)
      .values(
        seedIds.courses.flatMap((courseId) =>
          memberIds.map((studentId) => ({ courseId, studentId })),
        ),
      )
      .onConflictDoNothing();

    await tx
      .insert(classSchedules)
      .values([
        {
          id: seedIds.schedules[0],
          sectionId: seedIds.section,
          courseId: seedIds.courses[0],
          teacherId: seedIds.people.teacherA,
          weekday: "MONDAY",
          startTime: "09:00",
          endTime: "10:30",
          room: "C-201",
          classType: "LECTURE",
        },
        {
          id: seedIds.schedules[1],
          sectionId: seedIds.section,
          courseId: seedIds.courses[1],
          teacherId: seedIds.people.teacherA,
          weekday: "MONDAY",
          startTime: "11:00",
          endTime: "13:00",
          room: "Lab-2",
          classType: "LAB",
        },
        {
          id: seedIds.schedules[2],
          sectionId: seedIds.section,
          courseId: seedIds.courses[2],
          teacherId: seedIds.people.teacherA,
          weekday: "TUESDAY",
          startTime: "10:00",
          endTime: "11:30",
          room: "C-204",
          classType: "LECTURE",
        },
        {
          id: seedIds.schedules[3],
          sectionId: seedIds.section,
          courseId: seedIds.courses[3],
          teacherId: seedIds.people.teacherB,
          weekday: "WEDNESDAY",
          startTime: "09:00",
          endTime: "10:30",
          room: "C-202",
          classType: "LECTURE",
        },
        {
          id: seedIds.schedules[4],
          sectionId: seedIds.section,
          courseId: seedIds.courses[4],
          teacherId: seedIds.people.teacherB,
          weekday: "THURSDAY",
          startTime: "10:00",
          endTime: "11:30",
          room: "C-203",
          classType: "LECTURE",
        },
        {
          id: seedIds.schedules[5],
          sectionId: seedIds.section,
          courseId: seedIds.courses[0],
          teacherId: seedIds.people.teacherA,
          weekday: "FRIDAY",
          startTime: "08:30",
          endTime: "10:30",
          room: "Lab-1",
          classType: "LAB",
        },
        {
          id: seedIds.schedules[6],
          sectionId: seedIds.section,
          courseId: seedIds.courses[3],
          teacherId: seedIds.people.teacherB,
          weekday: "FRIDAY",
          startTime: "11:00",
          endTime: "12:30",
          room: "C-202",
          classType: "TUTORIAL",
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(scheduleExceptions)
      .values([
        {
          id: "60000000-0000-4000-8000-000000000001",
          originalScheduleId: seedIds.schedules[0],
          sectionId: seedIds.section,
          courseId: seedIds.courses[0],
          affectedDate: "2026-08-17",
          type: "ROOM_CHANGED",
          newRoom: "Auditorium A",
          reason: "Department seminar setup",
          createdBy: seedIds.people.cr,
          notificationState: "SENT",
        },
        {
          id: "60000000-0000-4000-8000-000000000002",
          originalScheduleId: seedIds.schedules[3],
          sectionId: seedIds.section,
          courseId: seedIds.courses[3],
          affectedDate: "2026-08-19",
          type: "CANCELLED",
          reason: "Teacher attending an academic conference",
          createdBy: seedIds.people.cr,
          notificationState: "SENT",
        },
        {
          id: "60000000-0000-4000-8000-000000000003",
          sectionId: seedIds.section,
          courseId: seedIds.courses[1],
          affectedDate: "2026-08-22",
          type: "EXTRA_CLASS",
          newDate: "2026-08-22",
          newStartTime: "10:00",
          newEndTime: "12:00",
          newRoom: "Lab-2",
          reason: "SQL practical preparation",
          createdBy: seedIds.people.teacherA,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(assignments)
      .values([
        {
          id: seedIds.assignments[0],
          courseId: seedIds.courses[0],
          slug: "ds-linked-lists",
          title: "Linked Lists and Complexity",
          description: "Implement and analyse linked-list operations.",
          totalMarks: 25,
          publishAt: at("2026-08-01T04:00:00Z"),
          deadline: at("2026-08-12T18:59:00Z"),
          lateAllowed: true,
          lateDeadline: at("2026-08-14T18:59:00Z"),
          allowedFormats: ["application/pdf", "text/plain"],
          resubmissionAllowed: true,
          maxVersions: 3,
          state: "CLOSED",
          createdBy: seedIds.people.teacherA,
        },
        {
          id: seedIds.assignments[1],
          courseId: seedIds.courses[1],
          slug: "db-normalization",
          title: "Relational Normalization",
          description: "Normalize the supplied schema through BCNF.",
          totalMarks: 20,
          publishAt: at("2026-08-06T04:00:00Z"),
          deadline: at("2026-08-15T18:59:00Z"),
          lateAllowed: true,
          lateDeadline: at("2026-08-18T18:59:00Z"),
          allowedFormats: ["application/pdf"],
          state: "PUBLISHED",
          createdBy: seedIds.people.teacherA,
        },
        {
          id: seedIds.assignments[2],
          courseId: seedIds.courses[2],
          slug: "os-scheduling",
          title: "CPU Scheduling Simulation",
          description: "Compare FCFS, SJF, and round-robin scheduling.",
          totalMarks: 30,
          publishAt: at("2026-08-08T04:00:00Z"),
          deadline: at("2026-08-21T18:59:00Z"),
          allowedFormats: ["application/zip", "application/pdf"],
          multipleFilesAllowed: true,
          state: "PUBLISHED",
          createdBy: seedIds.people.teacherA,
        },
        {
          id: seedIds.assignments[3],
          courseId: seedIds.courses[4],
          slug: "se-requirements",
          title: "Requirements Specification",
          description: "Prepare an SRS for the semester project.",
          totalMarks: 40,
          publishAt: at("2026-08-14T04:00:00Z"),
          deadline: at("2026-08-28T18:59:00Z"),
          allowedFormats: ["application/pdf"],
          state: "PUBLISHED",
          createdBy: seedIds.people.teacherB,
        },
      ])
      .onConflictDoNothing();

    const sampleStudent = studentIds[0];
    await tx
      .insert(submissions)
      .values([
        {
          id: "80000000-0000-4000-8000-000000000001",
          assignmentId: seedIds.assignments[0],
          studentId: sampleStudent,
          state: "GRADED",
          activeVersion: 2,
          submittedAt: at("2026-08-11T13:20:00Z"),
          grade: 22,
          feedback: "Clear analysis and correct implementation.",
          gradedBy: seedIds.people.teacherA,
          gradedAt: at("2026-08-13T07:00:00Z"),
        },
        {
          id: "80000000-0000-4000-8000-000000000002",
          assignmentId: seedIds.assignments[1],
          studentId: sampleStudent,
          state: "LATE",
          activeVersion: 1,
          submittedAt: at("2026-08-16T08:15:00Z"),
        },
        {
          id: "80000000-0000-4000-8000-000000000003",
          assignmentId: seedIds.assignments[2],
          studentId: sampleStudent,
          state: "SUBMITTED",
          activeVersion: 1,
          submittedAt: at("2026-08-15T10:00:00Z"),
        },
        {
          id: "80000000-0000-4000-8000-000000000004",
          assignmentId: seedIds.assignments[3],
          studentId: sampleStudent,
          state: "NOT_SUBMITTED",
        },
      ])
      .onConflictDoNothing();
    await tx
      .insert(submissionVersions)
      .values([
        {
          id: "81000000-0000-4000-8000-000000000001",
          submissionId: "80000000-0000-4000-8000-000000000001",
          version: 1,
          note: "Initial submission",
          submittedAt: at("2026-08-10T12:00:00Z"),
        },
        {
          id: "81000000-0000-4000-8000-000000000002",
          submissionId: "80000000-0000-4000-8000-000000000001",
          version: 2,
          note: "Corrected complexity table",
          submittedAt: at("2026-08-11T13:20:00Z"),
        },
        {
          id: "81000000-0000-4000-8000-000000000003",
          submissionId: "80000000-0000-4000-8000-000000000002",
          version: 1,
          note: "Late submission",
          submittedAt: at("2026-08-16T08:15:00Z"),
          isLate: true,
        },
        {
          id: "81000000-0000-4000-8000-000000000004",
          submissionId: "80000000-0000-4000-8000-000000000003",
          version: 1,
          note: "Simulation and report",
          submittedAt: at("2026-08-15T10:00:00Z"),
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(announcements)
      .values([
        {
          id: "90000000-0000-4000-8000-000000000001",
          sectionId: seedIds.section,
          title: "Semester timetable published",
          body: "The weekly timetable is now available in ClassSync.",
          priority: "IMPORTANT",
          pinned: true,
          publishedAt: at("2026-07-25T07:00:00Z"),
          createdBy: seedIds.people.cr,
        },
        {
          id: "90000000-0000-4000-8000-000000000002",
          sectionId: seedIds.section,
          courseId: seedIds.courses[0],
          title: "Data Structures room change",
          body: "Monday's lecture will be held in Auditorium A.",
          priority: "URGENT",
          publishedAt: at("2026-08-15T09:00:00Z"),
          createdBy: seedIds.people.cr,
        },
        {
          id: "90000000-0000-4000-8000-000000000003",
          sectionId: seedIds.section,
          courseId: seedIds.courses[1],
          title: "Database practical",
          body: "Bring your laptops with PostgreSQL installed.",
          priority: "NORMAL",
          publishedAt: at("2026-08-13T06:00:00Z"),
          createdBy: seedIds.people.teacherA,
        },
        {
          id: "90000000-0000-4000-8000-000000000004",
          sectionId: seedIds.section,
          courseId: seedIds.courses[2],
          title: "OS reading list",
          body: "Review chapters 4 and 5 before Tuesday.",
          priority: "NORMAL",
          publishedAt: at("2026-08-12T08:30:00Z"),
          createdBy: seedIds.people.teacherA,
        },
        {
          id: "90000000-0000-4000-8000-000000000005",
          sectionId: seedIds.section,
          courseId: seedIds.courses[3],
          title: "Networks class cancelled",
          body: "Wednesday's Networks class is cancelled.",
          priority: "URGENT",
          publishedAt: at("2026-08-15T10:00:00Z"),
          createdBy: seedIds.people.cr,
        },
        {
          id: "90000000-0000-4000-8000-000000000006",
          sectionId: seedIds.section,
          courseId: seedIds.courses[4],
          title: "Project teams",
          body: "Submit your project team list by Friday.",
          priority: "IMPORTANT",
          publishedAt: at("2026-08-14T05:00:00Z"),
          createdBy: seedIds.people.teacherB,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(resources)
      .values(
        seedIds.courses.map((courseId, index) => ({
          id: `a0000000-0000-4000-8000-00000000000${index + 1}`,
          courseId,
          title: `${courseRows[index]![2]} course guide`,
          description: "Locally seeded development resource.",
          category: index === 0 ? ("SYLLABUS" as const) : ("NOTES" as const),
          externalUrl: `https://example.invalid/classsync/${courseRows[index]![0]}`,
          uploadedBy:
            index < 3 ? seedIds.people.teacherA : seedIds.people.teacherB,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(syllabi)
      .values({
        id: "b0000000-0000-4000-8000-000000000001",
        courseId: seedIds.courses[0],
        version: 1,
        fileName: "CS-301-syllabus.pdf",
        uploadedBy: seedIds.people.teacherA,
        active: true,
      })
      .onConflictDoNothing();
    await tx
      .insert(syllabusTopics)
      .values([
        {
          id: "b1000000-0000-4000-8000-000000000001",
          syllabusId: "b0000000-0000-4000-8000-000000000001",
          week: 1,
          title: "Complexity analysis",
          completedAt: at("2026-08-01T07:00:00Z"),
        },
        {
          id: "b1000000-0000-4000-8000-000000000002",
          syllabusId: "b0000000-0000-4000-8000-000000000001",
          week: 2,
          title: "Linked lists",
          completedAt: at("2026-08-08T07:00:00Z"),
        },
        {
          id: "b1000000-0000-4000-8000-000000000003",
          syllabusId: "b0000000-0000-4000-8000-000000000001",
          week: 3,
          title: "Stacks and queues",
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(storageQuotas)
      .values(
        [
          seedIds.people.admin,
          seedIds.people.cr,
          seedIds.people.teacherA,
          seedIds.people.teacherB,
          ...studentIds,
        ].map((profileId) => ({
          profileId,
          limitBytes: 1_073_741_824,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(auditLogs)
      .values({
        id: "c0000000-0000-4000-8000-000000000001",
        eventType: "DEVELOPMENT_SEED_APPLIED",
        actorId: seedIds.people.admin,
        targetType: "section",
        targetId: seedIds.section,
        metadata: { seed: "classsync-phase-3", version: 1 },
        occurredAt: at("2026-07-25T06:00:00Z"),
      })
      .onConflictDoNothing();
  });
}
