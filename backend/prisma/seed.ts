import bcrypt from "bcryptjs";
import {
  AccountStatus,
  ActivityAction,
  NotificationType,
  PrismaClient,
  Priority,
  ProjectStatus,
  Role,
  TaskStatus,
} from "@prisma/client";

const prisma = new PrismaClient();

function daysFromNow(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(17, 0, 0, 0);
  return d;
}

async function main() {
  const password = {
    admin: await bcrypt.hash("Admin@123", 12),
    manager: await bcrypt.hash("Manager@123", 12),
    member: await bcrypt.hash("Member@123", 12),
  };

  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.document.deleteMany();
  await prisma.documentFolder.deleteMany();
  await prisma.progressUpdate.deleteMany();
  await prisma.projectDiscussion.deleteMany();
  await prisma.taskComment.deleteMany();
  await prisma.taskAttachment.deleteMany();
  await prisma.subtask.deleteMany();
  await prisma.taskAssignee.deleteMany();
  await prisma.task.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.user.deleteMany();
  await prisma.sequence.deleteMany();

  const users = await Promise.all(
    [
      {
        email: "admin@projectflow.demo",
        name: "Meera Iyer",
        role: Role.ADMIN,
        passwordHash: password.admin,
        designation: "Director of Operations",
        department: "Administration",
      },
      {
        email: "ananya.pm@projectflow.demo",
        name: "Ananya Sharma",
        role: Role.PROJECT_MANAGER,
        passwordHash: password.manager,
        designation: "Programme Manager",
        department: "Cultural Programmes",
      },
      {
        email: "rahul.pm@projectflow.demo",
        name: "Rahul Sen",
        role: Role.PROJECT_MANAGER,
        passwordHash: password.manager,
        designation: "Academic Coordinator",
        department: "Examinations",
      },
      {
        email: "kavya.member@projectflow.demo",
        name: "Kavya Nair",
        role: Role.TEAM_MEMBER,
        passwordHash: password.member,
        designation: "Vocal Faculty",
        department: "Music",
      },
      {
        email: "arjun.member@projectflow.demo",
        name: "Arjun Das",
        role: Role.TEAM_MEMBER,
        passwordHash: password.member,
        designation: "Dance Faculty",
        department: "Dance",
      },
      {
        email: "leela.member@projectflow.demo",
        name: "Leela Banerjee",
        role: Role.TEAM_MEMBER,
        passwordHash: password.member,
        designation: "Admissions Officer",
        department: "Admissions",
      },
      {
        email: "imran.member@projectflow.demo",
        name: "Imran Qureshi",
        role: Role.TEAM_MEMBER,
        passwordHash: password.member,
        designation: "Events Associate",
        department: "Events",
      },
      {
        email: "nisha.member@projectflow.demo",
        name: "Nisha Patel",
        role: Role.TEAM_MEMBER,
        passwordHash: password.member,
        designation: "Documentation Specialist",
        department: "Records",
      },
      {
        email: "dev.member@projectflow.demo",
        name: "Dev Malhotra",
        role: Role.TEAM_MEMBER,
        passwordHash: password.member,
        designation: "Web Coordinator",
        department: "Digital",
      },
    ].map((user) =>
      prisma.user.create({
        data: {
          ...user,
          status: AccountStatus.ACTIVE,
          isDemo: true,
          bio: `Fictional demo account for Suro Bharati Sangeet Kala Kendra.`,
        },
      }),
    ),
  );

  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  for (const user of users) {
    await prisma.account.create({
      data: { userId: user.id, type: "credentials", provider: "credentials", providerAccountId: user.id },
    });
  }

  const projectDefs = [
    {
      projectCode: "PF-0001",
      name: "Annual Cultural Programme 2027",
      description: "Plan and deliver the annual cultural programme, including rehearsals, venue logistics and artist coordination.",
      manager: byEmail["ananya.pm@projectflow.demo"],
      members: ["ananya.pm@projectflow.demo", "kavya.member@projectflow.demo", "arjun.member@projectflow.demo", "imran.member@projectflow.demo"],
      startDate: daysFromNow(-20),
      endDate: daysFromNow(40),
      priority: Priority.URGENT,
      status: ProjectStatus.IN_PROGRESS,
    },
    {
      projectCode: "PF-0002",
      name: "Music and Dance Examination Management",
      description: "Coordinate examination schedules, examiner allocation and result publication for music and dance students.",
      manager: byEmail["rahul.pm@projectflow.demo"],
      members: ["rahul.pm@projectflow.demo", "kavya.member@projectflow.demo", "arjun.member@projectflow.demo", "nisha.member@projectflow.demo"],
      startDate: daysFromNow(-10),
      endDate: daysFromNow(25),
      priority: Priority.HIGH,
      status: ProjectStatus.IN_PROGRESS,
    },
    {
      projectCode: "PF-0003",
      name: "Student Admission Management",
      description: "Manage the new academic year admission cycle, interviews and batch allocation.",
      manager: byEmail["ananya.pm@projectflow.demo"],
      members: ["ananya.pm@projectflow.demo", "leela.member@projectflow.demo", "nisha.member@projectflow.demo"],
      startDate: daysFromNow(-5),
      endDate: daysFromNow(18),
      priority: Priority.HIGH,
      status: ProjectStatus.IN_PROGRESS,
    },
    {
      projectCode: "PF-0004",
      name: "Certificate Distribution Programme",
      description: "Prepare, verify and distribute certificates for completed courses and examination cycles.",
      manager: byEmail["rahul.pm@projectflow.demo"],
      members: ["rahul.pm@projectflow.demo", "nisha.member@projectflow.demo", "leela.member@projectflow.demo"],
      startDate: daysFromNow(-2),
      endDate: daysFromNow(30),
      priority: Priority.MEDIUM,
      status: ProjectStatus.PLANNING,
    },
    {
      projectCode: "PF-0005",
      name: "Cultural Event Registration",
      description: "Open and manage public registration for upcoming recitals, workshops and outreach events.",
      manager: byEmail["ananya.pm@projectflow.demo"],
      members: ["ananya.pm@projectflow.demo", "imran.member@projectflow.demo", "dev.member@projectflow.demo"],
      startDate: daysFromNow(-8),
      endDate: daysFromNow(12),
      priority: Priority.MEDIUM,
      status: ProjectStatus.IN_PROGRESS,
    },
    {
      projectCode: "PF-0006",
      name: "Website Development and Maintenance",
      description: "Maintain the institutional website, event pages and student information updates.",
      manager: byEmail["rahul.pm@projectflow.demo"],
      members: ["rahul.pm@projectflow.demo", "dev.member@projectflow.demo", "imran.member@projectflow.demo"],
      startDate: daysFromNow(-30),
      endDate: daysFromNow(60),
      priority: Priority.LOW,
      status: ProjectStatus.ON_HOLD,
    },
  ];

  const projects = [];
  for (const def of projectDefs) {
    const project = await prisma.project.create({
      data: {
        projectCode: def.projectCode,
        name: def.name,
        description: def.description,
        managerId: def.manager.id,
        startDate: def.startDate,
        endDate: def.endDate,
        priority: def.priority,
        status: def.status,
        createdById: byEmail["admin@projectflow.demo"].id,
        isDemo: true,
        members: { create: def.members.map((email) => ({ userId: byEmail[email].id })) },
        folders: {
          create: [{ name: "General" }, { name: "Approvals" }, { name: "Media" }],
        },
      },
    });
    projects.push(project);
  }

  const taskBlueprints: Array<{
    projectIndex: number;
    title: string;
    status: TaskStatus;
    priority: Priority;
    assignees: string[];
    startOffset: number;
    dueOffset: number;
    progress: number;
  }> = [
    { projectIndex: 0, title: "Confirm venue and stage layout", status: TaskStatus.COMPLETED, priority: Priority.HIGH, assignees: ["imran.member@projectflow.demo"], startOffset: -18, dueOffset: -10, progress: 100 },
    { projectIndex: 0, title: "Finalise vocal repertoire list", status: TaskStatus.IN_PROGRESS, priority: Priority.HIGH, assignees: ["kavya.member@projectflow.demo"], startOffset: -8, dueOffset: 4, progress: 55 },
    { projectIndex: 0, title: "Choreograph opening sequence", status: TaskStatus.UNDER_REVIEW, priority: Priority.URGENT, assignees: ["arjun.member@projectflow.demo"], startOffset: -12, dueOffset: 2, progress: 90 },
    { projectIndex: 0, title: "Publish artist call sheet", status: TaskStatus.TODO, priority: Priority.MEDIUM, assignees: ["imran.member@projectflow.demo"], startOffset: 0, dueOffset: 7, progress: 0 },
    { projectIndex: 0, title: "Collect costume measurements", status: TaskStatus.IN_PROGRESS, priority: Priority.MEDIUM, assignees: ["arjun.member@projectflow.demo", "kavya.member@projectflow.demo"], startOffset: -6, dueOffset: -1, progress: 40 },
    { projectIndex: 0, title: "Prepare lighting cue notes", status: TaskStatus.TODO, priority: Priority.LOW, assignees: ["imran.member@projectflow.demo"], startOffset: 1, dueOffset: 14, progress: 0 },
    { projectIndex: 1, title: "Publish examination timetable", status: TaskStatus.COMPLETED, priority: Priority.HIGH, assignees: ["nisha.member@projectflow.demo"], startOffset: -9, dueOffset: -3, progress: 100 },
    { projectIndex: 1, title: "Allocate external examiners", status: TaskStatus.IN_PROGRESS, priority: Priority.URGENT, assignees: ["kavya.member@projectflow.demo"], startOffset: -4, dueOffset: 3, progress: 60 },
    { projectIndex: 1, title: "Prepare dance practical marking sheets", status: TaskStatus.UNDER_REVIEW, priority: Priority.HIGH, assignees: ["arjun.member@projectflow.demo"], startOffset: -5, dueOffset: 1, progress: 85 },
    { projectIndex: 1, title: "Verify student eligibility list", status: TaskStatus.TODO, priority: Priority.MEDIUM, assignees: ["nisha.member@projectflow.demo"], startOffset: 0, dueOffset: 5, progress: 10 },
    { projectIndex: 1, title: "Print hall tickets", status: TaskStatus.TODO, priority: Priority.HIGH, assignees: ["nisha.member@projectflow.demo"], startOffset: 2, dueOffset: 8, progress: 0 },
    { projectIndex: 2, title: "Open online admission form", status: TaskStatus.COMPLETED, priority: Priority.HIGH, assignees: ["leela.member@projectflow.demo", "dev.member@projectflow.demo"], startOffset: -5, dueOffset: -1, progress: 100 },
    { projectIndex: 2, title: "Schedule audition interviews", status: TaskStatus.IN_PROGRESS, priority: Priority.URGENT, assignees: ["leela.member@projectflow.demo"], startOffset: -2, dueOffset: 2, progress: 50 },
    { projectIndex: 2, title: "Review incomplete applications", status: TaskStatus.TODO, priority: Priority.MEDIUM, assignees: ["nisha.member@projectflow.demo"], startOffset: 0, dueOffset: -2, progress: 20 },
    { projectIndex: 2, title: "Prepare batch allocation sheet", status: TaskStatus.TODO, priority: Priority.LOW, assignees: ["leela.member@projectflow.demo"], startOffset: 3, dueOffset: 12, progress: 0 },
    { projectIndex: 3, title: "Verify certificate name spellings", status: TaskStatus.IN_PROGRESS, priority: Priority.HIGH, assignees: ["nisha.member@projectflow.demo"], startOffset: -1, dueOffset: 6, progress: 35 },
    { projectIndex: 3, title: "Design certificate template", status: TaskStatus.UNDER_REVIEW, priority: Priority.MEDIUM, assignees: ["nisha.member@projectflow.demo"], startOffset: -2, dueOffset: 4, progress: 80 },
    { projectIndex: 3, title: "Prepare distribution roster", status: TaskStatus.TODO, priority: Priority.MEDIUM, assignees: ["leela.member@projectflow.demo"], startOffset: 1, dueOffset: 16, progress: 0 },
    { projectIndex: 3, title: "Confirm print vendor quotation", status: TaskStatus.TODO, priority: Priority.LOW, assignees: ["leela.member@projectflow.demo"], startOffset: 0, dueOffset: 9, progress: 0 },
    { projectIndex: 4, title: "Create public registration form", status: TaskStatus.COMPLETED, priority: Priority.HIGH, assignees: ["dev.member@projectflow.demo"], startOffset: -7, dueOffset: -2, progress: 100 },
    { projectIndex: 4, title: "Draft event FAQ responses", status: TaskStatus.IN_PROGRESS, priority: Priority.MEDIUM, assignees: ["imran.member@projectflow.demo"], startOffset: -3, dueOffset: 3, progress: 45 },
    { projectIndex: 4, title: "Send reminder emails to registrants", status: TaskStatus.TODO, priority: Priority.HIGH, assignees: ["imran.member@projectflow.demo"], startOffset: 1, dueOffset: 6, progress: 0 },
    { projectIndex: 4, title: "Reconcile payment confirmations", status: TaskStatus.TODO, priority: Priority.URGENT, assignees: ["imran.member@projectflow.demo", "dev.member@projectflow.demo"], startOffset: -1, dueOffset: -3, progress: 15 },
    { projectIndex: 5, title: "Audit broken website links", status: TaskStatus.IN_PROGRESS, priority: Priority.MEDIUM, assignees: ["dev.member@projectflow.demo"], startOffset: -10, dueOffset: 5, progress: 40 },
    { projectIndex: 5, title: "Update faculty profile pages", status: TaskStatus.TODO, priority: Priority.LOW, assignees: ["dev.member@projectflow.demo"], startOffset: 0, dueOffset: 20, progress: 0 },
    { projectIndex: 5, title: "Refresh homepage event banner", status: TaskStatus.UNDER_REVIEW, priority: Priority.MEDIUM, assignees: ["dev.member@projectflow.demo"], startOffset: -4, dueOffset: 2, progress: 88 },
    { projectIndex: 5, title: "Backup website content archive", status: TaskStatus.COMPLETED, priority: Priority.HIGH, assignees: ["dev.member@projectflow.demo"], startOffset: -20, dueOffset: -12, progress: 100 },
    { projectIndex: 0, title: "Book accompanists for rehearsals", status: TaskStatus.IN_PROGRESS, priority: Priority.HIGH, assignees: ["kavya.member@projectflow.demo"], startOffset: -3, dueOffset: 8, progress: 30 },
    { projectIndex: 1, title: "Reserve examination halls", status: TaskStatus.COMPLETED, priority: Priority.MEDIUM, assignees: ["arjun.member@projectflow.demo"], startOffset: -8, dueOffset: -4, progress: 100 },
    { projectIndex: 2, title: "Notify waitlisted applicants", status: TaskStatus.TODO, priority: Priority.MEDIUM, assignees: ["leela.member@projectflow.demo"], startOffset: 4, dueOffset: 14, progress: 0 },
    { projectIndex: 4, title: "Prepare volunteer briefing notes", status: TaskStatus.IN_PROGRESS, priority: Priority.LOW, assignees: ["imran.member@projectflow.demo"], startOffset: -1, dueOffset: 9, progress: 25 },
    { projectIndex: 3, title: "Archive previous certificate copies", status: TaskStatus.TODO, priority: Priority.LOW, assignees: ["nisha.member@projectflow.demo"], startOffset: 2, dueOffset: 22, progress: 0 },
  ];

  const tasks = [];
  for (let i = 0; i < taskBlueprints.length; i++) {
    const bp = taskBlueprints[i];
    const project = projects[bp.projectIndex];
    const task = await prisma.task.create({
      data: {
        taskCode: `TSK-${String(i + 1).padStart(4, "0")}`,
        title: bp.title,
        description: `${bp.title} for ${project.name}. This is fictional demo work for Suro Bharati Sangeet Kala Kendra.`,
        projectId: project.id,
        createdById: project.managerId,
        startDate: daysFromNow(bp.startOffset),
        dueDate: daysFromNow(bp.dueOffset),
        priority: bp.priority,
        status: bp.status,
        progress: bp.progress,
        estimatedHours: 6 + (i % 8),
        actualHours: bp.status === TaskStatus.COMPLETED ? 5 + (i % 6) : Math.round(bp.progress / 20),
        completedAt: bp.status === TaskStatus.COMPLETED ? daysFromNow(bp.dueOffset) : null,
        isDemo: true,
        assignees: { create: bp.assignees.map((email) => ({ userId: byEmail[email].id })) },
        subtasks: {
          create: [
            { title: "Collect required inputs", completed: bp.progress > 20, order: 0 },
            { title: "Complete primary work", completed: bp.progress > 60, order: 1 },
            { title: "Share update with manager", completed: bp.progress >= 90, order: 2 },
          ],
        },
      },
    });
    tasks.push(task);
  }

  for (const project of projects) {
    const projectTasks = tasks.filter((t) => t.projectId === project.id);
    const completed = projectTasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const progress = projectTasks.length ? Math.round((completed / projectTasks.length) * 100) : 0;
    await prisma.project.update({ where: { id: project.id }, data: { progress } });
  }

  await prisma.sequence.createMany({
    data: [
      { name: "project", value: 6 },
      { name: "task", value: taskBlueprints.length },
    ],
  });

  await prisma.projectDiscussion.create({
    data: {
      projectId: projects[0].id,
      authorId: byEmail["ananya.pm@projectflow.demo"].id,
      content: "Please confirm rehearsal availability for the annual programme by Friday. @Kavya Nair @Arjun Das",
      mentions: [byEmail["kavya.member@projectflow.demo"].id, byEmail["arjun.member@projectflow.demo"].id],
    },
  });
  await prisma.projectDiscussion.create({
    data: {
      projectId: projects[1].id,
      authorId: byEmail["rahul.pm@projectflow.demo"].id,
      content: "Examination hall allocation draft is ready for review.",
    },
  });

  await prisma.taskComment.create({
    data: {
      taskId: tasks[2].id,
      authorId: byEmail["arjun.member@projectflow.demo"].id,
      content: "Opening sequence draft is ready for review.",
    },
  });
  await prisma.taskComment.create({
    data: {
      taskId: tasks[12].id,
      authorId: byEmail["leela.member@projectflow.demo"].id,
      content: "Interview slots for Saturday morning are filling quickly.",
    },
  });

  await prisma.progressUpdate.create({
    data: {
      projectId: projects[0].id,
      taskId: tasks[1].id,
      authorId: byEmail["kavya.member@projectflow.demo"].id,
      progress: 55,
      completedWork: "Shortlisted vocal pieces and confirmed two accompanists.",
      remainingWork: "Finalise the order of performance and rehearsal notes.",
      blockers: "Waiting for one guest artist confirmation.",
      nextSteps: "Share the revised repertoire with the programme manager.",
    },
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: byEmail["kavya.member@projectflow.demo"].id,
        type: NotificationType.TASK_ASSIGNED,
        title: "Task assigned",
        message: "You were assigned TSK-0002: Finalise vocal repertoire list",
        projectId: projects[0].id,
        taskId: tasks[1].id,
        href: `/tasks?task=${tasks[1].id}`,
        dedupeKey: "seed-assign-kavya",
      },
      {
        userId: byEmail["ananya.pm@projectflow.demo"].id,
        type: NotificationType.TASK_SUBMITTED_FOR_REVIEW,
        title: "Task submitted for review",
        message: "TSK-0003 is waiting for review.",
        projectId: projects[0].id,
        taskId: tasks[2].id,
        href: `/tasks?task=${tasks[2].id}`,
        dedupeKey: "seed-review-ananya",
      },
      {
        userId: byEmail["leela.member@projectflow.demo"].id,
        type: NotificationType.OVERDUE_REMINDER,
        title: "Overdue task",
        message: "TSK-0014 is overdue.",
        projectId: projects[2].id,
        taskId: tasks[13].id,
        href: `/tasks?task=${tasks[13].id}`,
        dedupeKey: "seed-overdue-leela",
        read: false,
      },
    ],
  });

  await prisma.activityLog.createMany({
    data: [
      {
        actorId: byEmail["admin@projectflow.demo"].id,
        action: ActivityAction.PROJECT_CREATED,
        entityType: "Project",
        entityId: projects[0].id,
        projectId: projects[0].id,
        summary: "Meera Iyer created project Annual Cultural Programme 2027",
      },
      {
        actorId: byEmail["ananya.pm@projectflow.demo"].id,
        action: ActivityAction.TASK_ASSIGNED,
        entityType: "Task",
        entityId: tasks[1].id,
        projectId: projects[0].id,
        taskId: tasks[1].id,
        summary: "Ananya Sharma assigned TSK-0002",
      },
      {
        actorId: byEmail["arjun.member@projectflow.demo"].id,
        action: ActivityAction.TASK_SUBMITTED_FOR_REVIEW,
        entityType: "Task",
        entityId: tasks[2].id,
        projectId: projects[0].id,
        taskId: tasks[2].id,
        summary: "Arjun Das submitted TSK-0003 for review",
      },
    ],
  });

  console.log("Demo data seeded for Suro Bharati Sangeet Kala Kendra.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
