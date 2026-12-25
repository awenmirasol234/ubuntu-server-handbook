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

This handbook documents the administration, maintenance, security, and deployment procedures for the CTU Ginatilan Intranet, hosted on a private Ubuntu Server.

It serves as a centralized technical reference for administrators responsible for managing the server, applications, services, and supporting infrastructure.

The handbook covers:

- Ubuntu Server administration
- Network configuration and security
- User and access management
- Docker container infrastructure
- Nginx reverse proxy configuration
- Database management
- Application deployment and maintenance
- Backup and recovery
- Monitoring and troubleshooting

## 2. Server Access

This section explains how administrators connect to the Ubuntu Server and access its command-line environment.

### 2.1 Prerequisites

Before connecting:

- Ensure the Ubuntu Server is powered on and accessible.
- Connect your computer to the same network as the server.
- Ensure the server responds to network connectivity checks.
- Have an authorized server username and password.

### 2.2 Connect to the Ubuntu Server

1. Open Windows PowerShell.
2. Check network connectivity:

   ```powershell
   ping 192.168.3.32
   ```

3. Connect through SSH using your assigned server account:

   ```powershell
   ssh username@192.168.3.32
   ```

4. Enter your account password when prompted.
5. Once authenticated, you can execute commands on the Ubuntu Server.

Replace `username` with your assigned Linux username.

## 3. Infrastructure and Deployment Standards

All applications and services must follow the established infrastructure and deployment standards to maintain a consistent, secure, and manageable server environment.

### 3.1 Dedicated User Accounts

Every new application or service must have its own dedicated Linux user account.

This provides:

- Separation between applications and services.
- Organized ownership of application files.
- Controlled access to application directories.
- Easier maintenance and troubleshooting.

Each dedicated application account must have Docker group access when required for container management.

Example:

```bash
sudo adduser appname
sudo usermod -aG docker appname
```

Replace `appname` with the application's assigned username.

### 3.2 Docker-Only Deployment Policy

**Docker containerization is the required and standard deployment approach for all applications and services hosted on the server.**

Native, bare-metal, and direct host deployments are prohibited, except for approved infrastructure components required to support the Docker platform.

Containerization provides:

- Application isolation.
- Consistent deployment environments.
- Simplified application management.
- Easier maintenance and updates.
- Controlled service communication.

Applications should use Docker Compose to manage their containers and related services.

Applications and services must not be installed or deployed directly on the Ubuntu Server. All applications, databases, and supporting services must run in Docker containers managed through Docker Compose.

The Ubuntu Server host may only run approved infrastructure and administration components required to support the container platform.

### 3.3 Container Structure

For full-stack applications, run each independent service in its own container. A typical structure may include:

- Frontend container
- Backend or API container
- Database container
- Worker, queue, or other supporting-service containers when required

Services must communicate through dedicated Docker networks and service names. Keep database containers private and do not expose them to the host unless there is an approved operational requirement.

For a simple single-service application, use one container. Use a multi-stage Docker build and a lightweight, maintained base image. The final image should contain only the runtime dependencies required to run the application.

### 3.4 Port Allocation and Reverse Proxy

Each application should use only one exposed host port whenever possible to minimize exposed ports and simplify port management.

For full-stack applications or applications containing multiple services:

- Use Nginx reverse proxy to route incoming requests to the appropriate services.
- Use internal container ports for communication between services.
- Connect related services through dedicated Docker networks.
- Use container or service names for internal service communication.
- Avoid exposing additional host ports unless necessary.

Before deploying a new application or service, request a port allocation from the administrator. The administrator must perform a port audit and assign an available host port before deployment.

#### Port Recommendation Assistance

Administrators may run `opencode` and ask it to recommend a candidate host port for a new application or service. Provide the application or service details and the current port information when available.

OpenCode recommendations are advisory only. The server administrator must independently verify current port usage and approve the final port allocation before deployment.

Do not provide passwords, tokens, or other secrets to OpenCode.

### 3.5 Network and Service Isolation

Applications must use dedicated Docker networks to separate their services from unrelated applications.

Recommended structure:

- Public-facing services communicate through Nginx.
- Application containers communicate through private Docker networks.
- Database containers remain accessible only to authorized application services.
- Only necessary host ports are published.

### 3.6 Deployment Compliance

All deployments must follow these standards to ensure:

- Consistent port allocation.
- Controlled network exposure.
- Proper service isolation.
- Organized application ownership.
- Maintainable application infrastructure.

### 3.7 Protected Services

The `cloudflared` container and the webhook deployment systemd service are strictly protected services requested by the developers.

The webhook deployment listener is a live service. Only the server administrator may configure it, and it must be managed carefully. Before configuring or using it, read the listener documentation at:

```text
/home/admin/webhook-deployment-listener/README.md
```

Administrators and other users must not stop, restart, remove, recreate, update, disable, or otherwise modify either protected service. Do not run Docker or `systemctl` commands that could affect them.

Only the server administrator may configure the webhook deployment listener. Any action that may interrupt, disable, or otherwise affect the live listener requires explicit authorization from the developers.

### 3.8 Backup Before Changes

Before updating, deploying, reconfiguring, restarting, rebuilding, or otherwise touching an application, service, database, Docker volume, or webhook deployment configuration, create and verify a current backup.

Before making the change:

1. Identify the data, configuration, and services affected.
2. Create a backup using the approved backup procedure.
3. Confirm that the backup completed successfully.
4. Confirm that the backup is accessible and can be used for restoration.
5. Confirm the rollback or restore steps before proceeding.
6. Record the backup location and the intended change.

Do not begin the change if a usable backup, rollback plan, or restore procedure is not available. Read-only diagnostic checks do not require a new backup unless they may modify data or configuration.

### 3.9 Administrative and Docker Command Safety

Use `sudo` and Docker commands carefully. Before running a command:

- Confirm the target user, directory, project, and Compose file.
- Review the command and its effect before executing it.
- Check active containers and services first:

  ```bash
  docker ps
  docker compose ps
  ```

- Do not stop, remove, recreate, or prune containers unless the impact has been confirmed and the operation is approved.
- Do not run broad destructive commands such as `docker compose down`, `docker system prune`, or container removal commands without explicit approval.
- Make sure maintenance work does not interrupt active containers or unrelated applications.

## 4. Application Deployment Procedure

This section establishes the standard procedure for deploying new applications and services on the Ubuntu Server.

### 4.1 Prepare the Application

Before deployment:

1. Prepare and test the application locally.
2. Push the application codebase to its GitHub repository.
3. Ensure the repository contains the necessary deployment files, such as `Dockerfile` and `compose.yaml`, when applicable.
4. Confirm that the application is ready for server deployment.

Using GitHub as the source of application code keeps deployments organized and simplifies updates.

### 4.2 Request Server Resources

Before deploying, coordinate with the server administrator to:

1. Create a dedicated Linux user account for the application.
2. Assign Docker group access when required.
3. Perform a port availability audit.
4. Allocate an available host port.
5. Determine the required Docker networks.
6. Configure Nginx reverse proxy routing if the application needs public or intranet access.

Do not independently assign ports or modify shared infrastructure configurations.

### 4.3 Prepare the Application Directory

Log in using the application's dedicated Linux account.

Create a projects directory:

```bash
mkdir -p ~/projects
```

Navigate to the directory:

```bash
cd ~/projects
```

Clone the application repository:

```bash
git clone https://github.com/organization/repository.git
```

For private repositories, configure an authorized GitHub authentication method before cloning.

Navigate into the application directory:

```bash
cd repository
```

### 4.4 Configure the Application

1. Review the application's deployment documentation.
2. Configure the required environment variables.
3. Prepare the Docker Compose configuration.
4. Configure the assigned host port.
5. Connect the application to the appropriate Docker networks.
6. Configure database connections and other dependencies.

Keep credentials, tokens, and other sensitive configuration outside the Git repository.

### 4.5 Deploy the Application

Before starting or updating services, check the active containers and confirm that the Compose project and services being operated on are correct:

```bash
docker ps
docker compose ps
```

Before making any deployment change, follow the backup and rollback requirements in [Section 3.8](#38-backup-before-changes).

Start the application using Docker Compose:

```bash
docker compose up -d
```

Check the running containers:

```bash
docker compose ps
```

Check application logs:

```bash
docker compose logs -f
```

Verify that the application and its supporting services are running correctly.

### 4.6 Verify the Deployment

After deployment, verify:

- All containers are running.
- Application health checks pass.
- Database connectivity works.
- Nginx routing works correctly.
- The application is accessible through its assigned URL.
- No unnecessary host ports are exposed.

### 4.7 Webhook Deployment Listener

The webhook deployment listener located at `/home/admin/webhook-deployment-listener` can automate the deployment of applications or services from GitHub Actions.

Before configuring or using the listener:

1. Read `/home/admin/webhook-deployment-listener/README.md`.
2. Confirm the target application, service, repository, and deployment configuration.
3. Confirm that the deployment does not affect the protected `cloudflared` container or webhook deployment systemd service.
4. Keep webhook secrets, tokens, and other sensitive configuration outside the Git repository.
5. Create and verify a current backup and confirm the rollback or restore procedure.
6. Verify the deployment behavior before enabling it for production use.

Only the server administrator may configure this listener. Because it is live, all configuration and maintenance must be performed carefully. Do not stop, restart, remove, recreate, disable, or otherwise interrupt the listener without explicit developer authorization.

### 4.8 Automated Deployment Script

An application repository may include a custom Python deployment script to automate its deployment flow. The script may provide:

- Pre-deployment validation and dry-run checks.
- Backup creation before changes are applied.
- Docker Compose deployment and controlled updates.
- Application and service health checks.
- Deployment logs and clear failure reporting.
- Automatic or administrator-approved rollback to the previous working version.
- Post-deployment verification.

The script must:

- Use explicit application targets.
- Avoid broad destructive commands.
- Preserve active containers.
- Keep credentials outside the repository.
- Never modify the protected `cloudflared` container or webhook deployment systemd service.

Test the script before production use and require administrator approval for operations that may cause downtime or data changes.

## 5. Application Maintenance

All deployed applications must follow consistent maintenance procedures.

Common operations include:

- Updating application code from GitHub.
- Rebuilding Docker images.
- Restarting application containers.
- Reviewing application logs.
- Checking container health.
- Managing application configuration.
- Performing database maintenance.

Before maintenance, follow the command safety requirements in [Section 3.9](#39-administrative-and-docker-command-safety) and ensure that protected services are not affected.

Before making any maintenance change, also follow the backup and rollback requirements in [Section 3.8](#38-backup-before-changes).

## 6. Backup and Recovery

This section documents procedures for protecting application data and restoring services after failures.

It covers:

- Database backups.
- Application data backups.
- Docker volume backups.
- Backup scheduling.
- Backup verification.
- Data and service restoration.

## 7. Monitoring and Troubleshooting

Administrators must regularly monitor the server and its hosted applications.

Monitor the following:

- Server resource utilization.
- Disk and memory usage.
- Running services.
- Docker container health.
- Network connectivity.
- Application logs.
- Nginx logs.
- Database availability.
- Common server and application issues.

### 7.1 OpenCode Server Diagnostics

Administrators may run `opencode` to request read-only assistance with server diagnostics, including:

- Server health and resource usage.
- Service status.
- Running Docker containers.
- Container health and logs.
- Disk, memory, and network status.
- Common troubleshooting information.

Use OpenCode with the following safeguards:

- Prefer read-only diagnostic requests.
- Review every proposed command before execution.
- Do not allow destructive commands or automatic changes.
- Never provide passwords, tokens, or other secrets.
- Do not affect the protected `cloudflared` container or webhook deployment systemd service.
- Verify OpenCode's output against the server before taking action.
- Obtain administrator approval before making changes.

## 8. Security and Access Management

All administrators must follow established security practices when managing the server.

This section covers:

- SSH access and authentication.
- Linux user and group permissions.
- Sudo privileges.
- Firewall configuration.
- Docker access control.
- Network exposure.
- Application credentials.
- Security updates.

### 8.1 Change a User Password

An authorized administrator can reset a specific Linux account's password when the user forgets it:

```bash
sudo passwd username
```

Replace `username` with the affected account name. Enter and confirm the new password when prompted.

The user must use the new password during the next SSH login. Never share the account password with anyone. Do not record it in the application repository, handbook, logs, or messages.

## 9. Reference and Operational Procedures

This section contains additional technical references, configuration examples, command references, and operational procedures required for administering the CTU Ginatilan Ubuntu Server.
