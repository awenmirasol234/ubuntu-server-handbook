# CTU Ginatilan Ubuntu Server Administration
## Technical Handbook

**Created by: AL DUANE MIRASOL**

## Table of Contents

1. [Purpose and Scope](#1-purpose-and-scope)
2. [Server Access](#2-server-access)
3. [Infrastructure and Deployment Standards](#3-infrastructure-and-deployment-standards)
4. [Application Deployment Procedure](#4-application-deployment-procedure)
5. [Application Maintenance](#5-application-maintenance)
6. [Backup and Recovery](#6-backup-and-recovery)
7. [Monitoring and Troubleshooting](#7-monitoring-and-troubleshooting)
8. [Security and Access Management](#8-security-and-access-management)
9. [Reference and Operational Procedures](#9-reference-and-operational-procedures)

## 1. Purpose and Scope

This handbook defines the administration, security, deployment, maintenance, backup, and troubleshooting rules for the CTU Ginatilan Intranet Ubuntu Server.

It covers:

- Ubuntu Server and network administration
- Linux users, access, and security
- Docker and Docker Compose
- Nginx reverse proxy
- Database and application management
- Backup, recovery, monitoring, and troubleshooting

## 2. Server Access

### 2.1 Prerequisites

Before connecting:

- Confirm that the server is powered on.
- Connect to the same network as the server.
- Have an authorized Linux username and password.

### 2.2 Connect to the Ubuntu Server

Open Windows PowerShell and run:

```powershell
ping 192.168.3.32
ssh username@192.168.3.32
```

Enter the password when prompted. Replace `username` with your assigned Linux username.

## 3. Infrastructure and Deployment Standards

Follow these rules for every application and service.

### 3.1 Dedicated User Accounts

Give every application or service its own Linux user. Grant Docker group access only when needed:

```bash
sudo adduser appname
sudo usermod -aG docker appname
```

Replace `appname` with the assigned application username.

### 3.2 Docker-Only Deployment Policy

**All applications, databases, and supporting services must run in Docker containers managed by Docker Compose.**

Do not deploy applications directly on the Ubuntu host. Bare-metal deployments are prohibited unless they are approved infrastructure components required by the Docker platform.

The host may run only approved infrastructure and administration components.

### 3.3 Container Structure

- Run each independent full-stack service in its own container.
- Use separate containers for the frontend, API, database, worker, and other required services.
- Use a multi-stage Docker build and a maintained, lightweight base image.
- Keep only runtime dependencies in the final image.
- Keep database containers private.

### 3.4 Port Allocation and Reverse Proxy

- Use one exposed host port per application whenever possible.
- Request a port from the server administrator before deployment.
- The administrator must audit current port usage and approve the allocation.
- Use Nginx for incoming traffic and internal container ports for service communication.
- Use Docker service names for internal communication.
- Do not expose additional host ports without approval.

`opencode` may recommend a candidate port when given the application details and current port information. Its recommendation is advisory. The administrator must verify and approve the final port. Never provide OpenCode with passwords, tokens, or other secrets.

### 3.5 Network and Service Isolation

- Use dedicated Docker networks for each application.
- Route public-facing traffic through Nginx.
- Keep application and database traffic on private Docker networks.
- Publish only required host ports.

### 3.6 Deployment Compliance

Every deployment must have approved ownership, ports, networks, and exposure. Keep the configuration organized and maintainable.

### 3.7 Protected Services

The following are protected:

- The `cloudflared` container
- The webhook deployment systemd service

Do not stop, restart, remove, recreate, update, disable, or otherwise modify either service. Do not run Docker or `systemctl` commands that could affect them.

Only the server administrator may configure the webhook listener. Before using it, read:

```text
/home/admin/webhook-deployment-listener/README.md
```

Any action that could interrupt or change the live listener requires explicit developer authorization.

### 3.8 Backup Before Changes

Before changing an application, service, database, Docker volume, or webhook configuration:

1. Identify the affected data, configuration, and services.
2. Create a backup using the approved procedure.
3. Confirm that the backup completed and is accessible.
4. Confirm the restore or rollback steps.
5. Record the backup location and planned change.

Do not proceed without a usable backup and rollback plan. Read-only diagnostics do not require a new backup unless they may change data or configuration.

### 3.9 Administrative and Docker Command Safety

Before running a command:

- Confirm the target user, directory, project, and Compose file.
- Review the command and its impact.
- Check the active containers and services:

  ```bash
  docker ps
  docker compose ps
  ```

- Confirm approval before stopping, removing, recreating, or pruning containers.
- Do not run broad destructive commands such as `docker compose down`, `docker system prune`, or unapproved container removal commands.
- Do not interrupt active containers or unrelated applications.

## 4. Application Deployment Procedure

### 4.1 Prepare the Application

Before deployment:

1. Test the application locally.
2. Push the code to GitHub.
3. Add the required deployment files, such as `Dockerfile` and `compose.yaml`.
4. Confirm that the application is ready.

### 4.2 Request Server Resources

Coordinate with the server administrator to:

1. Create the dedicated Linux user.
2. Grant Docker access when required.
3. Audit and allocate a host port.
4. Define the required Docker networks.
5. Configure Nginx routing when needed.

Do not assign ports or change shared infrastructure yourself.

### 4.3 Prepare the Application Directory

Log in with the application's dedicated account:

```bash
mkdir -p ~/projects
cd ~/projects
git clone https://github.com/organization/repository.git
cd repository
```

Use an authorized GitHub authentication method for private repositories.

### 4.4 Configure the Application

1. Read the application deployment documentation.
2. Configure environment variables.
3. Set the approved host port.
4. Configure Docker networks and database connections.
5. Keep credentials, tokens, and other secrets outside the repository.

### 4.5 Deploy the Application

Check the target project and active services:

```bash
docker ps
docker compose ps
```

Complete the backup and rollback steps in [Section 3.8](#38-backup-before-changes), then start the application:

```bash
docker compose up -d
docker compose ps
docker compose logs -f
```

### 4.6 Verify the Deployment

Confirm that:

- All containers are running.
- Health checks pass.
- Database connections work.
- Nginx routing works.
- The assigned URL is accessible.
- No unnecessary host ports are exposed.

### 4.7 Webhook Deployment Listener

The listener at `/home/admin/webhook-deployment-listener` can deploy applications from GitHub Actions.

Before using or configuring it:

1. Read `/home/admin/webhook-deployment-listener/README.md`.
2. Confirm the target repository, application, service, and configuration.
3. Confirm that the protected services will not be affected.
4. Keep webhook secrets outside the repository.
5. Create and verify a backup and rollback plan.
6. Test the deployment before production use.

Only the server administrator may configure the listener. Do not interrupt it without explicit developer authorization.

### 4.8 Automated Deployment Script

A repository may include a Python deployment script for validation, backups, Docker Compose updates, health checks, logging, and rollback.

The script must:

- Target explicit applications.
- Avoid broad destructive commands.
- Preserve active containers.
- Keep secrets outside the repository.
- Never modify the protected services.

Test the script before production use. Require administrator approval for downtime or data changes.

## 5. Application Maintenance

Maintenance may include:

- Pulling application updates from GitHub
- Rebuilding images
- Restarting application containers
- Reviewing logs and health
- Updating configuration
- Performing database maintenance

Before any change:

1. Follow [Section 3.9](#39-administrative-and-docker-command-safety).
2. Confirm that protected services are not affected.
3. Follow the backup and rollback requirements in [Section 3.8](#38-backup-before-changes).

## 6. Backup and Recovery

Protect and restore:

- Databases
- Application data
- Docker volumes
- Backup schedules
- Backup verification
- Service and data restoration

Use the approved backup procedure and verify backups before relying on them.

## 7. Monitoring and Troubleshooting

Monitor:

- CPU, memory, and disk usage
- Running services and Docker container health
- Network connectivity
- Application and Nginx logs
- Database availability
- Common server and application failures

### 7.1 OpenCode Server Diagnostics

Administrators may use `opencode` for read-only diagnostics, including server resources, service status, containers, logs, disks, memory, and network status.

Follow these rules:

- Prefer read-only requests.
- Review every proposed command.
- Reject destructive commands and automatic changes.
- Never provide passwords, tokens, or other secrets.
- Never affect the protected services.
- Verify the output on the server.
- Get administrator approval before making changes.

## 8. Security and Access Management

Protect:

- SSH access and authentication
- Linux users, groups, and sudo privileges
- Firewall and Docker access
- Network exposure
- Application credentials
- Security updates

### 8.1 Change a User Password

An authorized administrator can reset a user's password:

```bash
sudo passwd username
```

Replace `username` with the affected account. Never share or record the password in the repository, handbook, logs, or messages.

## 9. Reference and Operational Procedures

Use this section for approved configuration examples, command references, and operational procedures for the CTU Ginatilan Ubuntu Server.
