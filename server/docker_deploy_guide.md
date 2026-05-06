# ClassEcho Backend Deployment Guide (Docker)

This guide covers everything you need to know to deploy new backend code to our AWS EC2 instance using our new Docker workflow.

---

## 🔑 1. Prerequisites

Before you start, ensure you have:
1. **Docker Desktop** installed and running on your local machine.
2. An account on **Docker Hub**.
3. The AWS EC2 SSH Key file: `classecho-key.pem`.

---

## 🏗️ 2. Build & Push the Image (Local Machine)

Whenever you finish a backend feature and it's merged into `main`, you will need to build a new Docker image and push it to Docker Hub.

1. Open your terminal and navigate to the `server` directory of the project:
   ```bash
   cd path/to/mern-app/server
   ```

2. Make sure you are logged into Docker Hub:
   ```bash
   docker login
   ```

3. **Build and push the image:**
   Because our server runs on a different architecture (AMD64) than some of our local machines (like Apple Silicon/ARM64), we *must* use `buildx` to specify the platform. Run the following command, replacing `<your-dockerhub-username>` with your actual Docker Hub username:
   ```bash
   docker buildx build --platform linux/amd64 -t <your-dockerhub-username>/classecho-backend:latest --push .
   ```
   *This command builds the image specifically for our EC2 server and uploads it to your personal Docker Hub repository in one step.*

---

## 🌐 3. Connect to the EC2 Server

1. Open your terminal.
2. Locate where you saved `classecho-key.pem` (e.g., in your `~/.ssh/` folder).
3. If this is your first time using the key, ensure the permissions are restricted:
   **Mac/Linux:**
   ```bash
   chmod 400 path/to/classecho-key.pem
   ```
   **Windows (Command Prompt):**
   ```cmd
   icacls "path\to\classecho-key.pem" /inheritance:r
   icacls "path\to\classecho-key.pem" /grant:r "%username%":"(R)"
   ```
4. Connect to the server via SSH:
   ```bash
   ssh -i path/to/classecho-key.pem ubuntu@13.211.239.46
   ```

---

## 🔄 4. Update and Restart the Container (EC2 Server)

Once you are logged into the EC2 server (`ubuntu@ip-172-31-xx-xx`), follow these steps to pull the new code and restart the backend.

1. **Pull your latest image from Docker Hub:**
   Replace `<your-dockerhub-username>` with your username:
   ```bash
   docker pull <your-dockerhub-username>/classecho-backend:latest
   ```

2. **Stop the currently running container:**
   ```bash
   docker stop classecho-backend
   ```

3. **Remove the old container:**
   ```bash
   docker rm classecho-backend
   ```

4. **Start a new container with your latest code:**
   ```bash
   docker run -d \
     --name classecho-backend \
     -p 5001:5001 \
     --env-file ~/server/.env \
     --restart unless-stopped \
     <your-dockerhub-username>/classecho-backend:latest
   ```

5. **(Optional) Clean up old images:**
   Over time, old Docker images take up disk space. Run this command to delete images that are no longer used by any container:
   ```bash
   docker image prune -a -f
   ```

---

