# Deployment Guide

This guide covers everything you need to know to deploy the Class Echo application (both Frontend and Backend).

---

## 🎨 1. Frontend Deployment (AWS Amplify)

The frontend is built with React and Vite. It is deployed and hosted on **AWS Amplify**.

### Prerequisites
- A GitHub repository containing the source code.
- An AWS account with access to AWS Amplify.

### Deployment Steps
1. **Log in to the AWS Console** and navigate to **AWS Amplify**.
2. Click **New app** > **Host web app**.
3. **Connect your repository**:
   - Select **GitHub** as the source and authorize AWS Amplify to access your repository.
   - Choose your project repository and the branch you wish to deploy (e.g., `main`).
4. **Configure build settings**:
   - **App name**: Class Echo
   - **Monorepo setup**: Check the box for "My app is a monorepo".
   - **Root directory**: Set this to `client` so Amplify knows where the frontend code lives.
   - **Build settings**: AWS Amplify will automatically detect the build settings based on Vite. Ensure the build command is `npm run build` and the output directory (base directory) is set to `dist`.
5. **Environment Variables**:
   - In the "Advanced settings" section during setup (or later in the App Settings > Environment variables), add your production API URL:
     - `VITE_API_URL` = `https://your-app-name.duckdns.org` (Replace with your actual DuckDNS domain - see Section 3 for details).
6. Click **Save and deploy**. AWS Amplify will provision, build, and deploy your frontend application globally.

---

## ⚙️ 2. Backend Deployment (AWS EC2 & Docker)

This covers deploying new backend code to our AWS EC2 instance using a Docker workflow.

### Prerequisites
1. **Docker Desktop** installed and running on your local machine.
2. An account on **Docker Hub**.
3. The AWS EC2 SSH Key file: `classecho-key.pem`.

### Step 1: Build & Push the Image (Local Machine)
Whenever you finish a backend feature and it's merged into `main`, build a new Docker image and push it to Docker Hub.

1. Open your terminal and navigate to the `server` directory of the project:
   ```bash
   cd path/to/mern-app/server
   ```
2. Make sure you are logged into Docker Hub:
   ```bash
   docker login
   ```
3. **Build and push the image:**
   Because our server runs on a different architecture (AMD64) than some of our local machines (like Apple Silicon/ARM64), we *must* use `buildx` to specify the platform. Replace `<your-dockerhub-username>` with your actual Docker Hub username:
   ```bash
   docker buildx build --platform linux/amd64 -t <your-dockerhub-username>/classecho-backend:latest --push .
   ```

### Step 2: Connect to the EC2 Server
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
   ssh -i path/to/classecho-key.pem ubuntu@3.106.244.236
   ```

### Step 3: Update and Restart the Container (EC2 Server)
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
     --env-file ~/.env \
     --restart unless-stopped \
     <your-dockerhub-username>/classecho-backend:latest
   ```

5. **(Optional) Clean up old images:**
   Over time, old Docker images take up disk space. Run this command to delete images that are no longer used by any container:
   ```bash
   docker image prune -a -f
   ```

---

## 🌍 3. SSL & Domain Configuration (DuckDNS)

### Why do we need DuckDNS?
Our frontend is hosted on AWS Amplify, which securely serves the application over **HTTPS**. However, our backend runs on an AWS EC2 instance. If the backend only uses a bare IP address (e.g., `http://3.106.244.236:5001`), modern web browsers will block the frontend from communicating with it due to **Mixed Content Security Restrictions** (browsers prevent secure HTTPS sites from making requests to insecure HTTP endpoints).

To solve this, the backend must also use HTTPS. Obtaining an SSL certificate (e.g., via Let's Encrypt) requires a domain name, as certificate authorities do not typically issue SSL certificates for bare IP addresses. 
**DuckDNS** provides a free dynamic DNS service that allows us to map a custom domain (e.g., `your-app-name.duckdns.org`) to our EC2 IP address. 

### Configuration Overview (Nginx & Certbot)
To set this up on the EC2 instance, we use **Nginx** as a reverse proxy and **Certbot** for automatic SSL certificate generation. 
Nginx acts as the "gatekeeper" — it stands at the front, listening to the default internet ports (80 for HTTP and 443 for HTTPS) to intercept all external requests, and then securely routes them internally to our Docker container running on port 5001.

1. **Register a Domain**: Go to [DuckDNS](https://www.duckdns.org/), log in, and create a free subdomain pointing to the AWS EC2 Public IPv4 address (`3.106.244.236`).
2. **Install Nginx on EC2**:
   ```bash
   sudo apt update
   sudo apt install nginx
   ```
3. **Configure Nginx Reverse Proxy**:
   Edit the default Nginx configuration (`/etc/nginx/sites-available/default`) to proxy traffic to our backend Docker container:
   ```nginx
   server {
       server_name your-app-name.duckdns.org;

       location / {
           proxy_pass http://localhost:5001;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   Restart Nginx to apply changes: `sudo systemctl restart nginx`

4. **Install Certbot and Generate SSL Certificate**:
   Certbot will automatically verify your domain ownership, download the SSL certificate, and automatically modify the Nginx configuration to listen on port 443 (HTTPS).
   ```bash
   sudo apt install certbot python3-certbot-nginx
   sudo certbot --nginx -d your-app-name.duckdns.org
   ```

5. **Update Frontend Environment Variables**: Ensure the Frontend's `VITE_API_URL` points to the secure DuckDNS URL (e.g., `https://your-app-name.duckdns.org`) instead of the bare IP address.
