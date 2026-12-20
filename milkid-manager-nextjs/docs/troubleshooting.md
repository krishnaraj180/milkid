# Troubleshooting

## User issues

| Symptom | Safe action |
|---|---|
| Website does not load | Check the internet connection, refresh once, and try the approved Chrome/Safari browser. |
| Sign-in fails | Check the approved email spelling. Do not send a password in chat; contact the administrator for recovery. |
| Save appears uncertain | Do not repeat a payment or delivery immediately. Refresh and inspect the record, then contact support if unclear. |
| PDF will not open | Download it again, try a current PDF reader, and confirm the file was not renamed with a missing `.pdf` extension. |
| Mobile layout looks wrong | Update the browser, rotate the device once, and retry. Record the device/browser if the issue remains. |
| No data while offline | The application has no verified offline mode. Reconnect before entering records. |

## Administrator and developer issues

- Never request or record passwords, API keys, reset tokens, MongoDB URIs, or backup contents in issue tickets or logs.
- For authentication problems, verify the configured environment and database connection without exposing values. Use the approved credential recovery procedure in the deployment guide.
- For a suspected duplicate or incorrect financial write, preserve the time and user-visible error, pause repeated writes, and inspect the record before correction. Business-data corrections require client authorization.
- For availability issues, check the hosting deployment status and the `/api/health` response through an approved channel. A health response does not prove business-data integrity.
- For suspected database corruption, stop writes and use the isolated restore procedure in [backup-and-restore.md](./backup-and-restore.md). Never test a restore over production.
