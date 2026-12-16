# Database schema

ProjectFlow uses PostgreSQL through Prisma.

## Core models

- **User** — credentials, role, designation, department and account status
- **Account / Session / VerificationToken** — persisted identity and session tables used by JWT login
- **Project** — unique `projectCode`, manager, dates, priority, status, progress and archive flag
- **ProjectMember** — unique membership per project and user, plus discussion read marker
- **Task** — unique `taskCode`, dates, priority, status, hours, progress and review fields
- **TaskAssignee** — unique assignment per task and user
- **Subtask** — checklist items
- **TaskComment** — task comments and threaded replies
- **TaskAttachment** — task file metadata
- **ProjectDiscussion** — project messages and replies
- **ProgressUpdate** — structured progress history and manager feedback
- **DocumentFolder / Document** — folder organisation and file metadata
- **Notification** — in-app notifications with unread state and dedupe keys
- **ActivityLog** — actor, action, entity, timestamp and change summary
- **Sequence** — unique project and task code generation

## Enums

- Role: `ADMIN`, `PROJECT_MANAGER`, `TEAM_MEMBER`
- AccountStatus: `ACTIVE`, `INACTIVE`, `DEACTIVATED`
- ProjectStatus: `PLANNING`, `IN_PROGRESS`, `ON_HOLD`, `COMPLETED`, `CANCELLED`
- TaskStatus: `TODO`, `IN_PROGRESS`, `UNDER_REVIEW`, `COMPLETED`
- Priority: `LOW`, `MEDIUM`, `HIGH`, `URGENT`

## Integrity rules

- Duplicate project memberships are prevented by `@@unique([projectId, userId])`.
- Duplicate task assignments are prevented by `@@unique([taskId, userId])`.
- Created and updated timestamps are stored on mutable records.
- Multi-record writes such as project creation with members use transactions.
- Deactivated users remain in historical assignments and activity logs.
