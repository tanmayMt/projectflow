# Testing instructions

## Automated checks

```bash
cd backend
npm run lint
npm run typecheck
npm test

cd ../frontend
npm run lint
npm run typecheck
npm run build
```

## Manual demonstration script

1. Register a new user and confirm the account is a Team Member.
2. Sign in as admin, manager and member using the seeded demo accounts.
3. Create and edit a project, then add and remove a member.
4. Create a task, assign it, and confirm the member can see it.
5. Drag the task on the board and refresh to confirm persistence.
6. Submit the task for review as a member, then approve or reject as a manager.
7. Post a discussion message, reply and mention a teammate.
8. Submit a progress update and add manager feedback.
9. Upload a document, open the signed URL, rename and delete it.
10. Confirm dashboard cards change after task completion.
11. Confirm overdue tasks exclude completed work.
12. Mark notifications as read.
13. Attempt to open another project's API resource as an unauthorised user and confirm a 403 response.
14. Resize the browser to a mobile width and confirm the sidebar menu still works.
