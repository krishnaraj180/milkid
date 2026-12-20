# Maintenance Guide

This is a lightweight manual plan for a small dairy business. No paid monitoring service or continuous background job is required by this plan.

## Monthly manual review

- Open the approved website and confirm sign-in, Today, Customers, Money, and Costs load.
- Review Vercel deployment status and runtime errors, if the owner has access.
- Review MongoDB Atlas storage, connection, and alert status.
- Confirm the latest backup/snapshot exists and record its date, retention, and owner.
- Review dependency security advisories and apply updates in an isolated branch after regression testing.
- Run calculation regression tests for deliveries, billing, payments, bottle balances, expenses, and estimated profit.

## Incident response

Pause duplicate writes when a save is uncertain. Preserve timestamps and error details without recording credentials. For application defects, roll back the application deployment using [rollback-guide.md](./rollback-guide.md). For suspected data corruption, stop writes and follow [backup-and-restore.md](./backup-and-restore.md); never restore over production during a test.

## Responsibilities

The client/owner should perform availability and backup checks if granted access. A developer is required for code changes, dependency upgrades, production configuration, credential recovery assistance, restore testing, and deployment rollback when the client cannot perform those actions safely.
