# API documentation

Base URL: `http://localhost:4000`

Authenticated endpoints require `Authorization: Bearer <token>`.

Responses use:

```json
{ "success": true, "data": {} }
```

or

```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "..." } }
```

## Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/change-password`

## Users

- `GET /api/users`
- `POST /api/users` (admin)
- `GET /api/users/:id`
- `PATCH /api/users/:id`
- `GET /api/users/:id/workload`

## Projects

- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/:id`
- `PATCH /api/projects/:id`
- `POST /api/projects/:id/archive`
- `DELETE /api/projects/:id`
- `POST /api/projects/:id/members`
- `DELETE /api/projects/:id/members/:userId`

## Tasks and review

- `GET /api/tasks`
- `POST /api/tasks`
- `GET /api/tasks/:id`
- `PATCH /api/tasks/:id`
- `DELETE /api/tasks/:id`
- `POST /api/tasks/:id/assign`
- `POST /api/tasks/:id/status`
- `POST /api/tasks/:id/submit-review`
- `POST /api/tasks/:id/review`
- `POST /api/tasks/:id/subtasks`
- `PATCH /api/tasks/:id/subtasks/:subtaskId`
- `POST /api/tasks/:id/attachments`

## Collaboration

- `GET /api/comments/task/:taskId`
- `POST /api/comments`
- `PATCH /api/comments/:id`
- `DELETE /api/comments/:id`
- `GET /api/discussions/project/:projectId`
- `POST /api/discussions`
- `POST /api/progress`
- `POST /api/progress/:id/feedback`

## Documents, dashboard and reports

- `GET /api/documents`
- `POST /api/documents`
- `GET /api/documents/:id/url`
- `PATCH /api/documents/:id`
- `DELETE /api/documents/:id`
- `GET /api/dashboard`
- `GET /api/reports`
- `GET /api/reports/export`
- `GET /api/notifications`
- `POST /api/notifications/:id/read`
- `POST /api/notifications/read-all`
- `GET /api/activity`
- `GET /api/activity/admin`
- `GET /api/calendar`
- `GET /api/calendar/timeline/:projectId`
- `GET /api/search?q=`
